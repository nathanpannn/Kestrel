# Kestrel 1.10.0 verification

The Windows x64 ZIP, offline web ZIP and Android APK share nine circuits and the same version. The signed APK upgraded over v1.9.1 in place on an Android 16 x86-64 emulator. The installation timestamp and saved garage selections survived. The signing certificate matches the earlier release.

## Changes

**A new optional graphics mode keeps your selected resolution steady.** In the Windows garage press **G** and change **Distant detail** to **Adaptive**. On web and Android choose **GPU Budget** in Graphics. Both watch GPU time over two-second windows, back off after sustained load and restore detail after ten stable seconds. Fixed settings remain available. Browsers without GPU timing support use fixed settings in this mode.

- Windows adjusts distant shadows and reflections. The garage shows the accepted input, render base, output and last measured GPU window.
- Web and Android adjust shadows and water detail. The touch layouts keep the driving controls clear of the setup panel.
- The nine circuits share surface definitions, with new ground cover and foundation details, moving treetops at Ember Pass and Sakura GP, and revised wet-road and water shading.
- Arcade keeps the easier turn entry and short drift tap from v1.9.1. Choose **Setup → Handling → Arcade**, steer above 40 km/h and tap **Space** or **Drift**. Simulation is still available and remains the default for new players.

## Driving and scene checks

The Windows test uses the release executable from a fresh ZIP extraction with developer commands enabled for automation. It switches worlds, holds W, checks speed and distance, and captures the chase camera. Speeds below show the first passing sample, which depends on polling time. Each sample covers a short start. Chrome ran the web ZIP locally. Android used the touchscreen gas pedal and returned to the garage through the pause screen.

| Circuit | Native triangles | Windows km/h | Chrome | Android |
| --- | ---: | ---: | --- | --- |
| Alpine Ring | 229,892 | 18.7 | Pass | Pass |
| Red Mesa | 231,531 | 18.4 | Pass | Pass |
| Port Azure | 257,900 | 18.3 | Pass | Pass |
| Corsa Verde | 349,148 | 18.4 | Pass | Pass |
| Sakura GP | 391,840 | 18.5 | Pass | Pass |
| Marina Lights | 393,550 | 18.4 | Pass | Pass |
| Old Quay | 367,692 | 18.3 | Pass | Pass |
| Cape Sol | 359,949 | 18.6 | Pass | Pass |
| Ember Pass | 372,136 | 18.6 | Pass | Pass |

Venue, barrier, patch, vehicle and route checks passed. The Ember support check covered 2,016 reference centres and 29,088 additional centre and edge samples. Maximum vertical error was 4.035 cm with no missing ground. This measurement is specific to the sampled Ember supports.

![Windows circuit starts](windows.jpg)

![Android circuit starts](android.jpg)

The Windows nine-map check used Balanced rendering. Native session tests covered save migration through v1.9.1 and the opt-in GPU controller. Steady, hot, missing and duplicate timing samples, interrupted windows and recovery were exercised separately. The GPU controller is experimental. No 60 FPS guarantee applies.

See the [Windows render path and experiments](render-path.md) for buffer dimensions, optional developer switches and fallback behavior.

## Windows diagnostics

Intel Core i7-13700HX, RTX 4070 Laptop, driver 610.47, AC power. The panel is 2560 × 1600. Larger and 16:9 outputs were rendered off screen. The earlier Arcade game remained open and minimized for the timed passes, with its resource allocations still resident. Results can differ from a single running game.

Balanced, 80 update cap, fixed camera route with a camera switch, no frame generation. Each pass contains 600 game updates. Rates and 95th percentiles are medians of the listed runs. GPU times use distinct completed queries from the selected span. The slow update counts and ID breaks sum all runs. A repeated or skipped engine frame ID is not proof of a dropped display frame.

| Build and scene | Output | Base | Input | Runs | Updates/s | Update p95 ms | GPU p95 ms | Updates over 50 ms | First 9 m | ID breaks |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v1.10.0 final Ember | 2560×1440 | 1920×1080 | 1593×896 | 3 | 68.1 | 22.94 | 23.95 | 1 | 0 | 3 |
| v1.10.0 final Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 51.4 | 26.72 | 26.73 | 0 | 0 | 6 |
| v1.10.0 final Ember | 3840×2160 | 2560×1440 | 2124×1195 | 3 | 28.4 | 49.05 | 48.85 | 68 | 0 | 0 |
| v1.10.0 final Port rain | 3840×2160 | 1920×1080 | 1920×1080 | 3 | 36.2 | 36.35 | 40.40 | 7 | 0 | 0 |

The GPU timings and engine update rates do not measure displayed FPS. These sessions do not qualify a 60 FPS claim, an improvement at native 4K or a fix for every first-rain hitch. The shipped defaults keep the 1080p base cap. For slower systems try the 60 FPS setup. Higher bases and native 4K are optional.

## Performance by route position

![Offscreen update time by course position in two releases](timings.svg)

[Download the ten longest updates from each run](slow-updates.csv). These 240 records include route distance, physics wait and delayed GPU sample IDs. The GPU sample is associated with its own frame ID. Tests used the same requested scene settings on one laptop at different times. Temperature, GPU clocks and background load varied. The chart shows what happened in these runs. It cannot isolate the cost of a specific change.

## Optional settings and scenery

The experimental Adaptive probe at Port Azure used a separate 600-update 4K rain replay without a camera cut. It recorded detail levels 0, 1, 2 (0 is full detail, 2 is the maximum saving). Measured input, base and output stayed at 1920 × 1080 → 1920 × 1080 → 3840 × 2160. This confirmed a detail change without a resize. The 60 FPS setup was tested separately at 1440p output on the same storm. Those two runs produced 50.4 and 44.3 engine updates/s. It uses a lower input scale and environment reflections. These runs are excluded from the Balanced comparison.


- The bake inspected 1,088 groups across nine venues. Each received a material rule or an explicit exclusion. Native and web exports use the same source mesh hashes.
- Software WebGL checks sampled Port Azure twice with dry Marina Lights between runs, plus moving and static crowns at Ember and Sakura. At 320 × 180, the two Port checks ended with 12 textures and 453 geometries each. Both Marina checks ended with 12 textures and 776 geometries. These are resource counts at sampled poses, not a long-session memory measurement.
- Five landscape touch layouts were checked from 568 × 320 to 932 × 430. Small screens scroll to the explanatory text. The garage graphics choice survived a reload.
- The Windows drive switched through all nine maps and revisited Port, Marina and Ember. The Android emulator drove in Battery Saver. Chrome and Android checks used the packaged assets.
- The developer matrix runner checks accepted input dimensions and rejects mismatches. The complete four-path matrix, extended alternate-weather tests, full matched motion capture set and per-pass attribution are still open. The optional weather and reflection experiments remain off by default.

## Remaining checks

Physical Android upgrade and thermal endurance, additional PCs, a native 4K display, HDR, VRR, fixed 60 Hz presentation, input latency and long uninterrupted driving sessions remain unverified. No presentation scheduler change was made. The offscreen rain replay forces wetness and does not qualify the complete live Changing Grip weather cycle. The two laptops from the earlier release were not both retested.
