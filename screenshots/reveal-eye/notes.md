# Reveal eye

Headless Google Chrome with SwiftShader, local pass-and-play. A browser-only fixture staged three players on Horizon with cities, settlements, routes and ships during a main turn. The positions were chosen for visibility and did not come from a legal playthrough. Terrain varies between sessions.

| Board | Desktop at 1440×900 | Emulated touch at 390×844 |
| --- | --- | --- |
| Medium | medium.png, medium-eye.png | phone.png, phone-eye.png, released.png |
| Ultra+ | ultra-plus.png, ultra-plus-eye.png | phone-ultra-plus.png, phone-ultra-plus-eye.png |
| 2D | 2d.png, 2d-eye.png | phone-2d.png, phone-2d-eye.png |

Each eye capture shows mouse hover or a held touch before release. Medium returned to normal on touch release. Space and Enter each raised the 2D layer and removed it on keyup. Separate layout checks included the eight-card Cities hand and City Improvements at desktop and phone widths.

The 3D board uses the existing projected SVG number discs above the canvas. The spotlight renders the live models after clearing depth and keeps those discs visible. The 2D board raises SVG copies. Both use the existing 200 ms fade.

No physical device or live multiplayer session was tested. The Horizon captures do not include knights or metropolises.
