# Kestrel Motorsport v1.6.0 review

**[Final package checks](#release-checks)** include the signed Android upgrade and Windows driving tests. The development measurements below describe earlier builds. Performance varies by hardware and system load.

[Matched trackside views](art/README.md) · [Windows measurements](windows.json) · [Session probe before](native-v140.csv) and [after](native-v160.csv)

The release builds on the owner's [nine-circuit v1.5.0](https://github.com/nathanpannn/Kestrel/tree/eaacd7bb13b98d10e19d97c6211d101ed1485dea). The original comparison baseline was v1.4.0. The Windows performance section identifies the earlier prototypes separately.

## Racing and records

The review's four-attempt native probe reproduced the missing Cup reference. The same probe now returns a compatible sample on all four attempts. Its historical `overall_s` column reads the time shown for the active setup. The overall record remains 56.00 s.

| Attempt | Lap | v1.4.0 displayed best | v1.6.0 displayed best | Cup reference in v1.6.0 |
| --- | ---: | ---: | ---: | --- |
| Free Drive | 56.00 | 56.00 | 56.00 | None yet |
| Cup | 61.60 | 56.00 | 61.60 | 61.60 |
| Cup | 64.40 | 56.00 | 61.60 | 61.60 |
| Free Drive | 56.56 | 56.00 | 56.00 | 61.60 |

- Native session checks passed under MSVC using the nine packaged routes. They cover 36 car and circuit pairings, ordered scoring, event references, migration from both seven- and nine-circuit saves, save recovery, practice, replay and weather scoring.
- Five web test suites passed, including 36 simulated laps, 18 barrier checks and 27 practice sectors. Automated Chrome drives completed two Cup laps each at Sakura GP and Old Quay, then checked sector practice, retry, saved progress and replay controls. The web archive and the offline content extracted from the APK ran in Chrome across all nine circuits. Touch simulation cannot verify Android installation or WebView behaviour on a phone.
- The course checks covered 7,071 repair patches, all nine barrier layouts and the four cars. Track validation now detects stale packaged centrelines. The Alpine route was refreshed against the mesh generator.

| Old Quay, Cup result | Rolling approach to practice |
| --- | --- |
| ![Old Quay Cup result](quaycup1.png) | ![Practice on Old Quay](quaypractice.png) |

## Windows graphics experiments

The tests below used the original seven-circuit baseline and development builds from before integration with the owner's nine-circuit release. RC1, RC2 and RC3 are local prototype labels. The developer metadata called them 1.5.0-rc1 through 1.5.0-rc3. They are separate from the owner's public v1.5.0 and the final v1.6.0 archive.

We tested 1920 × 1080 on an NVIDIA GeForce RTX 4070 Laptop GPU with driver 32.0.15.7261. Frame generation was off. The initial stationary v1.4.0 sweep covered 11 configurations per circuit with eight profiler readings per configuration. These medians describe GPU work at the start. The 60 Hz limit and sampling variability make small differences inconclusive.

| Settings | Marina Lights, ms | Sakura GP, ms |
| --- | ---: | ---: |
| 67%, half-resolution rays and AO | 12.31 | 13.58 |
| 75%, same lighting | 13.65 | 13.50 |
| 83%, same lighting | 12.93 | 13.04 |
| 100%, same lighting | 17.25 | 18.41 |
| 83%, add ray-traced global illumination | 19.80 | 20.33 |
| 83%, add ray-traced local shadows only | 13.09 | 14.18 |

This prototype used Balanced at 83% (1593 × 896 here), with half-resolution rays and ambient occlusion, reflections on, and ray-traced local shadows and global illumination off. These images show the menu before switching presets and two views from the first test.

![Graphics controls with Performance selected](g1.jpg)
![Replay views after camera changes](traces.jpg)

## Moving replay

The headless developer build sends 600 poses through the replay camera in 0.5 m steps at a simulated 30 m/s. The run starts 1,040 m into Marina Lights or 870 m into Sakura GP. Each result covers 300 m. The numbers are elapsed update intervals in milliseconds. Display presentation and input latency require a separate test.

| Build and condition | Course | Median | 95th | 99th | Over 50 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| RC1, 120 cap, camera change | Marina | 11.31 | 12.44 | 12.81 | 0 |
| RC1, repeat | Marina | 10.61 | 12.13 | 12.86 | 0 |
| RC1, 120 cap, camera change | Sakura | 11.13 | 12.18 | 12.57 | 0 |
| RC1, repeat | Sakura | 10.81 | 12.10 | 13.08 | 0 |
| RC2, uncapped | Marina | 36.92 | 407.70 | 1071.08 | 228 |
| RC2, 120 cap | Marina | 34.63 | 432.15 | 940.65 | 245 |
| RC3, 120 cap, camera change | Marina | 28.79 | 541.27 | 1184.80 | 226 |

RC2 stalled under both conditions. One uncapped trial produced no usable trace. Profiler connections dropped and the longer runs were stopped. In two uncapped garage samples, the main thread spent 480 of 497 ms and 190 of 199 ms waiting for physics before the replay started. RC3 stopped rebuilding the suspension on each replay pose. That change alone cannot explain the earlier garage waits. RC3 completed the Marina run but still experienced severe stalls. Two profiler requests lost their connection. The root cause is open.

The [data file](windows.json) includes the sweep, requested engine flags, menu samples, effective controls, periodic profiler samples and individual update intervals. The profiler's target refresh field can still read 120 during the uncapped run. Use the launch flags to distinguish those runs. A missing physics wait entry means the profiler did not report it.

### Reproduce

After building, run these separately from the dedicated SpartanEngine checkout with the Kestrel overlay. The first command repeats the stationary comparison on the current build. The second runs the short moving test. Use a disposable test profile.

```powershell
node tools/mcp/spartan_engine/kestrel_visuals.mjs --sweep
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --balanced --graphics --cut --repeat=2 --tracks=marina,sakura
```

For separate runs, use `--full-lap`, `--raster`, `--quality`, `--size=2560x1440`, `--white` or `--rain`. Start with short tests. Stop if the machine becomes unresponsive. The fixed-route driver is unavailable in the distributed game.

## Release checks

The final Windows build writes lap saves in the background, reuses car geometry for ghosts and traffic, and defaults to an 80 FPS cap for new profiles. Existing profiles keep their cap. Balanced uses 75% internal render scale on Marina Lights and Port Azure and 83% on the other seven courses. It retains ray-traced reflections on supported hardware.

### Windows driving

Three visible Old Quay tests used a 1920 × 1080 window, Balanced, an 80 FPS cap and a GeForce RTX 4070 Laptop GPU with driver 610.47. The timer measures game updates. Physical display presentation was not measured for this build. All timed driving intervals are included, with menus and course transitions excluded.

| Drive | Mean updates/s | 95th percentile | 99th percentile | Frames over 50 ms |
| --- | ---: | ---: | ---: | ---: |
| First saved lap | 70.3 | 22.56 ms | 40.17 ms | 41 |
| Ghost, heavy background load | 58.2 | 35.84 ms | 51.70 ms | 117 |
| Ghost, repeat | 79.0 | 12.71 ms | 16.91 ms | 4 |

Only the last live drive met both frame-time targets. The other drives included periods of CPU saturation and memory pressure. The original pinned replay survived a restart and two faster laps. In two sets of 41 simulated personal bests, median finish-line work on the driving thread fell from 48–50 ms to 1–2 ms. Disk writes continue in the background.

All nine circuits completed the scripted 1080p replay test. Four averaged below 60 updates/s during heavy background load. Repeating those four under lighter load yielded 79.3–80.0 updates/s, with no intervals over 50 ms in those short runs. These tests do not guarantee sustained 60 FPS.

An earlier Windows build lost the graphics device once during startup with an Android emulator running. This did not recur in the final driving tests. If startup stalls, hold **Shift** while opening Kestrel.exe to start without ray tracing. The three-lap Port Azure weather event is experimental. A full wet-weather playthrough remains unverified.

### Android and web

The package verifier checked all three downloads, the nine circuits, shared web content and the Android signing certificate. An offline Android 36 emulator updated from v1.5.0 without uninstalling and retained the selected car, course, graphics preset, Cup reference and ghost.

### Remaining test coverage

Physical Android phones, controller and wheel disconnects, and additional Windows PCs including non-ray-tracing, 1440p and 4K configurations remain untested for this release. Further checks include wet visibility, camera transitions and Pace targets across input devices.
