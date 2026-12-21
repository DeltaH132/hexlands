# Traders & Traitors

Traders & Traitors (code name Hexlands) is a hex island trading and building game.

Hexlands supports 2–4 players in Classic (10 VP), Castles & Raiders (13 VP), and Tides & Sails (12 or 13 VP depending on the map).
Play online (share a 4-letter room code) or pass-and-play on one device.

Choose the player count before creating a room. Online games start when at least two players are seated and every human is ready. Bots are always ready. Changing seats or settings clears all votes. Players can offer a trade to one person or the whole table. Recipients can accept, decline or counter, and change their answer while the offer is open. Each shows to the sender as an icon with a status. The sender opens an accepted or countered icon to confirm that trade, so accepting alone moves no cards. The offer closes when a trade is made, everyone declines, or the sender withdraws. In TV rooms and for computer offers the 25-second limit restarts once, when the first player accepts or counters.

The optional dice stack starts with all 36 ordered pairs and reshuffles after 18 draws. Open Chat & dice to see roll totals and resets. Victory point cards are private until needed to win on your turn.

Run `node --test` to check the shared engine.

## Keyboard and screen readers
The whole game plays without a pointer. Tab reaches the board first; arrow keys move between the legal spots for the current move by their position on screen (2D and every 3D camera angle), Enter previews then confirms, Escape cancels. With nothing to place, arrow keys read the tiles. Arrow keys also move within the dock, toolbars, dialogs and the hand.

Default shortcuts: R roll, E end turn, B build, T trade, D cards, I read the turn status, G go to the board, Shift+D describe the board, M minimap, V 2D/3D, + and − zoom, 0 reset camera, C chat, Escape open Settings when nothing needs cancelling, ? shortcut sheet, 1–8 hand cards in trade and discard (Shift for the other side). Rebind, clear or switch off single-key shortcuts in Settings › Controls; choices persist in this browser. Settings › Display › Detailed descriptions adds roll odds, neighbours, cost and gain to every spot.

`public/moves.js` is the one legal-move model shared by the SVG board, the 3D views and the phone controller. Browser checks live in `scripts/a11y-e2e.js` (needs Playwright and axe-core).

## Run locally
    npm install
    npm start        # http://localhost:3000

Use `npm run dev` for readable client files during local development. `npm start` rebuilds the generated `dist-client/` directory and serves minified browser assets without source maps. Restart after changing the client. Browser assets remain downloadable, so keep secrets and private logic on the server.

## Deploy on Render
1. Push this folder to a GitHub (or GitLab) repo.
2. In Render: New + > Web Service > pick the repo.
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   (Or use New + > Blueprint, and Render reads `render.yaml`.)
3. Open the URL, create a game, and send each player the invite link.

Notes
- It has to be a Web Service, not a Static Site, because online games run on the server over WebSockets.
- Games are kept in memory. On Render's free plan the service sleeps after ~15 minutes idle and a restart clears games in progress. A paid instance keeps them alive.
- Pass & play works fully in the browser, even with no server.

## Files
- `server.js`: web server and online rooms (WebSockets at `/ws`)
- `shared/engine.js`: all game rules (used by both server and browser)
- `public/`: the web client
