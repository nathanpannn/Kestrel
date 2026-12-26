# Kestrel Motorsport 1.7.0

[Changes and driving controls](../../README.md) · [Circuit guide](../../VISUALS.md)

## Gameplay and assets

All three packages use the same nine routes. The packaged Windows centrelines are byte-for-byte identical to v1.6.0. All nine closed barrier pairs, road patches and vehicle meshes passed the build checks. Sakura GP was the largest scenery mesh at 387,988 triangles and 206 groups, within the 400,000 triangle and 1,024 group limits. Water has one dedicated mesh on Alpine Ring, Marina Lights, Port Azure and Cape Sol. At Port Azure the bank follows the bulge in the straight. The former overlapping water rectangle has been removed.

Native session tests covered all 36 car and course combinations, graphics profile migration, event records, saved clips and scoring. The six web test suites cover driving, containment, replay and practice, graphics and thermal limits, and packed assets. All 56 files used by the Android game match the web ZIP. The web ZIP also includes the GitHub Pages marker.

## Comparing scenery groups

The release uses 128 m grass groups. At 180 m range, averaging over 5,784 route points, that gives 13.11 candidate groups and 1,623 candidate triangles. At 256 m, 7.41 groups include 2,316 triangles. Unsplit grass includes 8,815 triangles. Each crossed pair of blades stays together.

The [comparison tool](../../game/proving_ground/compare_cells.mjs) also builds optional Marina zinc and Sakura bark meshes. It joins triangles sharing positions and preserves each part as a unit, including UV seams. The original material name stays intact for shader and distance lookup. These estimates count groups whose bounds intersect a 250 m circle. They exclude frustum, shadow and occlusion tests.

| Material | Original triangles | 256 m groups in range | 256 m triangles | 128 m groups in range | 128 m triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Marina zinc | 109,940 | 6.93 | 37,043 | 15.62 | 29,323 |
| Sakura bark | 83,136 | 6.14 | 25,349 | 13.59 | 19,103 |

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
