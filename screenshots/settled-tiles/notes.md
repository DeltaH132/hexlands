# Settled tiles

The renderer reads occupied corners from the public buildings map. Any seat and
any building type count, including a city with a metropolis. Roads, ships and
knights do not settle plots. Desert, sea, harbours and the caravan are independent.

| Plot | Added on settlement, where the detail level and layout include them |
| --- | --- |
| Wood | Cut logs and lumberjack |
| Sheep | Fences and the black-and-white sheepdog in layout 0. Sheep graze in both states. |
| Brick | Brick stacks, kilns, firelight and smoke |
| Ore | Portal, timberwork, track, lamps and rolling cart |
| Wheat | Mill with blades and trim, granary or silos, sheaves and farmer |
| Gold | Both mine structures, supports, rails, lantern, loaded cart and crates. The grey outcrop and gold veins remain. |

Harvest workers also require a ready plot. The civilization packs customize
playable pieces, with no additional tile props. Existing detail tiers retain
their own selection of scenery. The dog is static on Low and Medium. Higher
tiers animate its stride, crouch and dart along the flock's perimeter and
nudge the grazing arc away from it.

## Chrome captures

Headless Chrome with SwiftShader, day over ocean, 1440 × 900. The harness
fed engine player views to the 3D scene with an empty SVG. These canvas
captures omit the game UI, including the SVG numbers and targets.

- 1-start.jpg and 1-mid.jpg show Medium. 4-start.jpg and 4-mid.jpg show Ultra+.
  The same three-seat classic game used a seeded random stream (273, LCG
  1664525/1013904223) and normal builder bots. Turn 37 has eight settlements,
  one city, eleven roads and fifteen occupied resource plots.
- The first bot settlement on corner 32 touches wood, wheat and brick.
  4-home450.jpg shows the home rising, 4-pause1100.jpg shows the pause,
  4-props1480.jpg shows construction on the three tiles, and 4-built2050.jpg
  shows the result. File times are milliseconds from placement on a controlled
  animation clock. The home takes 940 ms, followed by 300 ms of quiet, then
  a staggered 680 ms rise with dust (300 ms on Low). Last-corner removal
  reverses the rise over 300 ms. Reduced motion uses a 220 ms fade.
- 4-{wood,sheep,brick,ore,wheat,gold}-{wild,settled}.jpg are zoomed
  Ultra+ views on the Chase map with controlled building fixtures. The
  sheepdog is at the lower left of the flock in 4-sheep-settled.jpg.

## Full-frame renderer.info.render

Compared with f0cb3c3. Fresh scene per snapshot, autoReset disabled, reset
immediately before paint, shadows dirty. Includes the shadow and water passes.
Cached frames and different layouts will vary.

| Scene | Triangles before | After | Calls before | After |
| --- | ---: | ---: | ---: | ---: |
| Medium start | 169132 | 162628 | 18 | 14 |
| Medium turn 37 | 202780 | 201060 | 64 | 68 |
| Ultra+ start | 374568 | 349680 | 103 | 29 |
| Ultra+ turn 37 | 441464 | 433974 | 237 | 225 |

The occupied props share one indexed batch. The batch and dog add draws on
Medium when the mills are already active. Unsettled props and cleared
miniatures are excluded from draws. The geometry pass drops wholly buried
faces, tests convex containment and fits bases to the terrain function.
It does not perform exact Boolean cuts at partial intersections or certify
every inherited miniature against the tessellated surface.

npm ci, node --test test/ (318 passed), npm run build. Additional Chrome
smoke checks covered Low, High, Ultra and reduced-motion Ultra+. Snapshot
and clock tests cover removal, instant restoration and upgrades. Live network
rejoin and interactive SVG picking were not exercised end to end.
