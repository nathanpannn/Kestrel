# Kestrel 1.9.1 verification

The Windows x64 ZIP, offline web ZIP and Android APK share nine circuits and the same version. The signed APK upgraded over v1.9.0 in place on an Android 16 x86-64 emulator. The installation timestamp and saved garage selections survived. The signing certificate matches the earlier release.

## Changes

**For easier turns, pick Setup → Handling → Arcade.** Hold the accelerator and steer into a bend for help with entry speed. Above about 40 km/h, tap Space or Drift while steering, then keep steering briefly to carry the slide. Straighten up, countersteer or brake to cancel. New drivers still start in Simulation.

- Refreshed ground, planting, rock and shoreline details across the nine circuits.
- Windows refreshes an already loaded sky once when rain changes cloud cover, prepares the rain emitters earlier, reduces the 4K lens and bloom buffer sizes, and handles simultaneous opposite-side impacts without counting a continuous barrier scrape twice.
- Web and Android add assisted drift taps, improved corner entry and a wet surface that dries gradually. Mobile weather is visual only.
- Older compatible replay files, garage settings and Cup records carry forward.

## Driving and scene checks

The Windows test uses the release executable from a fresh ZIP extraction with developer commands enabled for automation. It switches worlds, holds W, checks speed and distance, and captures the chase camera. Speeds below show the first passing sample, which depends on polling time. Each sample covers a short start. Chrome ran the web ZIP locally. Android used the touchscreen gas pedal and returned to the garage through the pause screen.

| Circuit | Native triangles | Windows km/h | Chrome | Android |
| --- | ---: | ---: | --- | --- |
| Alpine Ring | 229,888 | 18.5 | Pass | Pass |
| Red Mesa | 231,531 | 18.5 | Pass | Pass |
| Port Azure | 257,900 | 18.6 | Pass | Pass |
| Corsa Verde | 349,142 | 18.7 | Pass | Pass |
| Sakura GP | 391,778 | 18.5 | Pass | Pass |
| Marina Lights | 393,126 | 18.6 | Pass | Pass |
| Old Quay | 366,488 | 18.7 | Pass | Pass |
| Cape Sol | 359,509 | 18.5 | Pass | Pass |
| Ember Pass | 371,986 | 18.5 | Pass | Pass |

Venue, barrier, patch, vehicle and route checks passed. The Ember support check covered 2,016 reference centres and 29,088 additional centre and edge samples. Maximum vertical error was 4.035 cm with no missing ground. This measurement is specific to the sampled Ember supports.

![Windows circuit starts](windows.jpg)

![Android circuit starts](android.jpg)

The initial Windows nine-map check used Safe Mode with raster lighting. After the cloud fix the nine-map check used Balanced with three additional circuit changes. The normal shader bake produced 233 shaders and the combined cache after Safe Mode held 245. All 36 standalone vehicle checks passed, including the Arcade drift tap, wet braking, independent side impacts and continuous rail contact. Windows loaded prior compatible clips through v1.9.0 and rejected a fabricated future build. Chrome also passed the Cup and garage migration checks.

The first attempt to time a second game while Arcade was actively rendering timed out. This attempt and a timed-out Alpine replay were excluded. The older instance was then minimized for all benchmark rows. The v1.9.0 and v1.9.1 runs were sequential. The pre-fix rows are earlier development builds from this session, with full lens effects unless marked otherwise. A no-lens control was followed by a full-lens repeat. Both showed a burst of seven or eight slow updates on cloud-cover changes. The final binary preserves the full lens setting and avoids restarting all eight sky filtering passes when only cloud cover changes. No unambiguous speedup can be inferred from this session.

## Windows diagnostics

Intel Core i7-13700HX, RTX 4070 Laptop, driver 610.47, AC power. The panel is 2560 × 1600. Larger and 16:9 outputs were rendered off screen. The earlier Arcade game remained open and minimized for the timed passes, with its resource allocations still resident. Results can differ from a single running game.

Balanced, 80 update cap, fixed camera route with a camera switch, no frame generation. Each pass contains 600 game updates. Rates and 95th percentiles are medians of the listed runs. GPU times use distinct completed queries from the selected span. The slow update counts and ID breaks sum all runs. A repeated or skipped engine frame ID is not proof of a dropped display frame.

| Build and scene | Output | Base | Input | Runs | Updates/s | Update p95 ms | GPU p95 ms | Updates over 50 ms | First 9 m | ID breaks |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| v1.9.0 Ember | 2560×1440 | 1920×1080 | 1593×896 | 3 | 59.3 | 28.26 | 31.65 | 5 | 0 | 4 |
| v1.9.0 Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 73.7 | 20.02 | 19.86 | 8 | 7 | 22 |
| v1.9.0 repeat Port rain | 2560×1440 | 1920×1080 | 1440×810 | 2 | 66.0 | 24.02 | 27.77 | 7 | 3 | 28 |
| v1.9.1 pre-fix A Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 41.2 | 31.43 | 31.57 | 11 | 8 | 0 |
| v1.9.1 pre-fix B Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 37.6 | 40.95 | 40.52 | 24 | 7 | 8 |
| v1.9.1 pre-fix lens off Port rain | 2560×1440 | 1920×1080 | 1440×810 | 2 | 75.0 | 16.77 | 19.82 | 0 | 0 | 10 |
| v1.9.1 pre-fix C Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 77.4 | 13.22 | 12.81 | 0 | 0 | 26 |
| v1.9.1 pre-fix A Port rain | 3840×2160 | 1920×1080 | 1920×1080 | 3 | 28.6 | 48.44 | 49.13 | 63 | 14 | 0 |
| v1.9.1 final Ember | 2560×1440 | 1920×1080 | 1593×896 | 3 | 73.7 | 20.37 | 26.35 | 1 | 0 | 10 |
| v1.9.1 final Port rain | 2560×1440 | 1920×1080 | 1440×810 | 3 | 79.5 | 12.68 | 12.92 | 1 | 0 | 19 |
| v1.9.1 final Ember | 3840×2160 | 2560×1440 | 2124×1195 | 3 | 32.8 | 46.88 | 45.42 | 60 | 0 | 0 |
| v1.9.1 final Port rain | 3840×2160 | 1920×1080 | 1920×1080 | 3 | 28.1 | 46.84 | 45.77 | 46 | 0 | 0 |

The GPU timings and engine update rates do not measure displayed FPS. These sessions do not qualify a 60 FPS claim, an improvement at native 4K or a fix for every first-rain hitch. The shipped defaults keep the 1080p base cap. For slower systems try the 60 FPS setup. Higher bases and native 4K are optional.

## Remaining checks

Physical Android upgrade and thermal endurance, additional PCs, a native 4K display, HDR, VRR, fixed 60 Hz presentation, input latency and long uninterrupted driving sessions remain unverified. No presentation scheduler change was made. The offscreen rain replay forces wetness and does not qualify the complete live Changing Grip weather cycle. The two laptops from the earlier release were not both retested.
