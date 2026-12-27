// Apply settings on the game thread after the world is mounted.
namespace kestrel::graphics
{
    void cut()
    {
        ++cuts;
        Renderer::NotifyCameraCut();
        RHI_VendorTechnology::ResetHistory();
    }
    constexpr auto file="kestrel-graphics-v1.txt";
    static Profile previous;
    static double deadline=0;
    static int mounted=-1;

    static void detail(int level)
    {
        auto& vars=ConsoleRegistry::Get();
        const char* factor=level==2?"1":level==1?"0.5":"0";
        for(const char* key:{"r.kestrel_shadow_budget","r.kestrel_reflection_budget"}){
            Settings::MarkSessionOnly(key);
            vars.SetValueFromString(key,factor);
        }
    }

    static void persist()
    {
        if(recovery||Engine::IsHeadless())return;
        std::ostringstream bytes;
        current.write(bytes);
        unsaved=!Session::replace(file,bytes.str());
    }
    static void apply()
    {
        auto& vars=ConsoleRegistry::Get();
        auto set=[&](const char* name,const char* value){
            if(recovery||Engine::IsHeadless())Settings::MarkSessionOnly(name);
            vars.SetValueFromString(name,value);
        };
        set("r.dynamic_resolution","0");
        const auto probe=[](const char* arg){return Engine::IsHeadless() && Engine::HasArgument(arg);};
        budget=DetailBudget{};
        detail(0);
        set("r.lens_rain",probe("--kestrel-no-lens")?"0":current.reducedLens?"0.32":"1");
        if(probe("--kestrel-no-bloom"))set("r.bloom","0");
        const float input=probe("--kestrel-half-input")?.50f:probe("--kestrel-input75")?.75f:
                          probe("--kestrel-input100")?1.f:scales[current.scale_for(mounted)]*.01f;
        set("r.resolution_scale",std::to_string(input).c_str());
        set("r.rt_half_res",current.halfRays?"1":"-1");
        set("r.ssao_half_res",current.halfAO?"1":"-1");
        set("r.ray_traced_reflections",current.reflections&&!raster&&!probe("--kestrel-no-reflections")?"1":"0");
        active_reflections=!raster && current.reflections && vars.GetAs<float>("r.ray_traced_reflections")>0;
        set("r.ray_traced_gi",current.gi&&!raster?"1":"0");
        set("r.ray_traced_local_shadows",current.local&&!raster?"1":"0");
        set("r.antialiasing_upsampling",std::to_string(current.upscaler).c_str());
        appliedAA=std::clamp(int(vars.GetAs<float>("r.antialiasing_upsampling")),0,5);
        const bool uncapped=Engine::IsHeadless()&&Engine::HasArgument("--kestrel-uncapped");
        set("r.vsync","0");
        Timer::SetFpsLimit(uncapped?10000.f:float(caps[current.cap]));
        // Isolated, non-persistent comparisons for the developer replay.
        proving_view::set_environment_detail(probe("--kestrel-water-low")?0:current.water,
            probe("--kestrel-terrain-low")?0:current.terrain,current.mapping&&!probe("--kestrel-simple"));
        proving_view::set_grass_distance(probe("--kestrel-full-grass")?0.f:float(distances[current.grass]));
        if(!recovery&&!Engine::IsHeadless()&&Window::IsFullScreen()!=current.fullscreen&&!Window::IsFullScreenTogglePending())
            Window::ToggleFullScreen();
        cut();
    }
    void change(Profile p)
    {
        if(countdown)return;
        if(p.fullscreen!=current.fullscreen && !recovery && !Engine::IsHeadless()){
            previous=current;
            deadline=Timer::GetTimeSec()+15;
            countdown=15;
        }
        current=p;
        apply();
        if(!countdown)persist();
    }
    void confirm(bool keep)
    {
        if(!countdown)return;
        countdown=0;
        if(keep && Window::IsFullScreen()==current.fullscreen)persist();
        else {current=previous;apply();}
    }
    void tick(int track)
    {
        if(!available){
            recovery=Engine::HasArgument("--safe-mode");
            raster=recovery||!RHI_Device::Caps().ray_tracing;
            if(recovery||Engine::IsHeadless()){
                current.select(Performance);
                if(Engine::IsHeadless()&&Engine::HasArgument("--kestrel-60"))current.economy();
                current.adaptive=!recovery&&Engine::HasArgument("--kestrel-adaptive");
                if(recovery)current.upscaler=2;
            }else{
                std::ifstream input(file);
                if(!current.read(input))current=Profile{};
            }
            available=true;
        }
        if(mounted!=track){
            mounted=track;
            apply();
        }
        // Commit once after the OS has finished resizing. Use output rather
        // than the current DLSS input as the source, avoiding a feedback loop.
        const auto output=Renderer::GetResolutionOutput();
        const bool resizing=output_width!=int(output.x)||output_height!=int(output.y);
        output_width=int(output.x);
        output_height=int(output.y);
        const int probe_base=!Engine::IsHeadless()?-1:Engine::HasArgument("--kestrel-base1440")?4:
            Engine::HasArgument("--kestrel-base1080")?0:Engine::HasArgument("--kestrel-base-native")?1:-1;
        const bool base_test=probe_base>=0;
        if(((GameManifest::IsPackaged()&&!Engine::IsHeadless())||base_test)&&output_width>=320&&output_height>=180){
            static int last_w=0,last_h=0,last_base=-1;
            static double due=-1;
            const int mode=base_test?probe_base:recovery?3:current.base;
            if(last_w!=output_width||last_h!=output_height||last_base!=mode){
                last_w=output_width;last_h=output_height;last_base=mode;
                due=Timer::GetTimeSec()+.3;
            }
            if(due>=0&&Timer::GetTimeSec()>=due&&!Window::IsFullScreenTogglePending()){
                due=-1;
                const int limits[]={1080,output_height,900,720,1440};
                const int h=std::min(output_height,limits[mode]);
                const int w=int(std::lround(double(h)*output_width/output_height));
                const auto dims=Renderer::GetResolutionRender();
                if(int(dims.x)!=w||int(dims.y)!=h){
                    Renderer::SetResolutionRender(uint32_t(w),uint32_t(h));
                    cut();
                }
            }
        }
        // DLSS and fallback reconstructors can clamp their input independently
        // of the saved scale. Report the real subrect, even after a resize.
        const float scale=Renderer::GetResolutionScale();
        const auto& dims=Renderer::GetResolutionRender();
        base_width=int(dims.x);base_height=int(dims.y);
        internal_width=int(Renderer::GetScaledDimension(uint32_t(dims.x),scale));
        internal_height=int(Renderer::GetScaledDimension(uint32_t(dims.y),scale));
        effective_scale=int(100*scale+.5f);
        appliedAA=std::clamp(int(Renderer::GetActiveUpscaler()),0,5);
        static bool was_open=session.open;
        if(was_open!=session.open){was_open=session.open;cut();}
        // Drop delayed queries from the previous view. A budget step only
        // changes continuous shader parameters and never resets history.
        static unsigned priorCuts=0;
        static double resume=0;
        const double now=Timer::GetTimeSec();
        if(priorCuts!=cuts || resizing || countdown || Window::IsFullScreenTogglePending() || session.warming ||
           session.open || (session.playback ? session.paused : !session.running&&!session.drill_running) ||
           Timer::GetDeltaTimeRealMs()>250){
            priorCuts=cuts;
            resume=now+1;
        }
        const int oldLevel=budget.level;
        budget.sample(now, Profiler::GetCapturedFrameNumber(), Profiler::GetTimeGpuLast(), now>=resume);
        if(!current.adaptive || recovery)budget.level=0;
        if(budget.level!=oldLevel)detail(budget.level);
        if(!recovery&&!Engine::IsHeadless()&&!countdown&&!Window::IsFullScreenTogglePending()&&Window::IsFullScreen()!=current.fullscreen){
            // An OS shortcut changed the mode outside our menu.
            current.fullscreen=Window::IsFullScreen();
        }
        if(countdown){
            const double seconds=deadline-Timer::GetTimeSec();
            if(seconds<=0)confirm(false);
            else countdown=int(std::ceil(seconds));
        }
    }
}
