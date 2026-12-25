# Kestrel Motorsport · Visual comparisons

[Track guide](../../VISUALS.md) · [Controls](../../README.md) · [Play online](https://nathanpannn.github.io/Kestrel/)

## Before and after

Each pair shows v1.2.0 on the left and v1.3.0 on the right. The browser runs both builds with the same vehicle, route station, resolution and High preset. The chase camera's framing changes with the update. The short clips use scripted car positions at 60 simulation steps per second and 30 video frames per second. They show rendering and camera motion, not a frame rate test.

[Alpine Ring slide · MP4](alpine.mp4) · [Marina Lights straight · MP4](marina.mp4)

### Alpine Ring

![Alpine Ring in v1.2.0 and v1.3.0](alpine-pair.jpg)

### Red Mesa

![Red Mesa in v1.2.0 and v1.3.0](mesa-pair.jpg)

### Port Azure

![Port Azure in v1.2.0 and v1.3.0](harbour-pair.jpg)

### Corsa Verde

![Corsa Verde in v1.2.0 and v1.3.0](verde-pair.jpg)

### Sakura GP

![Sakura GP in v1.2.0 and v1.3.0](sakura-pair.jpg)

### Marina Lights

![Marina Lights in v1.2.0 and v1.3.0](marina-pair.jpg)

### Old Quay

![Old Quay in v1.2.0 and v1.3.0](quay-pair.jpg)

## Camera and quality checks

Browser frames at 1280 × 720. The lower-cost Performance setting uses the first corner position. High chase uses the second. The native shots use 1920 × 1080 output with the Windows Performance preset. The native series was recorded before a final garage floor and HUD contrast adjustment.

| Circuit | Windows | Start | On the lap | Performance | Other views |
| --- | --- | --- | --- | --- | --- |
| Alpine Ring | [Drive](win-alpine.jpg) | [Grid](alpine-0.jpg) | [1](alpine-1.jpg) · [2](alpine-2.jpg) · [3](alpine-3.jpg) | [Low](alpine-low.jpg) | [High](alpine-high.jpg) · [Bonnet](alpine-cockpit.jpg) |
| Red Mesa | [Drive](win-mesa.jpg) | [Grid](mesa-0.jpg) | [1](mesa-1.jpg) · [2](mesa-2.jpg) · [3](mesa-3.jpg) | [Low](mesa-low.jpg) | [High](mesa-high.jpg) · [Bonnet](mesa-cockpit.jpg) |
| Port Azure | [Drive](win-harbour.jpg) | [Grid](harbour-0.jpg) | [1](harbour-1.jpg) · [2](harbour-2.jpg) · [3](harbour-3.jpg) | [Low](harbour-low.jpg) | [High](harbour-high.jpg) · [Bonnet](harbour-cockpit.jpg) |
| Corsa Verde | [Drive](win-verde.jpg) | [Grid](verde-0.jpg) | [1](verde-1.jpg) · [2](verde-2.jpg) · [3](verde-3.jpg) | [Low](verde-low.jpg) | [High](verde-high.jpg) · [Bonnet](verde-cockpit.jpg) |
| Sakura GP | [Drive](win-sakura.jpg) | [Grid](sakura-0.jpg) | [1](sakura-1.jpg) · [2](sakura-2.jpg) · [3](sakura-3.jpg) | [Low](sakura-low.jpg) | [High](sakura-high.jpg) · [Bonnet](sakura-cockpit.jpg) |
| Marina Lights | [Drive](win-marina.jpg) | [Grid](marina-0.jpg) | [1](marina-1.jpg) · [2](marina-2.jpg) · [3](marina-3.jpg) | [Low](marina-low.jpg) | [High](marina-high.jpg) · [Bonnet](marina-cockpit.jpg) |
| Old Quay | [Drive](win-quay.jpg) | [Grid](quay-0.jpg) | [1](quay-1.jpg) · [2](quay-2.jpg) · [3](quay-3.jpg) | [Low](quay-low.jpg) | [High](quay-high.jpg) · [Bonnet](quay-cockpit.jpg) |

## Showroom

[Materials](materials.jpg) · [Phone garage](phone.png) · [Smaller screen](small.png) · [Windows garage](../start.png)

| Model | Front | Profile | Rear | Three-quarter |
| --- | --- | --- | --- | --- |
| Kestrel | ![Front](berlinetta-front.jpg) | ![Side](berlinetta-side.jpg) | ![Rear](berlinetta-rear.jpg) | ![Hero](berlinetta-hero.jpg) |
| Meridian GT | ![Front](meridian-front.jpg) | ![Side](meridian-side.jpg) | ![Rear](meridian-rear.jpg) | ![Hero](meridian-hero.jpg) |
| Vela R | ![Front](vela-front.jpg) | ![Side](vela-side.jpg) | ![Rear](vela-rear.jpg) | ![Hero](vela-hero.jpg) |
| Swift 1.6 | ![Front](swift-front.jpg) | ![Side](swift-side.jpg) | ![Rear](swift-rear.jpg) | ![Hero](swift-hero.jpg) |

## Windows lighting checks

Read each row from left to right. The columns show the shipping settings, motion blur enabled, bloom off, ray-traced reflections off and DLSS replaced by FXAA with linear upscaling. The first row is stationary and the second was taken under acceleration. Each run starts from a reset. Frame timing and auto-exposure can vary.

![Marina Lights comparison](marina-ab.jpg)
![Port Azure comparison](harbour-ab.jpg)

The largest change to roof and window highlights came from disabling reflections. The bright facade reflections also appeared without motion blur. Disabling bloom had a smaller effect. The release keeps reflections on supported hardware, reduces the emissive lighting and bloom, and starts with camera blur disabled. These comparisons do not isolate one cause for all temporal artifacts.

## Performance on the test laptop

These results are from an NVIDIA GeForce RTX 4070 Laptop GPU. The 60 FPS goal corresponds to one frame every 16.7 ms. A Windows profiler reading averages over a short interval. A browser sample measures animation frame timing. The two tests exercise different workloads and are unsuitable for ranking platforms.

| Circuit | Windows mean FPS | Windows lowest sample | Browser v1.2 FPS | Browser v1.3 FPS | Browser v1.3 p95 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Alpine Ring | 121.8 | 109.2 | 238.4 | 220.8 | 4.4 ms |
| Red Mesa | 126.9 | 115.9 | 240 | 240 | 4.3 ms |
| Port Azure | 154.5 | 140.5 | 239.2 | 240 | 4.5 ms |
| Corsa Verde | 144.0 | 139.6 | 240 | 240 | 4.3 ms |
| Sakura GP | 143.5 | 140.3 | 240 | 239.2 | 4.3 ms |
| Marina Lights | 107.4 | 50.7 | 228.6 | 240 | 4.4 ms |
| Old Quay | 144.8 | 140.5 | 239.2 | 240 | 4.3 ms |

- **Windows** used the headless DirectX 12 release build at 1920 × 1080 output, Performance preset, 67% internal resolution scale with upscaling and no frame generation. The test sampled ten profiler readings during each start. The Vela R on Marina Lights dropped to 50.7 FPS during one interval with compilation also running. Three more starts on the final build without the concurrent build averaged 140.0, 137.5 and 138.7 FPS. Their lowest reading was 131.4 FPS.
- **Chrome** used WebGL 2 through ANGLE on the same laptop at an 844 × 390 CSS viewport with a 1688 × 780 drawing buffer. Each run warmed up for 80 frames, then sampled 300 positions around the circuit on Auto. The p95 column reports the 95th percentile frame interval. Many results approach the display's 240 Hz ceiling. Alpine showed a lower average, with little change in its p95.
- **Android** passed signature checks and an offline Chrome test of the actual packaged site, including drifting, shifting, replay and Cup mode. No physical handset benchmark was available. Sustained performance, heat and refresh rate vary by device. Battery Saver deliberately targets 30 FPS.

[Raw measurements](benchmarks.json) include the browser's last-frame draw calls, triangles, resolution and quality level. They are short checks, not sustained full-race minimums.

## Rendering budgets

The automated checks cap a detailed chassis below 87,500 triangles, its reduced index set below 58% of full detail, and each wheel below 14,000. The four reduced chassis use 20,925–24,755 triangles each. Wheel designs add 1,436–1,541 triangles per corner on the reduced path. One 1024 × 1024 RGBA sheet carries the livery and road graphics. Foliage uses a second 1024 × 1024 sheet with a full mip chain. The web renderer uses a static 128-pixel cube per face and four interpolated light samples per circuit. It updates indirect colour and intensity along the lap without rendering six extra views each frame. Reflections can still depict the start area.

The browser prioritizes contact shadows and nearby detail, then reduces distant detail, effect count, shadow size and internal resolution as the frame budget tightens. The garage reflection uses a small target. The native showroom bakes the parked car's contact into the studio floor when the room is created. The extra lights and scenery are hidden during driving.

## Reproducing the tests

Run from the repository root with Node.js, Playwright Core and Chrome. Set `KESTREL_PLAYWRIGHT` to the local Playwright Core module path if needed and `CHROME_PATH` to the browser executable. Use a separate directory for each revision. Run the current capture script against the earlier site's files to reproduce the left-hand images.

```sh
node web/visuals.mjs docs build/shots all
node web/visuals.mjs docs build/shots studio
node web/visuals.mjs docs build/film film
node web/visuals.mjs docs build/shots bench
```

From a built Windows engine tree with the source overlay applied, run `node tools/mcp/spartan_engine/kestrel_visuals.mjs` with `--ab` for the lighting comparisons, `--laps` for seven short starts or `--marina` for the repeated night test. The script uses a local headless engine, writes test runs to the engine's own profile and prints paths to the captures. Use a separate build folder with a fresh profile.
