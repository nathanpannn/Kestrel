#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <fstream>
#include <memory>
namespace spartan { class RHI_Texture; }
#include <string>
#include <vector>

// Read and written on the game thread. Retain the selected garage slot when
// Spartan tears down the outgoing world and creates its replacement.
namespace spartan::kestrel
{
    struct Model { const char *name,*type,*file,*mesh; int kg, torque; };
    inline constexpr Model models[]={
        {"Kestrel","SPORT COUPE","kestrel","berlinetta",1360,310},
        {"Meridian GT","SHOOTING BRAKE","meridian","meridian",1510,390},
        {"Vela R","OPEN SPEEDSTER","vela","vela",1210,360},
        {"Swift 1.6","CLASSIC HATCH","swift","swift",920,145}
    };
    struct Course { const char *name,*type,*asset,*world; };
    inline constexpr Course courses[]={
        {"Alpine Ring","MOUNTAIN  /  MIXED","alpine","worlds/kestrel.world"},
        {"Red Mesa","DESERT  /  DRY","mesa","worlds/kestrel_mesa.world"},
        {"Port Azure","HARBOUR  /  DUSK","harbour","worlds/kestrel_harbour.world"},
        {"Corsa Verde","PARKLAND  /  GP","verde","worlds/kestrel_verde.world"},
        {"Sakura GP","HILLS  /  GP","sakura","worlds/kestrel_sakura.world"},
        {"Marina Lights","NIGHT  /  GP","marina","worlds/kestrel_marina.world"},
        {"Old Quay","STREET  /  TECHNICAL","quay","worlds/kestrel_quay.world"}
    };
    inline constexpr int course_count=static_cast<int>(sizeof(courses)/sizeof(courses[0]));
    inline std::string preset(int i)
    {
        const std::string file=models[i].file;
        return "resources/kestrel/cars/"+file+"/"+file+".car";
    }

    struct Point { float x,z; };
    struct Route
    {
        std::vector<Point> points;
        float length=0, x0=0,x1=0,z0=0,z1=0;
        void read(int track)
        {
            if(!points.empty())return;
            std::ifstream stream(std::string("resources/kestrel/routes/")+courses[track].asset+".txt");
            Point p;
            while(stream>>p.x>>p.z){
                if(!points.empty())length+=std::hypot(p.x-points.back().x,p.z-points.back().z);
                points.push_back(p);
                x0=std::min(x0,p.x); x1=std::max(x1,p.x);
                z0=std::min(z0,p.z); z1=std::max(z1,p.z);
            }
            if(!points.empty())length+=std::hypot(points.front().x-points.back().x,points.front().z-points.back().z);
        }
    };
    inline constexpr int model_count=static_cast<int>(sizeof(models)/sizeof(models[0]));
    struct Setup
    {
        bool arcade=true,manual=false,abs_on=true,tc=true,stability=true,telemetry=false,ghost=true;
        int paint=0,rims=0;
        float best=0,last=0;
        int laps=0;
        bool medal=false;
    };
    struct Sample { float t,x,z,yaw; };
    struct Session
    {
        bool initialized=false,open=false,launch=false,settings=false,apply=true;
        int model=0,mounted=0,course=0,track=0,event=0;
        float orbit=0,view_angle=.82f;
        bool clean=false,stable=false,high=false,calibration=false;
        int gallery=0;
        float highBlend=0;
        std::array<std::weak_ptr<RHI_Texture>,course_count> photos;
        void next_view(){gallery=(gallery+1)%5;calibration=false;}
        void reference(){calibration=!calibration;gallery=calibration?1:0;}
        std::array<Route,course_count> routes;
        const char* error=nullptr;
        Setup setups[course_count][model_count]{};
        Setup& selected(){return setups[course][model];}
        Setup& active(){return setups[track][mounted];}
        float target() const
        {
            constexpr float goal[]={70,82,84,125,155,170,110};
            static_assert(sizeof(goal)/sizeof(float)==course_count);
            return std::ceil(goal[course]*(model==3?1.08f:1.f));
        }
        int medals() const
        {
            int total=0;
            for(auto& row:setups)total+=row[model].medal?1:0;
            return total;
        }
        void load()
        {
            std::ifstream in("kestrel-progress-v1.txt");
            int route,car;
            Setup v;
            while(in>>route>>car>>v.arcade>>v.manual>>v.abs_on>>v.tc>>v.stability>>v.telemetry>>v.ghost
                    >>v.paint>>v.rims>>v.best>>v.last>>v.laps>>v.medal)
            {
                if(route>=0 && route<course_count && car>=0 && car<model_count && v.paint>=0 && v.paint<5 &&
                   v.rims>=0 && v.rims<3 && v.best>=0 && v.last>=0 && v.laps>=0)setups[route][car]=v;
            }
        }
        void save()
        {
            std::ofstream out("kestrel-progress-v1.txt");
            for(int i=0;i<course_count;++i)for(int j=0;j<model_count;++j)
            {
                const auto& v=setups[i][j];
                out<<i<<' '<<j<<' '<<v.arcade<<' '<<v.manual<<' '<<v.abs_on<<' '<<v.tc<<' '<<v.stability<<' '
                   <<v.telemetry<<' '<<v.ghost<<' '<<v.paint<<' '<<v.rims<<' '<<v.best<<' '<<v.last<<' '<<v.laps<<' '<<v.medal<<'\n';
            }
        }
        size_t next=0,cursor=0;
        int laps=0;
        float previous_z=0,elapsed=0,last=0;
        bool running=false;
        std::vector<Sample> lap,ghost;
        std::string file() const
        {
            return std::string("kestrel-ghost-")+courses[track].asset+"-"+models[mounted].file+".txt";
        }
        void reset()
        {
            next=cursor=0; elapsed=last=previous_z=0; laps=0; running=false;
            lap.clear();ghost.clear();
            if(!open && active().ghost && active().best>0)
            {
                std::ifstream in(file());
                Sample p;
                while(ghost.size()<18000 && in>>p.t>>p.x>>p.z>>p.yaw){
                    if(p.t<0 || (!ghost.empty()&&p.t<=ghost.back().t))break;
                    ghost.push_back(p);
                }
            }
        }
        bool sample(Sample& p)
        {
            if(open||!running||!active().ghost||ghost.size()<2||elapsed>ghost.back().t)return false;
            while(cursor+2<ghost.size()&&ghost[cursor+1].t<elapsed)++cursor;
            const auto& a=ghost[cursor];const auto& b=ghost[cursor+1];
            const float f=std::clamp((elapsed-a.t)/(b.t-a.t),0.f,1.f);
            p={elapsed,std::lerp(a.x,b.x,f),std::lerp(a.z,b.z,f),a.yaw+f*std::remainder(b.yaw-a.yaw,6.28318531f)};
            return true;
        }
        void race(float x,float z,float yaw,float dt)
        {
            if(open)return;
            const auto& path=routes[track].points;
            if(path.size()<8)return;
            if(running){
                elapsed+=dt;
                if(lap.size()<18000 && (lap.empty()||elapsed-lap.back().t>=.05f))lap.push_back({elapsed,x,z,yaw});
            }
            if(next && next<path.size())
            {
                const auto& p=path[next];
                if(std::hypot(x-p.x,z-p.z)<14.f)next=std::min(path.size(),next+4);
            }
            if(previous_z<6 && z>=6 && std::abs(x)<9 && z-previous_z<10)
            {
                if(running && next==path.size())
                {
                    ++laps; last=elapsed;
                    Setup& v=active();
                    v.last=last;++v.laps;
                    if(event==3 && last<=target())v.medal=true;
                    if(v.best==0||last<v.best)
                    {
                        v.best=last;
                        ghost=lap;
                        std::ofstream out(file());
                        for(const auto& p:ghost)out<<p.t<<' '<<p.x<<' '<<p.z<<' '<<p.yaw<<'\n';
                    }
                    save();
                }
                if(!running || next==path.size()){
                    running=true; next=4; elapsed=0;cursor=0;lap.clear();
                    lap.push_back({0,x,z,yaw});
                }
            }
            previous_z=z;
        }
    };
    inline Session session;
}
