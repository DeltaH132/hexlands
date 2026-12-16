# Knight watchtowers

Headless Google Chrome on localhost port 3897 with a browser-only pass-and-play fixture. The upper row shows active ranks 1–3 from left to right. The lower row shows the same ranks inactive.

- 1440×900 — medium.png and low.png show 3D, vector.png shows 2D.
- 390×844 — phone.png shows 2D, actions.png shows the tapped rank 2 tower, phone3d.png shows Low.

Medium and higher use the scene animation tick unless reduced motion is enabled. Still images capture one frame. Low and SVG use fixed flames. Tall towers can sit close to number labels depending on camera angle.

npm ci succeeded and node --test test/ passed all 291 tests. The fixture checks rendering and selection. Move, displacement and chase were not manually played through.
