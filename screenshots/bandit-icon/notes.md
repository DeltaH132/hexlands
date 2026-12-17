# Bandit caravan on phones

Headless Google Chrome at 390 × 844 CSS pixels, touch emulation, reduced motion, local development server. Chrome had no WebGL context, so the game used the 2D board. A browser-only fixture supplied seeded three-seat Classic views through the real client renderer, with an eight-card hand, a stacked 3 + 4 roll, and opponents on opposite corners of wheat 4. The fixture ran actions through HexEngine and intercepted outgoing messages locally. It did not exercise a live room or proxy.

| State | Normal game | TV controller at /play |
| --- | --- | --- |
| Before, client.js from aca1109 | [Game](game-before.png) | [Controller](controller-before.png) |
| Discard after rolling 7 | [Game](game-discard.png) | [Controller](controller-discard.png) |
| After, legal placements | [Game](game-move.png) | [Controller](controller-move.png) |
| Tap wheat 4, preview both victims | [Game](game-confirm.png) | [Controller](controller-confirm.png) |
| Choose who to steal from | [Game](game-picker.png) | [Controller](controller-picker.png) |
| Theft notification | [Game](game-popup.png) | [Controller](controller-popup.png) |
| Activity log | [Game](game-log.png) | [Controller](controller-log.png) |
| Knight card | [Game](game-knight.png) | [Controller](controller-knight.png) |
| Tides & Sails land and sea choices | [Game](game-sea.png) | [Controller](controller-sea.png) |

Both Classic boards had 18 legal targets. The wheat target measured 59 × 68 pixels in the game and 56 × 64 on the controller. Tapping it and cancelling sent no action. Tapping again and confirming produced exactly one moveRobber action for that tile and opened the steal picker. Blue and yellow dots identify eligible opponents using public hand counts. Motion-enabled clients pulse the gold outlines. Sea choices have no wagon.

The two-seat Tides & Sails game screenshot shows the dice result overlapping part of the awards strip. That separate HUD layout is unchanged. No protocol or server changes.
