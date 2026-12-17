# TV polish

## TV and controllers

The TV uses the desktop player panels, turn portrait, awards, dice, map, Chronicle, City Improvements table and game menu. Open ☰ for graphics, board mode, audio, the join QR, seat management and replay controls. The public projection contains no hands, decks, private receipts or private upgrade choices. Public event captions animate at the bottom of the screen. Paid resources fly to player panels and steals show a card back. Setbacks take priority over point sounds when they coincide.

The controller keeps the fan and action buttons on screen together. Board switches the central cost sheet to the map. Placement opens the map automatically. The controller suppresses the full-screen roll prompt and audio settings. Standard games keep their audio and board.

Both phone experiences get responsive spacing for the fan, actions and safety label, safe-area handling, a highlighted Your move cue, vibration where supported, a screen wake lock, larger trade responses and a resume ping with token-based rejoin if an open socket stops answering. A saved colour preference travels in the existing join message. Colours are allocated in arrival order with an available fallback. The waiting room marks your seat. The TV join form keeps the existing portrait picker, supports Enter from the name field and accepts a QR-prefilled code. No new WebSocket types. GUEST_TYPES is unchanged.

## Checks

- npm ci, npm run build and node --test test/ passed, including 320 tests. Added tests for combined spectator cues, hidden receipts, public castle levels and conflicting colour preferences.
- Headless Google Chrome with SwiftShader and separate browser contexts. Local Node server, real /ws and /play/ws connections. A temporary external fixture completed setup with the repository bot, seeded hands and stacked rolls for production and a seven. No fixture code ships. Screenshots include several fresh rooms.
- Three controllers joined, the TV started play, Ada rolled, built a road, bought a development card, traded with Bo and ended her turn. Bo rolled seven, moved the bandit and stole a card. Cam rolled and ended the turn, returning play to Ada. Reloading Ada's controller rejoined seat zero. Used UI controls for joining, starting, rolling and accepting a trade. Other moves were submitted as act messages on the connected controllers. A separate Castles & Raiders game exercised an event roll.
- Instrumented AudioContext, Audio and document.createElement('audio') before page load. Each controller had zero creations throughout. TV and standard phone games each created three contexts and one audio probe after interaction. Audio output was not auditioned.
- The TV menu accepted a graphics quality change, ArrowLeft changed Effects from 100 to 99, Enter switched to 2D, Escape dismissed the menu and the camera button restored 3D.
- Chrome portrait viewports were 390×844, 375×667 and 430×932. The short variants subtract 110 CSS pixels to approximate browser chrome. Standard mobile checks used an online room with two bots. These are viewport simulations. Physical Safari toolbars, sleep, vibration, wake lock and the HattAuth proxy still need device or staging verification. The run did not exercise every award or progress card.

## Screenshot index

- tv720.png, tv1080.png, settings.png, flat.png, chronicle.png
- dice.png, gains.png, build.png, dev.png, deal.png, theft.png
- cities.png, citiesEvent.png, citiesPhone.png, citiesSmall.png
- join.png, roll.png, trade.png, pick.png
- phone375.png, phone390.png, phone430.png and short375.png, short390.png, short430.png
- normal375.png, normal390.png, normal430.png and normalShort375.png, normalShort390.png, normalShort430.png

Outside public/, server.js handles colour preferences, shared/engine.js supplies the public HUD and event data, and test/ and screenshots/tv-polish/ contain checks and evidence. No game rules or 3D geometry changed.
