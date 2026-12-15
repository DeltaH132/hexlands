# Card art

Every card face in the game has an art slot. Until a picture is added, the slot shows an
empty frame in the card's colour with the built-in icon. Pictures added here show up
everywhere that card appears: the hand, draws, steals, progress card reveals, the trade and
discard dialogs, the cards dialog and the rulebook.

## Adding a picture

1. Save the picture in this folder as `<id>.webp` (preferred) or `<id>.png`, using an id
   from the tables below, for example `brick.webp` or `progress-alchemy.png`.
2. Add the file name to `manifest.json`:

   ```json
   {
     "files": ["brick.webp", "progress-alchemy.png"]
   }
   ```

3. Reload the game. The server reads `public/` on every request, so no restart is needed.

Only files listed in `manifest.json` are loaded, so the browser never asks for pictures that
don't exist. A file that is in the folder but not in the manifest is ignored. Names must be
lowercase letters, digits and dashes, ending in `.webp` or `.png`.

## Sizes

- **Card art** (every card id): the art window is **3:2 landscape**. Recommended
  **900 × 600 px**; at least 600 × 400. The picture is cropped to fill the window
  (`object-fit: cover`), so keep the subject in the middle and leave some margin.
  Card names and descriptions are drawn by the game, so don't put text in the picture.
- **Card back** (`back`): **portrait 0.72:1**, recommended **720 × 1000 px**. It fills the
  whole face-down card.
- **Board tiles** (`tile-…`): **square**, recommended **1024 × 1024 px**. The game crops the
  picture to the hexagon and draws the number token on top, so keep the middle calm.

WebP at quality 80–85 keeps each file small (under about 150 KB), which matters on phones.

## Card ids

The list comes from `public/cardFace.js` (`CardFace.ids()`), which is the source of truth.
`test/cardFace.test.js` checks that this README lists every id.

### Resources

| id | Card | Type |
|---|---|---|
| `wood` | Wood | resource |
| `brick` | Brick | resource |
| `sheep` | Sheep | resource |
| `wheat` | Wheat | resource |
| `ore` | Ore | resource |

### Commodities (Cities & Knights)

| id | Card | Type |
|---|---|---|
| `paper` | Paper | commodity |
| `cloth` | Cloth | commodity |
| `coin` | Coin | commodity |

### Development cards (Classic and Seafarers)

| id | Card | Type |
|---|---|---|
| `dev-knight` | Knight | development |
| `dev-victory-point` | Victory Point | development |
| `dev-road-crew` | Road Crew | development |
| `dev-bountiful-harvest` | Bountiful Harvest | development |
| `dev-market-corner` | Market Corner | development |

### Science progress cards (Cities & Knights)

| id | Card | Type |
|---|---|---|
| `progress-alchemy` | Alchemy | Science progress |
| `progress-crane` | Crane | Science progress |
| `progress-engineering` | Engineering | Science progress |
| `progress-invention` | Invention | Science progress |
| `progress-irrigation` | Irrigation | Science progress |
| `progress-medicine` | Medicine | Science progress |
| `progress-mining` | Mining | Science progress |
| `progress-road-building` | Road Building | Science progress |
| `progress-smithing` | Smithing | Science progress |
| `progress-printing` | Printing | Science progress |

### Trade progress cards (Cities & Knights)

| id | Card | Type |
|---|---|---|
| `progress-commercial-harbor` | Commercial Harbor | Trade progress |
| `progress-guild-dues` | Guild Dues | Trade progress |
| `progress-merchant` | Merchant | Trade progress |
| `progress-merchant-fleet` | Merchant Fleet | Trade progress |
| `progress-trade-monopoly` | Trade Monopoly | Trade progress |
| `progress-resource-monopoly` | Resource Monopoly | Trade progress |

### Politics progress cards (Cities & Knights)

| id | Card | Type |
|---|---|---|
| `progress-diplomacy` | Diplomacy | Politics progress |
| `progress-encouragement` | Encouragement | Politics progress |
| `progress-espionage` | Espionage | Politics progress |
| `progress-intrigue` | Intrigue | Politics progress |
| `progress-sabotage` | Sabotage | Politics progress |
| `progress-treason` | Treason | Politics progress |
| `progress-taxation` | Taxation | Politics progress |
| `progress-constitution` | Constitution | Politics progress |
| `progress-wedding` | Wedding | Politics progress |

### Card back and board tiles

| id | What | Recommended size |
|---|---|---|
| `back` | Back of every face-down card | 720 × 1000 px (portrait, 0.72:1) |
| `tile-wood` | wood tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-brick` | brick tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-sheep` | sheep tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-wheat` | wheat tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-ore` | ore tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-desert` | desert tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
| `tile-gold` | gold tile on the board | 1024 × 1024 px (square, cropped to a hexagon) |
