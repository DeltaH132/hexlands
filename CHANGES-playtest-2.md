# Playtest 2

## At the table

- When rolling is your only move, a large **Roll dice** button appears over the board. Roll also stays in the dock. If you can play a card first, like Loaded Dice, the centre stays clear.
- The resource, commodity and gold icons now use flat colours without outlines.
- A quiet badge beside your cards always shows your hand against the seven limit, like **Hand 5/7**. At the limit it turns gold, and over it it turns red and shows how many cards a seven would cost you. City walls raise your limit.
- Open **Chat & dice** to see how often each total came up, how that compares with fair dice, the most and least common totals, and how long it’s been since a seven. Stack games also show progress towards the next reshuffle. Alchemy counts as a roll without using a pair from the stack.

## Cards

- Every card now has one face everywhere it shows: your hand, development and progress cards, draws, steals, progress card reveals, the trade and discard dialogs and the rulebook. Each face shows the card's name, its type colour, a picture slot and one or two lines on what it does.
- Tap a card in your hand (or hover, or long-press a card in the trade and discard dialogs) to read what it does.
- Buying a development card, drawing a progress card at a city gate, stealing a card or being robbed shows the card's face to the players allowed to see it. Everyone else still sees only that a card moved.
- **What the cards do** lists every card for the current mode: under How to play in the lobby, in the game menu, and at the end of the Castles & Raiders rulebook.
- Card pictures are empty frames for now. Drop pictures into `public/art/cards/` and list them in its `manifest.json`; `public/art/cards/README.md` lists every card id and the sizes. A card back and board tile pictures are supported too.
- Every player card has a small arc of face-down cards above the name: one card per card in that player's hand (resources, plus commodities in Castles & Raiders), squeezing tighter past seven, with the exact number on a badge. The arc turns gold at the robber limit and red over it, like your hand warning. A second, smaller arc shows progress cards (Castles & Raiders, Island Chase) or development cards (base game). Cards slide into or out of the arcs when someone gains, spends, trades, discards or is robbed; a stolen card lands on the thief's arc. With reduced motion the counts just change. The arcs are sized to the space beside the portrait, so they never cover the level meters, the name or the score; on small cards the counts sit on the arcs' corners. An offline player's portrait is greyed, and "offline" or "(you)" drops out rather than cutting the name short.

## Bandit and pirate

- The bandit starts on the desert in every mode. Every board has a desert, so no map starts it off the board.
- Tides & Sails maps have a pirate ship on the sea from the start, on an open-sea tile picked per map away from the islands. On a seven or a Knight, choose **Move bandit · land** or **Move pirate · sea**, or tap any highlighted tile. The pirate robs one player with a ship on that tile, and the log says who: "Hatt moves the pirate and steals from HUSS". If several players have ships there, you pick one.
- Nobody can build or move a ship on the pirate's edges. A red dashed ring marks its tile, and red crosses mark the closed edges while you place or move a ship. The pirate never blocks roads or production.
- In Castles & Raiders and Island Chase, the bandit (and the pirate in Island Chase) wait faded on the board and can't move until the first barbarian raid. A seven before then still makes players discard. Knights can chase the pirate from a coast next to it after the first raid.
- The bandit and pirate glide to their new tile.
- After the glide, the stolen card flies from the victim's building next to the bandit (or their ship next to the pirate) along an arc into the thief's hand, or onto the thief's player card for everyone else. The victim's card shows a **−1**. Only the thief and the victim see which card it was; everyone else sees a card back. With reduced motion, the card and the hand it went to are highlighted briefly instead.
- Informant: **Don't steal** is now the small × in the corner of the picker. The big buttons are the cards you can take.

## Castles & Raiders

- Inactive knights look asleep. Tap a knight to check its owner, rank and readiness. Your knights offer legal actions there, including activation for one wheat.
- **Build** is now the one menu for pieces and knights. It groups Build (road, ship on sea maps, settlement, city, city wall, move ship), Knights (new knight, activate, promote, move or displace, chase the bandit or pirate) and Cards. Each row shows its cost and pieces left, and dim rows say why. The separate knights and walls panel is gone. The barbarian meter opens the castle panel at **Barbarians & knights**, which lists everyone's knights and your defense. The expansion rules moved to the game menu.
- Follow Science (paper), Trade (cloth) and Politics (coin) on the table. Tap the meters to open **Improve**, see what the next level costs and compare everyone’s levels. Building pieces stays in **Build**.
- The improvement rulebook explains gate rolls, level bonuses and metropolises. You can read it before starting a game or during play.
- On a gate roll, the banner explains the red die threshold. The summary shows who qualified and who missed. Progress cards fly towards their owners and new cards stay marked until you open your hand or play them. Only you see the name of a hidden draw. Point cards are revealed to everyone.
- Every player card shows how many progress cards that player holds as a small fan of card backs coloured by track (Trade, Politics, Science), with the count on a badge. The card names stay hidden. The badge turns gold at the limit of four and red over it.

## Getting back into a game

- Online rooms save every 15 seconds when something changes and again on a normal shutdown. After a restart, the same browser can reclaim its seat, hand and chat. Rooms idle for more than 24 hours are skipped on startup. Pass & play stays on the device and ends on reload.
- If another tab takes your seat, use **Reconnect** to take it back. A stalled dice animation times out so you can keep playing.
- The browser now sets up the controls before rejoining a saved game. If part of the page fails, **Copy** gives you a short diagnostic with the build, affected script and first error location when available. It leaves out chat, cards, room codes and sign-in information.

## Hosting

Run Hexlands with `node server.js`. The server provides `/engine.js` from the shared game code, so serving the public folder alone won’t start the game. Restart the Node process after updating to pick up the new rules and saved-game handling.
