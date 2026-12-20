// The big picture of whoever's turn it is, next to the status line in the middle of the table.
// Pure markup helpers run in Node for the tests; update() also animates the change of turn.
(function (root) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PHOTO = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/;
  // First letter of the name (a whole emoji or accented letter), or '?'.
  function initial(name) {
    const ch = Array.from(String(name || '').trim())[0];
    return ch ? ch.toLocaleUpperCase() : '?';
  }
  // {key, html, color}: key changes only when the person or their picture does.
  function face(player, photo, seat) {
    const color = player && /^#[0-9a-f]{3,8}$/i.test(player.color) ? player.color : '#287974';
    const pic = typeof photo === 'string' && PHOTO.test(photo) ? photo : '';
    const html = pic ? `<img src="${pic}" alt="">` : `<b>${esc(initial(player?.name))}</b>`;
    return { key: seat + '|' + (pic ? pic.length + pic.slice(-24) : 'i'), html, color };
  }
  // el: the #turnPic element. Hidden when there is no view or the game is over.
  function update(el, view, photos, reduce) {
    if (!el) return;
    const seat = view && view.phase !== 'over' ? view.current : null;
    const player = seat == null ? null : view.players[seat];
    if (!player) { el.hidden = true; el.dataset.key = ''; el.dataset.seat = ''; return; }
    const f = face(player, photos && photos[seat], seat);
    const turned = el.dataset.seat !== '' && el.dataset.seat != null && el.dataset.seat !== String(seat);
    el.hidden = false;
    el.style.setProperty('--tp', f.color);
    el.classList.toggle('initial', !f.html.startsWith('<img'));
    el.classList.toggle('ivory', f.color==='#fff9df');
    if (el.dataset.key !== f.key) { el.querySelector('.tpFace').innerHTML = f.html; el.dataset.key = f.key; }
    el.dataset.seat = String(seat);
    if (turned && !reduce && el.animate) {
      el.animate([
        { transform: 'scale(.35) rotate(-18deg)', opacity: 0 },
        { transform: 'scale(1.12) rotate(3deg)', opacity: 1, offset: .62 },
        { transform: 'none', opacity: 1 },
      ], { duration: 460, easing: 'cubic-bezier(.3,1.2,.5,1)' });
    }
  }
  const api = { initial, face, update };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TurnPic = api;
})(this);
