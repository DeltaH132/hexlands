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

Progress card ids keep the engine's internal card names (for example `progress-alchemy`), so saved
rooms and art files stay valid; the Card column shows the name players see (`createCities.names`).

### Resources

| id | Card | Type |
|---|---|---|
| `wood` | Wood | resource |
| `brick` | Brick | resource |
| `sheep` | Sheep | resource |
| `wheat` | Wheat | resource |
| `ore` | Ore | resource |

### Commodities (Castles & Raiders)

| id | Card | Type |
|---|---|---|
| `paper` | Paper | commodity |
| `cloth` | Cloth | commodity |
| `coin` | Coin | commodity |

### Development cards (Classic and Tides & Sails)

| id | Card | Type |
|---|---|---|
| `dev-knight` | Knight | development |
| `dev-victory-point` | Victory Point | development |
| `dev-road-crew` | Road Crew | development |
| `dev-bountiful-harvest` | Bountiful Harvest | development |
| `dev-market-corner` | Market Corner | development |

### Science progress cards (Castles & Raiders)

| id | Card | Type |
|---|---|---|
| `progress-alchemy` | Loaded Dice | Science progress |
| `progress-crane` | Hoist | Science progress |
| `progress-engineering` | Masonry | Science progress |
| `progress-invention` | Tinkering | Science progress |
| `progress-irrigation` | Canals | Science progress |
| `progress-medicine` | Remedy | Science progress |
| `progress-mining` | Deep Veins | Science progress |
| `progress-road-building` | Road Crew | Science progress |
| `progress-smithing` | Armory | Science progress |
| `progress-printing` | Almanac | Science progress |

### Trade progress cards (Castles & Raiders)

| id | Card | Type |
|---|---|---|
| `progress-commercial-harbor` | Dockside Deal | Trade progress |
| `progress-guild-dues` | Debt Collector | Trade progress |
| `progress-merchant` | Trader | Trade progress |
| `progress-merchant-fleet` | Trade Winds | Trade progress |
| `progress-trade-monopoly` | Tribute | Trade progress |
| `progress-resource-monopoly` | Market Squeeze | Trade progress |

### Politics progress cards (Castles & Raiders)

| id | Card | Type |
|---|---|---|
| `progress-diplomacy` | Border Dispute | Politics progress |
| `progress-encouragement` | Rally | Politics progress |
| `progress-espionage` | Informant | Politics progress |
| `progress-intrigue` | Scheme | Politics progress |
| `progress-sabotage` | Unrest | Politics progress |
| `progress-treason` | Turncoat | Politics progress |
| `progress-taxation` | Bounty | Politics progress |
| `progress-constitution` | Charter | Politics progress |
| `progress-wedding` | Banquet | Politics progress |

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
