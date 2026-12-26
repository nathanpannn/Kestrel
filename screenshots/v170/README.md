# Kestrel Motorsport 1.7.0

[Changes and driving controls](../../README.md) · [Circuit guide](../../VISUALS.md)

## Windows and browser results

These tests used one laptop with an Intel Core i7-13700HX, GeForce RTX 4070 Laptop GPU with 8 GB, driver 610.47, 16 GB RAM and a 240 Hz panel. The Windows power plan was Acer. Other applications shared the GPU during testing. Results include the slow passes.

The Windows column covers one complete scripted lap of each circuit on Balanced at 1920 × 1080, including a camera change. The diagnostic copy used the release binary with developer mode enabled and frame generation off. The car advances 0.5 m per update. The engine reports time between updates. GPU timings come from periodic profiler samples. Presentation timing requires a separate capture.

| Circuit | Windows updates/s | p95 ms | p99 ms | Worst ms | >50 ms | GPU p95 ms | Web FPSÂ¹ |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Alpine Ring | 56.3 | 24.52 | 26.05 | 39.15 | 0 | 25.23 | 149.6 |
| Red Mesa | 61.1 | 23.40 | 26.04 | 44.89 | 0 | 23.96 | 144.3 |
| Port Azure | 60.3 | 23.90 | 27.46 | 105.42 | 2 | 25.38 | 170.6 |
| Corsa Verde | 69.3 | 23.14 | 27.02 | 56.25 | 1 | 24.56 | 144.1 |
| Sakura GP | 75.7 | 19.66 | 25.54 | 37.68 | 0 | 21.66 | 154.7 |
| Marina Lights | 78.7 | 12.92 | 19.79 | 25.39 | 0 | 14.77 | 157.8 |
| Old Quay | 61.2 | 30.48 | 43.03 | 69.16 | 9 | 35.39 | 156.6 |
| Cape Sol | 58.6 | 24.42 | 27.77 | 51.01 | 1 | 25.29 | 162.7 |
| Ember Pass | 45.0 | 42.04 | 66.48 | 196.24 | 205 | 59.35 | 157.5 |

¹ Chrome rendered a separate moving scene in an 844 × 390 touch viewport with a 1688 × 780 back buffer on the same laptop. The browser benchmark measures an uncapped rendering loop. It does not predict phone performance or change the game's 60 FPS Auto target.

**Balanced averaged 62.1 updates/s over all nine laps combined.** Three circuits averaged below 60. Of 218 updates above 50 ms, 205 occurred on Ember Pass. The slowest sustained section covered roughly 2,610–2,640 m. Several GPU passes slowed together, including the G-buffer, fog and upscaling. The CPU was mostly waiting. These observations do not identify a single cause. A second complete Ember lap averaged 43.8 updates/s. It had ten updates over 50 ms, down from 205. None was in the original 2,370–2,675 m cluster, where 149 such updates had occurred.

**Selecting a preset.** Try 1080p first. The **60 FPS setup** uses a fixed 67% internal scale, 90 m grass, Low terrain and water detail, half-resolution rays and occlusion, and disables ray-traced reflections. It preserves the selected reconstruction method. In 600-update sections, this delivered 47.7 on Alpine, 50.2 on Port Azure, 59.6 on Sakura, 60.0 on Marina and 60.0 on Old Quay. The cap limits the maximum frame rate. It cannot guarantee a minimum.

Additional short runs measured 64.5 updates/s in safe mode at Port Azure, 12.8 on Quality at Cape Sol, 29.0 on 1440p Balanced at Alpine and 25.9 with the 60 FPS setup at 4K on Alpine. The load varied between runs. The release keeps the existing reflection path and sky fallback. An additional planar reflection pass would need headroom that these tests did not establish.

[Detailed timings](timing.json) include p95, p99, worst intervals, long frames per minute, sampled video memory and physics waits. The `short` series uses three 600-update sections per course on seven circuits. The `cells128` and `cells256` series use experimental scenery groups. Neither delivered a consistent improvement. The median Sakura / Marina rates were 67.9 / 72.0 with the production geometry, 36.2 / 39.7 at 128 m and 27.1 / 32.6 at 256 m. Changing GPU contention makes these unsuitable for attributing a precise cost to grouping.

## Live Windows drives

The packaged app reached the garage in about 17 seconds. These runs used keyboard input, a temporary user profile and the normal game window. The output was 1920 × 1080 after resizing. The render base remained at 1280 × 720. Balanced fed DLSS a 1062 × 597 image at Old Quay and a 960 × 540 image at Port Azure. This differs from the headless 1080p comparison above. Ray-traced reflections stayed on. Results count all timed updates with menus and replays excluded.

| Drive | Mean updates/s | p95 ms | p99 ms | Worst ms | Over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Old Quay, two Cup laps | 72.3 | 18.85 | 39.07 | 133.64 | 133 |
| Port Azure, dry | 71.2 | 21.59 | 28.43 | 54.75 | 2 |
| Port Azure, rain | 53.7 | 43.97 | 81.75 | 164.13 | 271 |
| Port Azure, drying | 66.9 | 22.87 | 27.01 | 52.43 | 1 |

The first Old Quay pass averaged 79.3 updates/s. The follow-up with the saved ghost averaged 65.6. The first best lap of 141.75 s survived the slower 143.13 s lap. Practice, retry, pin, replay seeking and half speed left records intact. Port Azure finished in 344.29 s of simulated time, with no change to Cup results. The full event averaged 63.5 updates/s. The 60 FPS setup saved a custom profile with the expected settings.

Of 407 timed updates longer than 50 ms, 361 also recorded a physics wait over 20 ms. Only one coincided with a pending save, five with pipeline work and none with pending shaders. The engine's timers and the shared workload do not isolate the cause of the waits. Sustained 60 FPS and the display percentile targets remain unverified.

![Old Quay, rolling sector practice](quay.jpg)

![Port Azure in heavy rain](rain.jpg)

## Gameplay and assets

All three packages use the same nine routes. The packaged Windows centrelines are byte-for-byte identical to v1.6.0. All nine closed barrier pairs, road patches and vehicle meshes passed the build checks. Sakura GP was the largest scenery mesh at 387,988 triangles and 206 groups, within the 400,000 triangle and 1,024 group limits. Water has one dedicated mesh on Alpine Ring, Marina Lights, Port Azure and Cape Sol. At Port Azure the bank follows the bulge in the straight. The former overlapping water rectangle has been removed.

Native session tests covered all 36 car and course combinations, graphics profile migration, event records, saved clips and scoring. The six web test suites cover driving, containment, replay and practice, graphics and thermal limits, and packed assets. All 56 files used by the Android game match the web ZIP. The web ZIP also includes the GitHub Pages marker.

## Browser loading and detail

All 18 start gantry labels fit within the measured 922 px limit using both preferred and fallback fonts. The largest measured label was 911.28 px. The packaged web game passed a nine-circuit drive, pause and resume test, including a portrait interruption, landscape recovery, a reload with the saved course, and a storage failure warning. The separate 1280 × 720 desktop benchmark measured 236.1–240.0 FPS.

In one local Chrome traversal with a touch viewport and the same measurement harness, the instrumented renderer recorded the following. The first frame includes module bootstrap. This is a local loading test, with no estimate of Internet latency or phone start-up. Heap values are samples and may vary with garbage collection.

| Measure | 1.6.0 | 1.7.0 |
| --- | ---: | ---: |
| Web ZIP | 38,208,083 B | 41,543,575 B |
| Nine packed circuit files | 32,992,491 B | 36,323,713 B |
| Transferred bytes in test | 36,214,073 B | 39,555,437 B |
| Peak texture allocations including render targets | 24,379,224 B | 24,466,604 B |
| Peak sampled JavaScript heap | 166,629,315 B | 225,921,854 B |
| First Alpine image after navigation | 5.57 s | 4.31 s |
| Median selection to first image, including Alpine | 450 ms | 347 ms |

The richer geometry increased the download and sampled heap. The GPU texture allocation estimate grew by about 85 KiB. Mobile uses a lighter shader, thermal limits and gradual detail recovery. The native Windows material library and DirectX caches stay out of the APK and web download.

## Android upgrade

Android's signing tools verified v2 and v3 signatures. The signer matched v1.6.0. The Android 36 test emulator initially had a package record but could not launch the old app. Reinstalling the original signed v1.6.0 APK in place restored its metadata. The first emulator process exited during the baseline launch. The retest used OpenGL with Vulkan disabled. After confirming the v1.6.0 garage, installing v1.7.0 with `adb install -r` preserved the original installation timestamp, Vela R, Red Mesa, Performance preset, Cup event and 1:19.74 best time.

All nine landscape drives used touch acceleration, pause and return to the garage. The app paused when sent to the background on Ember Pass, then resumed the same drive. The 1688 × 780 emulator's on-screen readings in the captures ranged from about 14 to 33 FPS, below 60. These are snapshots on a virtual device, without a physical phone endurance measurement.

![Android emulator captures of all nine circuits](android.jpg)

## Comparing scenery groups

The release uses 128 m grass groups. At 180 m range, averaging over 5,784 route points, that gives 13.11 candidate groups and 1,623 candidate triangles. At 256 m, 7.41 groups include 2,316 triangles. Unsplit grass includes 8,815 triangles. Each crossed pair of blades stays together.

The [comparison tool](../../game/proving_ground/compare_cells.mjs) also builds optional Marina zinc and Sakura bark meshes. It joins triangles sharing positions and preserves each part as a unit, including UV seams. The original material name stays intact for shader and distance lookup. These estimates count groups whose bounds intersect a 250 m circle. They exclude frustum, shadow and occlusion tests.

| Material | Original triangles | 256 m groups in range | 256 m triangles | 128 m groups in range | 128 m triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Marina zinc | 109,940 | 6.93 | 37,043 | 15.62 | 29,323 |
| Sakura bark | 83,136 | 6.14 | 25,349 | 13.59 | 19,103 |

## Limits and graphics settings

![Windows graphics setup and live render readout](settings.jpg)

The selected render scale and active reconstruction can differ. The lower readout shows what the renderer actually used. Driver, output size and reconstruction support affect the result.

These measurements cover one RTX laptop. A second desktop GPU, a lower-end raster PC, physical phone endurance, PIX captures and monitor presentation traces were unavailable. The emulator covers app behaviour and saved state. The thermal checks inject simulated status changes. Neither test certifies a sustained frame rate on a phone. The extra half-resolution planar reflection camera was not implemented. Windows uses engine reflections with a sky fallback. The packaged trace covers queue sizes and mesh mount time, without a separate measurement for every resource upload.

## Repeating the tests

Run the following from a built engine checkout. Use a fresh scratch folder for the comparison meshes. The regular game keeps the original skyline and material batches.

```sh
node proving_ground/compare_cells.mjs . ../cell-tests
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --balanced --cut --full-lap --tracks=alpine,mesa,harbour,verde,sakura,marina,quay,cape,ember
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --kestrel-60 --cut --no-stills --tracks=alpine,harbour,marina,sakura
```

Add `--repeat=3` for repeated passes. `--kestrel-water-low`, `--kestrel-terrain-low`, `--kestrel-simple` and `--kestrel-full-grass` isolate water, terrain, texture mapping and grass distance. `--raster` uses the safe renderer. These switches are for headless comparisons. In the retail game, press **G** in the garage. Use **Restore defaults** to return to Balanced.

To measure a live drive, start `Kestrel.exe --kestrel-frame-log` and exit normally. Save `logs/kestrel-frames.csv` before launching another recorded session. It holds up to 240,000 updates, including menus. The renderer samples are delayed and have their own frame number. Queue lengths, the last asset mount, save state and physics waits help investigate spikes. A spike and a nonempty queue in the same row do not establish causality.

For Chrome, run `node web/visuals.mjs docs build/landscape landscape`, then repeat with a separate output directory for `loading`, `bench` or `bench-desktop`. The runner uses Playwright Core. Set `CHROME_PATH` and `KESTREL_PLAYWRIGHT` if Chrome or Playwright is installed elsewhere.
