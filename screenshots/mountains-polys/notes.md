# Mountains and hidden faces

Headless Chrome, 1440×900, SwiftShader, day over ocean, reduced motion.
Same classic game from the bot simulation on turn 48 for both runs, with
8 settlements, 3 cities and 16 roads. Baseline d4b048c. The harness fed
the player view directly to scene.create and sync with an empty SVG overlay.
These are canvas captures, without the game UI.

For the board shot, reset renderer.info once before paint with autoReset
off and shadows marked dirty. Read renderer.info.render after the full
frame, including shadows and the water pass. Cached frames will differ.

| Tier | Triangles before | After | Saved | Calls before | After |
| --- | ---: | ---: | ---: | ---: | ---: |
| Medium | 219,624 | 217,716 | 1,908 | 78 | 78 |
| Ultra+ | 461,016 | 457,158 | 3,858 | 263 | 263 |

The biggest cuts per mesh are kiln caps (106 triangles per kiln on Ultra
and Ultra+), the five stacked hex bottoms (30 per land tile), the inner
tower and covered tower top (40 per classic tower), and collapsed summit
faces (16 per Medium peak, 25 on Ultra and Ultra+). The models were
already batched. Kept exposed rims and overhangs.

Compare before and after JPGs by tier number (0 Low, 1 Medium, 2 High,
3 Ultra, 4 Ultra+). Board is fit to screen. Top, default and low are
2.6× crops via camera zoom at 0, .777 and 1.29 radians from overhead.
The last angle uses a camera override to look across the board.
Look for the yellow city left of the ore, red settlement on the right
and clay in front. No obvious gaps there. Changed mountain shadows and
atmospheric effects can differ. The classic fixture doesn't cover gold
or the civilization skins. Gold and clay retain their stepped formation
profile. This was a targeted cleanup, so intersecting parts remain.
