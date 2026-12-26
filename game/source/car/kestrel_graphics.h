#pragma once
#include <istream>
#include <ostream>

namespace spartan::kestrel::graphics
{
    enum Preset { Performance, Balanced, Quality, Custom };
    inline constexpr const char* names[] = {"Performance", "Balanced", "Quality", "Custom"};
    inline constexpr int scales[] = {67,75,83,100};
    // Saved cap indices 0..5 belong to the original graphics profile.
    inline constexpr int caps[] = {60,90,120,144,240,10000,80};
    inline constexpr int next_cap[] = {6,2,3,4,5,0,1};
    inline constexpr int distances[] = {90,180,300,0};
    inline constexpr const char* reconstruction[] = {"Linear","FXAA","TAAU","XeSS","DLSS","FSR"};
    struct Profile
    {
        int preset=Balanced, scale=2, upscaler=4, grass=1, cap=6;
        bool reflections=true, local=false, gi=false, halfRays=true, halfAO=true, fullscreen=false;

        // Keep DLSS inputs constant through the whole lap, including weather
        // changes. The two floodlit courses have additional lighting work.
        int scale_for(int track) const
        {
            return preset==Balanced && (track==2 || track==5) ? 1 : scale;
        }
        void select(int id)
        {
            preset=id;
            scale=id==Quality?3:id==Balanced?2:0;
            local=gi=id==Quality;
            halfAO=halfRays=id!=Quality;
            reflections=true;
            grass=id==Quality?3:id==Balanced?1:0;
        }
        bool read(std::istream& input)
        {
            Profile p;
            int version;
            if(!(input>>version>>p.preset>>p.scale>>p.upscaler>>p.grass>>p.cap
                >>p.reflections>>p.local>>p.gi>>p.halfRays>>p.halfAO>>p.fullscreen)||
                version!=1||p.preset<Performance||p.preset>Custom||p.scale<0||p.scale>3||
                p.upscaler<0||p.upscaler>5||p.grass<0||p.grass>3||p.cap<0||p.cap>6)return false;
            if(p.preset!=Custom)p.select(p.preset);
            *this=p;
            return true;
        }
        void write(std::ostream& out) const
        {
            out<<"1 "<<preset<<' '<<scale<<' '<<upscaler<<' '<<grass<<' '<<cap<<' '
               <<reflections<<' '<<local<<' '<<gi<<' '<<halfRays<<' '<<halfAO<<' '<<fullscreen<<'\n';
        }
    };
    inline Profile current;
    inline bool editing=false, available=false, unsaved=false, recovery=false, raster=false;
    inline int countdown=0, appliedAA=2;
    void cut();
    void change(Profile p);
    void confirm(bool keep);
    void tick(int track);
}
