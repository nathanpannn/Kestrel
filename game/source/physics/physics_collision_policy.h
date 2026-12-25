/*
Copyright(c) 2015-2026 Panos Karabelas
Licensed under the Spartan Engine License. See license.md in the repository root.
https://github.com/PanosK92/SpartanEngine/blob/master/license.md
Commercial use requires written permission and negotiated payment terms.
*/

#pragma once
#include <cstdint>
namespace spartan
{
    // Client-side visual debris can bounce on the road but cannot feed a render-timed impulse back into a vehicle.
    inline constexpr uint32_t physics_collision_panel_debris = 6;
    // vehicles, characters, pedestrians and ragdolls: which pairs collide and which report contacts
    void InitializePhysicsCollisionPolicy();
}
