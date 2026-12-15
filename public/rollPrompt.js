// When the big centred Roll button shows. Pure, so the tests can run it in Node.
// view: the seat's view from the engine. me: this tab's seat. build: a placement in progress.
// rolling: a dice animation is playing. rollAsked: the seq at which this tab last sent a roll
// from the prompt. passOpen: the pass-and-play hand-over screen is up. dismissed: the seq at which
// this tab tapped the dimmed backdrop to send the prompt back to the dock.
(function (root) {
  function soloRoll(view, me, build) {
    return !!(view && view.rollOnly && view.phase === 'main' && view.current === me && !build && !view.trade && !view.pending);
  }
  function shouldShow({ view, me, build, rolling, rollAsked, passOpen, dismissed }) {
    return soloRoll(view, me, build) && rollAsked !== view.seq && dismissed !== view.seq && !rolling && !passOpen;
  }
  // Longest dice animation: dice ~1.2 s, banner up to 2.6 s, barbarian battle 2.1 s. Past this the
  // table stops waiting for it, so a tab that never finishes an animation still gets its controls.
  const ROLL_WATCHDOG_MS = 9000;
  const api = { soloRoll, shouldShow, ROLL_WATCHDOG_MS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RollPrompt = api;
})(this);
