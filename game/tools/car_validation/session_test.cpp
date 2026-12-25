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
    assert(path.size()>8);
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
static void check_upgrade()
{
    const auto root=fs::current_path();
    fs::create_directory("upgrade");
    fs::current_path("upgrade");
    // v1.4 stored seven courses and four cars, ending with Old Quay / Swift.
    std::ostringstream old;
    old<<"2 3 6 3 3 1 1 0.08 1 0.03 1 1\n";
    for(int i=0;i<7*4;i++)old<<"1 0 1 1 1 0 1 2 0 60 60 1 1 0 60 20 40 1 1 0\n";
    std::ofstream(Session::progress(3))<<old.str()<<"END\n";
    std::ofstream("kestrel-active.txt")<<"3\n";
    std::ofstream(Session::ghost_path(6,3,1))<<"2 6 3 1 60 2\n0 0 6 0\n60 0 6 0\n";
    Session upgraded;upgraded.load();
    assert(upgraded.generation==3&&upgraded.course==6&&upgraded.model==3);
    assert(upgraded.medals()==7&&upgraded.next_cup()==7);
    upgraded.track=6;upgraded.mounted=3;upgraded.reset();
    assert(upgraded.ghost.size()==2&&!upgraded.missing);
    upgraded.course=8;assert(upgraded.selected().best==0&&!upgraded.selected().medal);
    upgraded.save();
    Session current;current.load();
    assert(current.generation==4&&current.course==8&&current.medals()==7);
    current.track=6;current.mounted=3;current.reset();
    assert(current.ghost.size()==2);
    std::ofstream(Session::progress(4))<<"truncated\n";
    Session retry;retry.load();assert(retry.generation==3&&retry.medals()==7);
    std::ofstream(Session::progress(3))<<old.str();
    assert(!retry.restore(3));
    fs::current_path(root);
}
int main(int argc,char** argv){
    if(argc!=2||!fs::is_empty(fs::current_path()))return 2;
    const auto temp=fs::current_path();
    Session s;
    fs::current_path(argv[1]);
    for(int i=0;i<course_count;i++)s.routes[i].read(i);
    fs::current_path(temp);
    check_upgrade();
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
    assert(loaded.medals()==course_count&&!loaded.ghost.empty());
    const int n=s.generation;
    for(const auto& blocked:{Session::progress(n+1),std::string("kestrel-active.txt")}){
        fs::create_directory(blocked+".tmp");
        s.save();
        assert(s.session_only);
        Session recovered;recovered.load();
        assert(recovered.generation==n&&recovered.medals()==course_count);
        fs::remove(blocked+".tmp");
    }
    s.save();assert(!s.session_only);
    std::ofstream(s.file(s.active().record))<<"2 "<<s.track<<' '<<s.mounted<<' '<<s.active().record;
    s.reset();assert(s.ghost.empty()&&s.active().best>0&&s.missing);
    std::ofstream(Session::progress(s.generation))<<"truncated";
    Session fallback;fallback.load();assert(fallback.generation==n&&fallback.medals()==course_count);
    std::cout<<"Native session checks passed.\n";
}
