# Traders & Traitors · current client

Captured locally in Chromium from the development server. Links below open the 21 current screenshots. In-game captures use the browser-only fixture approach from scripts/trade-cards.cjs with a seeded local hand, harbour, prompts and finish. They show UI states, not a played match. Sign-in, companion gameplay and edition-specific branches were inspected in source. No external authentication was performed.

## Market walkthrough

See public/client.js (openMarket, renderTrade, drawMarket and click handlers), public/trade.css and #market in public/index.html.

1. On your main turn exit placement and choose **Trade**. The [bottom-centre dialog](current/trade.jpg) moves the actual hand into the lower row and clones it into the top row. The dock recedes. Escape, outside click and × dismiss the dialog. A fresh opening defaults to players.
2. In player mode pick Everyone or a named recipient from the dropdown. The names include card totals. The adjacent Bank & ports button looks like a destination alongside the recipient, though it changes the whole editor.
3. Tap lower **Give** cards repeatedly to pay. Tap upper **Get** cards repeatedly to request. The small vertical labels run opposite the receipt's Give → Get reading order. The two rows use nearly identical art. A paid hand count falls immediately, so a player can mistake the preview for an executed exchange.
4. Check the [receipt](current/player.jpg) between the rows. To undo one unit find the overlaid signed badge with a circled minus. A negative quantity and a remove control share a label. Reset clears the draft. A resource cannot occupy both sides. Missing cards or excessive requests can block sending.
5. Reach back to the top for **Send offer**. The sender sees status, recipients and Withdraw. On pass-and-play hand off the device first. The [recipient](current/incoming.jpg) sees the offer auto-open, reversed into their perspective, with Decline, Counter and Accept. The clock appears for timed offers. Close hides the dialog, while Decline responds. View offer reopens it. Reactions appear here as well as in Activity.
6. [Counter](current/counter.jpg) copies and reverses the proposal, capping payment at the responder's holdings. Edit with the same taps, then Send counter or Back. The silent cap can change the terms before the first edit. One active offer takes over the editor. There is no inbox for comparing proposals.
7. For the [bank](current/bank.jpg), choose Bank & ports. The dropdown becomes Players and the pressed Bank & ports button also leads back to players. Reset and the submit action remain above the cards.
8. Tap a lower resource with enough stock to select one complete payment, then a different upper resource available in the bank. Changing a selection replaces it. Before selection the top numbers show each payment rate on the receiving row. After selection they all show the chosen payment rate. In the [wood harbour example](current/harbour.jpg) every upper card says 2:1 although only wood is being paid at that rate. The discount source is hard to infer.
9. Read the receipt, then press **Trade with bank**. There is no extra confirmation. Preserve that speed and the current anchor. Make the rate belong to the payment resource and keep the two modes visible.

## Other surfaces

| Where | Contents and friction |
|---|---|
| [Title and setup](current/title.jpg) · #lobby | Online, Pass & play and TV share edition, map, seats, dice, friendly robber, conditional rulebook and player inputs. Join code and colour compete with host choices. Local adds names. Help and privacy sit below. |
| [Waiting](current/room.jpg) · #waiting | Roster, seats, invitation code, copy link, bot difficulty, start, back and another rulebook path. Setup context is split between screens. |
| Account · account.js, wardrobe.js | Optional Google sign-in, signed-in chip and logout, gated maps and cosmetic packs. Collection and unavailable items can initiate sign-in away from the profile. Preserve selection on return. |
| [Table](current/hud.jpg) · #game | Player plates, awards, phase, status, turn portrait, roll prompt/result and dice animation surround the board. Scores repeat in Game. Hand stacks, safety count, reveal, minimap, build, cards, trade and phase actions share the lower edge. Availability changes with phase. |
| [Build](current/build.jpg) and [Cards](current/cards.jpg) | Build rail, workshop, route choice and confirmation vary with placement. Development, army or progress uses a separate popup. Card explanations also live in Game. Castle status, improvements, raid meter, rulebook, event choices and resource picks add scenario-specific entry points. |
| [Activity](current/activity.jpg) · #journal | Chat & dice opens table history, reactions, input and dice statistics. Its label misses the log. Emotes repeat in trade. Dice results and distributions serve different time scales. |
| [Game](current/settings.jpg), [Graphics](current/graphics.jpg), [Audio](current/audio.jpg) · #tableMenu | Game mixes room code, goal, private score, standings, speech, bot banter, scenario, card guide and Leave. Graphics mixes rendering and cosmetic equipment. Audio has music, ambience, effects, mutes and victory sound. Preferences are scattered. |
| [Discard](current/discard.jpg), [steal](current/steal.jpg) | Discard uses up/down steppers, holdings and an exact-count gate in #modal. Steal uses named target actions then a temporary notice. Optional card theft also uses a close control to skip. Quantity and dismissal patterns differ from trade. |
| [Finish](current/summary.jpg) · #modal, recap.js | Winning play, revealed points, standings, Back, board and rematch/new game. When a chronicle exists, a separate report adds replay, scrubber and saved card. |
| [TV](current/tv.jpg), [QR room](current/tv-room.jpg), [phone](current/phone.jpg) · companion.css | /tv hosts the public board, seat management and rematch permission without private hand controls. /play joins by name, colour and code, then swaps pocket controls and 2D map. Audio and 3D settings belong to TV. A narrow regular browser is a separate case. |
| Interruptions · index.html | Private pass curtain, displaced-seat reconnect/leave and error copy/reload/dismiss overlays interrupt the same table. These need explicit recovery actions. |
