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
