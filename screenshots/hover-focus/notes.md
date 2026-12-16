# Player focus

Headless Google Chrome with SwiftShader, using a browser-only three-player Horizon fixture in local pass-and-play. Pieces and turn state were staged for sight lines. The fixture did not play a legal sequence of turns.

- At 1440×900, medium.png and ultra-plus.png show the board after rotating to a low angle. The matching -1, -2 and -3 captures hover the red, blue and gold cities respectively. Compare the upright blue road at the left end of the blue route with the red city in the baseline. The road shows through the city in both -2 images.
- 2d.png and 2d-1.png show the SVG board before and during red focus. The SVG pair uses a separately randomized terrain layout with the same piece placements.
- phone.png shows Medium at 390×844 after holding the blue city and releasing. Touch input was emulated in Chrome.

The focus pass shares live models, materials, lights and shadow maps. It clears depth after water and weather, then draws a black screen quad followed by just the selected owner's meshes. SVG labels fade away so they cannot cover focused pieces. The minimap and game controls remain visible. In 2D a pointer-transparent SVG layer holds a black rectangle and copies of the selected seat's pieces.

npm ci succeeded. All 298 tests passed with node --test test/. Low was also checked for hover, drag clearing, placement-mode suppression, long-press toggling and tap-away clearing. High and Ultra use the same path and were not captured separately. No physical phone or live multiplayer session was tested.
