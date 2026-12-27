#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace spartan::kestrel
{
    // Limit a held key to the lock needed for a point ahead on this bend.
    // Never initiate a turn, increase the driver's demand, or oppose a
    // correction. A handbrake drift bypasses the entire bend assist.
    template<class PointType>
    float bend_steering(const std::vector<PointType>& route, size_t index, float x, float z,
                        float vx, float vz, float steering)
    {
        const float speed=std::hypot(vx,vz);
        if (speed<9.f || steering==0.f) return steering;
        const size_t n=route.size();
        const auto& start=route[index];
        const auto& previous=route[(index+n-1)%n];
        const float tx=start.x-previous.x, tz=start.z-previous.z;
        const float along=vx*tx+vz*tz;
        if (along<.8f*speed*std::hypot(tx,tz)) return steering;
        const float look=std::clamp(speed*.95f,12.f,38.f);
        for(size_t j=1;j<n;++j)
        {
            const auto& p=route[(index+j)%n];
            const float dx=p.x-x,dz=p.z-z;
            const float d2=dx*dx+dz*dz;
            if (d2<look*look) continue;
            const auto& next=route[(index+j+1)%n];
            const float ux=next.x-p.x,uz=next.z-p.z;
            const float direction=std::copysign(1.f,steering);
            const float bend=direction*(tz*ux-tx*uz);
            if (bend<=.045f*std::hypot(tx,tz)*std::hypot(ux,uz) || dx*vx+dz*vz<=0.f) return steering;
            // Pure pursuit curvature times speed squared gives the lateral
            // acceleration needed. Map it back through the nonlinear rack.
            const float demand=direction*2.f*speed*(vz*dx-vx*dz)/d2;
            const float lock=std::pow(std::clamp(demand/14.f,.04f,1.f),.6f);
            return direction*std::min(std::abs(steering),lock);
        }
        return steering;
    }

    // Arcade only. Follow the circuit in the direction of travel to find
    // a safe entry speed. Analog controls keep their original pedal assist.
    template<class PointType>
    float bend_speed(const std::vector<PointType>& route, float x, float z, float vx, float vz, bool alpine,
                     bool keys=false, float soaked=0.f, float* steering=nullptr)
    {
        const size_t n=route.size();
        if (n<6) return 76.f;
        size_t near_index=0;
        float distance_sq=14.f*14.f;
        for(size_t i=0;i<n;++i)
        {
            const float dx=route[i].x-x, dz=route[i].z-z;
            const float d=dx*dx+dz*dz;
            if (d<distance_sq) { near_index=i; distance_sq=d; }
        }
        if (distance_sq>=14.f*14.f) return 76.f;
        const auto& near_point=route[near_index];
        const auto& next=route[(near_index+1)%n];
        const float dx=next.x-near_point.x, dz=next.z-near_point.z;
        if (vx*dx+vz*dz<=0.f) return 76.f; // Reverse or sideways.
        if (keys && steering)
            *steering=bend_steering(route,near_index,x,z,vx,vz,*steering);
        const float length=std::max(.01f,std::hypot(dx,dz));
        float ahead=((near_point.x-x)*dx+(near_point.z-z)*dz)/length;
        float limit_sq=76.f*76.f;
        // v² = lateral acceleration × radius + 2 × deceleration × distance.
        // Leave room for turn-in on digital controls, especially in the wet.
        const float film=std::clamp(soaked,0.f,1.f);
        const float lateral=keys ? 6.6f-1.6f*film : 9.5f;
        const float braking=keys ? 2.f*(4.8f-1.f*film) : 12.f;
        const float margin=keys ? 15.f : 6.f;
        for (size_t j=0; j<n && braking*(ahead-margin)<limit_sq; ++j)
        {
            const size_t i=(near_index+j)%n;
            const auto& a=route[(i+n-1)%n];
            const auto& b=route[i];
            const auto& c=route[(i+1)%n];
            const float ux=b.x-a.x, uz=b.z-a.z, wx=c.x-b.x, wz=c.z-b.z;
            const float step=std::hypot(wx,wz);
            const float cross=std::abs(ux*wz-uz*wx);
            if (cross>.0001f)
            {
                const float radius=std::hypot(ux,uz)*step*std::hypot(ux+wx,uz+wz)/(2.f*cross);
                const float station=alpine ? 400.f*std::atan2(b.z,400.f-b.x) : 0.f;
                // The native ice patch has only 12.5% of dry grip.
                const float grip=station>=780 && station<1020 ? 1.05f : lateral;
                limit_sq=std::min(limit_sq,grip*radius+braking*std::max(0.f,ahead-margin));
            }
            ahead+=step;
        }
        return std::sqrt(std::max(limit_sq,64.f));
    }
}
