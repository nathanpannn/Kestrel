# v1.4.0 visual checks

These are local Chrome WebGL captures at 1280 × 720. The studio pair uses the same angle and paint. The driving views sample the generated centreline. They do not measure Windows performance.

| Original fascia | Revised fascia |
| --- | --- |
| ![Lower corners before the join change](before-berlinetta-hero.jpg) | ![Joined bumper and grille](after-berlinetta-hero.jpg) |

The black inlets below the four projector lenses on each side and the horizontal carbon splitter are intentional. Follow the orange outer cheek from the lamp to the splitter. The black steps that used to cross the cheek are gone. The [reduced-detail normal view](review-berlinetta-low-normal-0.7.jpg) shows the panels without their paint or lamp colours.

| Section | What to inspect |
| --- | --- |
| [Sakura bend](review-sakura-248-0--1-04.jpg) | Both halves of the asphalt repair are visible to the right of the car. |
| [Marina start](review-marina-0-2-1-20.jpg) | Bonnet view under the suspended lamps. Their angled shadows still cross the road. |
| [Sunstone approach](review-mesa-25.jpg) | Contrast between the underside of the arch, the ledges and sand. |
| [Yacht club approach](review-marina-25.jpg) | Visibility of the guide strip and the warmer windows. |

Run these from the project root with Playwright Core and Chrome installed. The panels run compares stock, solid, normal and wireframe materials at two levels of detail. The review run captures seven starts, three approach distances and short sequences in both travel directions for each driving view.

~~~sh
node web/visuals.mjs docs build/panels panels
node web/visuals.mjs docs build/review review
~~~

For Windows, use the generated engine checkout and set KESTREL_BUILD, KESTREL_GPU and KESTREL_DRIVER in the environment. Run the existing visual harness with --laps and --ab, repeating with --quality for the full-resolution series. The harness writes PNG files and a JSON report. Check moving reflections on the target hardware before making any claim about temporal stability.

## Windows driving checks

The game built from 4e8d3ea ran headlessly on an RTX 4070 Laptop GPU with driver 32.0.15.7261. Output was 1920 × 1080 with frame generation off. The figures below are median FPS from ten profiler readings per short acceleration run. Performance used 1286 × 723 internally and Quality used 1920 × 1080. The Quality runs fell short of 60 FPS. The 120 FPS cap limits the faster results.

| Course | Performance | Quality |
| --- | ---: | ---: |
| Alpine Ring | 111.3 | 32.8 |
| Red Mesa | 120.0 | 32.7 |
| Port Azure | 120.0 | 32.2 |
| Corsa Verde | 120.0 | 31.3 |
| Sakura GP | 119.6 | 30.8 |
| Marina Lights | 120.0 | 30.8 |
| Old Quay | 120.0 | 35.4 |

Compare the [Performance](win-performance.jpg) and [Quality](win-quality.jpg) images in table order, left to right. The first five starts use the Kestrel 2.0, followed by the Vela R and Swift 1.6. The [capture data](windows.json) includes the graphics settings, CPU and GPU timings and memory readings at each capture. These snapshots cannot establish lap-time percentiles, peak memory or comparative speed against v1.3.0.

### Night highlights

The [lighting comparison](win-lights.jpg) shows Marina on the left and Port Azure on the right. From the top, the rows show the Performance baseline, motion blur enabled, bloom disabled, ray-traced reflections disabled and reconstruction method 1. Each variant starts from baseline. The Kestrel 2.0 is travelling at about 22 km/h. Exposure settings are 0.54 at Marina and 0.46 at Port Azure.

Turning off ray-traced reflections produced the largest change to the rear deck, roof and road highlights. The lamps remain visible when bloom is disabled. A frame-by-frame test through turns and camera cuts is still needed to check for detached reflections.

### Release checks

The extracted Windows ZIP launched normally and in safe mode and exited cleanly in both. The separate native session test covers all 28 pairings, restart, interrupted saves, truncated ghosts and rollback. The packaged browser test covers seven starts, replay and saved selection. Before publication, complete a Cup lap, replay and restart in the packaged Windows UI, test physical controller disconnection, and verify an offline in-place upgrade of the signed Android package. A second GPU, extended warm laps and higher resolutions remain unmeasured.
