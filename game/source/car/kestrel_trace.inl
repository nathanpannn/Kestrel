// Developer-only centreline replay. No saved profile, live input or lap scoring.
// Feed the same pose per frame through the game's regular replay and camera.
namespace kestrel::trace
{
    // Opt-in packaged diagnostics. Buffer on the game thread without per-frame
    // allocations or file I/O. The timer includes frame pacing and any stalls.
    static void live(Session& ui)
    {
        static const bool requested=GameManifest::IsPackaged() && Engine::HasArgument("--kestrel-frame-log");
        if(!requested)return;
        struct Frame {double time,delta;float elapsed;int track,laps;bool garage,replay,running;};
        struct Log
        {
            std::vector<Frame> rows;
            Log(){rows.reserve(240000);}
            ~Log()
            {
                std::ofstream out("logs/kestrel-frames.csv");
                out<<"time_ms,update_ms,lap_s,track,laps,garage,replay,running\n";
                out<<std::fixed<<std::setprecision(4);
                for(const auto& r:rows)
                    out<<r.time<<','<<r.delta<<','<<r.elapsed<<','<<r.track<<','<<r.laps<<','
                       <<r.garage<<','<<r.replay<<','<<r.running<<'\n';
            }
        };
        static Log log;
        if(log.rows.size()<240000)
            log.rows.push_back({Timer::GetTimeMs(),Timer::GetDeltaTimeRealMs(),ui.elapsed,
                ui.track,ui.laps,ui.open,ui.playback,ui.running});
    }

    static bool enabled()
    {
        static const bool trace=Engine::IsHeadless() && !GameManifest::IsPackaged() && Engine::HasArgument("--kestrel-trace");
        return trace;
    }
    struct Interval {double ms; float cpu,gpu;};
    static std::vector<Interval> intervals;
    static int frame=0,frames=0,run=0;
    static void begin(Session& ui)
    {
        const auto& route=ui.routes[ui.track];
        const auto& points=route.points;
        if(points.size()<8||route.length<100)return;
        // A 10-second approach, or a full lap. One sample per 0.5 m.
        const bool full=Engine::HasArgument("--kestrel-full-lap");
        const float start=full?0:ui.track==4?870.f:ui.track==5?1040.f:0.f;
        frames=full?int(route.length*2):600;
        frame=0;
        intervals.clear();
        intervals.reserve(frames);
        ui.replay.frames.clear();
        ui.replay.key=signature_id(ui.track,ui.mounted,0,29);
        ui.replay.gates[0]=frames/180.f;
        ui.replay.gates[1]=frames/90.f;
        for(int i=0;i<=frames;i++){
            const float distance=start+(full?route.length*float(i)/frames:i*.5f);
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
        if(frame>0)intervals.push_back({Timer::GetDeltaTimeRealMs(),Profiler::GetTimeCpuLast(),Profiler::GetTimeGpuLast()});
        ui.play_time=frame/60.f;
        if(frame++==frames){
            std::ofstream out("logs/kestrel_trace_"+std::to_string(++run)+".csv");
            out<<"update_ms,cpu_sample_ms,gpu_sample_ms\n";
            for(const auto& row:intervals)out<<row.ms<<','<<row.cpu<<','<<row.gpu<<'\n';
        }
    }
}
