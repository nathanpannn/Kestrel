# Kestrel Motorsport v1.6.0 review

**Publication is pending Windows performance checks and an Android upgrade signed with the original key.** The short Windows runs varied substantially. Treat the 60 FPS target as unverified.

[Matched trackside views](art/README.md) · [Windows measurements](windows.json) · [Session probe before](native-v140.csv) and [after](native-v160.csv)

The release candidate builds on the owner's [nine-circuit v1.5.0](https://github.com/nathanpannn/Kestrel/tree/eaacd7bb13b98d10e19d97c6211d101ed1485dea). The original comparison baseline was v1.4.0. The Windows performance section identifies the earlier prototypes separately.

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

Balanced starts at 83% (1593 × 896 here), with half-resolution rays and ambient occlusion, reflections on, and ray-traced local shadows and global illumination off. These images show the menu before switching presets and two views from the first test.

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

The extracted v1.6.0 Windows archive started and exited with code 0 in normal and safe mode. The game logged splash dismissal at 8.534 s and 2.140 s respectively. Driver caches were shared across tests. The session test passed with the routes in that archive. The package checks matched all nine routes across Windows, Android and web. The v1.5.0 APK and the previous release use the same signing certificate. A full drive in the final Windows package is still outstanding.

Before publishing, the maintainer should complete the following checks.

- [ ] Investigate the stalls in a visible Windows build. Record frame presentation and inspect physics waits, loading, saving a new best and the first visible ghost. Run three warm laps, a nine-track garage tour and a 20-minute drive. Investigate every repeated driving stall over 50 ms. The 60 FPS goal requires a 95th percentile at or below 16.7 ms and a 99th at or below 25 ms.
- [ ] Check a desktop without ray tracing and capable desktops at 1080p, 1440p and 4K. Record power, thermals, refresh, cap, sync and driver details. Test graphics persistence, safe mode, the 15-second display rollback, and controller and wheel disconnects.
- [ ] Inspect moving highlights and camera cuts frame by frame, including rain and bright surfaces. Compare vegetation distance and the 128 m grass groups for popping and CPU cost. No speedup is assumed. Ultra and contact racing remain deferred.
- [ ] Drive a full packaged Cup, retry a sector, resume Cup, pin a lap, reopen the game and seek through the replay. Confirm records stay unchanged. Playtest the provisional Pace thresholds with different input devices. Repeat the experimental Port Azure forecast and check wet visibility.
- [ ] Sign with the original release identity. Install over v1.5.0 on a phone without uninstalling. Check existing medals, event references, touch input, offline driving and relaunch. Follow the [Android instructions](../../android/README.md) and verify all three final downloads.
