// Developer-only centreline replay. No saved profile, live input or lap scoring.
// Feed the same pose per frame through the game's regular replay and camera.
namespace kestrel::trace
{
    struct Scene
    {
        uint64_t frame;
        float distance,rain,wet;
        int phase,ow,oh,bw,bh,iw,ih,percent,aa;
        Weather::Work work;
        int adaptive_level;
        float gpu_window;
        static constexpr const char* fields="current_frame,route_m,rain,wetness,phase,output_w,output_h,base_w,base_h,input_w,input_h,actual_pct,active_aa,exposure_queries,exposure_backlog,cache_hits,exposure_ms,emission_rate,particles_estimate,adaptive_level,gpu_window_p95";
        void write(std::ostream& out) const
        {
            out<<','<<frame<<','<<distance<<','<<rain<<','<<wet<<','<<phase<<','<<ow<<','<<oh<<','<<bw<<','<<bh
               <<','<<iw<<','<<ih<<','<<percent<<','<<aa<<','<<work.rays<<','<<work.pending<<','<<work.hits
               <<','<<work.ms<<','<<work.rate<<','<<work.particles<<','<<adaptive_level<<','<<gpu_window<<'\n';
        }
    };
    static Scene scene(Session& ui,float distance)
    {
        return {Renderer::GetFrameNumber(),distance,Weather::GetRain(),Weather::GetWetness(),
            ui.changing_grip()?int(ui.laps):-1,graphics::output_width,graphics::output_height,
            graphics::base_width,graphics::base_height,graphics::internal_width,graphics::internal_height,
            graphics::effective_scale,graphics::appliedAA,Weather::work,
            graphics::current.adaptive?graphics::budget.level:-1,graphics::budget.p95};
    }
    // Opt-in packaged diagnostics. Buffer on the game thread without per-frame
    // allocations or file I/O. The timer includes frame pacing and any stalls.
    static void live(Session& ui)
    {
        static const bool requested=GameManifest::IsPackaged() && Engine::HasArgument("--kestrel-frame-log");
        if(!requested)return;
        // Samples from the renderer are delayed. Log their frame number
        // separately instead of attributing that work to the current update.
        struct Frame
        {
            double time,delta,wall;
            float elapsed;
            int track,laps;
            bool garage,replay,running;
            float cpu,gpu,render,wait,physics,ram,vram,mount;
            uint64_t sample;
            unsigned steps,cuts,mounts,shaders,pipelines;
            int generation,preset,scale,width,height,upscaler,cap;
            bool saving,shared,rt;
            uint64_t wake;
            double pacing;
            bool warming;
            Scene view;
        };
        struct Log
        {
            std::vector<Frame> rows;
            Log(){rows.reserve(240000);}
            ~Log()
            {
                std::ofstream out("logs/kestrel-frames.csv");
                out<<"time_ms,update_ms,lap_s,track,laps,garage,replay,running,unix_ms,cpu_sample_ms,gpu_sample_ms,render_sample_ms,"
                       "sample_frame,physics_wait_ms,physics_ms,steps,ram_sample_mb,vram_sample_mb,cut_count,mount_count,"
                       "last_mount_ms,shared_geometry,shader_queue,pipeline_queue,saving,generation,preset,scale_pct,width,height,upscaler,cap,rt_reflections,limiter_wake_qpc,limiter_ms,warming,"<<Scene::fields<<'\n';
                out<<std::fixed<<std::setprecision(4);
                for(const auto& r:rows){
                    out<<r.time<<','<<r.delta<<','<<r.elapsed<<','<<r.track<<','<<r.laps<<','
                       <<r.garage<<','<<r.replay<<','<<r.running<<','<<r.wall<<','<<r.cpu<<','<<r.gpu<<','
                       <<r.render<<','<<r.sample<<','<<r.wait<<','<<r.physics<<','<<r.steps<<','<<r.ram<<','<<r.vram<<','
                       <<r.cuts<<','<<r.mounts<<','<<r.mount<<','<<r.shared<<','<<r.shaders<<','<<r.pipelines<<','
                       <<r.saving<<','<<r.generation<<','<<r.preset<<','<<r.scale<<','<<r.width<<','<<r.height<<','
                       <<r.upscaler<<','<<r.cap<<','<<r.rt<<','<<r.wake<<','<<r.pacing<<','<<r.warming;
                    r.view.write(out);
                }
            }
        };
        static Log log;
        if(log.rows.size()>=240000)return;
        const auto stats=PhysicsWorld::GetStepStatistics();
        const auto& meta=Profiler::GetCapturedMetadata();
        const double wall=std::chrono::duration<double,std::milli>(std::chrono::system_clock::now().time_since_epoch()).count();
        log.rows.push_back({Timer::GetTimeMs(),Timer::GetDeltaTimeRealMs(),wall,ui.elapsed,
            ui.track,ui.laps,ui.open,ui.playback,ui.running,Profiler::GetTimeCpuLast(),Profiler::GetTimeGpuLast(),
            Profiler::GetTimeRenderThreadActiveLast(),stats.wait_ms,stats.simulation_ms,meta.ram_used_mb,meta.vram_used_mb,
            float(proving_view::last_mount_ms),Profiler::GetCapturedFrameNumber(),stats.steps,graphics::cuts,
            proving_view::mount_count,RHI_Compiler::Shaders().GetPendingCount(),RHI_Compiler::Pipelines().GetPendingCount(),
            ui.generation,graphics::current.preset,graphics::effective_scale,graphics::internal_width,graphics::internal_height,
            graphics::appliedAA,graphics::caps[graphics::current.cap],ui.pending_save.valid(),proving_view::last_shared,graphics::active_reflections,
            limiter_wake.load(std::memory_order_relaxed),Timer::GetPacingTimeMs(),ui.warming,scene(ui,ui.progress_m)});
    }

    static bool enabled()
    {
        static const bool trace=Engine::IsHeadless() && !GameManifest::IsPackaged() && Engine::HasArgument("--kestrel-trace");
        return trace;
    }
    struct Interval {double ms; float cpu,gpu,wait;uint64_t sample;Scene view;};
    static std::vector<Interval> intervals;
    static float start=0,stride=.5f;
    static int frame=0,frames=0,run=0;
    static void begin(Session& ui)
    {
        const auto& route=ui.routes[ui.track];
        const auto& points=route.points;
        if(points.size()<8||route.length<100)return;
        // A 10-second approach, or a full lap. One sample per 0.5 m.
        const bool full=Engine::HasArgument("--kestrel-full-lap");
        stride=Engine::HasArgument("--kestrel-fast")?.75f:Engine::HasArgument("--kestrel-slow")?1.f/3:.5f;
        start=full?0:Engine::HasArgument("--kestrel-approach")?2370.f:ui.track==4?870.f:ui.track==5?1040.f:0.f;
        frames=full?int(route.length/stride):600;
        frame=0;
        intervals.clear();
        intervals.reserve(frames);
        ui.replay.frames.clear();
        ui.replay.key=signature_id(ui.track,ui.mounted,0,29);
        ui.replay.gates[0]=frames/180.f;
        ui.replay.gates[1]=frames/90.f;
        for(int i=0;i<=frames;i++){
            const float distance=start+(full?route.length*float(i)/frames:i*stride);
            const float u=distance*points.size()/route.length;
            const size_t j=size_t(u);
            const auto a=points[j%points.size()],b=points[(j+1)%points.size()];
            const auto prev=points[(j+points.size()-1)%points.size()],next=points[(j+2)%points.size()];
            const float t=u-j,x=std::lerp(a.x,b.x,t),z=std::lerp(a.z,b.z,t);
            const float dx=std::lerp(b.x-prev.x,next.x-a.x,t),dz=std::lerp(b.z-prev.z,next.z-a.z,t);
            ui.replay.frames.push_back({i/60.f,x,z,std::atan2(dx,dz)});
        }
        ui.start_replay(false);
        ui.stable=true;
        graphics::cut();
    }
    static void step(Session& ui)
    {
        if(frame>frames)return;
        if(frame>0)intervals.push_back({Timer::GetDeltaTimeRealMs(),Profiler::GetTimeCpuLast(),Profiler::GetTimeGpuLast(),
            PhysicsWorld::GetStepStatistics().wait_ms,Profiler::GetCapturedFrameNumber(),scene(ui,start+(frame-1)*stride)});
        ui.play_time=frame/60.f;
        if(frame++==frames){
            std::ofstream out("logs/kestrel_trace_"+std::to_string(++run)+".csv");
            out<<"update_ms,cpu_sample_ms,gpu_sample_ms,physics_wait_ms,sample_frame,"<<Scene::fields<<'\n';
            for(const auto& row:intervals){out<<row.ms<<','<<row.cpu<<','<<row.gpu<<','<<row.wait<<','<<row.sample;row.view.write(out);}
        }
    }
}
