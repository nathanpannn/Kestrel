# Kestrel Motorsport

Drive four original cars across nine circuits. Brake into each corner in Simulation, try assisted cornering in Arcade or chase nine Cup wins with a favourite car.

**[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.10.0/Kestrel-v1.10.0-Android.apk)** · **[Play in a browser](https://nathanpannn.github.io/Kestrel/)** · **[Download for Windows](https://github.com/nathanpannn/Kestrel/releases/download/v1.10.0/Kestrel-v1.10.0-Windows-x64.zip)**

![Kestrel garage with the orange coupe and circuit selector](screenshots/v150/garage.jpg)

## Inside v1.10.0

**Easier corners and drifts in Arcade.** Use **Setup → Handling → Arcade** for progressive digital steering, approach braking and a short drift assist. Turn into a bend above 40 km/h and tap **Space** or **Drift**. Keep steering briefly to carry the slide. Straighten up, countersteer or brake to end the assist. Simulation remains the default for new players.

**Graphics and weather.** In the Windows garage press **G** and change **Distant detail** from **Fixed** to **Adaptive** to try the optional GPU budget. It can reduce distant shadow and reflection work after sustained GPU pressure. It keeps your scene scale, then restores detail slowly. The menu shows the last measured GPU window and the path from input through reconstruction to output. Fixed is the default.

On web and Android, choose **GPU Budget** from Graphics for fixed-scale play with adjustable shadow and water detail. Browsers without GPU timers keep fixed settings. Auto and Battery Saver remain available. Watch the wet road dry in stages at Port Azure and look for moving crowns at Sakura GP and Ember Pass.

All nine courses use the same surface definitions for the Windows and web asset builds. [See the driving checks, screenshots and performance limits](screenshots/v1100/README.md). [Windows rendering experiments](screenshots/v1100/render-path.md) remain separate from standard settings.

**Cup is a solo championship.** The garage and finish board show all four cars on the selected circuit. Each target is 20% quicker than in v1.8.0, including Swift’s allowance. Equal the target to win. A valid miss still counts as a best. Earlier medals and unlocks stay saved. The current count uses the new times.

**Time Trial** keeps the previous benchmarks and its own personal bests. On Windows, Alpine Ring is a timed sprint through five gates. The other eight circuits and all browser and Android Time Trials use laps.

**New drivers start in Simulation.** Existing handling choices carry over. Your car, assists and transmission travel with you between circuits. Paint and wheels belong to each car. A shallow brush scrubs speed. Hit a rail at a steeper angle and expect to steer through the recovery.

Look for layered rock at Red Mesa, uneven blossom cover at Sakura GP and shorter foam crests at Cape Sol. Windows adds shallow lakebed variation and local rain detail on the harbour. [Earlier v1.9.0 measurements](screenshots/v190/README.md) describe that build only.

**On Windows**, press **G** in the garage. The **60 FPS setup** is a starting point for slower systems. **Render base** follows the window up to 1080p by default. Select Native, 1440p, 900p or 720p to change it. A base smaller than the output adds a final scaling step. Try 50% input at a native 4K base for a requested 1920 × 1080 source. The readout shows output, render base and the actual input to reconstruction, which can differ from the requested percentage. Choose **Rain on lens → Reduced** to clear the view without changing grip, spray or scoring. Compatible v1.6.0 through v1.9.1 replays still work.

**On the web and Android**, try the optional rain at Port Azure. It changes the view only. Battery Saver targets 30 FPS and pauses the rain effect. Auto adjusts detail to pursue 60 FPS. [See the measurements and hardware limits](screenshots/v180/README.md).

## Returning drivers

**Cup now keeps its own reference lap.** Your time, sector splits and ghost belong to the same event, car, circuit, handling, assists and conditions. Your overall best and earlier medals remain visible. If an old Cup time has no matching ghost, your next valid Cup lap creates a usable reference.

**Find the sector that cost you time.** Compare all three sectors with the same prior lap. On Windows, press **Tab** at the Sakura GP or Old Quay Cup result to practise the highlighted sector. You get a rolling approach at 60 km/h. **R** retries and **Backspace** returns to the Cup. On web and Android, select a sector and tap **Practise** on any course. Practice leaves scores and medals alone.

**Two optional goals follow the first win.** For Precision, avoid barrier contact and cross both marked exits near the centre of the road. Pace uses a tougher target based on the car and handling. Earn both for Violet paint. In Setup, try your best ghost, a rival following the same line 2% faster or no rival at all.

**Windows graphics.** Open **G** in the garage for graphics options. **F5** during a drive cycles Performance (67% internal resolution), Balanced (75% on Port Azure and Marina Lights, 83% elsewhere) and Quality (100%). New profiles start with an 80 FPS cap to leave GPU headroom. Existing frame caps are retained. Balanced uses half-resolution rays and ambient occlusion, with ray-traced local shadows and global illumination off. Display changes revert after 15 seconds without confirmation. See the [measurements and remaining checks](screenshots/v160/README.md) and [matched scenery views](screenshots/v160/art/README.md).

**Windows replays.** Press **P** at the finish or in the garage to watch your latest valid lap for the selected car and course. **Enter** pins it and **O** opens the pinned clip in the garage. Use **J / K** for sector gates, **H** for half speed, **Space** to pause, **V** for the camera, **R** to replay and **Backspace** to drive. Replay files are checked for compatible versions and circuit revisions. If a clip cannot be opened, **U** twice discards just that clip.

**Experimental on Windows.** Select Port Azure and press **B** in the garage for three laps through dry, wet and drying conditions. The clock scores the whole run, with a separate bonus for avoiding contact. **R** restarts all three laps. This event does not change Cup or regular lap records.

### Cape Sol and Ember Pass

The Cup includes nine circuits. **Cape Sol** starts beside a lighthouse and opens into a fast right turn. **Ember Pass** sends you through a red timber bridge into a tight left. Choose either circuit in the last two slots of the garage.

| Circuit | Kestrel, Meridian GT and Vela R | Swift 1.6 |
| --- | ---: | ---: |
| Alpine Ring | 0:56.00 | 1:00.80 |
| Red Mesa | 1:05.60 | 1:11.20 |
| Port Azure | 1:07.20 | 1:12.80 |
| Corsa Verde | 1:40.00 | 1:48.00 |
| Sakura GP | 2:04.00 | 2:14.40 |
| Marina Lights | 2:16.00 | 2:27.20 |
| Old Quay | 1:28.00 | 1:35.20 |
| Cape Sol | 1:44.00 | 1:52.80 |
| Ember Pass | 1:56.00 | 2:05.60 |

The board shows the best Cup lap across setups. Its gap is best minus target. Live splits and ghosts use only a matching setup. A missing ghost leaves your time intact.

A scored lap needs two ordered sector gates and a forward finish under the same rules. A reset, wrong-way shortcut or assist change ends eligibility. Crash tests and replay cannot award medals. Previous unclassified times appear as legacy records. A missing ghost can be replaced by setting a new best. **Session only** means progress has not reached local storage.

Finish a Cup lap to see the gap to target and your next event. On Windows, use **R** to retry, **Enter** for the suggested event or **F2** for the garage. After all nine wins, the suggestion is the circuit with the smallest percentage margin. On web and Android use the result buttons. The garage remembers your last selection.

For controller calibration and high-contrast timing, press **C** inside Windows Setup or open **Car & controls** on web and Android. A standard gamepad uses the left stick, right trigger for gas, left trigger for braking and the east button for the handbrake. Keyboard steering has its own setting. Disconnecting a controller pauses the drive.

## Studio and circuit guide

Take a lap past Sakura's lantern walk or race from the gold promenade to the yacht club under Marina's floodlights. The [circuit guide](VISUALS.md) maps 36 stretches of trackside scenery. The [v1.3.0 comparison gallery](screenshots/v130/README.md) includes matched drives, Windows and mobile views, performance measurements and lighting tests.

The garage now has a separate studio with a satin floor and soft lighting. Try the new rims, look for the individual car numbers and compare the finishes under the same lights. Press **Q** for another angle, **L** to show reference materials and **F6** for an unobstructed view. Use **Z** for a steadier camera.

On a touchscreen, tap **Studio** or drag across the car to turn it. Tap the framing icon for a clean view and tap the scene again to bring the controls back. Stable camera is available in Setup and Pause. The extra **CINE** camera follows a replay.

## Driving and drifting

**Arcade** assists with braking. Hold the accelerator on the approach and steer into the bend. Arcade eases off the throttle and helps brake before tight corners. Tap A or D for corrections, then hold the key for a tighter line. **Simulation** leaves entry speed to you.

**Windows keyboard tip.** Select **Setup → Handling → Arcade** for earlier braking in tight or wet bends. Hold **A** or **D** as you enter a corner. Arcade eases the steering angle as you follow the bend. Release the key on exit. For a slide, hold **W** and **A** or **D** above 40 km/h. Tap **Space** once and keep steering for another half second. Let go of the steering key to straighten up. Braking or countersteering cancels the extra drift assistance.

To drift, get up to about 50 km/h, turn and briefly hold **Space** or the **Drift** button. Release the handbrake while keeping some throttle. Ease the steering back or briefly steer against the slide to straighten up. The drift indicator shows your angle. On Windows a controller's east face button also applies the handbrake.

Open **Setup** in the garage to change handling, automatic or manual gears, ABS, traction and stability control, paint, wheel finish, the personal best ghost and the optional slip, brake heat, lateral G and grip display. Settings are saved separately for each car and circuit on your device. The grip bar is an estimate.

### Local events and platform differences

| Feature | Windows | Web and Android |
| --- | --- | --- |
| Free drive and Cup | Beat a lap target on all nine circuits with one car. | Same nine events and targets. In Setup, open Sessions to choose your next event. |
| Time trial | Alpine Ring has a gated sprint. Other circuits show a lap target. | Timed laps on all circuits. |
| Crash test | Alpine Ring has an impact wall and simulated vehicle damage. | Alpine Ring shows impact speed and kinetic energy, then waits for a reset. |
| Ghost and replays | P and O open the last and pinned laps. F4 controls the separate Drive Replay recorder. | Your last drive is recorded automatically. Return to the garage, then open Setup → Sessions → Replay. Reuse prior setups from the last 32 sessions per car and circuit. |
| Gearbox | Hold Left Shift for the clutch when starting in manual. Use Page Up and Page Down to shift. | Assisted clutch and reverse, with Page Up and Page Down or on-screen + and − buttons. |
| Rendering and physics | DirectX 12, optional ray tracing, PhysX, weather, wear and damage. | WebGL 2, mobile lighting and a lighter tyre and braking model. |
| Storage | Close the game and copy all `kestrel-*.txt` files together when upgrading, including older ghosts and manifests. | Browser or Android app storage. The APK includes the full site for offline play. |

Records stay on the current device and installation. If local storage is blocked or full, changes may only last until the game closes. The Cup is a solo time challenge. The traffic on Alpine Ring is separate from Cup scoring.

![Handbrake slide in the Android build](screenshots/drift.png)

## Windows

Download **Kestrel-v1.10.0-Windows-x64.zip** from Releases. Extract the entire archive to a writable folder and run **Kestrel.exe**. The Windows archive includes precompiled DirectX shaders. The loading screen shows elapsed time and remaining graphics jobs while your driver prepares the game. A recent 64-bit Windows 10 or 11 PC with an AVX2 processor, a DirectX 12 GPU and current graphics drivers is recommended. Ray tracing needs compatible hardware. No Steam account or build tools are required to play.

**If startup stalls**, close the game with Alt+F4, hold Shift and open **Kestrel.exe**. Keep holding Shift until the splash appears. This starts a 1280 by 720 window with ray tracing and vendor upscaling disabled. You can also run `Kestrel.exe --safe-mode`. Open the game normally to restore your settings. If both modes stall, check the last lines of `logs/log.txt` in the extracted folder and note your GPU model.

In the garage, use A / D to change cars, W / S to select a circuit and Enter to drive. The arrows and mouse also work.

| Control | Driving action |
| --- | --- |
| W / S | Accelerate / brake. Release S after stopping and press it again for reverse. |
| A / D or arrows | Steer |
| Space | Handbrake or drift while turning |
| Tab | Open or close Setup in the garage |
| M / B / J / K | Manual gearbox / ABS / traction / stability |
| F8 | Show or hide compact telemetry |
| R / F2 | Repair and reset / return to garage |
| F5 / F6 | Switch graphics preset / toggle instruments |
| G in garage | Graphics, display and frame cap |
| V / C | Change camera / recenter |
| Q | Toggle high or close chase |
| Z | Toggle stable camera |
| Y / T | Weather / time of day |
| G | Free drive, timed sprint and crash test on Alpine Ring |

More controls and simulation details are in the [driving guide](game/proving_ground/README.md).

## Android

[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.10.0/Kestrel-v1.10.0-Android.apk) on a phone with Android 8.0 or later, an up-to-date Android System WebView and WebGL 2 support. Open the downloaded file and choose **Install**. This is a signed APK distributed through GitHub.

All four cars and nine circuits work offline. The app plays in landscape with either edge of the phone facing up. Android Back pauses a drive, returns to the garage from pause and exits from the garage. The game pauses when you switch apps. Lap records are stored separately from your browser. See the [Android build guide](android/README.md).

## Phone and web

Open **[Kestrel on the web](https://nathanpannn.github.io/Kestrel/)** in a current Safari or Chrome browser with WebGL 2 and gzip decompression support. Choose your car using the arrows, tap a circuit, then tap **Drive**. Hold your phone in landscape. If your browser cannot lock the screen, the game pauses in portrait. Turn the device sideways again and tap **Resume**.

- Hold the left or right arrow with your left thumb and use **Gas**, **Brake** or **Drift** with your right. Slide between buttons to switch. After stopping, release the brake and press it again to reverse.
- **Cam** cycles through three views. **↻** resets the car and lap. Pause to resume or return to the garage. Best laps are saved locally per car and circuit if storage is available.
- On a keyboard, use WASD or the arrow keys, Space for the handbrake, V for views, R to restart, P or Esc to pause and F2 for the garage.
- Open **Setup → Car & controls → Arrange controls** to move or resize touch buttons. Tyre scrub and brake squeal are optional and initially muted.
- Tap **Graphics** to cycle through Auto, High, Performance and Battery Saver. Battery Saver caps rendering at 30 FPS and trims visual effects. Android can adjust quality to thermal status when supported. Auto targets 60 FPS by adjusting the 3D resolution, distant detail and shadow workload. It keeps the touch controls at native resolution. The FPS readout under the lap timer measures actual rendered frames. The phone, browser, temperature and power-saving settings can limit the frame rate. High increases the shadow resolution and draw distance. Performance starts at a lower pixel count and adapts on slower phones. Alpine Ring loads first. Each circuit streams on demand.

![Landscape touch controls on Sakura GP](screenshots/web.png)

The browser edition uses the same vehicle meshes and circuit layouts, compressed for streaming. It has its own lightweight driving model and WebGL 2 renderer with real-time shadows, environment reflections, atmospheric fog and animated wheels. Touch steering and pedals work simultaneously. The Windows edition includes the full PhysX vehicle, damage, advanced weather and ray-traced rendering.

## Choose a car

| Model | Body | Torque | Mass |
| --- | --- | ---: | ---: |
| Kestrel | Sport coupe | 310 Nm | 1,360 kg |
| Meridian GT | Shooting brake | 390 Nm | 1,510 kg |
| Vela R | Open speedster | 360 Nm | 1,210 kg |
| Swift 1.6 | Classic hatch | 145 Nm | 920 kg |

## Choose a circuit

The same nine layouts and shared scenery are included on all platforms. Distance markers use the length of the track centreline.

### Alpine Ring · 2.51 km

Follow a continuous right-hand bend around a mountain lake. The circle has a 400 m radius. Ease off before the ice at 780 m and keep the steering steady.

![Alpine Ring](screenshots/v130/win-alpine.jpg)

### Red Mesa · 1.80 km

Follow the first sweeper past a sandstone arch. Desert grasses, yucca and weathered rock line the shoulders.

![Red Mesa](screenshots/v130/win-mesa.jpg)

### Port Azure · 1.71 km

Pass the palms, moored sailboats and cargo cranes on the quay before the tighter city bends at sunset.

![Port Azure](screenshots/v130/win-harbour.jpg)

### Corsa Verde · 3.32 km

Drive through groves of broadleaf trees and umbrella pines, brake for the chicane and use the full width of the sweeping bends.

![Corsa Verde pit straight](screenshots/v130/win-verde.jpg)

### Sakura GP · 3.70 km

Follow the cherry trees and lanterns toward the observation wheel, then link the S-bends. A tidy exit sets up the next change of direction.

![Sakura GP grandstand and Ferris wheel](screenshots/v130/win-sakura.jpg)

### Marina Lights · 4.04 km

Race between the floodlit stands and the yachts on the palm-lined waterfront. The long waterfront straight leads into a series of tight street corners.

![Vela R under the lights at Marina](screenshots/v130/win-marina.jpg)

### Old Quay · 2.02 km

Brake for the right turn beyond the freight exchange walkway, then link tight corners between brick warehouses, palm planters and glass towers.

![Swift 1.6 at Old Quay](screenshots/v130/win-quay.jpg)

### Cape Sol · 3.41 km

Accelerate past the striped lighthouse, then brake on the straight before the long right into the village. Leave room on the exit to set up the next sweeper. Look for the aqueduct halfway around the lap.

![Cape Sol with the lighthouse and sailing boats to the left of the start straight](screenshots/v150/cape.jpg)

### Ember Pass · 3.42 km

Brake before the far end of the red covered bridge. Stay right to open up the first left, then use a short burst of throttle between the switchbacks. The railway trestle marks the approach to the first sector gate.

![Ember Pass with the red timber bridge ahead and maples beside the road](screenshots/v150/ember.jpg)

## Matched releases

Windows, web and Android share one version and one [GitHub release](https://github.com/nathanpannn/Kestrel/releases/latest). Each release includes a Windows ZIP, a self-hosted web ZIP and a signed Android APK. GitHub Pages serves the same site files as the web archive.

1. Run `python packaging/release.py --set-version X.Y.Z` to update all three versions and the browser cache keys together.
2. Build the Windows game, bake the web meshes from that build, and build the APK from the resulting site. Put the Windows ZIP and signed APK in `dist/`.
3. Run `python packaging/release.py --web dist --verify dist`. Pass `--aapt` with the Android SDK path to `aapt2` when it is outside PATH. This creates the web ZIP and checks all three archives, including their versions, the packaged site files, route coordinates and shared foliage.
4. Attach all three verified files to a single draft for tag `vX.Y.Z` at the tested commit. Check the uploaded hashes against the tool output before publishing.

If the signing key is on another machine, follow the [Android signing handoff](android/README.md#signing-an-unsigned-build). Use `--verify-unsigned dist` for the staging check. Keep the release in draft until the signed APK passes `--verify dist` and an in-place upgrade test.

## Build from source

This repository contains a game overlay on [SpartanEngine at 080ede9](https://github.com/PanosK92/SpartanEngine/tree/080ede9a937cc82d948b6eb2e5f0cdefee6116ca). The [game directory](game/) contains the added and modified files, including the [procedural models](game/proving_ground/art/) and [physics tests](game/tools/car_validation/proving_ground_tests.h). Original engine files and prebuilt libraries are obtained during setup. Only the game is distributed here.

On Windows with Git, PowerShell 7.3+, Node.js 20+, MSVC x64 Desktop development with C++ and a Windows SDK, run `pwsh -File Build.ps1`. It checks out the pinned engine under `build/SpartanEngine`, copies the game overlay, bakes the meshes, checks the track barriers, generates the DirectX 12 project and creates a Windows release in `dist/`. Use a fresh output folder when rebuilding.

To serve the phone edition locally, use `python -m http.server 8000 --directory docs` and open http://localhost:8000. The web assets are already baked. Run `npm ci --ignore-scripts` to install the build-only meshoptimizer dependency. After editing the PC meshes, run `node --max-old-space-size=4096 web/bake.mjs build/SpartanEngine` to regenerate them. Three.js 0.170.0 is included locally. Run `node game/proving_ground/check_patches.mjs` to validate road geometry. Run `node web/test.mjs` to exercise driving, lap completion and guardrail containment across all circuits. Run `node web/handling.test.mjs` and `node web/session.test.mjs` for steering, drift, assist, ghost and Cup tests. Run `node web/performance.test.mjs` and `node web/render-profile.test.mjs` for asset, thermal and frame-time checks.

## Credits

Kestrel is an independent modification of Spartan Engine by Panos Karabelas. See the [engine license](license.md), [credits and modification notes](CREDITS.md) and [third-party terms](notices/).
