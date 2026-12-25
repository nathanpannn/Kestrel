#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace spartan
{
    // Shared impact event for Destructible and the fixed-step vehicle observer.
    // Keep the legacy fracture score separate from mechanical energy in joules.
    struct DestructibleImpact
    {
        float x = 0, y = 0, z = 0; // actor-local metres
        float joules = 0, speed = 0;
        static float score(float normal_speed, float mass)
        {
            return normal_speed < 2.2f ? 0 : normal_speed * normal_speed * sqrtf(mass) * 0.035f;
        }
        static DestructibleImpact from_contact(float x, float y, float z, float impulse, float mass, float closing_speed)
        {
            // Bound the estimate by both closing work and the momentum actually lost.
            // Do not turn a resting contact or a scrape into a frontal hit.
            float dv = std::abs(impulse) / std::max(1.f, mass);
            float speed = std::min(dv, std::abs(closing_speed));
            return {x, y, z, score(speed, mass) > 0 ? 0.5f * mass * speed * speed : 0, speed};
        }
    };
}
