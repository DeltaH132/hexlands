# TV and desktop camera motion

Baseline aca1109. Chrome 159.0.8154.58, Linux headless, SwiftShader, DevTools 4× CPU slowdown, device scale factor 2. Viewports below are CSS pixels. This machine has software WebGL. The timings include GPU-process backpressure on the main thread. They cannot establish the frame rate on Apple Silicon.

## Method

- Run the unbundled app locally. Save one three-player classic engine game at turn 16 with no pending prompt. Replay its joined and room messages through a browser-only socket stub using the corresponding spectator or seat-zero view. No additional room events during sampling.
- Use default graphics settings. Wait for 3D startup, then warm up for seven seconds per size. Let /tv orbit. On the normal game dispatch a primary left-button drag on the board wrapper and sinusoidal horizontal pointer moves every animation frame, bypassing native pointer capture for synthetic input. Verify changing board projection throughout. Emulate a coarse pointer for the 390×844 phone.
- Record DevTools timeline and V8 samples over a 12-second timer. Slow frames can delay timer delivery. Count long tasks via PerformanceObserver (50 ms threshold). Measure consecutive requestAnimationFrame timestamps in that window, rounded to milliseconds, with nearest-rank p95. The very slow large baselines have few samples, so their p95 is the maximum observed.
- Repeat at 1440×900 with WebGL draw, clear and blit calls suppressed for five seconds of sampling to separate DOM and scripting costs from software rasterization. This diagnostic retains the normal scene traversal, camera, SVG and HUD. It is not a game FPS measurement.

## Findings

The board transform used an inherited CSS property. Every change propagated into thousands of SVG descendants, including the invisible 2D art. The minimap also passed its heading to its descendants. Neither the minimap artwork nor the HUD was rebuilt on every frame. Hover picking already skips drags. The active HUD had no visible backdrop blur. TV event notices use Web Animations opacity and translation, and room updates drive their creation. No popup was needed to reproduce the stalls. Shadows already use manual updates. Focus blur and advanced weather are inactive in this High scene.

## Changes

- Register the board projection, minimap heading and label transform as non-inheriting. Move each token’s pips, circle and number together under one transform, with a single shadow in 3D. Cache label anchors between board edits and reuse matrix storage. Keep the independent token animation transforms and the SVG hit targets.
- Advance the TV orbit only while running, with a 100 ms delta limit after stalls. Restart at the framed yaw after a pick.
- Keep High's scenery and 4× MSAA. Cap High at 1.25× on TV and 1.5× on desktop with a 2.4 megapixel target and a 1× floor. After sustained frames over 23 ms, reduce the cap once by 20% until resize or a graphics change. The SVG and HUD stay at display resolution. The phone keeps its Medium default. Ultra and Ultra+ keep their higher density.

## Isolating the browser work

At 1440×900 with WebGL draws suppressed, the largest style recalculation touched 2,746 elements on TV and 2,674 on desktop before, then 30 and 28. Average time for those large UpdateLayoutTree events fell from 36.3 to 2.3 ms on TV and 34.0 to 1.3 ms during drags. V8 sampling also showed querySelectorAll in the original orbit loop. The cache eliminated that repeated scan. As a control, injecting just the projection and heading CSS registrations into the baseline at its original 2520×1575 resolution also produced 33 ms median and 50 ms p95 for both cameras with draws suppressed. This isolated property inheritance as the main browser-side cause. The built client retained 18 upright round number faces, active minimap rotation and 2D/3D switching in both views.

| Without WebGL draws | Median ms before → after | p95 ms before → after | Long tasks before → after |
| --- | ---: | ---: | ---: |
| TV orbit | 67 → 33 | 67 → 50 | 83 → 0 |
| Desktop drag | 67 → 33 | 83 → 50 | 78 → 0 |

A second check without CPU slowdown, also with WebGL draws suppressed, recorded zero long tasks and 33 ms median and p95 in both views. Headless rendering still includes software compositing.

## Full WebGL results

| Camera and viewport | Median ms before → after | p95 ms before → after | Long tasks before → after | Frame intervals before → after |
| --- | ---: | ---: | ---: | ---: |
| TV orbit 1440×900 | 1483 → 583 | 1517 → 633 | 9 → 22 | 9 → 21 |
| TV orbit 2560×1600 | 4633 → 1083 | 4766 → 1633 | 3 → 11 | 3 → 11 |
| Desktop drag 1440×900 | 1450 → 650 | 1583 → 683 | 10 → 20 | 9 → 19 |
| Desktop drag 2560×1600 | 4283 → 1308.5 | 4350 → 1867 | 3 → 10 | 3 → 10 |
| Phone drag 390×844 | 167.0 → 117.0 | 200 → 133 | 75 → 101 | 74 → 100 |

The original High drawing buffers were 2520×1575 and 4480×2800. After adaptation they ended at 1440×900 (TV) or 1567×979 (desktop) and 2048×1280 (both large views). The 2560 runs include the transition. The phone's Medium buffer stayed at 487×1055 with no MSAA. The 2560 baseline shaded 24 times as many pixels as the phone, before counting multisampling. A baseline desktop run at 1440×900 forced to Medium (1800×1125, no MSAA) recorded 417 ms median, 433 ms p95 and 30 long tasks, versus 1450 ms median on High. Even with an identical HUD and graphics tier, tripling the desktop buffer area roughly tripled frame time. The strongest size-dependent effect here was WebGL fill cost. CSS inheritance was the largest independent CPU issue and also affected the phone.

The higher full-run long-task counts reflect more frames completed while essentially every frame still stalled in software rendering. Neither 60 fps nor zero long tasks was achieved on this host. Recheck on the owner's MacBook Air with GPU acceleration, including visual sharpness at the lower resolution, sustained orbit after shader warmup and actual room transitions.
