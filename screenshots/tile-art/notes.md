# Tile art review

Compare before and after PNGs by suffix. The baseline is 4eb7584. All captures are 1440×900 Chromium WebGL renders of the same Tides & Sails Chase fixture with constant RNG 0.314 and a settlement on corner 3 of the first pasture.

- medium and ultra-plus show the whole board.
- wood, brick, gold and sheep show Ultra+ details at 420 pixels per board unit.
- flock1 through flock4 show one-second intervals from 1 to 4 seconds. The sheep still uses the first frame.

The capture harness calls the board renderer directly, fixes the simulation clock and centers the orthographic camera for each detail. Yaw is −0.16 and tilt is 0.777 radians throughout. The app shell and SVG number labels are omitted. These images show tile art only. Hover, eye reveal, minimap and road connectors were not manually exercised.

Trees and kilns shrink uniformly. Clay has lower relief, and chimney smoke starts at the smaller stacks. Gold has dark stone and one batch of metallic, faintly emissive nuggets. Occupied sites hide overlapping rigid props while the terrain slopes down. Four instanced sheep per pasture share a path between the center and edges, with pauses at each turn. Low uses a stationary pose.

npm ci succeeded and node --test test/ passed all 298 tests. An additional local check populated all vertices and edges, checked rigid prop heights and finite flock transforms, then verified exact restoration across geometry levels 0–3.
