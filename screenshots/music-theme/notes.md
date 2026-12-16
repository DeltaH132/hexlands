# Game menu audio

The original 320 kbps recording is at `public/audio/theme-main.mp3`. Rebuild after replacing it. Ogg and M4A with the same basename also work. The server lists available tracks under `audio/themes.json` and versions URLs by modification time and size. The production build copies the supported theme files and both effects.

Music waits for interaction and a live board. Lobby and finished games stay silent for music. Web Audio loops the decoded buffer, fades in over two seconds and fades out before suspension when hidden or leaving a game. The player skips short silent padding and blends 12 ms of the opening into the tail in memory.

The game menu stores volume and mute independently per browser. Ambience covers 3D surf, woodland birds, pier calls, market crowds and thunder. Effects covers ship and construction chimes, point and setback cues and the victory tune. The victory checkbox still applies.

## Verification

- Ran npm ci, npm run build and node --test test/ (311 passed).
- Headless Chromium at 1440×900 and touch 390×844. With a temporary two-second MP3, verified locked state before interaction, running source in pass and play, music gain 0.50 → 0.51 by keyboard → 0 by mute, with ambience and effects gains unchanged. Removed the tone.
- Missing-file runs requested only the manifest once per page, with no audio errors. The final menu screenshots are 1440-menu.png and 390-menu.png in 2D.
- The 7,245,321-byte MP3 matched the attachment and production copy by SHA-256. Headless Chromium opened the board while the versioned audio request was held, then decoded 181.133 seconds when released.
- Rendered across the real loop in Chromium Web Audio at 44.1 kHz. The original 33 ms leading silence disappeared at the seam. The largest channel jump dropped from 0.06054 to 0.00023 on a full-scale range of ±1.
- Physical iPhone Safari and subjective listening remain untested.
