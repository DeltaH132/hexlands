# Traders & Traitors

Traders & Traitors (code name Hexlands) is a hex island trading and building game.

Hexlands supports 2–4 players in Classic (10 VP), Castles & Raiders (13 VP), and Tides & Sails (12 or 13 VP depending on the map).
Play online (share a 4-letter room code) or pass-and-play on one device.

Choose the player count before creating a room. The game starts when the last seat fills. Players can offer a trade to one person or the whole table. A group offer stays open until someone accepts, all recipients decline, someone counters, or the sender withdraws. A counteroffer goes to the previous sender.

The optional dice stack starts with all 36 ordered pairs and reshuffles after 18 draws. Open Chat & dice to see roll totals and resets. Victory point cards are private until needed to win on your turn.

Run `node --test` to check the shared engine.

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
