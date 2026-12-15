# Playtest 2

## At the table

- When rolling is your only move, a large **Roll dice** button appears over the board. Roll also stays in the dock. If you can play a card first, like Alchemy, the centre stays clear.
- The resource, commodity and gold icons now use flat colours without outlines.
- A quiet badge beside your cards always shows your hand against the seven limit, like **Hand 5/7**. At the limit it turns gold, and over it it turns red and shows how many cards a seven would cost you. City walls raise your limit.
- Open **Chat & dice** to see how often each total came up, how that compares with fair dice, the most and least common totals, and how long it’s been since a seven. Stack games also show progress towards the next reshuffle. Alchemy counts as a roll without using a pair from the stack.

## Cities & Knights

- Inactive knights look asleep. Tap a knight to check its owner, rank and readiness. Your knights offer legal actions there, including activation for one wheat.
- Follow Science (paper), Trade (cloth) and Politics (coin) on the table. Tap the meters to open **Improve**, see what the next level costs and compare everyone’s levels. Building pieces stays in **Build**.
- The improvement rulebook explains gate rolls, level bonuses and metropolises. You can read it before starting a game or during play.
- On a gate roll, the banner explains the red die threshold. The summary shows who qualified and who missed. Progress cards fly towards their owners and new cards stay marked until you open your hand or play them. Only you see the name of a hidden draw. Point cards are revealed to everyone.

## Getting back into a game

- Online rooms save every 15 seconds when something changes and again on a normal shutdown. After a restart, the same browser can reclaim its seat, hand and chat. Rooms idle for more than 24 hours are skipped on startup. Pass & play stays on the device and ends on reload.
- If another tab takes your seat, use **Reconnect** to take it back. A stalled dice animation times out so you can keep playing.
- The browser now sets up the controls before rejoining a saved game. If part of the page fails, **Copy** gives you a short diagnostic with the build, affected script and first error location when available. It leaves out chat, cards, room codes and sign-in information.

## Hosting

Run Hexlands with `node server.js`. The server provides `/engine.js` from the shared game code, so serving the public folder alone won’t start the game. Restart the Node process after updating to pick up the new rules and saved-game handling.
