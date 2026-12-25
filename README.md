# Kestrel Motorsport

A driving simulator with three original cars and six circuits. Hold a steady line around Alpine Ring, link the sweeping bends of Red Mesa or chase the clock on three new Grand Prix courses.

**[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.1.2/Kestrel-v1.1.2-Android.apk)** · **[Play in a browser](https://nathanpannn.github.io/Kestrel/)** · **[Download for Windows](https://github.com/nathanpannn/Kestrel/releases/download/v1.1.2/Kestrel-v1.1.2-Windows-x64.zip)**

![Kestrel garage with the orange coupe and circuit selector](screenshots/start.png)

## Windows

Download **Kestrel-v1.1.2-Windows-x64.zip** from Releases. Extract the entire archive to a writable folder and run **Kestrel.exe**. The Windows archive includes precompiled DirectX shaders. The loading screen shows elapsed time and remaining graphics jobs while your driver prepares the game. A recent 64-bit Windows 10 or 11 PC with an AVX2 processor, a DirectX 12 GPU and current graphics drivers is recommended. Ray tracing needs compatible hardware. No Steam account or build tools are required to play.

**If startup stalls**, close the game with Alt+F4, hold Shift and open **Kestrel.exe**. Keep holding Shift until the splash appears. This starts a 1280 by 720 window with ray tracing and vendor upscaling disabled. You can also run `Kestrel.exe --safe-mode`. Open the game normally to restore your settings. If both modes stall, check the last lines of `logs/log.txt` in the extracted folder and note your GPU model.

In the garage, use A / D to change cars, W / S to select a circuit and Enter to drive. The arrows and mouse also work.

| Control | Driving action |
| --- | --- |
| W / S | Accelerate / brake. Release S after stopping and press it again for reverse. |
| A / D or arrows | Steer |
| Space | Handbrake |
| R / F2 | Repair and reset / return to garage |
| F5 / F6 | Switch graphics preset / toggle instruments |
| V / C | Change camera / recenter |
| Y / T | Weather / time of day |
| G | Free drive, timed sprint and crash test on Alpine Ring |

More controls and simulation details are in the [driving guide](game/proving_ground/README.md).

## Android

[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.1.2/Kestrel-v1.1.2-Android.apk) on a phone with Android 8.0 or later, an up-to-date Android System WebView and WebGL 2 support. Open the downloaded file and choose **Install**. This is a signed APK distributed through GitHub.

All three cars and six circuits work offline. The app plays in landscape with either edge of the phone facing up. Android Back pauses a drive, returns to the garage from pause and exits from the garage. The game pauses when you switch apps. Lap records are stored separately from your browser. See the [Android build guide](android/README.md).

## Phone and web

Open **[Kestrel on the web](https://nathanpannn.github.io/Kestrel/)** in a current Safari or Chrome browser with WebGL 2 and gzip decompression support. Choose your car using the arrows, tap a circuit, then tap **Drive**. Hold your phone in landscape. If your browser cannot lock the screen, the game pauses in portrait. Turn the device sideways again and tap **Resume**.

- Hold the left or right arrow with your left thumb and use **Gas**, **Brake** or **E-Brake** with your right. Slide between buttons to switch. After stopping, release the brake and press it again to reverse.
- **Cam** cycles through three views. **↻** resets the car and lap. Pause to resume or return to the garage. Best laps are saved locally per car and circuit if storage is available.
- On a keyboard, use WASD or the arrow keys, Space for the handbrake, V for views, R to restart, P or Esc to pause and F2 for the garage.
- Tap **Graphics** to cycle through Auto, High and Performance. Auto targets 60 FPS by adjusting the 3D resolution, distant detail and shadow workload. It keeps the touch controls at native resolution. The FPS readout under the lap timer measures actual rendered frames. The phone, browser, temperature and power-saving settings can limit the frame rate. High increases the shadow resolution and draw distance. Performance starts at a lower pixel count and adapts on slower phones. Alpine Ring loads first. Each circuit streams on demand.

![Landscape touch controls on Sakura GP](screenshots/web.png)

The silent browser edition uses the same vehicle meshes and circuit layouts, compressed for streaming. It has its own lightweight driving model and WebGL 2 renderer with real-time shadows, environment reflections, atmospheric fog and animated wheels. Touch steering and pedals work simultaneously. The Windows edition includes the full PhysX vehicle, damage, advanced weather and ray-traced rendering.

## Choose a car

| Model | Body | Torque | Mass |
| --- | --- | ---: | ---: |
| Kestrel | Sport coupe | 310 Nm | 1,360 kg |
| Meridian GT | Shooting brake | 390 Nm | 1,510 kg |
| Vela R | Open speedster | 360 Nm | 1,210 kg |

## Choose a circuit

The 1.1.1 scenery update adds layered cherry blossoms, parkland groves, stone arches and detailed waterfronts. The same plant artwork is included on Windows, web and Android. The mobile renderer reduces distant branch detail as you drive. Track layouts, lap records and handling carry over from 1.1.0.

### Alpine Ring · 2.51 km

Follow a continuous right-hand bend around a mountain lake. The circle has a 400 m radius. Ease off before the ice at 780 m and keep the steering steady.

![Alpine Ring](screenshots/alpine.png)

### Red Mesa · 1.80 km

Follow the first sweeper past a sandstone arch. Desert grasses, yucca and weathered rock line the shoulders.

![Red Mesa](screenshots/mesa.png)

### Port Azure · 1.71 km

Pass the palms, moored sailboats and cargo cranes on the quay before the tighter city bends at sunset.

![Port Azure](screenshots/harbour.png)

### Corsa Verde · 3.32 km

Drive through groves of broadleaf trees and umbrella pines, brake for the chicane and use the full width of the sweeping bends.

![Corsa Verde pit straight](screenshots/verde.png)

### Sakura GP · 3.70 km

Follow the cherry trees and lanterns toward the observation wheel, then link the S-bends. A tidy exit sets up the next change of direction.

![Sakura GP grandstand and Ferris wheel](screenshots/sakura.png)

### Marina Lights · 4.04 km

Race between the floodlit stands and the yachts on the palm-lined waterfront. The long waterfront straight leads into a series of tight street corners.

![Marina Lights waterfront at night](screenshots/marina.png)

## Matched releases

Windows, web and Android share one version and one [GitHub release](https://github.com/nathanpannn/Kestrel/releases/latest). Each release includes a Windows ZIP, a self-hosted web ZIP and a signed Android APK. GitHub Pages serves the same site files as the web archive.

1. Run `python packaging/release.py --set-version X.Y.Z` to update all three versions and the browser cache keys together.
2. Build the Windows game, bake the web meshes from that build, and build the APK from the resulting site. Put the Windows ZIP and signed APK in `dist/`.
3. Run `python packaging/release.py --web dist --verify dist`. Pass `--aapt` with the Android SDK path to `aapt2` when it is outside PATH. This creates the web ZIP and checks all three archives, including their versions, the packaged site files, route coordinates and shared foliage.
4. Attach all three verified files to a single draft for tag `vX.Y.Z` at the tested commit. Check the uploaded hashes against the tool output before publishing.

## Build from source

This repository contains a game overlay on [SpartanEngine at 080ede9](https://github.com/PanosK92/SpartanEngine/tree/080ede9a937cc82d948b6eb2e5f0cdefee6116ca). The [game directory](game/) contains the added and modified files, including the [procedural models](game/proving_ground/art/) and [physics tests](game/tools/car_validation/proving_ground_tests.h). Original engine files and prebuilt libraries are obtained during setup. Only the game is distributed here.

On Windows with Git, PowerShell 7.3+, Node.js 20+, MSVC x64 Desktop development with C++ and a Windows SDK, run `pwsh -File Build.ps1`. It checks out the pinned engine under `build/SpartanEngine`, copies the game overlay, bakes the meshes, checks the track barriers, generates the DirectX 12 project and creates a Windows release in `dist/`. Use a fresh output folder when rebuilding.

To serve the phone edition locally, use `python -m http.server 8000 --directory docs` and open http://localhost:8000. The web assets are already baked. Run `npm ci --ignore-scripts` to install the build-only meshoptimizer dependency. After editing the PC meshes, run `node --max-old-space-size=4096 web/bake.mjs build/SpartanEngine` to regenerate them. Three.js 0.170.0 is included locally. Run `node web/test.mjs` to exercise driving, lap completion and guardrail containment across all circuits. Run `node web/performance.test.mjs` to test the frame-time controller and validate each packed detail level.

## Credits

Kestrel is an independent modification of Spartan Engine by Panos Karabelas. See the [engine license](license.md), [credits and modification notes](CREDITS.md) and [third-party terms](notices/).
