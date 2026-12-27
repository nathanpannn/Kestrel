// Included inside namespace car after PhysX declarations. Same entry points in
// CarPhysics and the standalone vehicle_validate fixture.
void Simulation::contact_impact(const PxContactPairHeader& header, const PxContactPair* pairs, unsigned count)
{
    if (!spec.proving_ground || !body) return;
    const int self = header.actors[0] == body ? 0 : 1;
    bool chassis_hit = header.actors[self] == body;
    if (!chassis_hit) return;
    const auto* other = header.actors[1-self]->is<PxRigidDynamic>();
    float mass = spec.mass;
    if (other && !(other->getRigidBodyFlags() & PxRigidBodyFlag::eKINEMATIC))
        mass = 1 / (1/mass + other->getInvMass());
    PxContactPairExtraDataIterator extra(header.extraDataStream,header.extraDataStreamSize);
    PxTransform pose = body->getGlobalPose();
    PxVec3 relative = body->getLinearVelocity() - (other ? other->getLinearVelocity() : PxVec3(0));
    bool measured = false;
    for (unsigned i=0;i<count;++i)
    {
        if (header.extraDataStreamSize && extra.nextItemSet())
        {
            if (extra.eventPose) pose = extra.eventPose->globalPose[self];
            if (extra.preSolverVelocity)
            {
                relative = extra.preSolverVelocity->linearVelocity[0] - extra.preSolverVelocity->linearVelocity[1];
                measured = true;
            }
        }
        PxContactPairPoint pts[32];
        unsigned n = pairs[i].extractContacts(pts,32);
        float impulse=0, closing=0;
        PxVec3 weighted(0);
        for (unsigned j=0;j<n;++j)
        {
            const float load=std::abs(pts[j].normal.dot(pts[j].impulse));
            impulse+=load;
            weighted+=pts[j].position*load;
            closing=std::max(closing,std::abs(relative.dot(pts[j].normal)));
        }
        if (impulse<1) continue;
        PxVec3 local=pose.transformInv(weighted/impulse);
        proving.damage.on_impact(spartan::DestructibleImpact::from_contact(local.x,local.y,local.z,impulse,mass,
            measured ? closing : impulse/mass));
    }
}

void Simulation::tick_proving_ground(float dt)
{
    using State = ground::State;
    auto& g = proving;
    g.map_x=scene_origin.x;
    g.map_z=scene_origin.z;
    const auto cmd = g.commands;
    g.commands=0;
    if (cmd & State::repair)
    {
        g.drift_hold=g.drift_blend=g.slip_degrees=0.f;
        g.drifting=false;
        g.damage={};
        g.thermal_damage=g.synchro=0;
        g.coolant=78; g.oil=72; g.fuel=42;
        g.key_on=true; g.crank=1;
        g.start=g.finish=g.gates=0;
        for (auto& tire:g.tires) tire={};
        reset_wheel_thermals();
        for (auto& w:wheels) w.damage=0;
    }
    if (cmd & State::cycle) g.weather.target=ground::Weather((int(g.weather.target)+1)%8);
    if (cmd & State::dark) g.weather.night=!g.weather.night;
    if (cmd & State::climate) g.weather.automatic=!g.weather.automatic;
    if (cmd & State::modes)
    {
        g.mode=ground::Mode((int(g.mode)+1)%3);
        g.gates=g.start=g.finish=0;
    }
    if (cmd & State::ignition)
    {
        g.key_on=!engine_running;
        g.crank=g.key_on ? 1.4f : 0;
    }
    if (cmd & State::manual)
    {
        g.clutch_manual=!g.clutch_manual;
        set_manual_transmission(g.clutch_manual);
    }
    if (cmd & State::up) shift_up();
    if (cmd & State::down) shift_down();
    if (cmd & State::abs) set_abs_enabled(!get_abs_enabled());
    if (cmd & State::tc) set_tc_enabled(!get_tc_enabled());
    if (cmd & State::esc) set_stability_level(get_stability_level() ? 0 : 5);
    if ((cmd & State::diff) && body->getLinearVelocity().magnitude()<.5f) set_diff_type((spec.diff_type+1)%3);

    const PxVec3 vel=body->getLinearVelocity(), pos=body->getGlobalPose().p;
    float speed=vel.magnitude();
    g.systems(dt,speed,engine_rpm,exhaust_load,engine_running);
    g.wall_enabled=g.mode==ground::Mode::crash;
    g.clock(ground::LaneGraph::offset(pos.x+g.map_x,pos.z+g.map_z),ground::LaneGraph::station(pos.x+g.map_x,pos.z+g.map_z));
    g.traffic.step(dt,g.weather,pos.x+g.map_x,pos.z+g.map_z,vel.x,vel.z,g.wall_enabled);
    ambient_temperature=g.weather.value.air;
    road_temperature=ambient_temperature + 9*(1-g.weather.value.cloud);
    air_density=101325.f/(287.05f*(ambient_temperature+273.15f));
    wind_velocity=PxVec3(g.weather.wind,0,-.21f*g.weather.wind);
    // Variable crosswind centre of pressure ahead of the mass centre.
    const auto q=body->getGlobalPose().q;
    const float slip_wind=q.rotateInv(wind_velocity-vel).x;
    safe_add_torque(body,q.rotate(PxVec3(0,.11f*air_density*spec.side_area*slip_wind*speed,0)));
    if (!g.powered()) engine_running=false;
    g.crank=engine_running ? 0 : std::max(0.f,g.crank-dt);
    starter_requested=g.powered() && g.crank>0;
    g.slip_rpm=engine_rpm-gearbox_input_angular_velocity*(60.f/PxTwoPi);
    if (capture_drive_steps && drive_steps.size()<720000)
    {
        const auto& d=g.damage;
        const auto a=body->getAngularVelocity();
        auto& row=drive_steps.emplace_back();
        row.index=g.tick;
        row.data={pos.x,pos.y,pos.z,q.x,q.y,q.z,q.w,vel.x,vel.y,vel.z,a.x,a.y,a.z,
            engine_rpm,clutch,g.slip_rpm,g.coolant,g.oil,float(g.fuel),g.synchro,
            d.zone[0],d.zone[1],d.zone[2],d.zone[3],d.chassis,d.engine_bay,d.fuel_tank,d.leak_lps,d.total_j,
            d.wheel[0],d.wheel[1],d.wheel[2],d.wheel[3],float(d.detached),float(d.impacts),
            wheels[0].angular_velocity,wheels[1].angular_velocity,wheels[2].angular_velocity,wheels[3].angular_velocity,
            input_target.throttle,input_target.brake,input_target.steering,float(cmd),float(g.weather.target)};
    }
    g.vibration=0;
    g.feedback=0;
    for (int i=0;i<4;++i)
    {
        auto& w=wheels[i];
        auto& t=g.tires[i];
        if (g.damage.punctured[i]) w.damage=std::min(1.f,w.damage+dt*3);
        const float side=(i%2 ? 1.f : -1.f);
        float load=std::clamp(w.tire_load/spec.load_reference-1.f,-1.f,2.f);
        float twist=std::clamp((longitudinal_accel*(i<2 ? -1.f : 1.f)+side*lateral_accel)/10,-2.f,2.f);
        t.camber=-.009f*load-.004f*twist-.125f*g.damage.tower[i];
        t.toe=side*(.002f*load+.003f*twist+.12f*g.damage.tower[i]);
        if (w.grounded && speed>3)
        {
            float abrasion=ground::unit(w.slip_power/35000);
            t.grain=ground::unit(t.grain+dt*(abrasion*ground::unit((55-w.thermal.core)/30)*.09f-.002f));
            if (input.brake>.7f && std::abs(w.angular_velocity)<2 && speed>9)
            {
                if (t.flat<=0) t.phase=w.tread_phase;
                t.flat=ground::unit(t.flat+dt*.9f);
            }
        }
        if (i<2)
        {
            float roughness=ground::profiles[int(t.patch.type)].roughness+.4f*w.damage;
            g.vibration+=ground::unit(speed/12)*(.32f*roughness*std::sin(w.tread_phase*3.1f)+.23f*t.flat*std::cos(w.tread_phase-t.phase));
            g.feedback+=.5f*t.grip*(1-.8f*t.lift)*std::clamp(1.f-1.6f*std::abs(w.slip_angle),.26f,1.f);
        }
    }
}
