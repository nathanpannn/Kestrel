# Kestrel Motorsport

A driving simulator with three original cars and three closed circuits. Try a timed lap through a mountain pass, follow the sandstone walls of Red Mesa, or take the waterfront bends at dusk.

**[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.0.2/Kestrel-v1.0.2-Android.apk)** · **[Play in a browser](https://nathanpannn.github.io/Kestrel/)** · **[Download for Windows](https://github.com/nathanpannn/Kestrel/releases/latest)**

![Kestrel garage with the orange coupe and circuit selector](screenshots/start.png)

## Windows

Download **Kestrel-v1.0.0-Windows-x64.zip** from Releases. Extract the entire archive to a writable folder and run **Kestrel.exe**. The first launch compiles shaders and can take several minutes. A recent 64-bit Windows 10 or 11 PC with an AVX2 processor, a DirectX 12 GPU and current graphics drivers is recommended. Ray tracing needs compatible hardware. No Steam account or build tools are required to play.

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

[Download the Android APK](https://github.com/nathanpannn/Kestrel/releases/download/v1.0.2/Kestrel-v1.0.2-Android.apk) on a phone with Android 8.0 or later, an up-to-date Android System WebView and WebGL 2 support. Open the downloaded file and choose **Install**. This is a signed APK distributed through GitHub.

All three cars and circuits work offline. Rotate the phone for landscape or portrait. Android Back pauses a drive, returns to the garage from pause and exits from the garage. The game pauses when you switch apps. Lap records are stored separately from your browser. See the [Android build guide](android/README.md).

## Phone and web

Open **[Kestrel on the web](https://nathanpannn.github.io/Kestrel/)** in a current Safari or Chrome browser with WebGL 2 and gzip decompression support. Choose your car using the arrows, tap a circuit, then tap **Drive**. Landscape gives you a wider view. Portrait works too.

- Hold the left or right arrow with your left thumb and use **Gas**, **Brake** or **E-Brake** with your right. Slide between buttons to switch. After stopping, release the brake and press it again to reverse.
- **Cam** cycles through three views. **↻** resets the car and lap. Pause to resume or return to the garage. Best laps are saved locally per car and circuit if storage is available.
- On a keyboard, use WASD or the arrow keys, Space for the handbrake, V for views, R to restart, P or Esc to pause and F2 for the garage.
- Tap **Graphics** to cycle through Auto, High and Performance. Auto targets 60 FPS by adjusting the 3D resolution, distant detail and shadow workload. It keeps the touch controls at native resolution. The FPS readout under the lap timer measures actual rendered frames. The phone, browser, temperature and power-saving settings can limit the frame rate. High increases the shadow resolution and draw distance. Performance starts at a lower pixel count and adapts on slower phones. Red Mesa loads first. Alpine Ring streams about 27 MB on first selection.

![Touch controls on the Port Azure circuit](screenshots/web.png)

The silent browser edition uses the same vehicle meshes and circuit layouts, compressed for streaming. It has its own lightweight driving model and WebGL 2 renderer with real-time shadows, environment reflections, atmospheric fog and animated wheels. Touch steering and pedals work simultaneously. The Windows edition includes the full PhysX vehicle, damage, advanced weather and ray-traced rendering.

## Choose a car

| Model | Body | Torque | Mass |
| --- | --- | ---: | ---: |
| Kestrel | Sport coupe | 310 Nm | 1,360 kg |
| Meridian GT | Shooting brake | 390 Nm | 1,510 kg |
| Vela R | Open speedster | 360 Nm | 1,210 kg |

### Alpine Ring · 2.55 km

Watch for the ice section. A dry entry speed of about 55–60 km/h works well for the first hairpin.

![Alpine Ring](screenshots/alpine.png)

### Red Mesa · 1.80 km

Long sweeping corners through the sandstone formations.

![Red Mesa](screenshots/mesa.png)

### Port Azure · 1.71 km

Tighter turns, dockside cranes and illuminated barriers at sunset.

![Port Azure](screenshots/harbour.png)

## Build from source

This repository contains a game overlay on [SpartanEngine at 080ede9](https://github.com/PanosK92/SpartanEngine/tree/080ede9a937cc82d948b6eb2e5f0cdefee6116ca). The [game directory](game/) contains the added and modified files, including the [procedural models](game/proving_ground/art/) and [physics tests](game/tools/car_validation/proving_ground_tests.h). Original engine files and prebuilt libraries are obtained during setup. Only the game is distributed here.

On Windows with Git, PowerShell 7.3+, Node.js 20+, MSVC x64 Desktop development with C++ and a Windows SDK, run `pwsh -File Build.ps1`. It checks out the pinned engine under `build/SpartanEngine`, copies the game overlay, bakes the meshes, checks the track barriers, generates the DirectX 12 project and creates a Windows release in `dist/`. Use a fresh output folder when rebuilding.

To serve the phone edition locally, use `python -m http.server 8000 --directory docs` and open http://localhost:8000. The web assets are already baked. Run `npm ci --ignore-scripts` to install the build-only meshoptimizer dependency. After editing the PC meshes, run `node --max-old-space-size=4096 web/bake.mjs build/SpartanEngine` to regenerate them. Three.js 0.170.0 is included locally. Run `node web/test.mjs` to exercise driving, lap completion and guardrail containment across all circuits. Run `node web/performance.test.mjs` to test the frame-time controller and validate each packed detail level.

## Credits

Kestrel is an independent modification of Spartan Engine by Panos Karabelas. See the [engine license](license.md), [credits and modification notes](CREDITS.md) and [third-party terms](notices/).
