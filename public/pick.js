// Card picks dock above the hand instead of covering the table. Pure, so the tests can run it in Node.
// A pick is a pending C&R choice whose every option is a resource or commodity name (Aqueduct,
// Harbor, Wedding, Sabotage, Guild Dues). Board and progress-card choices keep the centred dialog.
(function (root) {
  const CARDS = ['wood', 'brick', 'sheep', 'wheat', 'ore', 'cloth', 'coin', 'paper'];
  function isCardPick(choices) {
    return !!choices && choices.length > 0 && choices.every(c => CARDS.includes(c.label));
  }
  function goldPick(view, seat, resources) {
    if (view.pending?.type !== 'gold' || view.pending.player !== seat) return null;
    const left = view.sea.gold[seat];
    return {
      head: `Gold · choose ${left} resource${left === 1 ? '' : 's'}`,
      note: 'Your gold field produced · take one resource at a time.',
      choices: resources.map(label => ({ label, gold: true, disabled: !view.bank[label], detail: `${view.bank[label]} available` })),
    };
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
  // Only the confirmation button carries an order. Radio selection stays local.
  function progressOption(face, choice, action, group) {
    const key = group === 'hand' ? choice.label.slice(7) : choice.label;
    const card = face.find(key);
    if (card?.kind !== 'progress') return '';
    const id = group + '-progress-' + choice.id;
    const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const name = escape(card.name);
    return `<div class="progressOption">
      <input type="radio" name="${group}-progress" id="${id}" aria-labelledby="${id}-face">
      <div id="${id}-face">${face.html(key, {size:'row'})}</div>
      <label for="${id}" title="${name} · ${card.track} · ${escape(face.describe(key))}"></label>
      <button class="primary" data-order="${choice.id}">${action} ${name}</button>
    </div>`;
  }
  const api = { progressOption, goldPick, isCardPick, heading, dockBottom, anchorTop, CARDS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CardPick = api;
})(this);
