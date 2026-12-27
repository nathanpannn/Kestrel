#pragma once
#include <iomanip>
#include "car/kestrel_bends.h"
namespace road_tests
{
    using namespace car::ground;
    struct ContactListener final : PxSimulationEventCallback
    {
        car::Simulation* watched=nullptr;
        void onContact(const PxContactPairHeader& h, const PxContactPair* p, PxU32 n) override
        {
            if (watched) watched->contact_impact(h,p,n);
        }
        void onConstraintBreak(PxConstraintInfo*,PxU32) override {}
        void onWake(PxActor**,PxU32) override {}
        void onSleep(PxActor**,PxU32) override {}
        void onTrigger(PxTriggerPair*,PxU32) override {}
        void onAdvance(const PxRigidBody* const*,const PxTransform*,const PxU32) override {}
    };
    inline PxFilterFlags filter(PxFilterObjectAttributes, PxFilterData a, PxFilterObjectAttributes, PxFilterData b,
        PxPairFlags& flags,const void*,PxU32)
    {
        if (a.word3 && a.word3==b.word3) return PxFilterFlag::eSUPPRESS;
        flags=PxPairFlag::eCONTACT_DEFAULT | PxPairFlag::eDETECT_CCD_CONTACT | PxPairFlag::eNOTIFY_TOUCH_FOUND |
            PxPairFlag::eNOTIFY_TOUCH_PERSISTS | PxPairFlag::eNOTIFY_CONTACT_POINTS | PxPairFlag::ePRE_SOLVER_VELOCITY |
            PxPairFlag::eCONTACT_EVENT_POSE | PxPairFlag::eNOTIFY_TOUCH_CCD;
        return PxFilterFlag::eDEFAULT;
    }
    void launch(car::Simulation& v,float speed)
    {
        const auto& mb=v.get_multibody_state();
        PxVec3 velocity(0,0,speed);
        v.get_body()->setLinearVelocity(velocity);
        for (int i=0;i<mb.actor_count;++i) mb.actors[i]->setLinearVelocity(velocity);
        for (int i=0;i<4;++i) v.set_wheel_angular_velocity(i,speed/.315f);
    }
    struct Crash
    {
        car::VehicleDamageState damage;
        std::vector<car::DriveStep> trace;
        double lost=0;
    };
    Crash impact(const fixture& rig,const car::car_preset& spec,ContactListener& cb,PxMaterial& material,float speed)
    {
        car::Simulation v;
        rig.initialize(v,spec);
        auto& physics=*rig.params.physics;
        const PxTransform pose(PxVec3(0,1,std::copysign(5.f,speed)));
        auto* wall=PxCreateStatic(physics,pose,PxBoxGeometry(4,1,.4f),material);
        rig.params.scene->addActor(*wall);
        cb.watched=&v;
        v.proving.mode=Mode::crash;
        v.set_manual_transmission(true); v.shift_to_neutral();
        v.capture_drive_steps=true;
        launch(v,speed);
        for (int i=0;i<380;++i) rig.step(v);
        cb.watched=nullptr;
        wall->release();
        return {v.proving.damage,std::move(v.drive_steps),42-v.proving.fuel};
    }
    int run(const fixture& rig,const car::car_preset& spec,ContactListener& cb,PxMaterial& material,const fs::path& output)
    {
        std::ofstream report(output/"damage_report.json");
        report.exceptions(std::ios::failbit | std::ios::badbit);
        report << std::setprecision(8) << "{\n  \"hz\":200,\n  \"tests\":[\n";
        int fail=0,total=0;
        auto check=[&](const char* name,bool pass,double a,double b)
        {
            if (total++) report << ",\n";
            report << "    {\"name\":\"" << name << "\",\"pass\":" << (pass?"true":"false") << ",\"measured\":[" << a << ',' << b << "]}";
            printf("%s  %s  %.7g  %.7g\n",pass?"PASS":"FAIL",name,a,b); fflush(stdout);
            if (!pass) ++fail;
        };

        auto stop=[&](Weather weather,float z,float x=0)
        {
            car::Simulation v;
            rig.initialize(v,spec);
            auto& g=v.proving;
            g.weather.target=weather;
            for (int i=1;i<=8000;++i) g.weather.step(.005f,i);
            auto p=v.get_body()->getGlobalPose();
            p.p.z=z; p.p.x=x;
            v.set_assembly_pose(p);
            v.set_manual_transmission(true); v.shift_to_neutral();
            launch(v,25);
            v.set_brake(1);
            float distance=0;
            for (int i=0;i<6000;++i)
            {
                float speed=rig.step(v);
                distance+=speed*.005f;
                if (speed<.2f) return distance;
            }
            return -1.f;
        };
        const float dry=stop(Weather::clear,0),wet=stop(Weather::storm,0);
        const float sheet=stop(Weather::clear,545,14.5f),ice=stop(Weather::clear,785);
        const float mid=stop(Weather::clear,545),early=stop(Weather::clear,300,80);
        check("clear lanes brake like dry asphalt",std::abs(mid-dry)<.2f && std::abs(early-dry)<.2f,mid,early);
        Conditions clear;
        bool lanes=true, drains=true;
        for (int z=245;z<780;z++)
        {
            for (float center : {0.f,80.f})
            {
                for(int dx=-8;dx<=8;dx++)
                {
                    const auto patch=clear.sample(center+dx,float(z));
                    lanes &= patch.type==Surface::asphalt && patch.depth==0;
                }
                if (z>=250)
                {
                    const float sign=center==0 ? 1.f : -1.f;
                    drains &= clear.sample(center+14.5f*sign,float(z)).depth>=.006f &&
                              clear.sample(center+11.75f*sign,float(z)).type==Surface::wet;
                }
            }
        }
        check("clear track and infield drains",lanes && drains,lanes,drains);
        check("90 km/h dry and storm stop m",dry>15 && dry<60 && wet>1.15f*dry,dry,wet);
        check("flood and ice stop m",sheet>dry*1.4f && ice>dry*2,sheet,ice);
        auto hydro=[&](float speed)
        {
            car::Simulation v; rig.initialize(v,spec);
            auto p=v.get_body()->getGlobalPose(); p.p.z=555; p.p.x=14.5f; v.set_assembly_pose(p);
            launch(v,speed);
            for (int j=0;j<8;++j) rig.step(v);
            return std::pair(v.proving.tires[0].lift,v.get_wheel_peak_lateral_force(0));
        };
        auto slow=hydro(18),fast=hydro(33);
        check("aquaplaning lateral peak N at 18 and 33 m/s",slow.first<.1f && fast.first>.9f && fast.second<.4f*slow.second && fast.second>0,slow.second,fast.second);
        // Test actual physics steps at 200 Hz, independent of display frame rate.
        auto key_turn=[&](float speed,float direction,bool digital)
        {
            car::Simulation v; rig.initialize(v,spec);
            launch(v,speed);
            v.set_steering(direction,false,digital);
            for(int i=0;i<20;++i) rig.step(v);
            const float tap = v.get_steering();
            for(int i=0;i<104;++i) rig.step(v);
            const float held = v.get_steering();
            v.set_steering(0,false,digital);
            for(int i=0;i<100;++i) rig.step(v);
            return std::array<float,3>{tap,held,v.get_steering()};
        };
        const auto low=key_turn(3,1,true), cruise=key_turn(22,1,true);
        const auto left=key_turn(22,-1,true), stick=key_turn(22,1,false);
        check("100 ms key tap vs unfiltered stick",cruise[0]>.05f && cruise[0]<stick[0]*.65f,cruise[0],stick[0]);
        check("parking vs high speed key travel",low[1]>.7f && cruise[1]>.33f && cruise[1]<low[1]*.60f,low[1],cruise[1]);
        check("key symmetry and return to center",std::abs(left[0]+cruise[0])<.005f && std::abs(cruise[2])<.03f && std::abs(low[2])<.03f,left[0],cruise[2]);
        check("key release from either direction",std::abs(low[2])<.03f && std::abs(left[2])<.03f,low[2],left[2]);
        struct Turn { float slip=0, heading=0, speed=0, exit=0, yaw=0; int drift_ticks=0; };
        auto turn=[&](bool arcade,float direction,float speed,bool hand,int hold=200,int tap=0,float gas=.65f)
        {
            car::Simulation v; rig.initialize(v,spec);
            v.proving.arcade=arcade;
            launch(v,speed);
            Turn out;
            for (int i=0;i<hold+320;++i)
            {
                v.set_throttle(gas);
                v.set_steering(i<hold?direction:0,false,true);
                v.set_handbrake(hand && i>=28 && i<hold && (!tap || i<28+tap) ? 1.f : 0.f);
                rig.step(v);
                const auto* body=v.get_body();
                const auto forward=body->getGlobalPose().q.getBasisVector2();
                if(i<hold)
                {
                    out.slip=std::max(out.slip,direction*v.proving.slip_degrees);
                    out.speed=body->getLinearVelocity().magnitude();
                    out.heading=direction*std::atan2(forward.x,forward.z);
                    if(v.proving.drifting)++out.drift_ticks;
                }
                out.exit=v.proving.slip_degrees;
                out.yaw=body->getAngularVelocity().y;
            }
            return out;
        };
        const auto sport=turn(false,1,22,false), easy=turn(true,1,22,false);
        const auto right=turn(true,1,22,true), drift_left=turn(true,-1,22,true);
        const auto low_drift=turn(true,1,13,true), high_drift=turn(true,1,33,true,420);
        const auto parking=turn(true,1,6,true);
        check("Arcade and simulation heading change after 1 s in radians",
            easy.heading>sport.heading*1.05f && easy.slip<8 && easy.speed>17,easy.heading,sport.heading);
        check("Drift: controlled slip to both sides, degrees",right.drift_ticks>70 && drift_left.drift_ticks>70 &&
            right.slip<36 && drift_left.slip<36 && std::abs(right.slip-drift_left.slip)<3 &&
            right.speed>15 && drift_left.speed>15,right.slip,drift_left.slip);
        check("Drift: slide at speed and ordinary handbrake while parking",
            parking.drift_ticks==0 && low_drift.drift_ticks>60 && high_drift.drift_ticks>240 &&
            low_drift.slip<38 && high_drift.slip<36,low_drift.slip,high_drift.slip);
        check("Drift: straighten after release, degrees and yaw rate",
            std::abs(right.exit)<2 && std::abs(right.yaw)<.15f &&
            std::abs(drift_left.exit)<2 && std::abs(high_drift.exit)<2,right.exit,right.yaw);
        // At 200 Hz the handbrake is down for 120 ms. Keep steering through
        // the corner, then release it and verify that the slide settles.
        const auto tap=turn(true,1,22,true,200,24,1.f);
        const auto coast=turn(true,-1,22,true,200,24,0.f);
        check("Arcade keyboard drift tap with throttle and on lift-off",
            tap.drift_ticks>70 && coast.drift_ticks>50 && tap.slip<36 && coast.slip<36 &&
            std::abs(tap.exit)<3 && std::abs(tap.yaw)<.15f &&
            std::abs(coast.exit)<3 && std::abs(coast.yaw)<.15f,tap.slip,coast.slip);
        struct Sample { float x, z; };
        std::vector<Sample> path;
        for(int i=0;i<40;++i) path.push_back({0.f,i*5.f});
        for(int i=0;i<20;++i) path.push_back({40.f*(1.f-std::cos(i*.125f)),200.f+40.f*std::sin(i*.125f)});
        float straight=spartan::kestrel::bend_speed(path,0,60,0,25,false);
        float entry=spartan::kestrel::bend_speed(path,0,200,0,25,false);
        check("Arcade 40 m bend approach and entry speed",straight>39 && entry>18 && entry<21,straight,entry);
        const float approach=spartan::kestrel::bend_speed(path,0,60,0,25,false,true);
        const float dry_entry=spartan::kestrel::bend_speed(path,0,200,0,25,false,true);
        const float wet_entry=spartan::kestrel::bend_speed(path,0,200,0,25,false,true,1.f);
        check("Keyboard braking leaves turn-in room on dry and wet bends",
            approach<straight && approach>dry_entry && dry_entry<entry &&
            std::abs(dry_entry-std::sqrt(40.f*6.6f))<.1f && std::abs(wet_entry-std::sqrt(40.f*5.f))<.1f &&
            spartan::kestrel::bend_speed(path,0,200,0,-25,false,true)==76.f,dry_entry,wet_entry);
        const auto steer_bend=[&](float input){
            return spartan::kestrel::bend_steering(path,40,0,200,0,16,input);
        };
        check("Arcade can ease a turn but cannot steer for the driver",
            steer_bend(1)>0 && steer_bend(1)<1 && steer_bend(-1)==-1 &&
            steer_bend(0)==0 && steer_bend(.25f)==.25f,steer_bend(1),steer_bend(-1));
        auto steer=[&](bool flat)
        {
            car::Simulation v; rig.initialize(v,spec);
            launch(v,20);
            v.proving.damage.punctured[0]=flat;
            for (int i=0;i<340;++i)
            {
                v.set_steering(i>95 && i<245 ? .135f : 0,true);
                rig.step(v);
            }
            return std::pair(v.get_body()->getGlobalPose().p.x,v.get_wheel_state(0).condition_grip);
        };
        auto intact=steer(false),flat=steer(true);
        check("intact vs punctured lane offset m",std::abs(intact.first-flat.first)>.09f && flat.second>0 && flat.second<.5f*intact.second,intact.first,flat.first);
        {
            car::Simulation v; rig.initialize(v,spec);
            v.set_throttle(1);
            float max_slip=0;
            for(int j=0;j<450;++j)
            {
                rig.step(v);
                if(v.get_clutch()>.3f) max_slip=std::max(max_slip,std::abs(v.proving.slip_rpm));
            }
            check("standing start slip rpm and heat J",max_slip>200 && v.get_clutch_heat_j()>100 && v.get_speed_kmh()>5,max_slip,v.get_clutch_heat_j());
        }
        {
            car::Simulation v; rig.initialize(v,spec);
            v.set_manual_transmission(true); v.shift_to_neutral();
            float best=0;
            for(int cycle=0;cycle<9;++cycle)
            {
                v.set_brake(0); rig.step(v); launch(v,30); v.set_brake(1);
                for(int i=0;i<1600;++i) if(rig.step(v)<.4f) break;
                best=std::max(best,v.get_wheel_brake_efficiency(0));
            }
            float hot=v.get_wheel_brake_efficiency(0);
            check("repeated stop brake efficiency peak and hot",best>.85f && hot<best-.12f,best,hot);
        }
        {
            State g;
            for(int j=0;j<36000;++j) g.systems(.005f,1,6500,1,true);
            check("thermal derating C and torque fraction",g.coolant>125 && g.torque_scale<.6f && g.thermal_damage>0,g.coolant,g.torque_scale);
            Conditions weather;
            weather.target=Weather::storm;
            LaneGraph graph;
            float max_delta=0,last=1;
            for(int j=1;j<=11000;++j)
            {
                weather.step(.005f,j);
                float grip=weather.sample(0,34).grip(60,0);
                max_delta=std::max(max_delta,std::abs(grip-last)); last=grip;
                const auto parked=LaneGraph::pose(210,0);
                graph.step(.005f,weather,parked.x,parked.z,0,0,false);
            }
            check("sheltered vs exposed depth m",weather.sample(0,110).depth==0 && weather.sample(0,34).depth>0 && max_delta<.005f,weather.sample(0,110).depth,weather.sample(0,34).depth);
            auto clear=LaneGraph::idm(15,20,40,13,1,0),storm=LaneGraph::idm(15,20,40,13,.55f,2);
            check("weather following acceleration m/s2",storm<clear && graph.cars[0].lane>.9f,clear,storm);
        }
        {
            car::Simulation v; rig.initialize(v,spec);
            auto& g=v.proving;
            g.commands=State::abs | State::tc | State::esc | State::diff;
            rig.step(v);
            bool off=!v.get_abs_enabled() && !v.get_tc_enabled() && !v.get_stability_level() && v.get_diff_type()==0;
            g.commands=State::abs | State::tc | State::esc | State::diff;
            rig.step(v);
            bool back=v.get_abs_enabled() && v.get_tc_enabled() && v.get_stability_level() && v.get_diff_type()==1;
            g.commands=State::diff;
            rig.step(v);
            check("assists and three differential modes",off && back && v.get_diff_type()==2,off,back);
            g.commands=State::manual;
            g.clutch_pedal=1;
            v.set_brake(1);
            for(int i=0;i<120;++i) rig.step(v);
            const bool alive=v.get_engine_running();
            g.clutch_pedal=0;
            for(int i=0;i<250;++i) rig.step(v);
            float stopped=v.get_current_engine_rpm();
            const bool stalled=!v.get_engine_running();
            g.clutch_pedal=1;
            for(int i=0;i<70;++i) rig.step(v);
            g.commands=State::ignition;
            for(int i=0;i<400;++i) rig.step(v);
            check("manual stall and restart rpm",alive && stalled && v.get_engine_running(),stopped,v.get_current_engine_rpm());
            g.commands=State::ignition;
            for(int i=0;i<440;++i) rig.step(v);
            bool shutdown=!v.get_engine_running();
            g.commands=State::ignition;
            for(int i=0;i<350;++i) rig.step(v);
            check("ignition switch off and on",shutdown && v.get_engine_running(),shutdown,v.get_engine_running());
        }
        {
            Conditions c;
            bool finite=true;
            float largest=0;
            auto last=c.sample(0,34).grip(55,.32f);
            for(int j=0;j<int(Weather::count);++j)
            {
                c.target=Weather(j);
                for (int t=1;t<=8000;++t)
                {
                    c.step(.005f,j*8000+t);
                    auto p=c.sample(0,34);
                    auto now=p.grip(55,.32f);
                    largest=std::max(largest,std::abs(now-last));
                    last=now;
                    for(int k=0;k<int(Surface::count);++k)
                    {
                        p.type=Surface(k);
                        float mu=p.grip(55,.32f);
                        finite &= mu>0 && mu<=1;
                    }
                }
            }
            check("56 surface and climate pairs plus largest step",finite && largest<.005f,56,largest);
            auto split=c.sample(3.6f,855),right=c.sample(4.4f,855);
            check("split ice and snow contact",split.type==Surface::ice && right.type==Surface::snow &&
                split.grip(55,0)<right.grip(55,0),split.grip(55,0),right.grip(55,0));
            State g;
            g.mode=Mode::timed;
            for(int j=0;j<20000;++j) {++g.tick; g.clock(0,j*.05f);}
            check("ordered gates and elapsed seconds",g.gates==5 && g.finish && std::abs(g.elapsed()-98)<.01f,g.gates,g.elapsed());
        }
        {
            car::VehicleDamageState a,b;
            a.on_impact({0,0,-2,96999,12});
            b.on_impact({0,0,-2,97001,12});
            a.step(1,.005f); b.step(1,.005f);
            check("tank rupture just below and above 97 kJ",!a.leak_lps && b.leak_lps>.119f,a.leak_lps,b.leak_lps);
            using Event=car::VehicleDamageState::Impact;
            Event l{-1,0,.1f,75000,15},r{1,0,.1f,52000,10},q{-1,0,.2f,74000,15};
            a={};b={};
            for(auto e:{l,r,q}) a.on_impact(e);
            for(auto e:{q,r,l}) b.on_impact(e);
            a.step(1,.005f); b.step(1,.005f);
            check("contact order independent side impacts J",a.total_j==127000 && b.total_j==a.total_j && a.detached==12 && b.detached==12 && a.wheel[0]==b.wheel[0],a.total_j,b.total_j);
            a={};
            a.on_impact({0,0,2,75000,15}); a.on_impact(l); a.step(1,.005f);
            for(uint32_t tick=2;tick<=20;++tick){a.on_impact(q);a.step(tick,.005f);}
            check("adjacent manifolds and continuous rail scrape count once",a.impacts==1 && a.total_j==75000,a.impacts,a.total_j);
        }
        auto front=impact(rig,spec,cb,material,23);
        auto light=impact(rig,spec,cb,material,-8);
        auto rear=impact(rig,spec,cb,material,-23);
        auto replay=impact(rig,spec,cb,material,-23);
        check("front impact engine and chassis",front.damage.engine_bay>.1f && front.damage.detached && !front.damage.leak_lps,front.damage.engine_bay,front.damage.chassis);
        check("rear tank mild and severe leak L/s",!light.damage.leak_lps && light.damage.total_j>0 && rear.damage.leak_lps>0 && rear.lost>.1f,light.damage.leak_lps,rear.damage.leak_lps);
        auto diff=car::DriveStep::first_difference(rear.trace,replay.trace);
        check("rear impact replay first divergent step and impact tick",diff==-1 && rear.damage.impacts>0,diff,rear.damage.last_step);
        replay.trace.at(99).data[1]+=.125f;
        auto control=car::DriveStep::first_difference(rear.trace,replay.trace);
        check("deliberate divergence step and expected step",control==rear.trace[99].index,control,rear.trace[99].index);
        report << "\n  ],\n  \"impacts\":[";
        int index=0;
        for (const auto* c:{&front,&light,&rear})
        {
            if(index++) report << ',';
            auto& d=c->damage;
            report << "\n    {\"speed_mps\":" << (index==1?23:index==2?-8:-23)
                << ",\"step\":" << d.last_step << ",\"joules\":" << d.total_j << ",\"front\":" << d.zone[0] << ",\"rear\":" << d.zone[1]
                << ",\"left\":" << d.zone[2] << ",\"right\":" << d.zone[3] << ",\"chassis\":" << d.chassis << ",\"engine\":" << d.engine_bay
                << ",\"tank\":" << d.fuel_tank << ",\"leak_lps\":" << d.leak_lps << ",\"fuel_lost_l\":" << c->lost
                << ",\"panel_mask\":" << d.detached << ",\"wheels\":[";
            for (int i=0;i<4;++i) report << (i?",":"") << "{\"wheel\":" << d.wheel[i] << ",\"tower\":" << d.tower[i] << ",\"punctured\":" << (d.punctured[i]?"true":"false") << '}';
            report << "]}";
        }
        report << "\n  ],\n  \"first_divergent_step\":" << diff << ",\"passed\":" << total-fail << ",\"failed\":" << fail << "\n}\n";
        return fail?1:0;
    }
}
