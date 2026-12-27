# Kestrel Motorsport circuit guide · v1.10.0

## Garage and camera controls

The studio lighting makes it easier to compare paint and trim across cars. Open **Materials** to see grey, white, black, paint, glass and asphalt samples together. The samples are visual references for each renderer. Lighting and reflections vary by platform.

| Action | Windows | Web and Android |
| --- | --- | --- |
| Inspect the car | **Q** or **Angle** cycles five views | **Q** or tap to cycle five views. Drag across the car to orbit and scroll to zoom. |
| See material samples | **L** or **Materials** | **L** or **Material reference** |
| Hide the interface | **F6** in the garage or on track | **F6** or the hide button. Tap to return. Hidden touch pedals release automatically. |
| Change driving view | **V** cycles views and **C** recentres. **Q** toggles high chase. In replays **V** switches between chase and bonnet. | **V** or **CAM** cycles close chase, high chase and bonnet. Replays add a cinematic view. |
| Reduce camera motion | **Z** or **Stable** in the garage | **Z** or **Stable camera** in setup or pause |

The chase camera adjusts its height and distance for each car. Stable mode removes speed-based field-of-view changes. On Windows it also suppresses wind shake and the low parked angle. Press **F7** while stationary in chase view to start or stop a slow orbit. On web and Android, Stable mode removes body lean and pitch from the camera and pauses wind and water ripples.

## Circuit landmarks

Each lap has four stretches of distinctive scenery. Use the gaps between them to pick out the next landmark. The ranges below are metres along the centreline from the start of the route. They mark scenery placement, so you may see tall landmarks well before you reach them.

| Circuit and lap length | First stretch | Second | Third | Fourth |
| --- | --- | --- | --- | --- |
| **Alpine Ring** · 2,513 m | Cable station 208–412 | Cold proving lane 757–1,036 | Lake lookout 1,192–1,466 | Summit timing 1,902–2,140 |
| **Red Mesa** · 1,800 m | Sunstone arch 140–304 | West quarry 468–686 | Wind farm 922–1,125 | High pass 1,390–1,590 |
| **Port Azure** · 1,712 m | Slipway 156–315 | North breakwater 522–757 | Bonded yard 946–1,130 | Harbour control 1,490–1,604 |
| **Corsa Verde** · 3,315 m | Race control 235–450 | Pine avenue 808–1,081 | Woodland chicane 1,725–1,926 | Club straight 2,580–2,791 |
| **Sakura GP** · 3,703 m | Observation wheel 174–365 | Cedar grove 892–1,170 | Lantern walk 1,775–2,075 | East garden 2,840–3,110 |
| **Marina Lights** · 4,036 m | Gold promenade 260–496 | Blue galleries 1,081–1,417 | Orchid plaza 2,014–2,283 | Yacht club 3,040–3,302 |
| **Old Quay** · 2,021 m | Customs house 126–294 | Foundry yard 502–684 | Switching station 1,090–1,290 | Signal box 1,510–1,740 |
| **Cape Sol** · 3,409 m | Beacon point 152–365 | Upper terrace 935–1,110 | Aqueduct road 1,895–2,290 | Sailing club 2,900–3,190 |
| **Ember Pass** · 3,420 m | Timber crossing 264–475 | Railway cut 818–1,080 | Maple bend 2,045–2,300 | Fire lookout 2,820–3,175 |

## What to look for in v1.10.0

- **Alpine Ring** · Blue markers lead into the ice and snow section at roughly 780–1,020 m. Beyond it, turquoise shallows meet wet stone slabs and loose pebbles.
- **Red Mesa** · Sandstone layers run through the arch pillars. Fragments collect at the foot of the stepped quarry.
- **Port Azure** · Warm lamps mark the slipway. Look for rust beneath the hinges and wear around the locking bars in the bonded yard.
- **Corsa Verde** · Clearings break up Pine avenue. Needle litter gathers around trunks above the drainage channel.
- **Sakura GP** · Cherry crowns vary in width around the cedar grove. Fallen petals dot the darker soil under the trees.
- **Marina Lights** · Gaps between illuminated timber piles break up the blue waterfront below the towers.
- **Old Quay** · Recessed brick joints, timber floors and worn thresholds give depth to the three customs house arches.
- **Cape Sol** · The reef darkens offshore. Broken foam clings to the wet edges of rock stacks below the lighthouse.
- **Ember Pass** · Look for dark metal joints on the covered bridge at 130 m, then moss, damp ledges and loose shale in the railway cut.

Earlier captures show the [v1.4.0 to v1.6.0 comparisons](screenshots/v160/art/README.md) and the [v1.4.0 gallery](screenshots/v140/README.md).

## Materials and water

All three editions share the same bank shapes, shoreline depths and landmark geometry. Water is an opaque scenic surface. The shore stays fixed as the light moves across it. The four waterfronts sit outside the barriers and leave the driving surface dry.

**Windows** packs surface normals, roughness and cavity shading into shared textures. Press **G** in the garage to open Graphics. **Terrain detail** and **Water detail** each offer Low, Balanced and High. Higher settings extend the distance at which fine detail remains visible. **Surface textures** switches between Detailed and Simple for scenery. Ray-traced reflections require compatible hardware and the Reflections option. The fallback uses environment lighting.

**Web and Android** use baked colour variation for slopes, damp stone and contact shading. The renderer adds fine grain and ripples when frame time permits. At the lightest setting the water keeps its depth colours and angle-dependent sky reflection. The highest desktop browser setting adds simulated streaks from dock lights. These editions use WebGL without hardware ray tracing.

## Motion and performance

Windows moves the flags as a pair of meshes. Web and Android animate flag cloth and leaves in the vertex shader. All three rotate Sakura’s five wheel parts around one hub. On web and Android, turning off effects through the graphics profile also pauses these animations.

The shared 1,024 × 1,024 foliage atlas includes progressively smaller texture levels for distant trees. Web and Android cull vegetation in tiles and reduce distant detail. Auto targets 60 FPS by adjusting resolution, shadows, vegetation range and effects. Battery Saver caps rendering at 30 FPS. The Android app also responds to thermal warnings where the device reports them. On Windows, **60 FPS setup** selects a 60 FPS cap, lowers rendering resolution and disables ray-traced reflections. Actual performance depends on the device and scene.

The Windows grass distance setting applies to groups of complete tufts. The default bake uses 128 m cells. Set `KESTREL_GRASS_CELL` to 0 or 256 before the world bake to test whole groups or larger cells. Recheck all venue and barrier limits after changing the bake.

## Editing the shared scenery

In [corridor.mjs](game/proving_ground/art/corridor.mjs), each zone stores start and end metres, bank (−1 or +1), name, prop set and linear RGB accent. Leave gaps between zones. In the [art directory](game/proving_ground/art/), edit `circuit.mjs` for pits and city landmarks, `alpine.mjs` for alpine terrain, `courses.mjs` for desert and harbour scenery, and `plants.mjs` and `atlas.mjs` for vegetation.

[terrain.mjs](game/proving_ground/art/terrain.mjs) shapes the verges and samples the height of triangulated banks for planting. [water.mjs](game/proving_ground/art/water.mjs) stores depth in the first UV component and tint in the second. Keep material names aligned with the [Windows profiles](game/source/car/kestrel_materials.inl) and [web and Android profiles](web/surface.mjs).

After [setup](README.md) and copying the updated game overlay into the engine directory, run these commands there.

```sh
KESTREL_SUPPORT_FILE=support.json node --max-old-space-size=4096 proving_ground/build_world.mjs
node proving_ground/check_patches.mjs
node proving_ground/check_track.mjs
node proving_ground/check_venues.mjs
node proving_ground/check_terrain.mjs support.json
```

The venue check reads all nine meshes, validates districts, wheel pivots, water levels and depth ranges, and checks vertex clearance near the road. The track check verifies the collision barriers. Each must stay below 400,000 triangles and at or below 1,024 groups.

From the repository root, refresh and check the assets shared by the web game and Android package.

```sh
node --max-old-space-size=4096 web/bake.mjs build/SpartanEngine
node web/landscape.test.mjs
node web/render-profile.test.mjs
node web/performance.test.mjs
```

## Timing a drive

Launch the Windows game with `--kestrel-frame-log`, drive, then quit normally. Keep both CSV files from `logs` together when archiving a test. The first file tracks engine updates, simulation waits, delayed GPU samples, distance, weather, rain work and actual dimensions. The second contains raw compositor counters. Gaps or repeated IDs do not establish a complete display cadence. The logger is opt-in and stops after 240,000 samples.

In a built developer checkout, run the following commands from the engine root. Use a fresh output directory for each drive.

```sh
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --no-stills --full-lap --kestrel-60 --tracks=ember,harbour
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --no-stills --balanced --cut --kestrel-approach
node tools/mcp/spartan_engine/kestrel_visuals.mjs --trace --no-stills --balanced --kestrel-rain
python tools/car_validation/frame_report.py --compact logs/kestrel-frames.csv
```

The report also accepts a trace JSON file or the runner's console log. The short Ember approach starts at 2,370 m. Use `--kestrel-slow` or `--kestrel-fast` to step at 20 or 45 m/s at 60 updates per second. A full lap overrides the approach. On Port Azure, `--kestrel-rain` holds the visual weather steady for replay comparisons. The live three-lap event checks transitions and scoring.

Change one variable per run. Compare `--kestrel-stock-workers`, `--kestrel-fresh-grid`, `--kestrel-full-rain`, `--kestrel-half-rain`, `--kestrel-no-spray`, `--kestrel-no-reflections`, `--kestrel-no-bloom` or `--kestrel-no-lens` against a run at the same output, base and input dimensions. Check the rain and particle columns. A centreline replay cannot measure spray from a live tyre contact patch.
