#pragma once
#include "vehicle_damage_state.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace car::ground
{
    inline float unit(float x) { return std::clamp(x, 0.f, 1.f); }
    inline float ramp(float x, float a, float b)
    {
        float u = unit((x-a)/(b-a));
        return u*u*(3-2*u);
    }
    enum class Surface { asphalt, wet, flooded, ice, snow, gravel, dirt, count };
    enum class Weather { clear, overcast, drizzle, storm, fog, snow, freeze, thaw, count };
    enum class Mode { drive, timed, crash };
    constexpr const char* weather_names[] = {"Clear","Overcast","Light rain","Heavy rain","Fog","Snow","Ice","Thaw"};
    constexpr const char* surface_names[] = {"Dry","Wet","Flood","Ice","Snow","Gravel","Dirt"};
    constexpr const char* mode_names[] = {"Free drive","Time challenge","Crash test"};
    struct Climate { float rain, cloud, fog, snow, ice, air, wind; };
    constexpr Climate climates[] = {
        {0,.15f,.12f,0,0,21,2}, {0,.89f,.4f,0,0,15,5}, {.32f,.92f,.75f,0,0,12,6},
        {1,1,1.65f,0,0,9,13}, {.02f,.8f,4.9f,0,0,6,1}, {0,1,2.4f,1,0,-5,7},
        {0,.52f,.5f,0,1,-11,3}, {.18f,.74f,1.3f,.12f,.1f,4,4}
    };
    struct Profile { float dry, soaked, roughness; };
    constexpr Profile profiles[] = {
        {1,.88f,.05f}, {.94f,.83f,.04f}, {.9f,.8f,.02f}, {.125f,.09f,.01f},
        {.36f,.26f,.2f}, {.65f,.54f,.78f}, {.63f,.39f,1}
    };
    static_assert(std::size(climates) == unsigned(Weather::count));
    static_assert(std::size(profiles) == unsigned(Surface::count));

    // Residual road/compound correction. The native pressure, tread and
    // water_grip speed curves still act on the resulting MF peaks.
    inline float grip_multiplier(float wetness, Surface surface_type, float tire_temperature, float tire_wear, float water_depth)
    {
        const Profile& p = profiles[int(surface_type)];
        const float film = unit(std::max(wetness, water_depth * 800));
        float thermal = 1 - .09f * ramp(15-tire_temperature,0,30) - .22f * ramp(tire_temperature,110,165);
        return std::lerp(p.dry,p.soaked,film) * thermal * (1 - .18f * unit(tire_wear)*film);
    }
    inline float aquaplane(float depth, float speed, float onset)
    {
        return ramp(depth,.003f,.006f) * ramp(std::abs(speed),.88f*onset,1.06f*onset);
    }
    struct Patch
    {
        Surface type = Surface::asphalt;
        float wet = 0, depth = 0, snow = 0, ice = 0;
        float grip(float temp, float wear) const
        {
            float base = grip_multiplier(wet,type,temp,wear,depth);
            base = std::lerp(base,std::min(base,grip_multiplier(wet,Surface::snow,temp,wear,depth)),snow);
            return std::lerp(base,std::min(base,grip_multiplier(wet,Surface::ice,temp,wear,depth)),ice);
        }
    };
    struct Conditions
    {
        Weather target = Weather::clear;
        Climate value = climates[0];
        float soaked = 0, pools = 0, day = .52f, wind = 2, wiper = 0;
        bool night = false, automatic = false;
        bool lamps() const { return value.fog > 1.15f || value.rain > .48f || day < .25f || day > .76f; }
        void step(float dt, uint32_t tick)
        {
            if (automatic && tick % 12000 == 0) target = Weather((int(target)+1)%int(Weather::count));
            const Climate& c = climates[int(target)];
            auto move = [dt](float& x, float t, float rate) { x += (t-x)*(1-std::exp(-dt*rate)); };
            move(value.rain,c.rain,.32f); move(value.cloud,c.cloud,.24f); move(value.fog,c.fog,.28f);
            move(value.snow,c.snow,.097f); move(value.ice,c.ice,.085f); move(value.air,c.air,.12f); move(value.wind,c.wind,.22f);
            float water = unit(value.rain*1.9f + (target == Weather::thaw ? value.ice+value.snow : 0));
            move(soaked,water,water > soaked ? .18f : .03f);
            move(pools,value.rain*soaked,.055f);
            move(day,night ? .94f : .52f,.27f);
            float t = tick * .005f;
            wind = value.wind * (1 + .47f*std::sin(1.41f*t) + .25f*std::sin(.33f*t));
            if (value.rain > .04f || value.snow > .1f || wiper > 0)
            {
                wiper += dt*(.55f+value.rain*1.3f);
                if (wiper >= 1) wiper = 0;
            }
        }
        Patch sample(float x, float z, float exposure=1, float engine_depth=0) const
        {
            Patch p;
            // The infield drains are behind the rails, with a damp 50 cm margin.
            // Both driving lanes stay dry in clear weather.
            const float offset = std::min(x,80.f-x);
            if (z >= 250 && z < 780 && offset >= 11.5f && offset < 17.5f)
                p.type = offset >= 12 && offset < 17 ? Surface::flooded : Surface::wet;
            else if (x < -8 || x > 88) p.type = x < 0 ? Surface::gravel : Surface::dirt;
            else if (x>8 && x<72 && z>=-50 && z<=1100) p.type = Surface::dirt;
            else if (z >= 780 && z < 1020) p.type = x > 4 && x < 40 ? Surface::snow : Surface::ice;
            if (z > 92 && z < 156 && std::abs(x) < 7.8f) exposure = 0;
            p.wet = soaked * exposure;
            p.snow = value.snow * exposure;
            p.ice = value.ice * exposure;
            const float basin = ramp(std::sin(.115f*z+.62f*x)+.25f*std::cos(.33f*x),.1f,1.f);
            p.depth = std::max(exposure>0 ? engine_depth : 0.f, p.wet*.00075f + .005f*pools*basin*exposure);
            if (p.type == Surface::wet) p.depth = std::max(.00045f,p.depth);
            if (p.type == Surface::flooded) p.depth = std::max(.006f+.004f*basin,p.depth);
            if (p.type == Surface::ice || p.type == Surface::snow) p.depth = 0;
            p.depth *= 1 - std::max(p.snow,p.ice);
            return p;
        }
    };

    // The ring starts at (0,0), tangent to +Z. Both lanes share the
    // centreline arc length used for surface sampling and timing gates.
    struct LaneGraph
    {
        static constexpr float radius=400.f, length=6.28318530718f*radius;
        struct Pose { float x, z, yaw; };
        static float wrap(float s) { return s - length*std::floor(s/length); }
        static float station(float x,float z) { return wrap(radius*std::atan2(z,radius-x)); }
        static float offset(float x,float z) { return radius-std::hypot(radius-x,z); }
        static Pose pose(float s, float lane)
        {
            const float theta=wrap(s)/radius, r=radius-lane*3.65f;
            return {radius-r*std::cos(theta),r*std::sin(theta),theta};
        }
        struct Driver { float s, lane, speed, desired; int target; float wait=0; };
        std::array<Driver,5> cars{{{165,0,12,14,0},{293,0,9,10,0},{426,1,17,22,1},{930,0,12,16,0},{1630,1,17,21,1}}};
        static float idm(float speed, float cruise, float gap, float ahead, float mu, float fog)
        {
            float brake = std::max(.7f,5*mu);
            float headway = 1.3f + .45f*fog + .55f*(1/std::max(.17f,mu)-1);
            float desired = 3 + std::max(0.f,speed*headway+speed*(speed-ahead)/(2*std::sqrt(2*brake)));
            float v = speed/std::max(1.f,cruise);
            float ratio = desired/std::max(.4f,gap);
            return std::max(-brake,2*(1-v*v*v*v-ratio*ratio));
        }
        void step(float dt, const Conditions& weather, float px, float pz, float vx, float vz, bool barrier)
        {
            auto previous = cars;
            for (size_t i=0; i<cars.size(); ++i)
            {
                Driver& d = cars[i];
                auto patch = weather.sample(d.lane*3.65f,d.s);
                float mu = patch.grip(60,0) * (1-.52f*ramp(patch.depth,.0001f,.006f));
                float gap[2]{1000,1000}, speed[2]{}, behind[2]{1000,1000};
                for (int lane=0; lane<2; ++lane)
                {
                    auto obstacle = [&](float distance, float v)
                    {
                        if (distance < -1) behind[lane] = std::min(behind[lane],-distance);
                        else if (distance-4.7f < gap[lane]) {gap[lane]=distance-4.7f; speed[lane]=v;}
                    };
                    for (size_t j=0; j<cars.size(); ++j)
                    {
                        const auto& o = previous[j];
                        if (i==j || (std::abs(o.lane-lane)>.61f && cars[j].target!=lane)) continue;
                        obstacle(wrap(o.s-d.s+length*.5f)-length*.5f,o.speed);
                    }
                    auto test = [&](float x,float z,float fx,float fz,float width)
                    {
                        Pose center=pose(d.s,float(lane));
                        float dx=x-center.x, dz=z-center.z, a=std::sin(center.yaw), b=std::cos(center.yaw);
                        if (std::abs(dx*b-dz*a)<width) obstacle(dx*a+dz*b,fx*a+fz*b);
                    };
                    test(px,pz,vx,vz,2.25f);
                    if (barrier) { const auto wall=pose(68,0); test(wall.x,wall.z,0,0,2.6f); }
                }
                int lane = d.target, other=1-lane;
                d.wait -= dt;
                if (d.wait<=0 && gap[lane]<std::max(25.f,3*d.speed) && gap[other]>gap[lane]+14 && behind[other]>35)
                {
                    d.target=other; d.wait=6;
                }
                d.lane += std::clamp(d.target-d.lane,-dt*.36f,dt*.36f);
                float cruise = d.desired*std::sqrt(mu)/(1+.12f*weather.value.fog);
                if (d.s>720 && d.s<1020) cruise=std::min(cruise,14.f*std::sqrt(mu));
                float a=2;
                for (int j=0;j<2;++j) if (j==d.target || std::abs(d.lane-j)<.58f)
                    a=std::min(a,idm(d.speed,cruise,gap[j],speed[j],mu,weather.value.fog));
                d.speed=std::max(0.f,d.speed+a*dt);
                d.s=wrap(d.s+d.speed*dt);
            }
        }
    };
    struct Tire
    {
        Patch patch;
        float grain=0, flat=0, phase=0, lift=0, toe=0, camber=0, grip=1;
    };
    struct State
    {
        Conditions weather;
        LaneGraph traffic;
        VehicleDamageState damage;
        Tire tires[4];
        Mode mode = Mode::drive;
        bool arcade=true, drifting=false;
        float slip_degrees=0, drift_blend=0;
        // Signed seconds of assistance left from a keyboard handbrake tap.
        // The key itself always releases the rear brakes immediately.
        float drift_hold=0;
        uint32_t tick=0, start=0, finish=0, gates=0, commands=0;
        enum Command : uint32_t { cycle=1, dark=2, modes=4, ignition=8, manual=16, abs=32, tc=64, esc=128, diff=256, climate=512, up=1024, down=2048, repair=4096 };
        double fuel=42;
        float coolant=78, oil=72, intake=25, exhaust=110, differential=34, synchro=0;
        float shock=0, thermal_damage=0, torque_scale=1, clutch_pedal=0, crank=0, slip_rpm=0;
        float map_x=0, map_z=0, last_z=0, vibration=0, feedback=1;
        bool key_on=true, clutch_manual=false, wall_enabled=false;
        bool powered() const { return key_on && fuel>0 && thermal_damage<1; }
        float lock_scale() const { return 1-.55f*ramp(differential,105,175); }
        float elapsed() const { return start ? ((finish ? finish : tick)-start)*.005f : 0; }
        void systems(float dt, float speed, float rpm, float load, bool running)
        {
            ++tick;
            weather.step(dt,tick);
            damage.step(tick,dt);
            float heat=running ? .08f+.92f*unit(load)*unit(rpm/5150) : 0;
            const float air=weather.value.air;
            float cooling=(.28f+.72f*ramp(coolant,76,94))*(1-.9f*damage.engine_bay);
            coolant+=dt*(heat*2.8f - (coolant-air)*(.013f+.00053f*speed)*cooling);
            oil+=dt*((coolant-oil)*.035f + heat*.86f - (oil-air)*.003f);
            intake+=dt*((air+heat*42-intake)*.16f - (intake-air)*speed*.006f);
            exhaust+=dt*((running ? 135+heat*805 : air)-exhaust)*.32f;
            differential+=dt*(.27f*heat - (differential-air)*.003f);
            float excess=std::max(ramp(coolant,108,138),ramp(oil,137,171));
            thermal_damage=unit(thermal_damage+dt*.041f*ramp(excess,.52f,1));
            torque_scale=(1-.65f*excess)*(1-.76f*damage.engine_bay)*(1-thermal_damage)*(1-.12f*ramp(intake,40,90));
            fuel=std::max(0.,fuel-dt*(damage.leak_lps+(running ? .00023f+.016f*heat*unit(load) : 0)));
            damage.fire_risk=unit(damage.leak_lps*2.5f*ramp(exhaust,180,700));
            shock*=std::exp(-dt*13);
        }
        void clock(float x,float z)
        {
            if (mode==Mode::timed && !finish && std::abs(x)<8)
            {
                float gate = 10.f + gates*245.f;
                if (last_z < gate && z >= gate && z-last_z < 1)
                {
                    if (!gates) start=tick;
                    if (++gates==5) finish=tick;
                }
            }
            last_z=z;
        }
    };
}
