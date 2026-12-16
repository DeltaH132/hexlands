# Small fixes A

Compared origin/main at 20b9841 with this branch in headless Google Chrome at 1440×900. Each JPEG has a before- and after- partner. A local test harness rendered the 3D scene on the same turn-23 fixture with roads, settlements, cities and a central gold tile. Weather captures include the client SVG number markup projected over the canvas. The harness omits the rest of the game UI.

## Sea life and mine

- path1 shows the projected sea-level positions of the first dolphin (cyan) and whale (dashed gold) sampled every 100 ms for 165 seconds. The other dolphins follow at staggered intervals. Both old tracks crossed the islets. Both new tracks coincide outside the rocks. The harness used 0.49× to fit the full circuit.
- The animals now follow the schooners at 0.039 radians/s (previously 0.115 for dolphins and 0.047 for the whale). Their angles relative to the first ship are 0.85, 1.04, 1.23 and π radians. Even with three ships the nearest ship stays at least 0.85 radians away. The jump, dive and pitch cycles are unchanged.
- gold shows the mine at 2.5× without the number overlay. Each RGB channel is the mean of 9041963 and e5fe121, rounding halves up. The three rock colours are #323134, #4a484a and #636162, the cap is #555355 and the spoil is #4a494a. Gold highlights are unchanged.

## Weather

Unprefixed modes show Ultra+ at the default 1× view, which is also the game's minimum zoom. wide- uses a test-only 0.78× view. ultra- checks the shared effects at Ultra. Changes follow the projected scene alpha, including pieces and islets. Open water keeps full strength. Timing and particle counts are unchanged.

| Capture | Before | After over opaque scenery |
| --- | --- | --- |
| clear | Cloud shadows reached 10.6% plus a second 16% layer on Ultra+. | Peaks of 4.24% and 6.4%. Warm drifting haze reduced by 60%. |
| mist | Sea mist blended 6–38% grey across the board. | 2.4–15.2%, preserving more tile contrast. |
| rain | Full streaks, cool tint and grey veil. | Streaks at 72% size and 46% opacity, tint at 60%, veil and lightning at 40% strength. |
| snow | Winter dust blended up to 71% pale blue and flakes crossed pieces at full size. | Dust peaks at 29%. Flakes use the same size and opacity reductions as rain. |
| autumn | Orange tint could replace up to 94% of foliage colour. | Peak about 55%, retaining green detail. |
| auto | Passing showers and seasonal changes used full overlays. | Same timing with the above reductions. Captured at 38 s during showers. |
| storm | Raid darkening and up to 33% cloud tint on Ultra+. | Darkening at 60% strength and cloud tint up to 13.2%. |
| morning | Ultra+ dawn cloud tint reached 24%. | Peak 9.6%. |

Storm and morning are transient effects. The harness forced their shader inputs for comparison. No separate fog mode exists. The camera fly-through and local waterfall spray remain unchanged. These effects, the animated animals and the changed mine palette are specific to 3D.

Checks passed with npm ci, node --test test/ (311 tests), and npm run build.
