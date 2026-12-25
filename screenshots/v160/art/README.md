# Trackside details and road repairs

Chrome WebGL captures at 1280 × 720, with the same car, route station and camera in each pair. The inspection camera looks across the rail from above the centreline. The number in each filename gives the approach distance from the start in metres, rounded up to the next route sample.

| Section | v1.4.0 | v1.6.0 |
| --- | --- | --- |
| **Blue galleries** <br>Recessed glazing and a lit ceiling above the promenade. | ![Blue galleries before](marina-1099-140.jpg) | ![Blue galleries after](marina-1099-160.jpg) |
| **Customs house** <br>Three arched portals, threshold tracks and recessed windows. | ![Customs house before](quay-126-140.jpg) | ![Customs house after](quay-126-160.jpg) |
| **Bonded yard** <br>Locking bars and gaskets on the freight doors. The middle bay stays dark. | ![Bonded yard before](harbour-946-140.jpg) | ![Bonded yard after](harbour-946-160.jpg) |
| **Cedar grove** <br>Looser pink clusters with shaded interior branches. | ![Cedar grove before](sakura-992-140.jpg) | ![Cedar grove after](sakura-992-160.jpg) |
| **Lake lookout** <br>Broken slabs at the waterline. | ![Lake lookout before](alpine-1220-140.jpg) | ![Lake lookout after](alpine-1220-160.jpg) |

## Two circuits carried forward from v1.5.0

| Cape Sol, approaching the 215 m station | Ember Pass, approaching the 130 m station |
| --- | --- |
| ![Cape Sol](cape-25.jpg) | ![Ember Pass](ember-25.jpg) |

## Road lighting

| Section | Decals, sun shadows disabled | Sun shadows, decals disabled | Combined |
| --- | --- | --- | --- |
| Sakura GP at 887 m | ![Repair](sakura-decals.jpg) | ![Tree shadow](sakura-shadows.jpg) | ![Combined Sakura](sakura-both.jpg) |
| Marina Lights at the start | ![Grid](marina-decals.jpg) | ![Lamp shadows](marina-shadows.jpg) | ![Combined Marina](marina-both.jpg) |

The patch ahead of the car on the right at Sakura disappears when decals are hidden. The angled marks across Marina's grid disappear when sun shadows are disabled. The test switches affect the entire scene, including roadside boards and the car's cast shadow. The separate contact shadow remains visible.

## Reproduction

Run these commands from the repository root with Chrome and Playwright Core available. The details pass places a side camera at each inspection point. The surfaces pass covers nine approaches, four showroom cars, the road layers and short high-camera sequences through Sakura and Marina at 20 and 45 m/s. The latter uses the reduced graphics profile. To reproduce the earlier views, use the seven-circuit venue list and v1.4.0 assets.

~~~sh
node web/visuals.mjs docs build/review160 details
node web/visuals.mjs docs build/review160 surfaces
~~~

Chrome completed 125 captures on v1.6.0. The earlier seven-circuit baseline provided 113 captures. These checks cover the web renderer. Windows reflection history and frame timing require separate native tests.
