# Phone touch checks

On bb89af3 the touch implicitly captured the SVG. At six pixels the camera moved capture to the wrapper. The SVG's lostpointercapture bubbled to the wrapper with buttons still down and cleared drag. The wrapper then received pointerup and its own capture loss. The board already had touch-action none.

The camera now ignores descendant capture loss, tracks movement and release on document across redraws, and clears on cancellation, wrapper loss, blur or mode exit. Taps keep their SVG targets. Two touches zoom by distance ratio and the remaining finger resumes dragging. The eye already blocked context menus but lacked WebKit selection suppression and touchstart cancellation. Added those protections, explicit release/cancel handling and play-screen selection rules with text exceptions.

## Headless Chrome

390 × 844, Playwright iPhone 13 UA, mobile and touch enabled, software WebGL. Three engine bots played to turn 20. A local test harness injected room snapshots with advancing sequence numbers through the client's WebSocket message handler to redraw HUD and minimap. No live server traffic.

| 15 drags | pointercancel | lostpointercapture | SVG loss while down | Projection changed on late moves |
| --- | ---: | ---: | ---: | ---: |
| Before | 0 | 33 | 15 | 0/15 |
| After | 0 | 33 | 15 | 15/15 |

Three rounds of fast, slow (2 px then 450 ms), two room refresh cases and second finger pinch/release. Final run also refreshed before threshold and reset camera between trials because successive pans after zoom reached the pan limit. Capture transfers are expected. The other 18 losses were releases.

After 1.5 seconds the eye had the revealing class and selection was empty (hold.png). After release the class cleared and selection remained empty (release.png). Chrome also had empty selection before the fix. Check Safari callouts, magnifier, edge gestures and actual touch feel on an iPhone.

npm ci succeeded. node --test test/ passed all 303 tests including the camera regression.
