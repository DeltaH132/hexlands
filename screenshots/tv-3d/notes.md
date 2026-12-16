# tv-3d notes

## 1. Phone 2D ports (commit 911239c)
Cause: on compact boards (max-width 600px or max-height 500px) harbour signs are drawn 1.25x bigger
(ships.css `scale:1.25`), but the SVG viewBox stayed the desktop size, so the outer signs were cut off at the
edge of the board (or fell outside it on wide sea maps). They also carried the `#sh` drop-shadow filter on a
CSS-scaled `transform-box:fill-box` group, which mobile WebKit is known to drop. Fix: on compact boards the viewBox
grows to cover every port sign plus its stroke, the filter is removed there, and the ratio text is slightly
larger. Desktop viewBox and styling are unchanged (`normal1440.png`).

- normalbefore.png / normalafter.png: normal game, 390x844, 2D
- phonebefore.png / phoneafter.png / phonepocket.png: TV-mode phone, 390x844
- normal320.png: 320 px wide

## 2. TV uses the 3D board
- client.js no longer skips the 3D layer on /tv (phones still do). Quality defaults to High on the TV
  (coarse-pointer Medium default no longer applies there), saved choice is kept; the 2D/3D toggle and the
  3D graphics picker sit in the TV's top-left corner (#tvCamera). WebGL failure falls back to 2D as on desktop.
- TV highlights: the 3D layer draws the same SVG legal targets the phone player is choosing; when a choice is
  open the camera snaps back to the framed default view. Between actions in the main phase the camera does a
  slow ambient orbit (off with reduced motion, and paused while picking, during trades or pending prompts).
- 3D dice on the TV now follow the real 3D board (dice.js no longer guesses from localStorage).
- Portraits on TV seats, emotes over the 3D board, minimap in the TV panel, "Match report" button after a win.
- Phones: portrait picker on the join screen and emote buttons in Chat & log are now available (needed so the TV
  has something to show). Phone board stays 2D.

Screenshots (1920x1080, two phone controllers):
- lobbybefore.png / lobbyafter.png: TV lobby
- pickbefore.png / pickafter.png: phone player choosing a settlement spot (2D before, 3D highlights after)
- mainafter.png, mediumafter.png, tvdefault.png: mid-game 3D board (High and Medium)
- diceafter.png: 3D dice over the TV board; robberafter.png: robber targets in 3D; movedafter.png: after moving it
- tvemote.png: emote from a phone over the 3D board; phonejournal.png: phone emote buttons
- fallbackafter.png: TV switched to 2D; webgloff.png: TV with WebGL unavailable
- phonelobby.png / phonewaiting.png: phone join screen with portrait picker

## server.js change (and why)
- GUEST_TYPES adds 'portrait' and 'emote': phones connect through /play/ws, which refused both, so phone
  portraits and emotes could never reach the TV. The existing handlers still validate seat, data and rate.
- Host message gets `report` after the game is over: E.spectate withholds the chronicle by design, so the TV
  had no data for the match report. Only the public board frames, numeric stats and vpTarget are sent, and
  only when phase is 'over'. test/persistence.test.js covers both.

## Known gaps
- Ambient camera is a gentle orbit rather than the full Spectate swoop tour (the tour hides the overlays the TV
  needs); the Spectate/Explore tour buttons are not on the TV.
- Checked in headless Chrome with SwiftShader only, not a real TV or iPhone Safari.
