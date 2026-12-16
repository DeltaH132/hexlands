# Game menu audio

Drop a loop-ready track at `public/audio/theme-main.mp3` and rebuild. Ogg and M4A with the same basename also work. The server lists available tracks under `audio/themes.json` and versions URLs by modification time and size. The production build copies only the three supported names.

Music waits for interaction and a live board. Lobby and finished games stay silent for music. Web Audio loops the decoded buffer, fades in over two seconds and fades out before suspension when hidden or leaving a game. Trim silence at the loop seam before export.

The game menu stores volume and mute independently per browser. Ambience covers 3D surf, woodland birds, pier calls, market crowds and thunder. Effects covers ship and construction chimes and the victory tune. The victory checkbox still applies.

## Verification

- Ran npm ci, npm run build and node --test test/ (307 passed).
- Headless Chromium at 1440×900 and touch 390×844. With a temporary two-second MP3, verified locked state before interaction, running source in pass and play, music gain 0.50 → 0.51 by keyboard → 0 by mute, with ambience and effects gains unchanged. Removed the tone.
- Missing-file runs requested only the manifest once per page, with no audio errors. The final menu screenshots are 1440-menu.png and 390-menu.png in 2D.
- Physical iPhone Safari, the final recording and its audible loop seam remain untested.
