#pragma once
#include "../world/components/destructible_impact.h"
#include <array>
#include <tuple>

namespace car
{
    struct VehicleDamageState
    {
        using Impact = spartan::DestructibleImpact;
        enum Face { front, rear, left, right };
        float zone[4]{}, chassis = 0, engine_bay = 0, fuel_tank = 0;
        float tower[4]{}, wheel[4]{}, leak_lps = 0, fire_risk = 0;
        bool punctured[4]{};
        uint32_t impacts = 0, last_step = 0, detached = 0;
        float total_j = 0, kick = 0;
        Impact pending[4]{}, last{};
        uint32_t cooldown[4]{};
        static float sat(float x) { return std::clamp(x, 0.f, 1.f); }
        static int face(const Impact& e)
        {
            if (std::abs(e.z) > 1.75f * std::abs(e.x)) return e.z > 0 ? front : rear;
            return e.x < 0 ? left : right;
        }

        // One strongest manifold per face, independent of callback enumeration order.
        void on_impact(Impact e)
        {
            if (!(e.joules > 3500.f) || !std::isfinite(e.joules + e.x + e.y + e.z)) return;
            auto& p = pending[face(e)];
            if (std::tie(e.joules,e.x,e.y,e.z) > std::tie(p.joules,p.x,p.y,p.z)) p = e;
        }

        void step(uint32_t tick, float dt)
        {
            kick *= std::exp(-19.f * dt);
            for (int f = 0; f < 4; ++f)
            {
                Impact hit = pending[f];
                pending[f] = {};
                if (hit.joules <= 0) continue;
                // Adjacent manifolds can straddle a rail seam. Opposite faces
                // struck in the same tick represent two independent contacts.
                const bool opposite = tick == last_step && (f ^ face(last)) == 1;
                const bool seam = impacts && tick - last_step < 5 && !opposite;
                if ((tick < cooldown[f] || seam) && hit.joules <= last.joules * 1.6f)
                {
                    cooldown[f] = tick + 12;
                    continue;
                }
                cooldown[f] = tick + 12;
                ++impacts;
                last = hit;
                last_step = tick;
                total_j += hit.joules;
                const float kJ = hit.joules * 0.001f;
                const float corner=sat(std::abs(hit.x)/.85f)*sat(std::abs(hit.z)/1.7f);
                kick = std::copysign(std::min(4.f, kJ*(1.f+.18f*corner)/26.f), hit.x);
                zone[f] = sat(zone[f] + (kJ - 3.5f) / 155);
                chassis = sat(chassis + std::max(0.f, kJ - 25) / 450);
                if (zone[f] > .14f) detached |= 1u << f;
                if (f == front) engine_bay = sat(engine_bay + std::max(0.f,kJ - 15) / 160);
                if (f == rear)
                {
                    fuel_tank = sat(fuel_tank + std::max(0.f,kJ - 25) / 120);
                    if (fuel_tank >= .6f) leak_lps = .12f + .6f * (fuel_tank - .6f);
                }
                for (int i = 0; i < 4; ++i)
                {
                    float dx = hit.x - (i%2 ? .79f : -.79f);
                    float dz = hit.z - (i<2 ? 1.325f : -1.325f);
                    float local = kJ * sat(1.12f - .58f * std::sqrt(dx*dx + dz*dz));
                    tower[i] = sat(tower[i] + std::max(0.f,local - 12) / 140);
                    wheel[i] = sat(wheel[i] + std::max(0.f,local - 7) / 115);
                    if (wheel[i] >= .70f) punctured[i] = true;
                }
            }
        }
    };
}
