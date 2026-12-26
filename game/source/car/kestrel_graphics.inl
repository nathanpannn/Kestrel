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
        set("r.resolution_scale",std::to_string(scales[current.scale_for(mounted)]*.01f).c_str());
        set("r.rt_half_res",current.halfRays?"1":"-1");
        set("r.ssao_half_res",current.halfAO?"1":"-1");
        set("r.ray_traced_reflections",current.reflections&&!raster?"1":"0");
        active_reflections=!raster && current.reflections && vars.GetAs<float>("r.ray_traced_reflections")>0;
        set("r.ray_traced_gi",current.gi&&!raster?"1":"0");
        set("r.ray_traced_local_shadows",current.local&&!raster?"1":"0");
        set("r.antialiasing_upsampling",std::to_string(current.upscaler).c_str());
        appliedAA=std::clamp(int(vars.GetAs<float>("r.antialiasing_upsampling")),0,5);
        const bool uncapped=Engine::IsHeadless()&&Engine::HasArgument("--kestrel-uncapped");
        set("r.vsync","0");
        Timer::SetFpsLimit(uncapped?10000.f:float(caps[current.cap]));
        // Isolated, non-persistent comparisons for the developer replay.
        const auto probe=[](const char* arg){return Engine::IsHeadless() && Engine::HasArgument(arg);};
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
        // DLSS and fallback reconstructors can clamp their input independently
        // of the saved scale. Report the real subrect, even after a resize.
        const float scale=Renderer::GetResolutionScale();
        const auto& dims=Renderer::GetResolutionRender();
        internal_width=int(Renderer::GetScaledDimension(uint32_t(dims.x),scale));
        internal_height=int(Renderer::GetScaledDimension(uint32_t(dims.y),scale));
        effective_scale=int(100*scale+.5f);
        appliedAA=std::clamp(int(Renderer::GetActiveUpscaler()),0,5);
        static bool was_open=session.open;
        if(was_open!=session.open){was_open=session.open;cut();}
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
