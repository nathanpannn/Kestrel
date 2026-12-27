#pragma once
#include <algorithm>
#include <array>
#include <charconv>
#include <chrono>
#include <map>
#include <cmath>
#include <fstream>
#include <filesystem>
#include <future>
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
    // Revision one retains the v1.4 route IDs and rule bits. A centreline
    // change must bump the matching revision before importing old records.
    constexpr int revision=1;
    inline constexpr char replay_version[]="1.10.0";
    constexpr int signature_id(int track,int car,int event,int rules)
    {
        return (((100*revision+track)*model_count+car)*4+event)*65536+rules;
    }
    inline constexpr const char* events[]={"Free drive","Time trial","Crash test","Cup"};
    inline constexpr float gates[][2]={{757,1466},{468,1125},{522,1130},{1081,1926},{1170,2075},{1417,3040},{684,1290},
                                        {1110,2290},{1080,2300}};
    static_assert(sizeof(gates)/sizeof(gates[0])==course_count);
    struct Reference
    {
        float best=0,split[2]{};
        int record=0,bank=-1,used=0;
        bool valid() const
        {
            return std::isfinite(best)&&0<split[0]&&split[0]<split[1]&&split[1]<best&&
                bank>=-2&&bank<4&&record>=0&&record<1000000000&&used>=0;
        }
    };
    struct Driver
    {
        bool arcade=false,manual=false,abs_on=true,tc=true,stability=true,telemetry=false,ghost=true;
        bool faster=false;
    };
    struct Setup : Driver
    {
        int paint=0,rims=0;
        float best=0,last=0,legacy=0,cup=0,overall=0;
        int classification=0,practice=0,laps=0;
        bool medal=false,precision=false,pace=false;
        std::map<int,Reference> records;
        // Four replaceable payloads per pairing. Timings outlive eviction.
        std::array<std::string,4> pending{};
    };
    struct Sample { float t,x,z,yaw; };
    struct Clip
    {
        int key=0;
        float gates[2]{};
        std::vector<Sample> frames;
    };
    struct Session
    {
        explicit Session(bool defer_lap_saves=false):background_laps(defer_lap_saves){}
        bool initialized=false,open=false,launch=false,settings=false,apply=true;
        bool warming=false,road_ready=false;
        int clear_frames=0;
        // Experimental Port Azure three-lap run. Never select or commit a
        // normal class from this mode, even when a lap starts in clear weather.
        bool forecast=false,weather_failed=false,clean_run=true;
        float total=0;
        bool changing_grip() const{return forecast&&track==2&&!playback;}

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
        // The original benchmark and the Swift allowance stay whole seconds.
        static constexpr int benchmark(int i,int j)
        {
            constexpr int goal[]={70,82,84,125,155,170,110,130,145};
            static_assert(sizeof(goal)/sizeof(int)==course_count);
            return j==3?(goal[i]*108+99)/100:goal[i];
        }
        static constexpr int cup_ms(int i,int j){return 800*benchmark(i,j);}
        static int millis(float t){return int(std::lround(std::clamp(t,0.f,1000000.f)*1000.0));}
        static bool earns(int i,int j,float t){return t>0&&millis(t)<=cup_ms(i,j);}
        float target()const{return event==3?cup_ms(course,model)*.001f:float(benchmark(course,model));}
        int cup_rules(int j) const
        {
            const auto& v=setups[course][j];
            for(const auto& [key,r]:v.records)
                if(key>=signature_id(course,j,3,0)&&key<=signature_id(course,j,3,65535)&&millis(r.best)==millis(v.cup))
                    return key%65536;
            return -1;
        }
        // The selected row mirrors the driver and the active car's appearance.
        // Leave the old unselected rows untouched until that car is first used.
        int camera=0;
        bool prefer_crash=false,load_failed=false;
        int styles[model_count][2]={{-1,0},{-1,0},{-1,0},{-1,0}};
        void remember()
        {
            const auto& v=selected();
            styles[model][0]=v.paint;styles[model][1]=v.rims;
            if(course==0||event!=0)prefer_crash=event==2;
        }
        void switch_to(int i,int j)
        {
            if(course==i&&model==j)return;
            remember();
            const Driver prefs=selected();
            course=i;model=j;
            if(prefer_crash)event=course==0?2:0;
            auto& v=selected();
            static_cast<Driver&>(v)=prefs;
            if(styles[model][0]>=0){v.paint=styles[model][0];v.rims=styles[model][1];}
        }
        int medals() const
        {
            int total=0;
            for(int i=0;i<course_count;i++)total+=earns(i,model,setups[i][model].cup);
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
            // Verify the temporary file in blocks, without another full
            // replay allocation or a streambuf copy of every byte.
            char block[8192];
            for(size_t pos=0;pos<data.size();){
                const auto size=std::min(sizeof(block),data.size()-pos);
                if(!in.read(block,size)||data.compare(pos,size,block,size)!=0)return false;
                pos+=size;
            }
            if(!in||in.peek()!=std::char_traits<char>::eof()||in.bad())return false;
            in.close();
            std::error_code ec;
            std::filesystem::rename(temp,path,ec);
            return !ec;
        }
        static std::string progress(int n){return "kestrel-progress-v3-"+std::to_string(n%2)+".txt";}
        static bool valid(const Setup& v)
        {
            return v.paint>=0&&v.paint<6&&v.rims>=0&&v.rims<3&&v.laps>=0&&v.practice>=0&&
                v.overall>=0&&v.last>=0&&v.legacy>=0&&v.cup>=0&&std::isfinite(v.overall+v.last+v.legacy+v.cup);
        }
        static bool row(std::istream& in,Setup& v)
        {
            return bool(in>>v.arcade>>v.manual>>v.abs_on>>v.tc>>v.stability>>v.telemetry>>v.ghost
                >>v.paint>>v.rims>>v.overall>>v.last>>v.laps>>v.medal);
        }
        static bool matches(int key,int i,int j)
        {
            return key>=signature_id(i,j,0,0)&&key<=signature_id(i,j,3,65535)&&((key/65536)%4)!=2;
        }
        bool restore(int n,bool old)
        {
            if(n<=0)return false;
            std::ifstream in(old?"kestrel-progress-v2-"+std::to_string(n%2)+".txt":progress(n));
            int version=0,serial=0,a,b,c;
            Setup loaded[course_count][model_count]{};
            float dz,gain,lo,hi,keys;
            bool steady,high_contrast;
            if(!(in>>version>>serial>>a>>b>>c>>steady>>high_contrast>>dz>>gain>>lo>>hi>>keys)||
               (old?version!=2:version!=3&&version!=4)||serial!=n||a<0||a>=course_count||b<0||b>=model_count||c<0||c>3||
               !(dz>=0&&dz<=.4f&&gain>=.5f&&gain<=2&&lo>=0&&lo<=.4f&&hi>=.5f&&hi<=1&&keys>=.4f&&keys<=2))return false;
            for(int i=0;i<course_count;i++){
                // Only v2 may end at the v1.4 boundary. Require an explicit
                // END marker there and a selection among the stored courses.
                if(old&&i==7&&a<i&&(in>>std::ws).peek()=='E')break;
                for(int j=0;j<model_count;j++){
                    auto& v=loaded[i][j];
                    if(!row(in,v)||!(in>>v.legacy>>v.cup)||!valid(v))return false;
                    if(old){
                        Reference r;
                        r.best=v.overall;r.bank=-2; // immutable v2 file, only for this known class
                        if(!(in>>r.split[0]>>r.split[1]>>r.record>>v.classification>>v.practice)||v.practice<0)return false;
                        if(r.record<0||(v.overall>0&&!r.valid()))return false;
                        if(v.overall>0&&matches(v.classification,i,j))
                            v.records.emplace(v.classification,r);
                    }else{
                        int count;
                        if(!(in>>v.classification>>v.practice>>v.precision>>v.pace>>v.faster>>count)||v.practice<0||count<0||count>196608)return false;
                        bool used[4]{};
                        for(int k=0;k<count;k++){
                            int key;
                            Reference r;
                            if(!(in>>key>>r.best>>r.split[0]>>r.split[1]>>r.record>>r.bank>>r.used)||
                               !matches(key,i,j)||!r.valid()||!v.records.emplace(key,r).second)return false;
                            if(r.bank>=0){
                                if(used[r.bank])return false;
                                used[r.bank]=true;
                            }
                        }
                    }
                    const auto it=v.records.find(v.classification);
                    if(it!=v.records.end())v.best=it->second.best;
                }
            }
            int appearance[model_count][2]{},view=0;
            bool crash=c==2;
            for(auto& pair:appearance)pair[0]=-1;
            if(version==4){
                if(!(in>>view>>crash)||view<0||view>3)return false;
                for(auto& pair:appearance)
                    if(!(in>>pair[0]>>pair[1])||pair[0]<-1||pair[0]>5||pair[1]<0||pair[1]>2)return false;
            }
            std::string end;
            if(!(in>>end)||end!="END"||in>>end)return false;
            for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++)setups[i][j]=std::move(loaded[i][j]);
            course=a;model=b;event=c;stable=steady;contrast=high_contrast;
            dead=dz;sensitivity=gain;trigger=lo;full=hi;keyboard=keys;
            camera=view;prefer_crash=crash;
            for(int j=0;j<model_count;j++){
                styles[j][0]=appearance[j][0];styles[j][1]=appearance[j][1];
            }
            remember();load_failed=session_only=false;
            generation=n;
            return true;
        }
        void load()
        {
            finish_save();
            for(bool old:{false,true}){
                int n=0;
                std::ifstream index(old?"kestrel-active.txt":"kestrel-active-v3.txt");
                if(!index.is_open())continue;
                if(index>>n&&n>0&&n<1000000000&&(restore(n,old)||restore(n-1,old)))return;
                load_failed=session_only=true;
            }
            std::ifstream in("kestrel-progress-v1.txt");
            std::string line;
            while(std::getline(in,line)){
                std::istringstream input(line);
                int i,j;Setup v;
                if(input>>i>>j&&i>=0&&i<course_count&&j>=0&&j<model_count&&row(input,v)&&valid(v)){
                    v.legacy=v.overall;v.overall=v.last=0;setups[i][j]=v;
                }
            }
        }
        static std::string ghost_path(int track,int mounted,int record,int bank)
        {
            const std::string prefix=bank==-2?"kestrel-ghost-v2-":"kestrel-ghost-v3-"+std::to_string(bank)+"-";
            return prefix+courses[track].asset+"-"+models[mounted].file+"-"+std::to_string(record%2)+".txt";
        }
        // Only the live driver defers lap saves. The job owns all bytes and
        // paths. It never reads mutable game state or captures the Session.
        struct SaveResult {bool saved,clip_ok;};
        struct SaveJob
        {
            using File=std::pair<std::string,std::string>;
            File clip;
            std::vector<File> files;
            SaveResult commit() const
            {
                const bool clip_ok=clip.first.empty()||replace(clip.first,clip.second);
                for(const auto& [path,data]:files)
                    if(!replace(path,data))return {false,clip_ok};
                return {true,clip_ok};
            }
        };
        bool background_laps=false;
        // A future from launch::async joins on destruction, including quit
        // directly at the finish. Never queue more than one generation.
        std::future<SaveResult> pending_save;
        void accept_save(bool success)
        {
            session_only=!success;
            if(!success)return;
            ++generation;
            for(auto& line:setups)for(auto& v:line)for(auto& p:v.pending)p.clear();
        }
        void finish_save(bool wait=true)
        {
            if(!pending_save.valid())return;
            if(!wait&&pending_save.wait_for(std::chrono::seconds(0))!=std::future_status::ready)return;
            const auto result=pending_save.get();
            accept_save(result.saved);
            if(!result.clip_ok)clip_failed=true;
        }
        void save(bool lap_finish=false,SaveJob::File clip={})
        {
            if(transient||load_failed)return;
            finish_save();
            remember();
            SaveJob job;
            job.clip=std::move(clip);
            std::ostringstream out;
            out<<std::setprecision(9)<<"4 "<<generation+1<<' '<<course<<' '<<model<<' '<<event<<' '<<stable<<' '<<contrast
               <<' '<<dead<<' '<<sensitivity<<' '<<trigger<<' '<<full<<' '<<keyboard<<'\n';
            for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++){
                const auto& v=setups[i][j];
                out<<v.arcade<<' '<<v.manual<<' '<<v.abs_on<<' '<<v.tc<<' '<<v.stability<<' '
                   <<v.telemetry<<' '<<v.ghost<<' '<<v.paint<<' '<<v.rims<<' '<<v.overall<<' '<<v.last<<' '<<v.laps<<' '<<v.medal
                   <<' '<<v.legacy<<' '<<v.cup<<' '<<v.classification<<' '<<v.practice<<' '<<v.precision<<' '<<v.pace<<' '<<v.faster<<' '<<v.records.size()<<'\n';
                for(const auto& [key,r]:v.records){
                    if(r.bank>=0&&!v.pending[r.bank].empty())
                        job.files.emplace_back(ghost_path(i,j,r.record,r.bank),v.pending[r.bank]);
                    out<<key<<' '<<r.best<<' '<<r.split[0]<<' '<<r.split[1]<<' '<<r.record<<' '<<r.bank<<' '<<r.used<<'\n';
                }
            }
            out<<camera<<' '<<prefer_crash<<' ';
            for(const auto& pair:styles)out<<pair[0]<<' '<<pair[1]<<' ';
            out<<"END\n";
            // Publish the index last. Failed writes retain the pending
            // ghost for in-memory use and retry on the next explicit save.
            job.files.emplace_back(progress(generation+1),out.str());
            job.files.emplace_back("kestrel-active-v3.txt",std::to_string(generation+1)+"\n");
            if(lap_finish&&background_laps){
                auto owned=std::make_shared<SaveJob>(std::move(job));
                try{
                    pending_save=std::async(std::launch::async,[owned]{return owned->commit();});
                    return;
                }catch(const std::system_error&){
                    // Still save synchronously if a worker is unavailable.
                    job=std::move(*owned);
                }
            }
            const auto result=job.commit();
            accept_save(result.saved);
            if(!result.clip_ok)clip_failed=true;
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
        int worst=0,drill=-1,start_impacts=0;
        bool exits=true,has_reference=false,drill_running=false,drill_done=false;
        float sectors[3]{},prior[3]{},drill_time=0;
        bool practice_available() const{return track==4||track==6;}
        float pace_target() const
        {
            const auto& cfg=setups[course][model];
            const long long weight=(cfg.arcade?84:89)*(model==3?102:model?98:100);
            return float((cup_ms(course,model)*weight+5000)/10000)/1000.f;
        }
        bool unlocked() const
        {
            for(const auto& line:setups)for(const auto& v:line)if(v.pace&&v.precision)return true;
            return false;
        }
        static bool read_frames(std::istream& in,std::vector<Sample>& frames,float duration)
        {
            int count;
            if(!(in>>count)||count<2||count>18001||!(duration>0&&duration<3600))return false;
            // Both the legacy and current writers emit four 9-digit floats
            // per line. Bound the read even if a local file is corrupted.
            std::string bytes(size_t(count)*96+32,'\0');
            in.read(bytes.data(),bytes.size());
            if(!in.eof()||in.bad())return false;
            const char* ptr=bytes.data();
            const char* end=ptr+in.gcount();
            auto skip=[&]{while(ptr<end&&(*ptr==' '||*ptr=='\n'||*ptr=='\r'||*ptr=='\t'))++ptr;};
            auto read_float=[&](float& v){
                skip();
                const auto parsed=std::from_chars(ptr,end,v);
                ptr=parsed.ptr;
                return parsed.ec==std::errc{};
            };
            std::vector<Sample> samples(count);
            float prev=-1;
            for(auto& p:samples){
                if(!read_float(p.t)||!read_float(p.x)||!read_float(p.z)||!read_float(p.yaw)||
                   !std::isfinite(p.t+p.x+p.z+p.yaw)||p.t<=prev||p.t<0||
                   std::abs(p.x)>10000||std::abs(p.z)>10000||std::abs(p.yaw)>7)return false;
                prev=p.t;
            }
            skip();
            if(ptr!=end||samples.front().t!=0||prev!=duration)return false;
            frames.swap(samples);
            return true;
        }
        static std::string encode_frames(const std::vector<Sample>& frames)
        {
            // Avoid thousands of locale-aware iostream calls on the render
            // thread. Nine significant digits round-trip a 32-bit float.
            std::string data=std::to_string(frames.size())+'\n';
            data.reserve(data.size()+frames.size()*48);
            auto append=[&](float value,char sep){
                char buffer[32];
                const auto n=std::to_chars(buffer,buffer+sizeof(buffer),value,std::chars_format::general,9);
                data.append(buffer,n.ptr);
                data.push_back(sep);
            };
            for(const auto& p:frames){
                append(p.t,' ');append(p.x,' ');append(p.z,' ');append(p.yaw,'\n');
            }
            return data;
        }
        void select(int key)
        {
            auto& v=active();
            v.classification=key;v.best=0;ghost.clear();missing=false;cursor=0;
            const auto it=v.records.find(key);
            if(it==v.records.end())return;
            const auto& r=it->second;
            v.best=r.best;
            if(!v.ghost)return;
            missing=true;
            if(r.bank==-1)return;
            const bool pending=r.bank>=0&&!v.pending[r.bank].empty();
            std::ifstream disk;
            if(!pending)disk.open(ghost_path(track,mounted,r.record,r.bank));
            std::istringstream memory(pending?v.pending[r.bank]:"");
            std::istream& in=pending?static_cast<std::istream&>(memory):static_cast<std::istream&>(disk);
            int version,i,j,serial,stored;
            float best;
            if(!(in>>version>>i>>j>>serial>>best)||version!=(r.bank==-2?2:3)||i!=track||j!=mounted||serial!=r.record||
                best!=r.best||(version==3&&(!(in>>stored)||stored!=key)))return;
            missing=!read_frames(in,ghost,best);
        }
        void promote(const std::string& frames)
        {
            auto& v=active();
            auto& r=v.records[signature];
            if(r.bank<0){
                bool used[4]{};
                Reference* oldest=nullptr;
                for(auto& entry:v.records){
                    auto& other=entry.second;
                    if(other.bank<0)continue;
                    used[other.bank]=true;
                    if(!oldest||other.used<oldest->used)oldest=&other;
                }
                for(int i=0;i<4;i++)if(!used[i]){r.bank=i;break;}
                if(r.bank<0){
                    r.bank=oldest->bank;r.record=oldest->record;oldest->bank=-1;
                }
            }
            if(v.pending[r.bank].empty())++r.record;
            r.used=generation+1;
            r.best=v.best=last;r.split[0]=split[0];r.split[1]=split[1];
            ghost=lap;missing=false;
            std::ostringstream data;
            data<<std::setprecision(9)<<"3 "<<track<<' '<<mounted<<' '<<r.record<<' '<<last<<' '<<signature<<' ';
            v.pending[r.bank]=data.str()+frames;
        }
        static Sample at_time(const std::vector<Sample>& frames,float t)
        {
            const auto it=std::lower_bound(frames.begin()+1,frames.end(),t,[](const Sample& p,float x){return p.t<x;});
            if(it==frames.end())return frames.back();
            const auto& a=*(it-1);const auto& b=*it;
            const float f=std::clamp((t-a.t)/(b.t-a.t),0.f,1.f);
            return {t,std::lerp(a.x,b.x,f),std::lerp(a.z,b.z,f),a.yaw+f*std::remainder(b.yaw-a.yaw,6.28318531f)};
        }
        Clip replay;
        bool playback=false,half=false,clip_failed=false,pinned=false,paused=false;
        float play_time=0;
        static std::string clip_path(int track,int model,bool pin)
        {
            return std::string("kestrel-replay-")+courses[track].asset+"-"+models[model].file+(pin?"-pinned.txt":"-last.txt");
        }
        std::string bad_clip;
        bool discard_confirm=false;
        SaveJob::File clip_file(bool pin,const std::string& frames) const
        {
            std::ostringstream data;
            data<<std::setprecision(9)<<replay_version<<' '<<revision<<' '<<track<<' '<<mounted<<' '<<replay.key<<' '
                <<replay.gates[0]<<' '<<replay.gates[1]<<' '<<replay.frames.back().t<<' ';
            return {clip_path(track,mounted,pin),data.str()+frames};
        }
        bool write_clip(bool pin)
        {
            if(transient)return true;
            finish_save();
            const auto file=clip_file(pin,encode_frames(replay.frames));
            return replace(file.first,file.second);
        }
        bool load_clip(bool pin)
        {
            finish_save();
            std::ifstream in(clip_path(course,model,pin));
            int rev,i,j;
            float duration;
            Clip loaded;
            std::string build;
            if(!(in>>build>>rev>>i>>j>>loaded.key>>loaded.gates[0]>>loaded.gates[1]>>duration)||(build!=replay_version&&build!="1.9.1"&&build!="1.9.0"&&build!="1.8.0"&&build!="1.7.0"&&build!="1.6.0")||rev!=revision||
               i!=course||j!=model||!matches(loaded.key,i,j)||!(0<loaded.gates[0]&&loaded.gates[0]<loaded.gates[1]&&loaded.gates[1]<duration)||
               !read_frames(in,loaded.frames,duration)){
                discard_confirm=false;
                bad_clip=in.is_open()?clip_path(course,model,pin):"";
                error=bad_clip.empty()?"No recording for this car and circuit.":"Damaged or incompatible replay. U to discard clip.";
                return false;
            }
            bad_clip.clear();
            replay=std::move(loaded);
            error=nullptr;
            start_replay(pin);
            return true;
        }
        void start_replay(bool pin)
        {
            pinned=pin;play_time=0;half=paused=false;playback=true;clip_failed=false;drill=-1;
            invalidate("Replay");running=false;result=false;
            if(!open)select(replay.key);
        }
        void reset()
        {
            if(!changing_grip()&&running&&elapsed>1&&!open)++active().practice;
            total=0;weather_failed=false;clean_run=true;
            next=cursor=0;elapsed=last=previous_x=previous_z=0;laps=0;running=false;
            result=false;invalid=nullptr;notice_time=0;missing=false;
            lap.clear();ghost.clear();drill=-1;
            if(open||changing_grip())return;
            const int key=std::max(0,active().classification);
            select(playback?replay.key:signature_id(track,mounted,event,key%65536));
        }
        bool sample(Sample& p)
        {
            const float t=playback?play_time:elapsed*(active().faster?1.02f:1.f);
            if(open||reviewing||drill>=0||(!playback&&(invalid||signature!=active().classification||!running))||
               !active().ghost||ghost.size()<2||t>ghost.back().t)return false;
            p=at_time(ghost,t);
            return true;
        }
        Sample practice_start()
        {
            const auto& route=routes[track];
            const auto& path=route.points;
            drill=worst;
            drill_running=drill_done=false;
            running=result=false;
            invalid=nullptr;
            elapsed=drill_time=notice_time=0;
            const float m=drill?gates[track][drill-1]:route.length+6;
            progress_m=m-45;
            next=size_t(progress_m*path.size()/route.length);
            const auto a=path[next],b=path[(next+1)%path.size()];
            previous_x=a.x;previous_z=a.z;
            return {0,a.x,a.z,std::atan2(b.x-a.x,b.z-a.z)};
        }
        void practice_tick(float distance,float dt)
        {
            const float from=drill?gates[track][drill-1]:6.f;
            const float to=drill==2?routes[track].length+6:gates[track][drill];
            if(drill_done)return;
            if(drill==0&&!drill_running&&distance>=routes[track].length+6){
                progress_m-=routes[track].length;
                distance-=routes[track].length;
            }
            if(drill==0&&drill_running&&distance>=routes[track].length)distance-=routes[track].length;
            if(!drill_running&&progress_m<from&&distance>=from){
                drill_running=true;
                drill_time=dt*(distance-from)/(distance-progress_m);
            }else if(drill_running){
                if(progress_m<to&&distance>=to){
                    drill_time+=dt*(to-progress_m)/(distance-progress_m);
                    drill_done=true;
                }else drill_time+=dt;
            }
            progress_m=distance;
        }
        int next_cup()
        {
            int pick=0;
            float worst=-1;
            for(int i=0;i<course_count;i++){
                auto& v=setups[i][model];
                if(!earns(i,model,v.cup))return i;
                const float ratio=float(millis(v.cup))/cup_ms(i,model);
                if(ratio>worst){pick=i;worst=ratio;}
            }
            return pick;
        }
        void race(float x,float z,float yaw,float dt,int rules=0,bool allowed=true,int impacts=0)
        {
            if(open||playback||dt==0||(changing_grip()&&(weather_failed||laps>=3)))return;
            if(reviewing){invalidate("Replay");return;}
            const auto& route=routes[track];
            const auto& path=route.points;
            if(path.size()<8||route.length<=0)return;
            if(!(dt>0&&dt<=.25f)||!std::isfinite(x+z+yaw)){invalidate("Interrupted");return;}
            notice_time-=dt;
            const int key=signature_id(track,mounted,event,changing_grip()?rules&~(31*32):rules);
            const bool crossing=previous_z<6&&z>=6&&std::abs(x)<9&&z-previous_z<10;
            const float carry=crossing?dt*(z-6)/(z-previous_z):0;
            if(running||drill>=0){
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
                if(drill>=0){practice_tick(distance,dt);return;}
                if(nearest>11||std::abs(distance-progress_m)>110*dt+3)invalidate("Missed checkpoint");
                if(distance<peak-5)invalidate("Wrong way");
                peak=std::max(peak,distance);
                auto& v=active();
                if(!invalid&&sector<2){
                    const float gate=gates[track][sector];
                    if(progress_m<gate&&gate<=distance){
                        const float t=elapsed+dt*(gate-progress_m)/(distance-progress_m);
                        const float delta=!changing_grip()&&v.best?t-v.records.at(signature).split[sector]:0;
                        exits&=nearest<=3.f;
                        if(!changing_grip()&&v.best&&signature==v.classification)
                            std::snprintf(notice,sizeof(notice),"S%d    %.2f s    %+.2f  %s",sector+1,t,delta,delta>0?"BEHIND":"AHEAD");
                        else std::snprintf(notice,sizeof(notice),"S%d    %.2f s",sector+1,t);
                        split[sector++]=t;result=false;notice_time=2.5f;
                    }
                }
                progress_m=distance;
                elapsed+=dt;
                if(!crossing&&lap.size()<18000&&elapsed-lap.back().t>=.05f)lap.push_back({elapsed,x,z,yaw});
                if(crossing){
                    // Resolve the previous slot before assigning a new record
                    // number or rotating its ghost bank.
                    finish_save();
                    SaveJob::File clip;
                    if(sector!=2||distance<route.length)invalidate("Missed checkpoint");
                    if(changing_grip()){
                        if(invalid){weather_failed=true;running=false;return;}
                        last=elapsed-carry;
                        total+=last;
                        clean_run&=impacts==start_impacts;
                        if(++laps>=3){running=false;elapsed=0;return;}
                    }else if(invalid){
                        ++v.practice;
                        std::snprintf(notice,sizeof(notice),"PRACTICE    %s",invalid);
                    }else{
                        ++laps;last=elapsed-carry;
                        if(event==3)last=millis(last)/1000.f;
                        v.last=last;++v.laps;
                        const bool won=event==3&&earns(track,mounted,last)&&!earns(track,mounted,v.cup);
                        exits=exits&&impacts==start_impacts;
                        if(event==3){
                            if(earns(track,mounted,last))v.medal=true;
                            if(!v.cup||millis(last)<millis(v.cup))v.cup=last;
                            v.precision|=exits;
                            v.pace|=last<=pace_target();
                        }
                        if(!v.overall||last<v.overall)v.overall=last;
                        sectors[0]=split[0];sectors[1]=split[1]-split[0];sectors[2]=last-split[1];
                        has_reference=v.best>0;
                        if(has_reference){
                            const auto& r=v.records.at(signature);
                            prior[0]=r.split[0];prior[1]=r.split[1]-r.split[0];prior[2]=r.best-r.split[1];
                        }
                        worst=0;
                        for(int i=1;i<3;i++)if(sectors[i]-(has_reference?prior[i]:0)>
                            sectors[worst]-(has_reference?prior[worst]:0))worst=i;
                        if(lap.back().t>=last)lap.pop_back();
                        lap.push_back({last,x,6,yaw});
                        // A personal best writes both the latest clip and a
                        // ghost with identical samples. Format them once.
                        const bool best=!v.best||(event==3?millis(last)<millis(v.best):last<v.best);
                        const auto frames=best||!transient?encode_frames(lap):std::string{};
                        if(best)promote(frames);
                        replay.key=signature;
                        replay.gates[0]=split[0];replay.gates[1]=split[1];
                        replay.frames.swap(lap);
                        clip_failed=false;
                        if(!transient)clip=clip_file(false,frames);
                        std::snprintf(notice,sizeof(notice),"%s   %.3f s   %+.3f vs target    Class best %.3f s",
                            won?"NEW MEDAL":events[event],last,event==3?(millis(last)-cup_ms(track,mounted))*.001f:last-target(),v.best);
                    }
                    if(!changing_grip()){
                        result=event==3&&!invalid;notice_time=result?12.f:4.f;
                        save(true,std::move(clip));
                    }
                }
            }
            if(crossing){
                running=true;invalid=allowed&&event!=2?nullptr:"Practice mode";
                if(!changing_grip()&&active().classification!=key)select(key);
                exits=true;start_impacts=impacts;
                signature=key;peak=progress_m=6;next=cursor=sector=0;elapsed=carry;
                lap.clear();lap.push_back({0,x,6,yaw});
            }
            previous_z=z;previous_x=x;
        }
    };
    inline Session session{true};
}
