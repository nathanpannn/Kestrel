#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace spartan::kestrel
{
    // Arcade only. Follow the circuit in the direction of travel to find
    // a safe entry speed. This aid only moves the pedals, never the wheel.
    template<class PointType>
    float bend_speed(const std::vector<PointType>& route, float x, float z, float vx, float vz, bool alpine)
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
        const float length=std::max(.01f,std::hypot(dx,dz));
        float ahead=((near_point.x-x)*dx+(near_point.z-z)*dz)/length;
        float limit_sq=76.f*76.f;
        // For each bend, v^2 = a_lateral * radius. Add the speed we can
        // shed on approach at 6 m/s^2, including a 6 m turn-in margin.
        for (size_t j=0; j<n && 12.f*(ahead-6.f)<limit_sq; ++j)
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
                const float lateral=station>=780 && station<1020 ? 1.05f : 9.5f;
                limit_sq=std::min(limit_sq,lateral*radius+12.f*std::max(0.f,ahead-6.f));
            }
            ahead+=step;
        }
        return std::sqrt(std::max(limit_sq,64.f));
    }
}
