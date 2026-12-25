#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <fstream>
#include <filesystem>
#include <sstream>
#include <iomanip>
#include <cstdio>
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
        {"Old Quay","STREET  /  TECHNICAL","quay","worlds/kestrel_quay.world"},
        {"Cape Sol","COASTAL  /  GP","cape","worlds/kestrel_cape.world"},
        {"Ember Pass","FOREST  /  TECHNICAL","ember","worlds/kestrel_ember.world"}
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
        float best=0,last=0,legacy=0,cup=0;
        float split[2]{};
        int record=0,classification=0,practice=0;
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
            constexpr float goal[]={70,82,84,125,155,170,110,130,145};
            static_assert(sizeof(goal)/sizeof(float)==course_count);
            return std::ceil(goal[course]*(model==3?1.08f:1.f));
        }
        int medals() const
        {
            int total=0;
            for(auto& row:setups)total+=row[model].medal?1:0;
            return total;
        }
        bool transient=false,session_only=false,reviewing=false,contrast=false;
        float dead=.08f,sensitivity=1,trigger=.03f,full=1,keyboard=1;
        int generation=0;
        // A committed progress file points only to immutable ghost slots.
        // Overwrite the inactive slot first. A failed manifest rename keeps
        // every reference in the active generation intact.
        static bool replace(const std::string& path,const std::string& data)
        {
            const auto temp=path+".tmp";
            std::ofstream out(temp,std::ios::binary|std::ios::trunc);
            out<<data;
            out.close();
            if(!out)return false;
            std::ifstream in(temp,std::ios::binary);
            std::ostringstream bytes;
            bytes<<in.rdbuf();
            if(!in||bytes.str()!=data)return false;
            in.close();
            std::error_code ec;
            std::filesystem::rename(temp,path,ec);
            return !ec;
        }
        static std::string progress(int n){return "kestrel-progress-v2-"+std::to_string(n%2)+".txt";}
        static bool valid(const Setup& v)
        {
            return v.paint>=0&&v.paint<5&&v.rims>=0&&v.rims<3&&v.laps>=0&&v.practice>=0&&
                v.best>=0&&v.last>=0&&v.legacy>=0&&v.cup>=0&&std::isfinite(v.best+v.last+v.legacy+v.cup);
        }
        static bool row(std::istream& in,Setup& v)
        {
            return bool(in>>v.arcade>>v.manual>>v.abs_on>>v.tc>>v.stability>>v.telemetry>>v.ghost
                >>v.paint>>v.rims>>v.best>>v.last>>v.laps>>v.medal);
        }
        bool restore(int n)
        {
            if(n<=0)return false;
            std::ifstream in(progress(n));
            int version=0,serial=0,a,b,c;
            Setup loaded[course_count][model_count]{};
            float dz,gain,lo,hi,keys;
            bool steady,high_contrast;
            if(!(in>>version>>serial>>a>>b>>c>>steady>>high_contrast>>dz>>gain>>lo>>hi>>keys)||
               version!=2||serial!=n||a<0||a>=course_count||b<0||b>=model_count||c<0||c>3||
               !(dz>=0&&dz<=.4f&&gain>=.5f&&gain<=2&&lo>=0&&lo<=.4f&&hi>=.5f&&hi<=1&&keys>=.4f&&keys<=2))return false;
            for(int i=0;i<course_count;i++){
                // v1.4 saves end after Old Quay. Accept only the explicit END
                // marker at this boundary, never a truncated row or EOF.
                if(i==7 && a<i && (in>>std::ws).peek()=='E')break;
                for(auto& v:loaded[i]){
                    if(!row(in,v)||!(in>>v.legacy>>v.cup>>v.split[0]>>v.split[1]>>v.record>>v.classification>>v.practice)
                        ||!valid(v)||v.record<0||(v.best>0&&!(0<v.split[0]&&v.split[0]<v.split[1]&&v.split[1]<v.best)))return false;
                }
            }
            std::string end;
            if(!(in>>end)||end!="END"||in>>end)return false;
            for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++)setups[i][j]=loaded[i][j];
            course=a;model=b;event=c;stable=steady;contrast=high_contrast;
            dead=dz;sensitivity=gain;trigger=lo;full=hi;keyboard=keys;
            generation=n;
            return true;
        }
        void load()
        {
            int n=0;
            std::ifstream index("kestrel-active.txt");
            if(index>>n && n>0 && (restore(n)||restore(n-1)))return;
            std::ifstream in("kestrel-progress-v1.txt");
            std::string line;
            while(std::getline(in,line)){
                std::istringstream input(line);
                int i,j;Setup v;
                if(input>>i>>j&&i>=0&&i<course_count&&j>=0&&j<model_count&&row(input,v)&&valid(v)){
                    v.legacy=v.best;v.best=v.last=0;setups[i][j]=v;
                }
            }
        }
        std::string file(int record) const
        {
            return ghost_path(track,mounted,record);
        }
        // Preserve uncommitted samples across a reset or car switch.
        std::string pending[course_count][model_count];
        bool dirty[course_count][model_count]{};
        static std::string ghost_path(int track,int mounted,int record)
        {
            return std::string("kestrel-ghost-v2-")+courses[track].asset+"-"+models[mounted].file+"-"+std::to_string(record%2)+".txt";
        }
        void save()
        {
            if(transient)return;
            session_only=true;
            for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++)
                if(dirty[i][j]&&!replace(ghost_path(i,j,setups[i][j].record),pending[i][j]))return;
            std::ostringstream out;
            out<<std::setprecision(9)<<"2 "<<generation+1<<' '<<course<<' '<<model<<' '<<event<<' '<<stable<<' '<<contrast
               <<' '<<dead<<' '<<sensitivity<<' '<<trigger<<' '<<full<<' '<<keyboard<<'\n';
            for(auto& line:setups)for(const auto& v:line){
                out<<v.arcade<<' '<<v.manual<<' '<<v.abs_on<<' '<<v.tc<<' '<<v.stability<<' '
                   <<v.telemetry<<' '<<v.ghost<<' '<<v.paint<<' '<<v.rims<<' '<<v.best<<' '<<v.last<<' '<<v.laps<<' '<<v.medal
                   <<' '<<v.legacy<<' '<<v.cup<<' '<<v.split[0]<<' '<<v.split[1]<<' '<<v.record<<' '<<v.classification<<' '<<v.practice<<'\n';
            }
            out<<"END\n";
            if(!replace(progress(generation+1),out.str())||!replace("kestrel-active.txt",std::to_string(generation+1)+"\n"))return;
            ++generation;session_only=false;
            for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++){
                dirty[i][j]=false;pending[i][j].clear();
            }
        }
        size_t next=0,cursor=0;
        int laps=0,sector=0,signature=0;
        float previous_z=0,previous_x=0,elapsed=0,last=0,split[2]{},peak=0,progress_m=0;
        float notice_time=0;
        bool running=false,missing=false,result=false;
        char notice[144]{};
        const char* invalid=nullptr;
        std::vector<Sample> lap,ghost;
        void invalidate(const char* why){if(running&&!invalid)invalid=why;}
        void reset()
        {
            if(running&&elapsed>1&&!open)++active().practice;
            next=cursor=0;elapsed=last=previous_x=previous_z=0;laps=0;running=false;
            result=false;invalid=nullptr;notice_time=0;missing=false;
            lap.clear();ghost.clear();
            const auto& v=active();
            if(open||!v.ghost||!v.best)return;
            missing=true;
            std::ifstream disk(file(v.record));
            std::istringstream memory(pending[track][mounted]);
            std::istream& in=dirty[track][mounted]?static_cast<std::istream&>(memory):static_cast<std::istream&>(disk);
            int version,i,j,serial,count;
            float best;
            if(!(in>>version>>i>>j>>serial>>best>>count)||version!=2||i!=track||j!=mounted||serial!=v.record||
                best!=v.best||count<2||count>18001)return;
            std::vector<Sample> samples(count);
            float prev=-1;
            for(auto& p:samples){
                if(!(in>>p.t>>p.x>>p.z>>p.yaw)||!std::isfinite(p.t+p.x+p.z+p.yaw)||p.t<=prev||p.t<0)return;
                prev=p.t;
            }
            std::string extra;
            if(in>>extra||samples.front().t!=0||prev!=best)return;
            ghost.swap(samples);missing=false;
        }
        bool sample(Sample& p)
        {
            if(open||reviewing||invalid||signature!=active().classification||!running||!active().ghost||ghost.size()<2||elapsed>ghost.back().t)return false;
            while(cursor+2<ghost.size()&&ghost[cursor+1].t<elapsed)++cursor;
            const auto& a=ghost[cursor];const auto& b=ghost[cursor+1];
            const float f=std::clamp((elapsed-a.t)/(b.t-a.t),0.f,1.f);
            p={elapsed,std::lerp(a.x,b.x,f),std::lerp(a.z,b.z,f),a.yaw+f*std::remainder(b.yaw-a.yaw,6.28318531f)};
            return true;
        }
        int next_cup()
        {
            int pick=0;
            float worst=-1;
            for(int i=0;i<course_count;i++){
                auto& v=setups[i][model];
                if(!v.medal)return i;
                const int before=course;course=i;
                const float ratio=v.cup?v.cup/target():1;
                course=before;
                if(ratio>worst){pick=i;worst=ratio;}
            }
            return pick;
        }
        void race(float x,float z,float yaw,float dt,int rules=0,bool allowed=true)
        {
            if(open||dt==0)return;
            if(reviewing){invalidate("Replay");return;}
            const auto& route=routes[track];
            const auto& path=route.points;
            if(path.size()<8||route.length<=0)return;
            if(!(dt>0&&dt<=.25f)||!std::isfinite(x+z+yaw)){invalidate("Interrupted");return;}
            notice_time-=dt;
            const int key=(((100+track)*model_count+mounted)*4+event)*65536+rules;
            const bool crossing=previous_z<6&&z>=6&&std::abs(x)<9&&z-previous_z<10;
            const float carry=crossing?dt*(z-6)/(z-previous_z):0;
            if(running){
                if(!allowed||event==2)invalidate("Practice mode");
                if(key!=signature)invalidate("Rules changed");
                if(std::hypot(x-previous_x,z-previous_z)>110*dt+2)invalidate("Interrupted");
                // Project onto neighbouring centreline segments. Unwrap the
                // finish seam and reject shortcuts before changing any score.
                float nearest=1e9f,distance=0;
                size_t match=next;
                for(int offset=-8;offset<=8;offset++){
                    const size_t j=(next+path.size()+offset)%path.size();
                    const auto a=path[j],b=path[(j+1)%path.size()];
                    const float dx=b.x-a.x,dz=b.z-a.z;
                    const float t=std::clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0.f,1.f);
                    const float separation=std::hypot(x-a.x-t*dx,z-a.z-t*dz);
                    if(separation<nearest){nearest=separation;match=j;distance=(j+t)*route.length/path.size();}
                }
                next=match;
                if(progress_m>route.length*.95f&&distance<route.length*.05f)distance+=route.length;
                if(nearest>11||std::abs(distance-progress_m)>110*dt+3)invalidate("Missed checkpoint");
                if(distance<peak-5)invalidate("Wrong way");
                peak=std::max(peak,distance);
                constexpr float gates[][2]={{757,1466},{468,1125},{522,1130},{1081,1926},{1170,2075},{1417,3040},{684,1290},
                                              {1110,2290},{1080,2300}};
                static_assert(sizeof(gates)/sizeof(gates[0])==course_count);
                auto& v=active();
                if(!invalid&&sector<2){
                    const float gate=gates[track][sector];
                    if(progress_m<gate&&gate<=distance){
                        const float t=elapsed+dt*(gate-progress_m)/(distance-progress_m);
                        const float delta=t-v.split[sector];
                        if(v.best&&signature==v.classification)
                            std::snprintf(notice,sizeof(notice),"S%d    %.2f s    %+.2f  %s",sector+1,t,delta,delta>0?"BEHIND":"AHEAD");
                        else std::snprintf(notice,sizeof(notice),"S%d    %.2f s",sector+1,t);
                        split[sector++]=t;notice_time=2.5f;
                    }
                }
                progress_m=distance;
                elapsed+=dt;
                if(!crossing&&lap.size()<18000&&elapsed-lap.back().t>=.05f)lap.push_back({elapsed,x,z,yaw});
                if(crossing){
                    if(sector!=2||distance<route.length)invalidate("Missed checkpoint");
                    if(invalid){
                        ++v.practice;
                        std::snprintf(notice,sizeof(notice),"PRACTICE    %s",invalid);
                    }else{
                        ++laps;last=elapsed-carry;v.last=last;++v.laps;
                        const bool won=event==3&&last<=target()&&!v.medal;
                        if(event==3){
                            if(last<=target())v.medal=true;
                            if(!v.cup||last<v.cup)v.cup=last;
                        }
                        if(!v.best||last<v.best){
                            v.best=last;v.classification=signature;
                            v.split[0]=split[0];v.split[1]=split[1];
                            if(lap.back().t>=last)lap.pop_back();
                            lap.push_back({last,x,6,yaw});ghost=lap;missing=false;
                            if(!dirty[track][mounted])++v.record;
                            dirty[track][mounted]=true;
                            std::ostringstream data;
                            data<<std::setprecision(9)<<2<<' '<<track<<' '<<mounted<<' '<<v.record<<' '<<v.best<<' '<<ghost.size()<<'\n';
                            for(const auto& p:ghost)data<<p.t<<' '<<p.x<<' '<<p.z<<' '<<p.yaw<<'\n';
                            pending[track][mounted]=data.str();
                        }
                        std::snprintf(notice,sizeof(notice),"%s   %.2f s   %+.2f vs target    Best %.2f s",
                            won?"NEW MEDAL":"LAP",last,last-target(),v.best);
                    }
                    result=event==3;notice_time=result?12.f:4.f;
                    save();
                }
            }
            if(crossing){
                running=true;invalid=allowed&&event!=2?nullptr:"Practice mode";
                signature=key;peak=progress_m=6;next=cursor=sector=0;elapsed=carry;
                lap.clear();lap.push_back({0,x,6,yaw});
            }
            previous_z=z;previous_x=x;
        }
    };
    inline Session session;
}
