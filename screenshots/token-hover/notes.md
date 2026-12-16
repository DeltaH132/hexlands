# Number token hover and hold

Headless Google Chrome with SwiftShader, reduced motion and a seeded local three-player game. The browser fixture staged turn 18 with a red city, two settlements and three roads around the central wheat 10. It did not play through a legal sequence. The second 10 above and left makes it easy to check the selection boundary.

- Compare `before-medium.png` and `after-medium.png`, then the corresponding `ultra-plus` and `2d` pairs at 1440×900. The original 3D hover drew circles at both 10s and their buildings. The new wash affects just the selected tile, its disc and the adjacent pieces. The original SVG board had no token hover.
- The matching `-touch.png` pairs show 390×844 Chrome touch emulation after a 540 ms hold and release. Originally the mouse-only circle did not appear on touch. Hold for 400 ms to toggle the new highlight, or tap away to clear it.
- `after-low.png` and `after-low-touch.png` also show the lowest tier. It reuses the board cache after the 175 ms transition.

The comparison started on 20b9841. Main advanced during capture, so some later shots include the caravan. The branch rebased cleanly onto 8c3d751. npm ci, node --test test/ (311 passed) and npm run build succeeded. Separate Chrome checks covered eye reveal, drag clearing and a second hold in Low and 2D, plus the H odds map on Low.

High and Ultra share the same rendering path. The fixture did not exercise expansion pieces, build previews or robber placement separately. No physical phone or live multiplayer session was tested.
