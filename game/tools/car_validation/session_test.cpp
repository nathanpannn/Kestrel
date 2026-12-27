// Run from a fresh temporary directory. Pass the baked route root as argv[1].
#include "../../source/car/kestrel_session.h"
#include "../../source/car/kestrel_graphics.h"
#include <cassert>
#include <iostream>
using namespace spartan::kestrel;
namespace fs=std::filesystem;
static void drive(Session& s,int fault=0,float dt=.1f,int rules=0)
{
    s.reset();
    auto& path=s.routes[s.track].points;
    assert(path.size()>8);
    for(size_t i=0;i<=path.size()+2;i++){
        const auto p=path[i%path.size()];
        const bool middle=i==path.size()/2;
        if(middle&&fault==1)s.reset();
        if(middle&&fault==2)s.reviewing=true;
        if(middle&&fault==3)i+=18;
        if(middle&&fault==4)s.race(p.x,p.z,0,.1f,1);
        if(middle&&fault==5)s.race(p.x,p.z,0,.1f,0,false);
        s.race(p.x,p.z,0,dt,rules);
        s.reviewing=false;
    }
}
static void check_upgrade(int count)
{
    const auto root=fs::current_path();
    const auto sub="upgrade-"+std::to_string(count);
    fs::create_directory(sub);
    fs::current_path(sub);
    // Both versions used the v2 layout. Only v1.4 ends after Old Quay.
    const int track=count-1,car=model_count-1;
    std::ostringstream old;
    old<<"2 3 "<<track<<' '<<car<<" 3 1 1 0.08 1 0.03 1 1\n";
    for(int i=0;i<count;i++)for(int j=0;j<model_count;j++)
        old<<"1 0 1 1 1 0 1 2 0 60 60 1 1 0 60 20 40 1 "<<signature_id(i,j,3,29)<<" 0\n";
    const std::string file="kestrel-progress-v2-1.txt";
    std::ofstream(file)<<old.str()<<"END\n";
    std::ofstream("kestrel-active.txt")<<"3\n";
    std::ofstream(Session::ghost_path(track,car,1,-2))<<"2 "<<track<<' '<<car<<" 1 60 2\n0 0 6 0\n60 0 6 0\n";
    Session upgraded;upgraded.load();
    assert(upgraded.generation==3&&upgraded.course==track&&upgraded.model==car);
    assert(upgraded.medals()==count&&upgraded.selected().paint==2);
    if(count<course_count)assert(upgraded.next_cup()==count);
    upgraded.track=track;upgraded.mounted=car;upgraded.reset();
    assert(upgraded.ghost.size()==2&&!upgraded.missing);
    upgraded.course=course_count-1;
    if(count<course_count)assert(upgraded.selected().best==0&&!upgraded.selected().medal);
    upgraded.save();
    Session current;current.load();
    assert(current.generation==4&&current.course==course_count-1&&current.medals()==count);
    current.track=track;current.mounted=car;current.reset();
    assert(current.ghost.size()==2);
    std::ofstream(Session::progress(4))<<"truncated\n";
    Session retry;retry.load();assert(retry.generation==3&&retry.medals()==count);
    // Reject missing END, partial rows and a course selection beyond a short file.
    std::ofstream(file)<<old.str();
    assert(!retry.restore(3,true));
    std::ofstream(file)<<old.str()<<"1 0\nEND\n";
    assert(!retry.restore(3,true));
    if(count<course_count){
        auto inconsistent=old.str();
        inconsistent.replace(4,1,std::to_string(count));
        std::ofstream(file)<<inconsistent<<"END\n";
        assert(!retry.restore(3,true));
    }
    fs::current_path(root);
}
static void check_frames()
{
    std::vector<Sample> samples,decoded;
    for(int i=0;i<18001;i++)
        samples.push_back({i*.05f,i*1.23e-9f,-i*.283721f,std::sin(i*.12f)});
    const auto data=Session::encode_frames(samples);
    std::istringstream input(data);
    assert(Session::read_frames(input,decoded,samples.back().t)&&decoded.size()==samples.size());
    for(size_t i=0;i<samples.size();++i){
        const auto& a=samples[i];const auto& b=decoded[i];
        assert(a.t==b.t&&a.x==b.x&&a.z==b.z&&a.yaw==b.yaw);
    }
    for(const char* bad:{"2\n0 0 6 0\n1 0 6", "2\n0 0 6 0\n1 0 6 0\nextra", "2\n0 0 6 0\n1 nan 6 0\n"}){
        std::istringstream corrupt(bad);
        assert(!Session::read_frames(corrupt,decoded,1)&&decoded.size()==samples.size());
    }
}
static void check_background(const Session& base)
{
    const auto root=fs::current_path();
    fs::create_directory("background");
    fs::current_path("background");
    float first=0,last=0;
    {
        Session a(true);
        a.routes=base.routes;
        a.track=a.course=6;a.event=3;
        drive(a);
        first=a.active().best;
        a.reset();
        assert(first>0&&!a.ghost.empty());
        assert(a.load_clip(false)&&a.replay.frames.back().t==first);
        assert(a.write_clip(true));
        a.playback=false;
        // A blocked index must leave the previous generation readable.
        fs::create_directory("kestrel-active-v3.txt.tmp");
        drive(a,0,.09f);
        a.finish_save();
        assert(a.session_only&&a.active().best<first);
        Session prior;prior.load();prior.track=prior.course;prior.reset();
        assert(prior.active().best==first&&!prior.ghost.empty());
        fs::remove("kestrel-active-v3.txt.tmp");
        a.save();
        assert(!a.session_only);
        drive(a,0,.08f);
        last=a.active().best;
        // Simulate quitting immediately after a finish.
    }
    Session b;b.load();b.track=b.course;b.reset();
    assert(b.active().laps==3&&b.active().best==last&&!b.ghost.empty());
    assert(b.load_clip(true)&&b.replay.frames.back().t==first);
    assert(b.load_clip(false)&&b.replay.frames.back().t==last);
    // A failed replay write should not lose the score. An immediate
    // garage save must follow the background job and retain both edits.
    Session c(true);c.load();c.track=c.course;c.routes=base.routes;
    fs::create_directory(Session::clip_path(c.track,c.mounted,false)+".tmp");
    drive(c,0,.1f);
    c.active().paint=3;
    c.save();
    assert(c.clip_failed&&!c.session_only);
    Session garage;garage.load();
    assert(garage.selected().laps==4&&garage.selected().paint==3);
    fs::current_path(root);
}
int main(int argc,char** argv){
    {
        graphics::DetailBudget b;
        graphics::DetailBudget gameplay;
        for(int i=1;i<=17;i++)gameplay.sample((i-1)*.25,i,17,true);
        assert(gameplay.level==1);
        uint64_t frame=0;
        double time=0;
        auto samples=[&](int n,float gpu){
            for(int i=0;i<n;i++){
                b.sample(time,++frame,gpu,true);
                b.sample(time,frame,80,true); // repeated readback
                time+=.0625;
            }
        };
        samples(33,18);assert(b.hot==1 && b.level==0);
        b.sample(time,++frame,21,false); // camera cut or resize
        samples(33,18);assert(b.level==0);
        samples(32,17);assert(b.level==1);
        samples(64,17);assert(b.level==2);
        samples(159,11);assert(b.level==2);
        samples(1,11);assert(b.level==1);
        samples(160,11);assert(b.level==0);
        samples(64,14);assert(b.level==0);
        for(int i=0;i<100;++i)b.sample(time+=.1,frame,22,true);
        assert(b.level==0);
        samples(33,19);
        b.sample(time,++frame,0,true);
        samples(33,19);assert(b.level==0);
        graphics::Profile fixed;
        std::istringstream previous("3 3 1 4 1 2 1 0 0 1 1 0 2 0 1 4 1");
        assert(fixed.read(previous)&&!fixed.adaptive&&fixed.base==4);
        fixed.adaptive=true;
        std::stringstream saved;
        fixed.write(saved);
        graphics::Profile restored;
        assert(restored.read(saved)&&restored.adaptive&&restored.scale==1&&restored.base==4);
    }
    if(argc!=2||!fs::is_empty(fs::current_path()))return 2;
    {
        graphics::Profile p;
        std::istringstream legacy("1 3 1 4 1 2 1 0 0 1 1 0");
        assert(p.read(legacy)&&p.cap==2&&p.scale==1&&p.terrain==1&&p.water==1);
        p.economy();
        assert(graphics::caps[p.cap]==60&&!p.reflections&&p.water==0&&p.terrain==0);
        std::istringstream v170("2 3 1 4 1 2 1 0 0 1 1 0 2 0 1");
        assert(p.read(v170)&&p.base==0&&!p.reducedLens&&p.mapping&&p.water==2);
        p.water=2;p.mapping=false;p.base=2;p.reducedLens=true;
        std::stringstream stored;
        p.write(stored);
        graphics::Profile restored;
        assert(restored.read(stored)&&restored.water==2&&restored.terrain==0&&!restored.mapping);
        assert(restored.base==2&&restored.reducedLens);
        restored.select(graphics::Quality);
        assert(restored.reducedLens&&restored.base==2);
        std::istringstream bad_base("3 3 1 4 1 2 1 0 0 1 1 0 2 0 1 5 1");
        assert(!restored.read(bad_base)&&restored.base==2);
        std::istringstream out_of_range("2 3 1 4 1 2 1 0 0 1 1 0 3 0 1");
        assert(!restored.read(out_of_range)&&restored.water==2);
    }
    for(int id=0;id<=graphics::Custom;id++){
        graphics::Profile config;
        assert(graphics::scales[config.scale]==83);
        assert(graphics::caps[config.cap]==80);
        assert(config.scale_for(2)==1 && config.scale_for(5)==1 && config.scale_for(6)==2);
        std::stringstream defaults;
        config.write(defaults);
        assert(config.read(defaults) && graphics::caps[config.cap]==80);
        if(id==graphics::Custom){config.preset=id;config.scale=1;config.grass=0;config.reflections=false;}
        else config.select(id);
        if(id!=graphics::Balanced)assert(config.scale_for(5)==config.scale);
        config.cap=5;config.fullscreen=true;
        std::stringstream file;
        config.write(file);
        graphics::Profile recovered;
        assert(recovered.read(file));
        std::ostringstream echo;
        recovered.write(echo);
        assert(echo.str()==file.str());
        std::istringstream bad("1 0 42 4 1 2 0 0 0 1 1 0");
        assert(!recovered.read(bad)&&recovered.scale==config.scale);
    }
    {
        constexpr int expected[][2]={{56000,60800},{65600,71200},{67200,72800},{100000,108000},
            {124000,134400},{136000,147200},{88000,95200},{104000,112800},{116000,125600}};
        for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++){
            int goal=expected[i][j==3];
            assert(Session::cup_ms(i,j)==goal&&Session::benchmark(i,j)*800==goal);
            for(int ms:{-1,0,1})assert(Session::earns(i,j,(goal+ms)/1000.f)==(ms<=0));
        }
        assert(graphics::scales[4]==50);
        Session prefs;
        assert(!prefs.selected().arcade);
        prefs.event=3;prefs.selected().manual=true;prefs.selected().paint=1;prefs.selected().rims=2;
        prefs.selected().medal=true;prefs.selected().cup=61.6f;
        assert(prefs.medals()==0&&prefs.next_cup()==0);
        prefs.switch_to(5,0);
        assert(prefs.selected().paint==1&&prefs.selected().manual&&!prefs.selected().cup);
        prefs.switch_to(5,2);prefs.selected().paint=3;
        prefs.switch_to(6,0);
        assert(prefs.selected().paint==1&&prefs.selected().rims==2&&prefs.selected().manual);
        prefs.switch_to(3,2);assert(prefs.selected().paint==3);
        fs::create_directory("profile-roundtrip");
        fs::current_path("profile-roundtrip");
        prefs.save();Session restored;restored.load();
        restored.switch_to(0,0);
        assert(restored.selected().manual&&restored.selected().paint==1&&restored.selected().rims==2);
        assert(restored.selected().cup==61.6f&&restored.selected().medal&&!restored.medals());
        fs::current_path("..");
        std::cout<<"108 native Cup thresholds and garage migration passed."<<std::endl;
    }
    const auto temp=fs::current_path();
    Session s;
    if(!fs::is_directory(argv[1])){std::cerr<<"Missing route root: "<<argv[1]<<'\n';return 2;}
    fs::current_path(argv[1]);
    for(int i=0;i<course_count;i++){
        s.routes[i].read(i);
        if(s.routes[i].points.size()<8){std::cerr<<"Missing or invalid route: "<<courses[i].asset<<'\n';return 2;}
    }
    fs::current_path(temp);
    check_frames();
    check_background(s);
    check_upgrade(7);
    check_upgrade(course_count);
    std::ofstream("kestrel-progress-v1.txt")<<"damaged\n0 0 1 0 1 1 1 0 1 0 0 45 49 2 1\n";
    s.load();
    assert(s.active().legacy==45&&s.active().best==0&&s.active().medal);
    s.event=3;
    s.save();
    // Block the temporary ghost path before the first record is committed.
    const std::string blockedGhost=Session::ghost_path(0,0,1,0)+".tmp";
    fs::create_directory(blockedGhost);
    drive(s);
    assert(s.session_only&&s.active().best>0);
    Session interrupted;interrupted.load();assert(!interrupted.active().best);
    s.reset();assert(!s.ghost.empty());
    fs::remove(blockedGhost);
    s.save();assert(!s.session_only);
    for(int i=0;i<course_count;i++)for(int j=0;j<model_count;j++){
        s.track=s.course=i;s.model=s.mounted=j;
        const int before=s.active().laps;
        drive(s,0,.095f);
        auto& v=s.active();
        std::cout<<courses[i].asset<<" "<<j<<" "<<s.notice<<std::endl;
        assert(v.laps==before+1&&v.best>0&&v.medal&&!s.session_only);
        const auto best=v.best;
        for(int k=1;k<=6;k++){
            s.event=k==6?2:3;
            drive(s,k);
            assert(v.laps==before+1&&v.records.at(signature_id(i,j,3,0)).best==best&&v.medal);
        }
        s.event=3;
    }
    s.save();
    Session loaded;
    loaded.load();loaded.routes=s.routes;
    loaded.track=loaded.course;loaded.mounted=loaded.model;loaded.reset();
    assert(loaded.medals()==course_count&&!loaded.ghost.empty());
    const int n=s.generation;
    for(const auto& blocked:{Session::progress(n+1),std::string("kestrel-active-v3.txt")}){
        fs::create_directory(blocked+".tmp");
        s.save();
        assert(s.session_only);
        Session recovered;recovered.load();
        assert(recovered.generation==n&&recovered.medals()==course_count);
        fs::remove(blocked+".tmp");
    }
    s.save();assert(!s.session_only);
    const auto& saved=s.active().records.at(signature_id(s.track,s.mounted,3,0));
    std::ofstream(Session::ghost_path(s.track,s.mounted,saved.record,saved.bank))<<"3 "<<s.track<<' '<<s.mounted<<' '<<saved.record;
    s.reset();assert(s.ghost.empty()&&s.active().best>0&&s.missing);
    std::ofstream(Session::progress(s.generation))<<"truncated";
    Session fallback;fallback.load();assert(fallback.generation==n&&fallback.medals()==course_count);
    // The four-attempt regression sequence, then the opposite order.
    for(const bool reverse:{false,true}){
        Session runs;
        runs.routes=s.routes;
        runs.transient=true;
        for(int i=0;i<4;i++){
            int order=reverse?3-i:i;
            runs.event=(order==1||order==2)?3:0;
            constexpr float dt[]={.1f,.11f,.115f,.101f};
            drive(runs,0,dt[order]);
            Sample ghost;
            assert(runs.sample(ghost));
            assert(std::abs(runs.ghost.back().t-runs.active().best)<.01f);
            if(!reverse&&order==2){
                assert(std::abs(runs.active().best-61.6f)<.01f);
                assert(runs.has_reference&&std::abs(runs.prior[0]+runs.prior[1]+runs.prior[2]-61.6f)<.01f);
            }
        }
        assert(runs.active().records.size()==2);
        assert(std::abs(runs.active().overall-56.f)<.01f&&std::abs(runs.active().cup-61.6f)<.01f);
    }
    loaded.track=loaded.course=0;loaded.mounted=loaded.model=0;
    loaded.event=0;
    drive(loaded,0,.101f);
    loaded.event=3;
    drive(loaded,0,.11f,1);
    Session resumed;resumed.load();resumed.routes=s.routes;
    assert(resumed.active().records.size()==3);
    resumed.select(signature_id(0,0,3,1));
    assert(!resumed.ghost.empty()&&std::abs(resumed.ghost.back().t-61.6f)<.01f);
    resumed.select(signature_id(0,0,0,0));
    assert(!resumed.ghost.empty()&&std::abs(resumed.ghost.back().t-56.56f)<.01f);
    assert(resumed.load_clip(false)&&resumed.write_clip(true));
    auto before=resumed.active().laps;
    resumed.race(0,8,0,.1f);
    assert(resumed.active().laps==before&&resumed.load_clip(true));
    {
        const auto file=Session::clip_path(0,0,true);
        std::ifstream clip(file);
        std::string version;
        clip>>version;
        std::ostringstream payload;
        payload<<clip.rdbuf();
        clip.close();
        for(const char* previous:{"1.9.1","1.9.0","1.8.0","1.7.0","1.6.0"}){
            std::ofstream(file)<<previous<<payload.str();
            assert(resumed.load_clip(true)&&resumed.active().laps==before);
        }
        std::ofstream(file)<<"9.0.0"<<payload.str();
        assert(!resumed.load_clip(true));
    }
    std::ofstream(Session::clip_path(0,0,true))<<"corrupt";
    assert(!resumed.load_clip(true)&&resumed.active().laps==before);
    // The alternate pace rival advances only its sampling clock.
    Session pace;
    pace.routes=s.routes;pace.transient=true;pace.event=3;
    drive(pace,0,.08f);
    assert(pace.active().precision&&pace.active().pace&&pace.unlocked());
    Sample best,rival;
    pace.elapsed=5.f;
    assert(pace.sample(best));
    pace.active().faster=true;
    assert(pace.sample(rival));
    assert(std::abs(best.t-5.f)<.001f&&std::abs(rival.t-5.1f)<.001f&&pace.elapsed==5.f);
    pace.active().ghost=false;
    assert(!pace.sample(rival));

    // The optional wet event uses its own total, isolated from Cup and Free Drive.
    for(const bool contact:{false,true}){
        Session rain;
        rain.routes=s.routes;rain.forecast=true;
        rain.track=rain.course=2;rain.event=3;
        const auto& path=rain.routes[2].points;
        for(size_t n=0;n<=3*path.size()+2;n++){
            auto p=path[n%path.size()];
            const int conditions=rain.laps==1?3*32:0;
            rain.race(p.x,p.z,0,.1f,conditions,true,contact&&n>path.size()+10?1:0);
        }
        assert(rain.laps==3&&!rain.running&&!rain.weather_failed&&rain.clean_run!=contact);
        assert(std::abs(rain.total-3*path.size()*.1f)<.02f);
        assert(rain.active().laps==0&&rain.active().records.empty()&&rain.generation==0);
        rain.reset();
        assert(rain.total==0&&rain.laps==0&&rain.clean_run);
    }
    // Practice uses exactly the route projection of scored laps. Crossing
    // either boundary, even repeatedly, cannot award a lap or a medal.
    for(const int track:{4,6}){
        Session drill;drill.routes=s.routes;
        drill.track=drill.course=track;drill.event=3;
        const auto& path=drill.routes[track].points;
        for(int sector=0;sector<3;sector++){
            drill.worst=sector;
            drill.practice_start();
            const auto start=drill.next;
            for(size_t n=0;n<path.size()+20;n++){
                const auto p=path[(start+n)%path.size()];
                drill.race(p.x,p.z,0,.1f);
            }
            assert(drill.drill_done&&drill.drill_time>1&&!drill.running);
            assert(drill.active().laps==0&&drill.active().records.empty()&&!drill.active().medal&&drill.generation==0);
            drill.reset();
            assert(drill.event==3&&drill.drill==-1);
        }
    }
    // A real v2 layout had one Free Drive ghost and a faster Cup time
    // than the first post-upgrade Cup lap. Keep each in the right place.
    fs::create_directory("migration");
    fs::current_path("migration");
    {
        std::ofstream("kestrel-active.txt")<<1;
        std::ofstream old("kestrel-progress-v2-1.txt");
        old<<"2 1 0 0 3 0 0 .08 1 .03 1 1\n";
        old<<"1 0 1 1 1 0 1 0 0 56 61.6 2 1 0 61.6 18 37 1 "<<signature_id(0,0,0,0)<<" 0\n";
        for(int i=1;i<course_count*model_count;i++)old<<"1 0 1 1 1 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0\n";
        old<<"END\n";
        std::ofstream(Session::ghost_path(0,0,1,-2))<<"2 0 0 1 56 2\n0 0 6 0\n56 0 6 0\n";
    }
    Session migrated;
    migrated.load();migrated.routes=s.routes;migrated.reset();
    assert(migrated.event==3&&migrated.active().medal&&migrated.ghost.empty());
    migrated.event=0;migrated.reset();
    assert(migrated.ghost.size()==2&&migrated.active().best==56);
    migrated.event=3;
    drive(migrated,0,.115f);
    assert(std::abs(migrated.active().cup-61.6f)<.01f);
    assert(std::abs(migrated.active().best-64.4f)<.01f&&!migrated.ghost.empty());
    Session reload;
    reload.load();reload.reset();
    assert(std::abs(reload.ghost.back().t-64.4f)<.01f);
    reload.event=0;reload.reset();
    assert(reload.ghost.size()==2&&reload.active().overall==56);
    // Rotate only the four unpinned reference payloads. Pinned recordings
    // and older class times remain accessible under storage pressure.
    assert(migrated.load_clip(false)&&migrated.write_clip(true));
    // Interrupt a class-specific personal best after the ghost write.
    fs::create_directory("kestrel-active-v3.txt.tmp");
    migrated.playback=false;
    drive(migrated,0,.1f);
    assert(migrated.session_only&&std::abs(migrated.active().best-56.f)<.01f);
    Session rollback;
    rollback.load();rollback.reset();
    assert(std::abs(rollback.active().best-64.4f)<.01f&&!rollback.ghost.empty());
    rollback.event=0;rollback.reset();assert(rollback.ghost.size()==2);
    fs::remove("kestrel-active-v3.txt.tmp");
    migrated.save();assert(!migrated.session_only);
    migrated.playback=false;
    for(int rule=1;rule<=5;rule++)drive(migrated,0,.1f,rule);
    Session bounded;
    bounded.load();
    assert(bounded.active().records.size()==7);
    bounded.select(signature_id(0,0,3,0));
    assert(bounded.missing&&bounded.active().best>0);
    assert(bounded.load_clip(true)&&std::abs(bounded.replay.frames.back().t-64.4f)<.01f);
    size_t files=0;
    for(const auto& item:fs::directory_iterator("."))if(item.path().filename().string().starts_with("kestrel-ghost-v3"))files++;
    assert(files<=8);
    fs::current_path(temp);
    std::cout<<"Native session checks passed.\n";
}
