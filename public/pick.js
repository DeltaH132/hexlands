// Card picks dock above the hand instead of covering the table. Pure, so the tests can run it in Node.
// A pick is a pending C&R choice whose every option is a resource or commodity name (Aqueduct,
// Harbor, Wedding, Sabotage, Guild Dues). Board and progress-card choices keep the centred dialog.
(function (root) {
  const CARDS = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'cloth', 'coin', 'paper'];
  function isCardPick(choices) {
    return !!choices && choices.length > 0 && choices.every(c => CARDS.includes(c.label));
  }
  // Heading and one-line reason for a pending choice title.
  const NOTES = {
    'Aqueduct · take a resource': ['Aqueduct', 'Nothing from that roll · pick 1 free resource.'],
  };
  function heading(title) {
    const [head, note] = NOTES[title] || [title, ''];
    return { head, note };
  }
  // Bottom offset (px from the viewport bottom) that keeps a docked sheet clear of the hand.
  function dockBottom(handTop, viewportHeight, gap = 8) {
    if (!(handTop > 0) || handTop > viewportHeight) return gap;
    return Math.round(viewportHeight - handTop + gap);
  }
  // Top edge (px from the viewport top) a docked sheet must stay above: the highest card or badge,
  // raised to the castle strip when that strip sits directly over the fan (phone portrait), or the
  // dock's top when there is no hand. strip and the result are viewport coordinates.
  function anchorTop(partTops, strip, dockTop) {
    let top = partTops.length ? Math.min(...partTops) : dockTop;
    if (strip && top != null && strip.top < top && strip.bottom >= top - 24) top = strip.top;
    return top;
  }
  const api = { isCardPick, heading, dockBottom, anchorTop, CARDS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CardPick = api;
})(this);
