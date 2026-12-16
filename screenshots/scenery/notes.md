# Scenery review

Each before/after pair is a 1440 × 900 Chromium WebGL capture of the board's life() scenery on the same classic board. The baseline uses the original origin/main modules. A temporary orthographic preview isolates the models against flat water with representative day and night lighting. These are component previews. They omit the game's final water, sky grading, shadows, HUD and camera effects.

- medium and ultraplus show the lamp three seconds into the sweep with day and night intensity inputs.
- falls and tower show three matching angles on each route, 0.22 radians apart. The longer interval between frames on the new loop reflects the slower speed.
- birds follows the first gull of the eastern pair after one second. The flock glides for most of each five-second cycle.

Low previously omitted both skerries. It now draws only the lighthouse skerry with a constant warm lamp. The ship clearance test samples 720 angles on classic and every sea map. In-game interaction and frame rate still need a live visual check.
