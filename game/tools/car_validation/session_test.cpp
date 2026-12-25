// Run from a fresh temporary directory. Pass the baked route root as argv[1].
#include "../../source/car/kestrel_session.h"
#include <cassert>
#include <iostream>
using namespace spartan::kestrel;
namespace fs=std::filesystem;
static void drive(Session& s,int fault=0)
{
    s.reset();
    auto& path=s.routes[s.track].points;
    for(size_t i=0;i<=path.size()+2;i++){
        const auto p=path[i%path.size()];
        const bool middle=i==path.size()/2;
        if(middle&&fault==1)s.reset();
        if(middle&&fault==2)s.reviewing=true;
        if(middle&&fault==3)i+=18;
        if(middle&&fault==4)s.race(p.x,p.z,0,.1f,1);
        if(middle&&fault==5)s.race(p.x,p.z,0,.1f,0,false);
        s.race(p.x,p.z,0,.1f);
        s.reviewing=false;
    }
}
int main(int argc,char** argv){
    if(argc!=2||!fs::is_empty(fs::current_path()))return 2;
    const auto temp=fs::current_path();
    Session s;
    fs::current_path(argv[1]);
    for(int i=0;i<course_count;i++)s.routes[i].read(i);
    fs::current_path(temp);
    std::ofstream("kestrel-progress-v1.txt")<<"damaged\n0 0 1 0 1 1 1 0 1 0 0 45 49 2 1\n";
    s.load();
    assert(s.active().legacy==45&&s.active().best==0&&s.active().medal);
    s.event=3;
    s.save();
    // Block the temporary ghost path before the first record is committed.
    const std::string blockedGhost=s.file(1)+".tmp";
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
        drive(s);
        auto& v=s.active();
        std::cout<<courses[i].asset<<" "<<j<<" "<<s.notice<<std::endl;
        assert(v.laps==before+1&&v.best>0&&v.medal&&!s.session_only);
        const auto best=v.best;
        for(int k=1;k<=6;k++){
            s.event=k==6?2:3;
            drive(s,k);
            assert(v.laps==before+1&&v.best==best&&v.medal);
        }
        s.event=3;
    }
    s.save();
    Session loaded;
    loaded.load();
    loaded.track=loaded.course;loaded.mounted=loaded.model;loaded.reset();
    assert(loaded.medals()==7&&!loaded.ghost.empty());
    const int n=s.generation;
    for(const auto& blocked:{Session::progress(n+1),std::string("kestrel-active.txt")}){
        fs::create_directory(blocked+".tmp");
        s.save();
        assert(s.session_only);
        Session recovered;recovered.load();
        assert(recovered.generation==n&&recovered.medals()==7);
        fs::remove(blocked+".tmp");
    }
    s.save();assert(!s.session_only);
    std::ofstream(s.file(s.active().record))<<"2 6 3 1";
    s.reset();assert(s.ghost.empty()&&s.active().best>0&&s.missing);
    std::ofstream(Session::progress(s.generation))<<"truncated";
    Session fallback;fallback.load();assert(fallback.generation==n&&fallback.medals()==7);
    std::cout<<"Native session checks passed.\n";
}
