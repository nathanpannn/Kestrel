#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <fstream>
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
        {"Vela R","OPEN SPEEDSTER","vela","vela",1210,360}
    };
    struct Course { const char *name,*type,*asset,*world; };
    inline constexpr Course courses[]={
        {"Alpine Ring","MOUNTAIN  /  MIXED","alpine","worlds/kestrel.world"},
        {"Red Mesa","DESERT  /  DRY","mesa","worlds/kestrel_mesa.world"},
        {"Port Azure","HARBOUR  /  DUSK","harbour","worlds/kestrel_harbour.world"},
        {"Corsa Verde","PARKLAND  /  GP","verde","worlds/kestrel_verde.world"},
        {"Sakura GP","HILLS  /  GP","sakura","worlds/kestrel_sakura.world"},
        {"Marina Lights","NIGHT  /  GP","marina","worlds/kestrel_marina.world"}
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
    struct Session
    {
        bool initialized=false,open=false,launch=false;
        int model=0, mounted=0, course=0, track=0;
        float orbit=0;
        std::array<Route,course_count> routes;
        const char* error=nullptr;

        // Checkpoints follow the centreline in order. Crossing the finish
        // backwards cannot complete the lap. Retain personal bests per pairing.
        size_t next=0;
        int laps=0;
        float previous_z=0,elapsed=0,last=0,best[course_count][3]={};
        bool running=false;
        void reset()
        {
            next=0; elapsed=last=previous_z=0; laps=0; running=false;
        }
        void race(float x,float z,float dt)
        {
            if(open)return;
            const auto& path=routes[track].points;
            if(path.size()<8)return;
            if(running)elapsed+=dt;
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
                    float& record=best[track][mounted];
                    if(record==0 || last<record)record=last;
                }
                if(!running || next==path.size()){
                    running=true; next=4; elapsed=0;
                }
            }
            previous_z=z;
        }
    };
    inline Session session;
}
