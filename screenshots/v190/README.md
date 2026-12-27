# Kestrel Motorsport 1.9.0 review

Kestrel 1.9.0 updates [v1.8.0 at 7563a1b](https://github.com/nathanpannn/Kestrel/commit/7563a1b47f2bc523b03a539a0da607ae8a6d879d). The Windows ZIP, web ZIP and signed APK passed the package verifier. The Android signing certificate matches v1.8.0. **60 displayed FPS remains unverified.** The [Windows retests](#windows-retests) separate engine updates from display measurements.

## Android upgrade and web layout

[Four-car Cup on Android after the upgrade](android-cup.jpg)

- Two Android API 36 emulator profiles upgraded offline from v1.8.0 without uninstalling. On the first, the Vela R time of 1:19.736 on Red Mesa survived as a historical Cup result under the shorter 1:05.600 target. An offline restart retained preferences.
- That first run exposed a landscape layout issue. The car arrows overlapped the first leaderboard name when the screen had side insets. The rebuilt web and Android packages change only the garage stylesheet in the game payload. Chrome checked 16 screen and inset combinations from 568 to 2560 CSS pixels wide. The smallest gap between the controls and board was 12 CSS pixels.
- On a separate profile the final APK upgraded from version code 10800 to 10900 with the original install time intact. Red Mesa, Cup, Arcade handling and stable camera stayed selected. All four names were visible. Each of the nine circuits loaded in Android WebView, accepted throttle and returned to the garage via pause. A short Battery Saver drive on Ember Pass paused on backgrounding and resumed after returning to the app.
- The final web ZIP passed all nine drive checks and tests for default handling, settings migration, recovery from a damaged save slot and independent Cup records. Emulator runs establish functional behaviour only. Physical phone performance, installation and heat under sustained load remain untested.

## Racing and saves

[Garage](garage.png) · [Finish and sectors](finish.png) · [All 36 target times](../../web/cup-targets.csv) · [Fastest clean test laps](simulation.csv)

The two phone views show Old Quay at 670 × 320 CSS pixels. The first Cup time is 8.517 s outside the target. It remains on the board. Missing records stay blank until those cars finish.

- Windows session tests passed with the routes extracted from the release ZIP. The web tests passed all 108 boundaries. Each car and circuit was checked 1 ms under, exactly at and 1 ms over the supplied time. Records stay separate from Time Trial and setup-specific ghosts. Earlier medals remain historical when the new target is missed.
- A deterministic driver completed a contact-free medal lap in Simulation with every car on every track using shared web and Android physics. Swift on Alpine Ring had just 28 ms to spare. Human difficulty and the Windows solver still need driving tests.
- To repeat any result, run `node web/simulation.test.mjs <attack> <anticipation>` using the row’s last two columns. The first number multiplies route pace. The second sets steering look-ahead. The table selects the fastest clean lap per pair across 0.92, 0.96, 0.99, 1.02 and 1.05 with 0.145 look-ahead plus 1.00 with 0.19. These are ordinary steering, throttle and brake inputs at a fixed simulation step.
- The [garage test](../../packaging/smoke_garage.py) also recovered the surviving profile after corrupting the newest slot. Chrome passed the new Simulation default, migration of an Arcade setup, changing circuits and cars with manual gears, separate finishes, paint-only edits, Cup progression and reload. A separate run covered two Cup finishes, pinning, sector retry, resuming Cup, seeking and replay camera changes.
- The packaged web build passed all nine drive and pause checks, resume, calibration, replay and denied storage. Chrome loaded the offline assets directly from the unsigned APK in a touch viewport and drove all nine circuits. This exercises the payload outside Android WebView.

## Contact and scenery

- The existing driving suite completed 36 laps and 18 containment checks. Forward and reverse tests cover both sides of the rail at 45, 90 and 135 km/h at 5°, 20° and 45°. The web response at 90 km/h retains the v1.8 light scrape loss and increases speed loss by 15% in the two harder tests. The Windows solver uses adjusted rail properties and impulse feedback. Measure its speed and sector losses separately.
- The terrain survey covered 2,016 resampled centres and 29,088 centres and edge midpoints. Peak deviations were 3.566 cm and 4.035 cm. No measurement exceeded 5 cm. The checks include the Ember stations at 945, 1,343 and 2,534 m. All 7,071 patch checks passed. Marina remains at 394,346 triangles under the 400,000 limit.
- Use the paired browser images below for static review. Check crowns, braking signs, reflections and edges in motion on each device.

| Circuit | v1.8.0 | v1.9.0 |
| --- | --- | --- |
| Ember Pass | [Bridge exit](ember-180.jpg) | [Bridge exit](ember-190.jpg) |
| Sakura GP | [Grove](sakura-180.jpg) | [Grove](sakura-190.jpg) |
| Cape Sol | [Coast](cape-180.jpg) | [Coast](cape-190.jpg) |
| Marina Lights | [Night](marina-180.jpg) | [Night](marina-190.jpg) |

## Windows checks

The original test laptop used a GeForce RTX 4070 Laptop GPU with 8,188 MiB video memory and driver 572.61. The Windows ZIP passed source verification, including 245 shader cache files after normal and safe baking. Both launches from a clean extraction reached the garage with the preparation flag clear, closed normally and produced frame logs. Safe mode ran first. The first ready update was at 19.44 s in safe mode and 26.01 s in normal mode on the engine clock. These are separate settings and do not measure a cold-to-warm improvement.

[Safe startup](safe-startup.json) and [normal startup](normal-startup.json) recorded peak process commit of 3,700 and 6,162 MiB respectively, with VRAM samples up to 1,723 and 2,298 MB. The default window settled at 2880 × 1755, using a 1772 × 1080 base and a 1470 × 896 input. The safe window settled at 1280 × 720 with an 857 × 482 input. These figures describe the initial garage only.

### Short developer replays

Each row below links to 600 successive engine updates on the developer build. All times are in milliseconds. GPU p95 uses the distinct delayed sample IDs in the run. The last column counts engine updates above 50 ms. None of these runs measured monitor refresh intervals.

#### Initial runs

Power status was not logged. The laptop was reported to be running low on battery during this set.

| Course | Output | Render base | DLSS input | Updates/s | Update p95 | GPU p95 | Max physics wait | Over 50 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Ember Pass](ember-1440-896.csv) | 2560 × 1440 | 1920 × 1080 | 1593 × 896 | 31.3 | 57.45 | 32.52 | 131.98 | 43 |
| [Port Azure](harbour-2160-1080.csv) | 3840 × 2160 | 1920 × 1080 | 1920 × 1080 | 17.4 | 115.54 | 60.68 | 141.76 | 324 |
| [Port Azure](harbour-1440-810.csv) | 2560 × 1440 | 1920 × 1080 | 1440 × 810 | 31.7 | 62.09 | 29.26 | 168.40 | 62 |
| [Ember Pass](ember-2160-1195.csv) | 3840 × 2160 | 2560 × 1440 | 2124 × 1195 | 9.7 | 256.13 | 57.48 | 1447.50 | 275 |

#### Repeat on AC power

Windows reported AC online at the beginning and end of every repeat. [Power samples](power.csv) are taken outside the replay. GPU clocks and power draw in that file describe those instants only.

| Course | Output | Render base | DLSS input | Updates/s | Update p95 | GPU p95 | Max physics wait | Over 50 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Ember Pass](ac-ember-1440-896.csv) | 2560 × 1440 | 1920 × 1080 | 1593 × 896 | 61.6 | 25.00 | 16.77 | 169.75 | 9 |
| [Port Azure](ac-harbour-2160-1080.csv) | 3840 × 2160 | 1920 × 1080 | 1920 × 1080 | 18.4 | 150.10 | 29.72 | 237.59 | 232 |
| [Port Azure](ac-harbour-1440-810.csv) | 2560 × 1440 | 1920 × 1080 | 1440 × 810 | 23.7 | 117.60 | 15.90 | 490.77 | 147 |
| [Ember Pass](ac-ember-2160-1195.csv) | 3840 × 2160 | 2560 × 1440 | 2124 × 1195 | 21.8 | 115.17 | 30.46 | 854.97 | 161 |

All eight runs exceeded the proposed 14 ms GPU p95 budget. On AC power the 1440p Ember approach averaged 61.6 updates per second. Its update p95 at 2,610–2,640 m fell from 49.27 to 19.54 ms. The Port storm at 1440p ran slower on the repeat. Free physical memory fell to about 528 MiB near the end of that workload on a system with about 32 GiB of usable RAM. The initial runs and repeats also had different cache states. These are single observations and do not isolate battery throttling. Examine both physics and GPU work before changing quality defaults. Capture the same bend and weather transitions under controlled power and memory conditions to isolate the cost. No timing here establishes a speedup over v1.8.0.

From the built engine directory, use `node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --balanced --cut --repeat=1 --no-stills --kestrel-fast`. Append one of the following sets of arguments. Use a disposable profile and archive the logs after each run.

| Workload | Arguments |
| --- | --- |
| Ember Pass | `--size=2560x1440 --kestrel-approach` |
| Port Azure storm | `--size=3840x2160 --kestrel-rain --kestrel-half-input` |
| Port Azure storm | `--size=2560x1440 --kestrel-rain` |
| Ember Pass | `--size=3840x2160 --kestrel-approach --kestrel-base1440` |

The developer renderer starts from a 1080p base. The 4K Port run requested 50% of that base, but the upscaler required a 1920 × 1080 input, so the log reports 100% of the base. The two 4K workloads differ in both settings and scene. Compare matching inputs and scenes before deciding between the full base and a cap.

### Packaged display capture

An initial normal-mode capture with the bundled FrameView utility produced no display CSV. The game timed out on close and the test process was stopped. A separate safe-mode run with the portable Intel PresentMon 2.6.1 CLI and a process ID filter closed cleanly. It used the same laptop after the AC repeats. See the [display report](display.json). The capture used `--v1_metrics --qpc_time --no_track_input` on the main swap chain.

The safe-mode garage after preparation had 1,454 joined updates. PresentMon reported 684 displayed frames and 770 discarded frames. The display averaged 37.3 FPS, with p95 of 41.67 ms and p99 of 41.73 ms. This was a short 1280 × 720 garage sample with the normal safe-mode cap. It does not qualify racing performance or cover the high-resolution matrix.

### Check the display independently

1. Run the extracted `Kestrel.exe --kestrel-frame-log`. Record the process ID, driver, memory, refresh rate and VRR state. Capture PresentMon on the same machine and exit the game normally. Archive both CSVs from `logs` before another launch.
2. Run `python packaging/frame_report.py logs` to inspect the internal measurements. If several swap chains appear, select the main game chain with `--chain`. Select an uninterrupted completed warm lap from the frame log with `--first` and `--last`.
3. Add `--presentmon capture.csv --pid 1234 --capture-chain 0xABC --joined lap.csv`, substituting the actual PID and capture chain. The input needs `ProcessID`, `SwapChainAddress`, raw Present-start ticks in `QPCTime` or `PresentStartQPC`, an explicit `Dropped` indicator where available, and a displayed interval in ms in `DisplayedTime` or `msBetweenDisplayChange`. Export or convert to these units before joining. CPU start, seconds since launch and Present return times are different measurements.
4. Review the alignment and any missing rows before interpreting the numeric screen. The join requires the same process and chain, matches the nearest Present start within 1 ms and keeps duplicate, missing, discarded and unknown observations separate. GPU samples use the delayed profiler frame ID. The packaged renderer normally increments its counter before Present. The report matches render_frame to current_frame + 1 by default and rejects duplicate IDs or negative wake-to-Present times. Use --render-offset 0 only for a verified same-index trace. Inspect high intervals by route and transition. The numeric screen alone cannot certify a lap.

Each warm lap needs at least 59 displayed FPS, display p95 at most 17.50 ms, p99 at most 25 ms, GPU p95 at most 14 ms, at most one interval over 50 ms in five minutes and no recurring stalls. No resolution has been qualified against those limits yet.

## Windows retests

Two RTX 4070 laptops ran the same four Balanced workloads on AC power. The Core i9-13900H system used driver 572.61. The Core i7-13700HX system used 610.47 and a 2560 × 1600, 240 Hz panel. The latter ran the Windows release executable in a separate diagnostic configuration with the packaged launcher settings disabled. The driver numbers identify the systems. These comparisons cannot isolate the effect of changing drivers.

Each workload started a fresh process and ran three 600-update replays with one camera cut per pass. Each update advances the camera by 0.75 m. Ember starts at 2,370 m and Port starts at 0 m. Rates and p95 times are medians of the three passes. The final column sums slow updates across all 1,800 samples. GPU measurements use distinct positive samples matched by frame ID within each pass.

| Driver | Circuit | Output | Render base | DLSS input | Updates/s | Update p95 | GPU p95 | Over 50 ms |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| 572.61 | Ember Pass | 2560 × 1440 | 1920 × 1080 | 1593 × 896 | 71.0 | 16.81 ms | 16.24 ms | 0 |
| 572.61 | Ember Pass | 3840 × 2160 | 2560 × 1440 | 2124 × 1195 | 40.9 | 28.04 ms | 28.65 ms | 1 |
| 572.61 | Port Azure rain | 2560 × 1440 | 1920 × 1080 | 1440 × 810 | 73.9 | 15.10 ms | 14.66 ms | 10 |
| 572.61 | Port Azure rain | 3840 × 2160 | 1920 × 1080 | 1920 × 1080 | 37.6 | 30.71 ms | 29.67 ms | 14 |
| 610.47 | Ember Pass | 2560 × 1440 | 1920 × 1080 | 1593 × 896 | 80.0 | 12.50 ms | 12.77 ms | 0 |
| 610.47 | Ember Pass | 3840 × 2160 | 2560 × 1440 | 2124 × 1195 | 45.0 | 24.36 ms | 24.18 ms | 0 |
| 610.47 | Port Azure rain | 2560 × 1440 | 1920 × 1080 | 1440 × 810 | 80.0 | 12.50 ms | 11.89 ms | 3 |
| 610.47 | Port Azure rain | 3840 × 2160 | 1920 × 1080 | 1920 × 1080 | 43.5 | 24.62 ms | 24.82 ms | 8 |

- Both systems used reconstructed output. At 4K, Ember used a 1440p base and Port used a 1080p base. Neither system sustained 60 engine updates/s at 4K. No physical 4K display was tested on the release machine.
- On the i9, Port accounted for 24 of 25 updates over 50 ms. On the i7, all 11 were in the first 9 m of the initial Port storm passes. The longest was 57.57 ms. The next two passes at each resolution had none. A steady average can hide a visible hitch on entry.
- A separate 720p safe-mode garage retest on the i9 recorded 1,482 displayed frames, zero discards, 79.9 displayed FPS and a 15.75 ms p95 interval. That sample only covers the garage.

### Packaged drive on the i7 laptop

The unmodified Windows ZIP reached the garage in normal and safe modes. The first normal launch migrated an older test save. After updating the test reader to recognize the new save format, a second launch completed a 212.026 s Ember Pass Cup lap, recorded a time, pinned a replay and exited cleanly. Automated steering used the on-screen minimap in Arcade. This checks the drive and save path, with no claim about competitive pace.

- Balanced ran with an 80 FPS cap and reflections enabled. Output was 2560 × 1440, the base was 1920 × 1080 and input was 1593 × 896. The lap covered 15,774 engine updates at **74.39 updates/s**. The 95th percentile was 16.69 ms, the 99th was 18.15 ms and the maximum was 42.05 ms. No update exceeded 50 ms. The 2,610–2,640 m bend peaked at 18.45 ms.
- The [frame report](ember-lap.json) covers current frame IDs 2843–18616. It matched 15,558 updates with Present calls and flagged 135 frame ID discontinuities. Its percentiles cover that subset. GPU p95 was 16.42 ms, above the proposed 14 ms budget. The unmatched rows cannot be classified as display drops.
- Outside the timed lap, four updates over 50 ms occurred in the garage shortly after startup, with a peak of 102.77 ms. Safe mode reopened at 1280 × 720, retained the Cup time and showed the starting grid in both chase and bonnet views. Its return to the garage included a 57.70 ms update.

Windows denied non-admin access to the PresentMon trace session. Engine update and submission timings cannot establish what appeared on the panel. No high-resolution drive has qualified for a locked 60 FPS claim.

## Remaining hardware checks

- Repeat one cold and three paired warm runs at 1080p, 1440p and 4K on the laptop, a desktop GPU and a lower-end raster PC. Compare fixed 60 Hz, high refresh and VRR, and test input latency. Include native and reconstructed sizes. Track committed memory during repeated course changes. Check the Ember bend at 2,610–2,640 m, Port dry, rain and drying, Marina at night, Old Quay with a ghost and the remaining circuits at speed.
- No new ray-density, temporal reflection, local probe or pacing policy was enabled. Test those experiments with matched captures. Dynamic branch movement also remains open. Check the lowest camera, foliage motion, shore stability and rain visibility. Compare Windows barrier speeds, steering recovery, long scrapes, seams, reset and replay with the previous build.
- Upgrade a physical phone from v1.8.0 without uninstalling. Check saved settings, records, offline restart, portrait interruption, touch and thermal behaviour. Record temperatures and frame pacing for 20 minutes each in Auto and Battery Saver.
