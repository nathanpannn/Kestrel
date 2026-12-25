# Kestrel Motorsport circuit guide · v1.6.0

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

## What to look for

- **Alpine Ring** follows pine slopes below a broken snowline. Blue markers lead into the ice and snow section at roughly 780–1,020 m. Look for the pebbled lakeshore beyond it.
- **Red Mesa** opens with a sandstone arch. Layered cliffs give way to quarry equipment, windblown sand and isolated rock outcrops.
- **Port Azure** runs from the slipway into a working port. Look for crane hooks, stacked freight and warm warehouse windows.
- **Corsa Verde** trades the glass footbridge and crowded pit terraces for a tree-lined run into the woodland chicane.
- **Sakura GP** puts the observation wheel above the first left. Dark evergreens break up the pink cherry canopies before the paired lanterns.
- **Marina Lights** changes from gold to blue to orchid along the waterfront. Warm podium lights sit below cooler tower windows and stepped roofs.
- **Old Quay** pairs brick freight sheds and copper downpipes with glass towers. Shuttered loading bays mark the old exchange.
- **Cape Sol** starts on the seafront. Look for the striped lighthouse, a terraced village, sails and the stone aqueduct.
- **Ember Pass** takes you through a covered timber bridge at 130 m. A logging train crosses above the northern straight. Maples and firs line the return to the pits.

See [the v1.6.0 comparisons](screenshots/v160/art/README.md) for the Cedar grove, Blue galleries, lake, working port and customs house. For the earlier comparison see the [v1.4.0 gallery](screenshots/v140/README.md).

## Motion and performance

Windows moves the flags as a pair of meshes. Web and Android animate flag cloth and leaves in the vertex shader. All three rotate Sakura’s five wheel parts around one hub. On web and Android, turning off effects through the graphics profile also pauses these animations.

The shared 1,024 × 1,024 foliage atlas includes progressively smaller texture levels for distant trees. The web and Android renderer culls vegetation in tiles and can draw fewer triangles per tile at distance. Auto targets 60 FPS. Actual performance depends on the device and scene.

The Windows grass distance setting applies to groups of complete tufts. The default bake uses 128 m cells. Set KESTREL_GRASS_CELL to 0 or 256 before the world bake to test whole groups or larger cells. Recheck all venue and barrier limits after changing the bake.

## Editing the shared scenery

In [corridor.mjs](game/proving_ground/art/corridor.mjs), each zone stores start and end metres, bank (−1 or +1), name, prop set and linear RGB accent. Leave gaps between zones. In the [art directory](game/proving_ground/art/), edit `circuit.mjs` for pits and city landmarks, `alpine.mjs` for alpine terrain, `courses.mjs` for desert and harbour scenery, and `plants.mjs` and `atlas.mjs` for vegetation.

After [setup](README.md) and copying the updated game overlay into the engine directory, run these commands there.

```sh
node --max-old-space-size=4096 proving_ground/build_world.mjs
node proving_ground/check_patches.mjs
node proving_ground/check_track.mjs
node proving_ground/check_venues.mjs
```

The venue check reads all nine baked meshes, validates district groups and wheel pivots, and checks vertex clearance near the road. The separate track check verifies collision barriers. Course meshes in this release range from 203,183 to 378,584 triangles before culling, below the 400,000 triangle limit per course.

From the repository root, refresh and check the assets shared by the web game and Android package.

```sh
node --max-old-space-size=4096 web/bake.mjs build/SpartanEngine
node web/performance.test.mjs
```
