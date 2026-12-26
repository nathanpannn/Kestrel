# Kestrel 1.8.0 test report

## Windows at 1920 × 1080

On the RTX 4070 Laptop GPU, the packaged Windows game completed the Old Quay Cup and ghost drive, three-lap Port Azure event and full Ember Pass drive at **59.94–60.00 engine updates per second** on the 60 FPS setup. All six completed laps kept the same 1920 × 1080 output, 1920 × 1080 render base and 1286 × 723 DLSS input. The screen was set to 240 Hz. Frame generation was off. The driver was 610.47.

| Completed drive | Updates/s | Update p95 | Update p99 | Worst | GPU p95 | Updates over 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Old Quay Cup](cup.md) | 60.00 | 16.67 | 17.10 | 18.05 | 8.18 | 0 |
| [Old Quay ghost](ghost.md) | 60.00 | 16.79 | 17.20 | 17.99 | 6.37 | 0 |
| [Port Azure dry](weather.md) | 60.00 | 16.68 | 16.81 | 17.58 | 7.19 | 0 |
| Port Azure heavy rain | 59.94 | 16.68 | 17.17 | 38.84 | 9.15 | 0 |
| Port Azure drying | 60.00 | 16.68 | 17.01 | 17.75 | 8.77 | 0 |
| [Ember Pass](ember.md) | 59.99 | 16.69 | 17.07 | 28.72 | 8.59 | 0 |

Times are milliseconds. These are game updates recorded during timed driving. On the [separate presentation observations](presentation.md), submission p95 was 17.21–18.68 ms. Adjacent DXGI sync observations reached a p95 of 20.83 ms in rain and on Old Quay. Some IDs were missing. The proposed 17.50 ms displayed p95 target is **unconfirmed**. These observations cannot guarantee locked 60 FPS.

The live Ember Pass drive took 210.50 seconds. Its 2,370–2,675 m stretch averaged 60.00 updates/s with a worst update of 17.13 ms. The 2,610–2,640 m bend peaked at 17.03 ms and 3,300–3,410 m at 19.81 ms.

The [first Old Quay attempt](memory.md) stopped after the minimap capture took 2.1 seconds under memory pressure. Free physical RAM fell below 350 MB. The interrupted attempt had six updates above 50 ms with a maximum of 296.8 ms. No physics wait exceeded 20 ms on those six frames. The completed Cup and ghost drives used separate fresh processes after memory recovered.

The Cup [finish](cup.jpg) and [pinned replay](replay.jpg) were checked along with sector practice, retry, reopen, seek, camera selection and half speed. The weather run recorded 19,911 timed updates and a [clean three-lap finish](finish.jpg). Cup records stayed unchanged. Rain averaged 0.97 on lap two, falling to 0.03 on lap three while surface wetness averaged 0.34. The rain grid's 95th percentile was 0.06 ms in all three phases. Peak emission was 35,987 drops/s, with an estimated peak of 80,000 active particles.

| Dry | Heavy rain | Drying |
| --- | --- | --- |
| ![Dry](dry.jpg) | ![Rain](storm.jpg) | ![Drying](drying.jpg) |

The test resized the client from 1280 × 720 to 1920 × 1080. The new [resolution readout](graphics.jpg) showed the intended render base and input. Restart preserved the 60 FPS settings, base cap and reduced lens effects.

[Safe mode](safe.jpg) was tested on the same laptop with ray tracing disabled. On the first launch, an early screenshot showed the HUD before the 3D scene appeared. The driver logged two G-buffer pipeline preparations of roughly 18 seconds. The scene appeared when preparation finished. The repeat launch showed the track in both chase and bonnet views.

## Windows replay comparisons

The [first six runs](replay.md) separate v1.7.0, two scheduler experiments and the selected build. Replay rates measure developer replays in isolated copies of the release files, with a fixed camera path. Comparisons used 1920 × 1080 and frame generation off. The older build exposed the input size but did not log the render base separately.

- **Run 1** measured the prior release on complete Ember and Port laps. Ember averaged 59.65 updates/s with zero over 50 ms. Port averaged 56.21 with one over 50 ms.
- **Runs 2 and 3** used development builds. One extra dispatcher worker produced 17 long updates on Ember, all with long physics waits. The original worker pool under background load also produced 17 long updates, one with a long physics wait. Neither run identifies a single cause for all stalls.
- **Run 4** used the final scheduler. The dedicated simulation thread drains the queue without extra workers. Ember averaged 59.99 over 6,840 updates. The 2,370–2,675 m and 3,300–3,410 m windows both averaged 60. Port averaged 60.00 over 3,423 updates. Neither lap had a frame over 50 ms.
- **Run 5** used short 600-update tests on the seven remaining courses and Ember last, changing the camera during each run. All averaged 60.00 with no updates over 50 ms. The short Ember test covers the start of the lap only.
- **Run 6** used Balanced at 1440 × 810 input, full rain and wetness, 45 m/s nominal replay speed and a camera change. Port averaged 77.95 updates/s. Its p99 of 32.26 ms missed the 80 FPS stretch goal.

## Matched full laps and rain experiments

[Three warm pairs](warm.md) alternated v1.7.0 then v1.8.0 at 60, with a camera change in pair two. Every run completed 6,840 Ember Pass updates. All six averaged 60.00 updates/s when rounded to two decimals. Neither build produced an update above 50 ms. The new release held its target with the terrain changes, without a measurable gain in average rate in this comparison. The final v1.8.0 lap overlapped background video encoding near the end.

Selected renderer pass medians from the sampled profiler scopes, in milliseconds, are shown below. Each cell lists the old and new measurements in that order. These samples can overlap, so adding the columns would not yield frame time.

| Pair | G-buffer | Material resolve | Fog injection | Upscaling | Traced shadows |
| --- | --- | --- | --- | --- | --- |
| 1 | 2.54 / 2.85 | 2.46 / 2.79 | 2.12 / 2.44 | 1.03 / 1.01 | 0.60 / 0.65 |
| 2, camera change | 2.06 / 1.88 | 1.97 / 1.81 | 1.94 / 1.78 | 1.04 / 1.00 | 0.53 / 0.55 |
| 3 | 2.42 / 2.38 | 2.33 / 2.33 | 2.05 / 2.02 | 1.05 / 1.02 | 0.60 / 0.63 |

The [individual effect tests](effects.md) held visual rain and road wetness at 1.0 in Balanced. The first six 45 m/s passes ranged from 77.54 to 78.07 updates/s. The reflection-off sample had lower GPU p95 than the reference, 8.76 versus 11.75 ms. The 48,000 and 24,000 drop settings gave similar update rates. The default is 36,000. Tests 7 and 8 with lens effects or bloom disabled ran during other video work. They produced 6 and 7 long updates respectively and should be kept separate. A replay cannot reproduce the live contact spray workload. The 20 m/s rain pass averaged 77.96. The short Ember approaches from 2,370 m at 20 and 45 m/s averaged 80.00 on Balanced.

These are laptop measurements from one Windows installation. The earlier release's published storm drive used a lower internal resolution and a different cap. It is not a matched control. The runs include background activity that varied naturally. A controlled second-PC load comparison, additional desktop and lower-end raster GPUs, 1440p and 4K timing, a second monitor and the complete native versus reconstructed motion review remain unverified.

## What changed on the circuits

All nine courses retain the v1.7.0 routes. The venue, car, surface patch and closed barrier checks passed. The largest course is Marina Lights at 394,346 triangles before culling. All courses remain below 400,000.

At Ember Pass, 439 of the original 2,016 points differed by more than 5 cm under the original support definition. The final survey includes the newly identified railway ground at 945 m. Under that definition, the prior mesh had 434 differences over 5 cm and 186 over 25 cm. The replacement covered every original centre and had **zero over 5 cm**. Peak deviation was 3.57 cm. Across 29,088 new centre and edge probes, the peak was 4.04 cm. The buried patch at 2,534 m now sits within 0.01 mm of its target. Side and overhead checks covered 945, 1,343 and 2,534 m.

All 335 shared water positions agreed on depth and wind exposure. See [Cape Sol](cape-shore.jpg), [Ember Pass](ember-shore.jpg) and [Port Azure rain](harbour-45-view0-rain.jpg). The optional extra planar camera remains deferred to protect the frame budget.

## Browser and Android

Chrome on the test laptop opened all nine tracks. The short browser benchmarks measured 236–240 FPS at 1280 × 720 and 239–240 FPS at 1688 × 780. Both measurements use the laptop GPU. Peak tracked texture allocation in the loading test fell from 24,466,604 to 22,107,308 bytes. The offline web ZIP grew from 41.54 to 42.43 MB. The rain comparison covered four cameras at 20 and 45 m/s on desktop and phone layouts. It checked lens reduction, central visibility, settings persistence, simulated thermal pressure and Battery Saver.

![Web starting grids](webgrid.jpg)

The Android emulator installed the signed update over v1.7.0, retaining its installation timestamp, car, course and graphics selection. Touch acceleration and landscape views were checked on every circuit. The original Android pass used the build before the replay migration fix. The final APK was installed in place again and tested on Ember Pass and Alpine Ring, including background and resume. The emulator ran below 60 FPS. No physical phone was available for sustained Auto or Battery Saver measurements.

![Android driving checks](android.jpg)

Session checks included the Windows graphics profile migration, Cup timing, saved laps and replays. Across web and Android, the v1.7.0 recorder and v1.8.0 reader agreed on 72 pinned and recent recordings covering four cars and nine tracks. Damaged clips and incompatible circuit revisions were rejected.
