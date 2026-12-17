# Phone view selection

Only /play has the Costs button and turn sheet. Standard phone games already keep the board visible.

## Automatic switches removed

- Controller initialization and leaving a room both defaulted the next game to Costs. Both now default to Board.
- Every required target cleared the manual board choice. On completion or cancellation the next render fell back to Costs. This covered setup settlements and routes, paid roads, ships, settlements and cities, moving a ship, bandit or pirate placement, free Road Crew routes and Castles & Raiders target selections. A required target now temporarily shows the map.
- Rolls, trades and responses, discards, steals and other card actions had no separate switch. They redrew the same view. Only the button now selects Costs. Prompt handlers and network messages are unchanged.

## Checks

npm ci, npm run build and node --test test/ passed (320 tests).

Headless Google Chrome at 390×844 with touch enabled and the 2D board. A temporary browser interception seeded pass-and-play on /play/ and / with a settlement, resources, a rolled turn and Road Crew. Both used the real client controls and engine. No live TV connection, proxy or physical phone was tested.

For both play and normal, follow the PNG suffixes in order.

1. start, pick, built — opened Build, chose Road and clicked a legal edge. Accepted the controller confirmation. Roads remaining fell from 15 to 14.
2. trade — exchanged wood for one ore at the bank.
3. card — played Road Crew and picked two more edges. The card was spent and 12 roads remained. The board stayed visible at every checkpoint.
4. Controller only, costs, temporary, restored — tapped Costs, started another road, picked its edge and confirmed. The board appeared for the pick and the turn sheet returned with 11 roads remaining.
