# Hexlands

A 2-player hex island game: settle, trade, build. First to 10 points wins.
Play online (share a 4-letter room code) or pass-and-play on one device.

## Run locally
    npm install
    npm start        # http://localhost:3000

## Deploy on Render
1. Push this folder to a GitHub (or GitLab) repo.
2. In Render: New + > Web Service > pick the repo.
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   (Or use New + > Blueprint, and Render reads `render.yaml`.)
3. Open the URL, create a game, and send your opponent the invite link.

Notes
- It has to be a Web Service, not a Static Site, because online games run on the server over WebSockets.
- Games are kept in memory. On Render's free plan the service sleeps after ~15 minutes idle and a restart clears games in progress. A paid instance keeps them alive.
- Pass & play works fully in the browser, even with no server.

## Files
- `server.js`: web server and online rooms (WebSockets at `/ws`)
- `shared/engine.js`: all game rules (used by both server and browser)
- `public/`: the web client
