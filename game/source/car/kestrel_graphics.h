#pragma once
#include <istream>
#include <ostream>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace spartan::kestrel::graphics
{
    enum Preset { Performance, Balanced, Quality, Custom };
    inline constexpr const char* names[] = {"Performance", "Balanced", "Quality", "Custom"};
    inline constexpr int scales[] = {67,75,83,100,50};
    // Saved cap indices 0..5 belong to the original graphics profile.
    inline constexpr int caps[] = {60,90,120,144,240,10000,80};
    inline constexpr int next_cap[] = {6,2,3,4,5,0,1};
    inline constexpr int distances[] = {90,180,300,0};
    inline constexpr const char* reconstruction[] = {"Linear","FXAA","TAAU","XeSS","DLSS","FSR"};
    struct Profile
    {
        int preset=Balanced, scale=2, upscaler=4, grass=1, cap=6, water=1, terrain=1;
        int base=0;
        bool reducedLens=false, adaptive=false;
        bool reflections=true, local=false, gi=false, halfRays=true, halfAO=true, fullscreen=false, mapping=true;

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
            mapping=true;
            water=terrain=id==Quality?2:id==Balanced?1:0;
            reflections=true;
            grass=id==Quality?3:id==Balanced?1:0;
        }
        void economy()
        {
            select(Performance);
            preset=Custom;
            cap=0;
            reflections=false;
        }
        bool read(std::istream& input)
        {
            Profile p;
            int version;
            if(!(input>>version>>p.preset>>p.scale>>p.upscaler>>p.grass>>p.cap
                >>p.reflections>>p.local>>p.gi>>p.halfRays>>p.halfAO>>p.fullscreen)||
                (version<1||version>4)||p.preset<Performance||p.preset>Custom||p.scale<0||p.scale>4||
                p.upscaler<0||p.upscaler>5||p.grass<0||p.grass>3||p.cap<0||p.cap>6)return false;
            if(version>=2 && (!(input>>p.water>>p.terrain>>p.mapping)||p.water<0||p.water>2||p.terrain<0||p.terrain>2))return false;
            if(version>=3 && (!(input>>p.base>>p.reducedLens)||p.base<0||p.base>4))return false;
            if(version>=4 && !(input>>p.adaptive))return false;
            if(p.preset!=Custom)p.select(p.preset);
            *this=p;
            return true;
        }
        void write(std::ostream& out) const
        {
            out<<"4 "<<preset<<' '<<scale<<' '<<upscaler<<' '<<grass<<' '<<cap<<' '
               <<reflections<<' '<<local<<' '<<gi<<' '<<halfRays<<' '<<halfAO<<' '<<fullscreen<<' '<<water<<' '<<terrain<<' '<<mapping<<' '<<base<<' '<<reducedLens<<' '<<adaptive<<'\n';
        }
    };
    // The profiler can return one query for several consecutive updates.
    // Count each completed GPU sample once and never infer GPU load from FPS.
    struct DetailBudget
    {
        std::array<float,1024> times{};
        int level=0, hot=0, cool=0, count=0;
        uint64_t last=0;
        double start=-1, latest=-1;
        float p95=0;
        void pause()
        {
            hot=cool=count=0;
            start=latest=-1;
        }
        void sample(double now, uint64_t id, float gpu, bool enabled)
        {
            if(!enabled || !id || !std::isfinite(gpu) || gpu<=0 || id<last ||
               (latest>=0 && (now-latest>.45 || now<latest))){
                pause();
                last=id;
                return;
            }
            if(last==id)return;
            last=id;
            latest=now;
            if(start<0)start=now;
            if(count<int(times.size()))times[count++]=gpu;
            if(now-start<2.0)return;
            // Normal gameplay publishes a timing about every 250 ms. Six
            // unique, completed queries cover a window with modest jitter.
            if(count<6){pause();return;}
            auto at=times.begin()+(count*95-1)/100;
            std::nth_element(times.begin(),at,times.begin()+count);
            p95=*at;
            count=0;
            start=now;
            hot=p95>14?hot+1:0;
            cool=p95<12?cool+1:0;
            if(hot>=2){level=std::min(level+1,2);hot=0;}
            if(cool>=5){level=std::max(level-1,0);cool=0;}
        }
    };
    inline DetailBudget budget;
    inline Profile current;
    inline bool editing=false, available=false, unsaved=false, recovery=false, raster=false;
    inline int countdown=0, appliedAA=2;
    inline int effective_scale=0, internal_width=0, internal_height=0;
    inline int output_width=0,output_height=0,base_width=0,base_height=0;
    inline unsigned cuts=0;
    inline bool active_reflections=false;
    void cut();
    void change(Profile p);
    void confirm(bool keep);
    void tick(int track);
}
