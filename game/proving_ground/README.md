# Kestrel proving ground

This is a Windows x64 driving lab inside [SpartanEngine at 080ede9](https://github.com/PanosK92/SpartanEngine/tree/080ede9a937cc82d948b6eb2e5f0cdefee6116ca). All paths and commands below start at the SpartanEngine repository root. The original Kestrel is a fictional 1,360 kg coupe with a six-speed transmission, reverse, neutral and a 42 L tank. The car, world, materials and geometry use local assets. No downloaded vehicle or audio pack is needed to drive.

## Drive

Double-click **Drive Kestrel** on the Windows desktop if the shortcut is installed, open **Drive Kestrel.cmd** from File Explorer or run the following in PowerShell.

```powershell
.\spartan_d3d12_development.exe --world worlds/kestrel.world --proving-ground -game --no-steam
```

Allow the first DirectX 12 shader build to finish. The garage shows the selected car in 3D. Click the arrows or press A / D to change cars. Click a circuit or use W / S to select it. Arrow keys work as well. Click **Start Drive** or press Enter. F2 ends the current drive and returns to the garage.

| Car | Body | Mass | Peak torque |
| --- | --- | ---: | ---: |
| Kestrel | Sport coupe | 1,360 kg | 310 Nm |
| Meridian GT | Shooting brake | 1,510 kg | 390 Nm |
| Vela R | Open speedster | 1,210 kg | 360 Nm |

The cars share a platform and wheelbase. Each has its own body mesh, torque curve, suspension tuning, gearing, drag and tire grip. Once you start, follow the road ahead. The upper left display shows the selected weather, front left contact patch and fuel. Open F3 for water depth, brake temperature, driver assists and mechanical details. For example, Dry identifies the base asphalt section. Rain can still soak it. The lower right instrument shows gear, speed and engine speed.

| Input | Action |
| --- | --- |
| WASD or arrow keys | W / Up accelerates, S / Down brakes and A / D or Left / Right steers. For reverse in automatic, stop, release the brake, then hold S or Down again. |
| Space | Handbrake |
| Wheel and pedals | Spartan's direct steering rack, accelerator, brake and force feedback. Keyboard steering temporarily overrides the wheel. |
| F2 | End this drive and return to the garage |
| G | Cycle Free drive, Time challenge and Crash test on Alpine Ring |
| R | Return to the grid, repair, refuel and reset the timer. Keep the mode and weather. |
| Y / U | Select the next weather target / toggle the one-minute automatic cycle |
| T / L | Change the day or night target / cycle lamps. Low visibility forces at least low beam. |
| I | Stop the engine or crank the starter |
| M / Left Shift | Toggle manual transmission / hold to disengage the clutch. Hold Shift before selecting manual at rest. |
| Page Up / Page Down | Shift up or down in manual. Wheel paddles also work. Select neutral between first and reverse. |
| X | Cycle LSD, open and locked below 0.5 m/s |
| B / J / K | Toggle ABS, traction control and stability control independently |
| V / C | Cycle chase, hood, cockpit and wheel cameras / recenter view |
| E / F3 / F4 | Exit or enter the car / show telemetry / start or stop a Drive Replay recording |
| F5 | Switch between Performance and Quality. The upper right shows the active preset and FPS. |
| Q | In the garage, cycle the five studio views. In chase view, switch between the close and elevated cameras. |
| L | Show the material samples in the garage. During a drive, operate the lights. |
| Z | Switch between stable and dynamic camera motion. |
| F6 | Hide or show the compact HUD or garage controls. Close F3 first. |
| F7 | Start or pause a slow orbit in chase view while parked. C recentres, or accelerate to drive. |

Keyboard steering updates at 200 Hz. Arcade helps with corner entry by easing the throttle and braking before bends. Simulation leaves entry speed to the driver. To slide, turn at speed and briefly hold Space, then release the handbrake and unwind the steering. Use F8 to watch tyre slip and lateral acceleration. The direct wheel retains its own steering path. Press Tab in the garage to change assists, paint, wheels and event for the selected car and track.

## Alpine track and coupe

The starting camera swings behind the coupe as you accelerate. The active rear wing rises between 70 and 138 km/h, then tilts further under braking. The brake lamps respond to pedal travel. The steering wheel and dashboard needles follow the simulation and the turbines advance with simulation time. Press T to watch the sun set, or press Y three times from clear skies for heavy rain.

Performance is the startup preset. The game keeps the display resolution and renders the scene at 67% of Spartan's base render dimensions, subject to the upscaler's minimum. It keeps ray-traced sun shadows and reflections, runs those and ambient occlusion at half resolution, and disables ray-traced indirect light and local shadows. Quality restores the original base render size, automatic half-resolution selection, ray-traced indirect light and local shadows. Both use the existing temporal upscaler.

The world selects ACES filmic tone mapping, emissive bloom, screen-space ambient occlusion and subsurface scattering. Ray-traced sun shadows use Spartan's solar disc sampling and denoising. The atmospheric volume scatters light through the mist. The car's clear coat uses grazing Fresnel reflections from the sky and track lighting. The canopy and gantries have their own light fixtures.

`source/car/kestrel_materials.inl` generates tileable noise at load time and derives the normal, roughness and cavity maps from a common height field. The coupe, tires and selected trackside materials use these maps. The vegetation has a green-weighted subsurface profile.

The lake and drainage areas sit behind the guardrails. The water traces a planar mirror ray in the existing DirectX ray-tracing pass. Damp banks keep a rougher reflection. Moving caustics approximate the concentration of refracted sunlight under a shallow ripple field. The caustic pattern fades at distance. Dirt, snow and gravel particles come from each tire's contact patch. Paved surfaces no longer emit gravel dust. A wet film leaves droplets, and deeper water adds a short lateral splash.

The original parametric models live in `proving_ground/art`. The generator writes indexed meshes with local pivots and material data to `resources/kestrel/meshes`. Spartan uploads them on world load. The guardrail meshes and PhysX collision boxes use the same dimensions and bend points from `art/circuit.mjs`. Overlapping collision boxes close every joint around each track.

The plant generator in `proving_ground/art/plants.mjs` builds branched trees and places overlapping clusters of cutout leaves. `art/atlas.mjs` generates four texture regions for cherry blossoms, broad leaves, palm fronds and grass from a fixed seed. Windows builds its own mip levels from the 1024 by 1024 base. The web and Android editions use the prefiltered levels and retain the plant texture coordinates in their compressed meshes.

## Circuits

Each circuit has a timed lap beginning at the start line. Pass the checkpoints in order and cross the line again to see the previous lap and session best for that car and track. R cancels the current lap. Best times last until the game closes.

- **Alpine Ring** runs clockwise around a lake for 2.51 km. It includes traffic, a split-grip section and a five-gate sprint. The full lap timer runs in Free drive.
- **Red Mesa** is a 1.80 km desert circuit with sweeping bends between sandstone formations.
- **Port Azure** is a 1.71 km harbour circuit with illuminated barriers beside the water.
- **Corsa Verde** combines a long parkland straight with a chicane and fast curves over 3.32 km.
- **Sakura GP** links S-bends through cherry groves over 3.70 km.
- **Marina Lights** follows a waterfront street course with sharp corners and long straights over 4.04 km at night.

The five courses outside Alpine Ring run as solo time trials.

### Alpine Ring

The centreline is a circle with a 400 m radius, centred at X = 400 m and Z = 0. The car starts at the origin pointing along +Z. Road conditions and timing gates use distance along the circle from the grid.

| Distance along the lap | Base condition |
| --- | --- |
| Before 250 m | Asphalt. A canopy provides shelter between 92 and 156 m. |
| 250 to 780 m | Dry asphalt with water beyond the rails. |
| 780 to 1,020 m | Ice with a snow strip starting 4 m to the right of centre. |
| After 1,020 m | Asphalt back to the start line. |

**Free drive** starts with five traffic vehicles. Rain can wet the asphalt. **Time challenge** measures five forward crossings at 10, 255, 500, 745 and 990 m within 8 m of the centreline. Time starts on the first crossing and freezes at the last. **Crash test** raises a barrier 68 m along the starting lane. Select the mode at rest and press R before each run.

## Build

Target Windows 10/11 x64, an AVX2-capable CPU, a DirectX 12 GPU, current graphics drivers, MSVC with Desktop development with C++ and Windows SDK, and PowerShell 7. Node.js is required for the first mesh bake from source. The MCP tools also use npm. The local build used VS 2022 Build Tools 17.10 and the engine's development configuration.

```powershell
pwsh -File proving_ground/build.ps1
npm ci --prefix tools/mcp/spartan_engine --ignore-scripts --no-audit --no-fund
```

The wrapper calls the supplied project generator, Premake and MSBuild. Its first run can fetch the engine's prebuilt dependencies. Use `-Offline` after setup. The build wrapper bakes any missing mesh set. After editing the model scripts run `node proving_ground/build_world.mjs` to replace the generated worlds, route files, materials and eleven mesh files. The same command generates the foliage texture in `resources/kestrel/meshes/foliage.rgba`.

## Validation

Run the MCP suite or the equivalent native test below. Both compile the engine's production vehicle sources and use its bundled PhysX libraries. Neither requires the editor or a graphics device.

```powershell
node tools/mcp/spartan_engine/run_crash_tests.mjs
```

The local stdio client calls `vehicle_crash_test` on the existing Spartan MCP server. Each call builds under a unique `build/impact-*` directory. The result includes the JSON path, test measurements, zone and wheel damage, leak rates and the first divergent step. A failing test returns a nonzero exit status. [The recorded report](damage_report.json) is one run from this checkout.

```powershell
pwsh -File tools/car_validation/build.ps1 -OutputDirectory build/roadtest
.\build\roadtest\car_validation.exe resources/kestrel/cars build/roadtest 200 20 kestrel --proving
```

The brake fixture launches at 25 m/s, applies full braking in neutral and integrates speed until it falls below 0.2 m/s. The storm soaks for 40 seconds first. The separate fixture places the flood trial in the channel at X = 14.5 and Z = 545 m. The ice trial starts at Z = 785 m. Both driving lanes are checked for dry grip and zero standing water. These are vehicle trajectories, so drift can carry a tire into a neighbouring section. The fade test relaunches to 30 m/s nine times without a cooling lap. The thermal stress test holds high load and low airflow at the subsystem boundary. Its terminal temperature is a stress-test result. The headless plane uses the authored cover and basin functions. The desktop also samples Spartan's static shelter grid and rendered puddle field.

A separate hidden DirectX test requires the desktop executable and GPU. It starts its own engine on a free loopback port, checks the occupied car, sends keyboard and throttle commands, reads damage, saves and reopens a drive, resets, selects heavy rain and captures the chase and cabin views. It quits only its own process. For a scene check alone append `--scene-only`. Use `--keyboard` to check both keyboard layouts and key release. Append `--beauty` to capture the clear track, night and storm lighting. Add `--gallery --hd` for additional cameras and 1920 × 1080 capture. Use `--wheel` to inspect the wheel arch at rest. Use `--course` for a timed five-gate drive. Add `--rolling` for motion captures on the dry approach and both former water sections. Use `--keyboard --course --rolling` to test both layouts, reset at the grid and drive the course.

```powershell
node tools/mcp/spartan_engine/smoke_kestrel.mjs
node tools/mcp/spartan_engine/smoke_kestrel.mjs --course --native
node tools/mcp/spartan_engine/smoke_kestrel.mjs --course --native --turn
node tools/mcp/spartan_engine/smoke_kestrel.mjs --course --native --keyboard --loop
node tools/mcp/spartan_engine/smoke_kestrel.mjs --garage --tour --hd
node tools/mcp/spartan_engine/smoke_kestrel.mjs --rails --native
node proving_ground/check_track.mjs
node tools/mcp/spartan_engine/benchmark_kestrel.mjs 2560x1600 --drive
```

The second invocation selects the timed challenge, starts from a simulated Up arrow press and supplies steering and pedals with `vehicle_set_input`. It follows the outer lane of the ring, samples surface names, grip and water depth, checks for collisions and captures the finish. The car drives continuously between sections. With `--turn`, the car continues past the finish into the outside barrier. The `--rails` test drives into each side from a repaired grid start and checks the preset switch. The track checker reads the generated world and verifies that each barrier overlaps exactly two neighbours in one of two closed loops.

The loop check hands control back to simulated keys after the fifth gate, then steers with A and D past the halfway point of the circle. The garage tour switches through all three cars and all six tracks, drives off the line, and returns with F2. Other headless tests bypass the garage.

The benchmark divides rendered frame counts by elapsed wall time. It starts after shader warm-up and samples seven one-second intervals during acceleration with `--drive`. Omit that flag for a three-second grid measurement. Use `--quality` for the original graphics configuration. To measure the first kilometre, run the course test without `--rolling` so screenshot capture time is excluded. Close the interactive game before measuring.

## Engine integration map

| Subsystem | Source and runtime path |
| --- | --- |
| Boot and opt-in | `source/editor/editor.cpp` starts Play after `WorldLoaded` for `--proving-ground`. `source/car/car_presets.cpp` reads the new `proving_ground` chassis flag from [kestrel.car](../resources/kestrel/cars/kestrel/kestrel.car). The world uses the existing car prefab. The opt-in spawn builds a primitive body and wheels in `proving_ground_view.inl` and retains the native multibody and preset hull. |
| Fixed step | `source/physics/physics_world.cpp` sets 200 Hz. `CarPhysics` in `source/car/car_physics.cpp` uses the existing `PhysicsWorld::RegisterStepCallback` for `TickAllVehiclesSubstep`. `Simulation::tick` in `car_simulation.cpp` consumes commands in `tick_proving_ground` from `proving_ground_step.inl` before force integration. Car input samples the device, queues edges and requests a spawn reset via Spartan. The HUD and view code read the resulting state. |
| Tires and suspension | The MF 5.2 reference maps to Spartan’s existing combined-slip Magic Formula implementation. `tire_model_type="0"` selects `tire_model::pacejka` and `evaluate_magic_formula` in `source/car/car_pacejka.h`. `update_suspension` samples per-wheel world contacts. `update_tire_condition` and `apply_tire_forces` retain native tread, pressure, wear, load, combined slip and `water_grip`. Toe, camber, flat spots and tower displacement affect effective radius, slip and force peaks. |
| Braking, steering, air | `car_simulation.cpp` retains the assist actuators, brake heat and disc efficiency, `apply_service_brakes` and `apply_aero_and_resistance`. Front lift reduces steering authority. Damaged corners lose brake torque. Tower imbalance offsets the rack. The step adds a gust-dependent yaw moment to Spartan's drag, lift and side force. |
| Powertrain | `integrate_powertrain` and `solve_shaft` resolve crankshaft and gearbox speed, clutch capacity, heat and torque. Manual input controls engagement. Mismatch at engagement excites the shaft and wears synchronizers. Wear lengthens the next shift. LSD capacity follows axle torque and fades with temperature. `ground::State::systems` updates coolant, intake, oil, exhaust, fuel, thermal damage and torque limits. Native idle, rev cut and stall remain active. |
| Contact and fracture | `RegisterVehicleContacts` extends the engine's existing `PhysicsWorld::SetContactObserver`. `Simulation::contact_impact` receives chassis manifolds from PhysX. The shared event and scoring function live in `source/world/components/destructible_impact.h`. `source/car/vehicle_damage_state.h` holds the mechanical state by value on the simulation. `Destructible::Fracture` in `destructible.cpp` calls `mesh_fracture::Fracture`, Spartan's actual Voronoi entry point. Four sacrificial panels have seeds 1931–1934 and 14 cells each. The permanent rigid body stays intact. |
| Rain and surface rendering | `source/world/environment/weather.cpp` exposes `Weather::GetExposure`, `SetWetness` and `GetWaterDepth`. The factored `SampleWaterDepth` accepts fixed-step rain, wetness and pool levels. `source/car/proving_ground_view.inl` mirrors them to the world and calls `Light::SetRain`, `SetCloudCoverage`, `SetTimeOfDay`, `World::SetWind` and the mist-density console variable. `CarRain` uses the body and wiper bindings in the preset. `CarSurfaceEffects` retains native contact marks and spray. |
| Traffic | `source/navigation/navigation_mesh.cpp` wraps `dtCrowd` for navigation agents. The directed circuit in `source/car/proving_ground.h` uses two lanes with aligned distance coordinates, IDM following, a gap check, a lane-change cooldown, corner speed caps and weather-dependent headway. `Physics::DriveKinematic` sends targets for the five cars and barrier to PhysX from the step. Cars respond to other traffic, the player and the raised wall. No arbitrary obstacle planner is included. |
| Sound and controls | `source/car/car.cpp` passes RPM, load adjusted for exhaust heat, gear, shift and shock to the existing engine synth. Tire intensity reads slip power, slip ratio, compound temperature and surface. `weather.cpp` drives `rain_sound_synthesis.h` with rain and road spray derived from wheel films, material and speed. The wheel receives `Simulation::get_handwheel_torque` scaled by front slip, grip and lift, plus tread vibration and the impact impulse through `Input::SetSteeringWheelFeedback`. |
| MCP | `source/mcp/mcp_commands_car.cpp` provides `vehicle_set_input`, `vehicle_dyno`, `vehicle_list` and `vehicle_telemetry`. Telemetry now includes a `proving_ground` object. Wheel mask bits are FL, FR, RL, RR. Panel mask bits are front, rear, left, right. `mcp_commands.cpp` restricts `world_set_environment` to edit mode, so live weather uses the same engine setters. `mcp_commands_diagnostics.cpp` supplies `profiler_snapshot`. The smoke script uses the native loopback bridge. |
| Headless tools | `tools/mcp/spartan_engine/server.mjs` keeps `vehicle_validate` and its stock benchmark contract. The new sibling tool `vehicle_crash_test` in `proving_ground.mjs` selects `--proving` in the same `tools/car_validation/car_validation.cpp` executable. `proving_ground_tests.h` uses the native fixture, assembly, contact callback and 5 ms scene simulation. |

### Calibration and limitations

The two lookup tables in [proving_ground.h](../source/car/proving_ground.h) combine eight weather targets with seven physical surface profiles. Mixed surfaces are separate wheel samples. Weather cycles through clear, overcast, light rain, heavy rain, fog, snow, ice and thaw. Exponential response times differ for precipitation, air temperature, snow, ice, pooled water and drying. A target change takes seconds to affect the film. Entering the marked ice section can change the contact immediately.

`car::ground::grip_multiplier(wetness, surface_type, tire_temperature, tire_wear, water_depth)` takes normalized wetness and wear, degrees Celsius and metres. It scales the existing force model. Snow and ice coverage blend into local grip. Added aquaplaning lift ramps from 3 to 6 mm of water and from 88 to 106 percent of the pressure- and wear-adjusted onset speed. The reference onset is 26 m/s. Maximum additional lateral loss is 82 percent. A puncture progressively reduces condition grip and effective radius. The tire retains residual support.

Spartan's original `Destructible` damage threshold is a fracture score polled by the component. It exposes no fixed-step joule event. This extension shares its score and derives a mechanical event at the underlying contact observer to avoid waiting for a render frame. Work is estimated as 0.5 × effective mass × speed². Speed is bounded by normal impulse divided by effective mass and the measured pre-solver closing speed when available. The strongest contact per face over 3.5 kJ wins each step. A 12-step cooldown rejects repeated manifold reports. Panel detachment starts above 14 percent damage. A single centred rear hit reaches the leak threshold at approximately 97 kJ. Leaks drain fuel and raise a scalar heat-dependent fire risk. There is no fire simulation.

Lights switch on during low visibility. No IES beam profile was bundled with this checkout. An optional local `proving_ground/headlamp.ies` is loaded by the player spots when present. Snow uses coverage, surface colour on the fixed snow strip, reduced visibility, grip and wipers. Traffic is kinematic and the environment uses placeholder geometry. This checkout uses B/C/D/E curves and combined-slip weighting. The preset has no independently fitted MF 5.2 tire data. The calibration is illustrative. Distances and thresholds describe this model and are unsuitable for road-safety predictions.

### Drive Replay and repeatability

Spartan's `sequencer_drive` records poses and effects. The smoke test runs record, stop, save, load, review and live. In `source/editor/widgets/sequencer_drive.cpp` and `drive_take.h`, instrumented recordings also retain the panel mask and the 200 Hz `car::DriveStep` channel. Existing SP_DRIVE_1 files remain readable. SP_DRIVE_2 stores the physics samples under the corresponding frames. Review restores the poses, panel visibility, audio and effects. It does not re-integrate the vehicle from those poses.

```powershell
node proving_ground/compare_takes.mjs recordings/drives/baseline.take recordings/drives/repeat.take
```

Use two instrumented files covering the same simulation ticks. The comparator checks the world, model, contiguous tick indices and 44 recorded floats including the rigid body, wheels, control requests and damage. It returns the first unequal tick and field, or -1 if equal. Different start ticks are reported immediately. Manual wall-clock runs usually start at different ticks.

The desktop smoke run also verifies that an actual instrumented take can be saved, read and reviewed. The [desktop measurements](desktop_run.json) include a separate timed run that reached all five gates in 51.315 seconds. That drive started with an injected Up arrow and continued under MCP pedal and steering control.

The separate regression re-creates the same rear impact in the same CPU PhysX fixture twice, advances each for 380 simulation steps and compares the recorded state at every step. It also perturbs one sample to test detection. This verifies repeatability of the recorded channels within the tested build and input conditions. It does not establish bitwise determinism across machines, arbitrary input timing or rendered particle and fragment motion. Detached vehicle fragments use a dedicated collision tag and are excluded from tire queries and vehicle response so visual creation timing cannot push the player.

### Build notes

`tools/premake.lua` quotes library paths containing spaces. `terrain_system.cpp` has a constant-expression compatibility fix. On the installed x64 MSVC 19.40 compiler, `source/core/msvc_1440_compat.cpp` supplies scalar implementations of six missing STL entry points used by the bundled libraries. The signatures were checked against [Microsoft STL vector algorithms](https://raw.githubusercontent.com/microsoft/STL/main/stl/src/vector_algorithms.cpp). The same compiler needed an explicit Z calculation in `source/world/components/render.cpp` for static bounds. Without it the front gate at Z = 10 failed the camera frustum test while its shadow remained visible. Both compiler-specific workarounds are guarded by the toolset version.

A diagnostic run that disabled mesh shaders at runtime on this GPU triggered a DirectX device reset. The shipped launcher and tests leave the default mesh shader path enabled. The subsequent DirectX runs completed with that default.

The project stays under the upstream [Spartan Engine license](../license.md). See that file before redistributing a build.
