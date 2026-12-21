// Choosing who to trade with, on a desktop, phones and a TV room, against the real server.
//   NODE_PATH=<dir with playwright and axe-core> node scripts/e2e/tradeChoice.e2e.js <outDir>
//   BROWSER=webkit runs WebKit instead of Chromium. Screenshots go to outDir.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium, webkit, devices } = require('playwright');
const E = require('../../shared/engine');

const name = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'trade-choice'));
fs.mkdirSync(out, { recursive: true });
const NAMES = ['Ann', 'Bo', 'Cleo', 'Dev', 'Eve', 'Finn'];
const desktop = { viewport: { width: 1440, height: 900 } };
const iphone = devices['iPhone 13'];
const landscape = { ...iphone, viewport: { width: 844, height: 390 } };
const small = { ...iphone, viewport: { width: 320, height: 568 } };

// A saved room in the first seat's turn, everybody holding two of each resource.
function room(code, seats, tv) {
  const state = E.createGame(NAMES.slice(0, seats), { first: 0 });
  for (let i = 0; i < seats * 2; i++) {
    const p = E.actor(state);
    assert.ok(E.act(state, p, { type: 'setupSettlement', v: E.legalSettlements(state, p, true)[0] }).ok);
    assert.ok(E.act(state, p, { type: 'setupRoad', e: E.legalRoads(state, p)[0] }).ok);
  }
  Object.assign(state, { rolled: true, dice: [3, 5] });
  for (const pl of state.players) for (const r of E.RES) { state.bank[r] += pl.res[r] - 2; pl.res[r] = 2; }
  return { code, capacity: seats, mode: 'classic', map: 'horizon', timedOffers: false, players: NAMES.slice(0, seats).map((n, i) => ({ name: n, token: 'seat' + i })),
    state, chat: [], games: 1, touched: Date.now(), active: Date.now(), ...(tv && { tv: true, hostToken: 'host' }) };
}

async function start(rooms) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-trade-')), 'rooms.json');
  fs.writeFileSync(file, JSON.stringify({ version: 1, saved: Date.now(), rooms }));
  const port = 34000 + Math.floor(Math.random() * 900);
  const proc = spawn(process.execPath, [path.join(__dirname, '../../server.js'), ...(process.env.BUILT ? ['--built'] : [])],
    { env: { ...process.env, PORT: String(port), HEXLANDS_ROOMS_FILE: file }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => { proc.stdout.on('data', d => /running on/.test(d) && resolve()); proc.on('exit', reject); });
  return { proc, base: 'http://localhost:' + port };
}

async function run(browser, label, { seats, tv, device, others = iphone, symbols = false }) {
  const code = 'TR' + seats + (tv ? 'T' : 'N');
  const { proc, base } = await start([room(code, seats, tv)]);
  const pages = [], errors = [];
  try {
    const photo = await (async () => {
      const page = await browser.newPage();
      const data = await page.evaluate(() => {
        const c = document.createElement('canvas'); c.width = c.height = 96;
        const x = c.getContext('2d'); x.fillStyle = '#7db4c9'; x.fillRect(0, 0, 96, 96);
        x.fillStyle = '#f0c8a0'; x.beginPath(); x.arc(48, 42, 22, 0, 7); x.fill(); x.fillStyle = '#553322'; x.fillRect(20, 68, 56, 28);
        return c.toDataURL('image/jpeg', .7);
      });
      await page.close();
      return data;
    })();
    async function join(seat, options) {
      const context = await browser.newContext(options);
      const kind = seat < 0 ? 'hx-tv-' : tv ? 'hx-phone-' : 'hx-';
      await context.addInitScript(([kind, code, token, photo, symbols]) => {
        if (symbols) localStorage.setItem('hx-symbols', 'on');
        localStorage.setItem(kind + 'token-' + code, token);
        localStorage.setItem(kind + 'active', code);
        localStorage.setItem('hexlands-board-view', '2D');
        localStorage.setItem('hx-controller-view', '2D');
        localStorage.setItem('hexlands-detail', '0');
        if (photo) localStorage.setItem('hx-portrait-0', photo);
      }, [kind, code, seat < 0 ? 'host' : 'seat' + seat, seat % 2 ? photo : '', symbols]);
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      page.on('pageerror', e => errors.push(NAMES[seat] + ': ' + e.message));
      page.on('console', m => m.type() === 'error' && !/favicon|auth\/me/.test(m.location().url) && errors.push(NAMES[seat] + ': ' + m.text() + ' ' + m.location().url));
      await page.goto(base + (seat < 0 ? '/tv' : tv ? '/play/' : '/') + '?room=' + code);
      await page.waitForSelector('#game:not(.hidden)');
      pages.push(page);
      return page;
    }
    const screen = tv ? await join(-1, { viewport: { width: 1920, height: 1080 } }) : null;
    const A = await join(0, device);
    const rest = [];
    for (let i = 1; i < seats; i++) rest.push(await join(i, others));
    const [B, C, D] = rest;
    // WebKit reports its own ResizeObserver scheduling while the table loads.
    if (process.env.DEBUG) console.log('while joining', errors);
    errors.length = 0;
    const shot = (page, title) => page.screenshot({ path: path.join(out, `${name}-${label}-${title}.png`) });
    const act = (page, a) => page.locator(`#market [data-a="${a}"]`).click();
    const icon = seat => A.locator(`#replies [data-key="reply${seat}"]`);
    const status = (page, seat, word, box = '#replies') =>
      page.waitForFunction(([box, name, word]) => [...document.querySelectorAll(box + ' .reply')].some(x => x.getAttribute('aria-label').startsWith(name) && x.classList.contains(word)), [box, NAMES[seat], word]);
    // Badges show the number held.
    const hand = page => page.locator('#hand .card').evaluateAll(cards => cards.map(c => +c.querySelector('.n').textContent));
    async function open(page) {
      if (await page.locator('#market').evaluate(d => d.open)) return;
      // Short landscape screens keep the controls in a drawer.
      const tab = page.locator('#tableTabs [data-panel=actions]');
      if (await tab.isVisible() && await tab.getAttribute('aria-expanded') !== 'true') await tab.click();
      await page.locator('#tradeBox [data-a=market]').click();
      await page.waitForSelector('#market[open]');
    }
    async function offer(page) {
      await open(page);
      await page.locator('[data-key=givewood]').click();
      await act(page, 'request');
      await page.locator('[data-key=getore]').click();
      await act(page, 'offer');
      await page.waitForSelector('#replies .reply');
    }
    async function axe(page, title) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const found = await page.evaluate(async () => (await window.axe.run(document.getElementById('market').open ? '#market' : '#game',
        { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ' ' + v.nodes.map(n => n.target.join(' ') + ' ' + n.failureSummary).join(' | ')));
      assert.equal(found.join('\n'), '', 'axe on ' + title);
    }
    // Everything the player needs is on screen: no sideways scroll, buttons and hand visible.
    async function fits(page, title) {
      const r = await page.evaluate(() => {
        const m = document.getElementById('market'), seen = el => {
          const b = el.getBoundingClientRect(), at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1 && el.contains(at);
        };
        // Withdraw may need a scroll on a short screen. Everything that answers must not.
        const buttons = [...m.querySelectorAll('#tradeActions button:not([data-a=cancelTrade]),button.reply')];
        const hidden = buttons.filter(b => !seen(b)).map(b => b.textContent);
        const withdraw = m.querySelector('[data-a=cancelTrade]'), offers = document.getElementById('offers');
        if (withdraw) { withdraw.scrollIntoView({ block: 'nearest' }); if (!seen(withdraw)) hidden.push('Withdraw'); offers.scrollTop = 0; }
        return { hidden, wide: m.scrollWidth <= m.clientWidth, offers: offers.scrollWidth <= offers.clientWidth,
          hand: [...m.querySelectorAll('#hand .card')].filter(c => { const b = c.getBoundingClientRect(); return b.bottom > innerHeight + 1 || b.width === 0; }).length,
          small: [...m.querySelectorAll('button.reply,#tradeActions button')].filter(b => { const q = b.getBoundingClientRect(); return q.width < 40 || q.height < 40; }).map(b => b.textContent) };
      });
      assert.deepEqual(r, { wide: true, offers: true, hidden: [], hand: 0, small: [] }, title);
    }

    await offer(A);
    assert.equal(await A.locator('#replies .reply.pending').count(), seats - 1);
    await shot(A, '1-pending');
    if (B) await B.waitForSelector('#market[open]');
    await fits(B, 'responder');
    await shot(B, '2-responder');

    await act(B, 'accept');
    await status(A, 1, 'accepted');
    await B.waitForSelector('#market', { state: 'hidden' });
    if (C) {
      await act(C, 'counter');
      await C.locator('[data-key=minusgetwood]').waitFor();
      await C.locator('[data-key=plusgetwood]').click({ position: { x: 12, y: 12 } });
      await act(C, 'offer');
      await status(A, 2, 'countered');
    }
    if (D) { await act(D, 'decline'); await status(A, 3, 'declined'); }
    assert.deepEqual(await hand(A), [2, 2, 2, 2, 2], 'no cards move on an acceptance');
    await A.waitForTimeout(300);
    await fits(A, 'icons');
    await shot(A, '3-icons');
    await axe(A, 'icons');
    if (screen) { await status(screen, 1, 'accepted', '#tvTrade'); await screen.waitForTimeout(4200); await shot(screen, '3-tv-icons'); await axe(screen, 'tv'); }

    // Icons, not names: only a player's own label carries the name. The ring is the seat colour.
    const visible = await A.locator('#offers').innerText();
    for (const n of NAMES.slice(1, seats)) assert.ok(!visible.includes(n), n + ' is not listed');
    // Player symbols show only for someone who switched them on.
    assert.equal(/[▲○■✚◆★]/.test(visible), symbols);
    const colors = await A.evaluate(() => [...document.querySelectorAll('#replies .reply')].map(r => [getComputedStyle(r.querySelector('.replyFace')).borderTopColor, !!r.querySelector('img'), r.getAttribute('aria-label')]));
    const rgb = h => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;
    colors.forEach(([color, img, title], i) => {
      assert.equal(color, rgb(E.GRAND_COLORS[i + 1]));
      assert.equal(img, i % 2 === 0, title);
      assert.match(title, new RegExp('^' + NAMES[i + 1] + ' \\w+' + (symbols ? ' \\(\\w+\\)' : '') + ': (Pending|Accepted|Declined|Countered)'));
    });
    assert.match(await A.locator('#market [data-announce]').textContent(), /accepted|counters|declined|Choose/);

    // An acceptance opens the confirm view with the real cards both ways.
    await icon(1).click();
    assert.match(await A.locator('#dealStatus').innerText(), /Trade with (○ )?Bo\?/);
    assert.deepEqual([await A.locator('#giveCards .card.wood').count(), await A.locator('#getCards .card.ore').count()], [1, 1]);
    await A.waitForTimeout(200);
    await fits(A, 'confirm');
    await shot(A, '4-confirm');
    await axe(A, 'confirm');
    // The player changes their mind while the sender looks: back to the icons, nothing to confirm.
    await open(B);
    await shot(B, '5-change-answer');
    await fits(B, 'change answer');
    await act(B, 'decline');
    if (seats > 2) {
      await status(A, 1, 'declined');
      assert.equal(await A.locator('#market [data-a=takeReply]').count(), 0);
      assert.equal(await A.evaluate(() => document.activeElement.dataset.key), 'reply1');
      await open(B); await act(B, 'accept'); await status(A, 1, 'accepted');

      // A counter opens on its own terms, with a way back.
      await icon(2).click();
      assert.match(await A.locator('#dealStatus').innerText(), /Cleo’s counteroffer/);
      assert.equal(await A.locator('#giveCards .card.wood .n').textContent(), '2');
      await A.waitForTimeout(200);
      await fits(A, 'counter');
      await shot(A, '6-counter');
      await axe(A, 'counter');
      await act(A, 'backReply');
      assert.equal(await A.locator('#giveCards .card.wood .n').textContent(), '1');
      assert.equal(await A.evaluate(() => document.activeElement.dataset.key), 'reply2');
      await icon(2).click();
      await act(A, 'declineReply');
      await status(A, 2, 'declined');
      await status(A, 1, 'accepted');

      // Keyboard only: reach the acceptance, open it and confirm.
      await A.locator('#market [data-a=closeMarket]').focus();
      for (let i = 0; i < 20 && await A.evaluate(() => document.activeElement.dataset.key) !== 'reply1'; i++) await A.keyboard.press(name === 'webkit' ? 'Alt+Tab' : 'Tab');
      assert.equal(await A.evaluate(() => document.activeElement.dataset.key), 'reply1');
      await A.keyboard.press('Enter');
      assert.equal(await A.evaluate(() => document.activeElement.id), 'dealStatus');
      await A.locator('#market [data-a=takeReply]').press('Enter');
      await A.waitForSelector('#market', { state: 'hidden' });
      assert.deepEqual(await hand(A), [1, 2, 2, 2, 3]);
      assert.deepEqual(await hand(B), [3, 2, 2, 2, 1]);
      await A.waitForFunction(() => /Ann traded 1 wood with Bo for 1 ore/.test(document.getElementById('tableUpdates').textContent));

      // Second offer: take the counter.
      await offer(A);
      await C.waitForSelector('#market[open]');
      await act(C, 'counter'); await C.locator('[data-key=givesheep]').click(); await act(C, 'offer');
      await status(A, 2, 'countered');
      await icon(2).click(); await act(A, 'takeReply');
      await A.waitForSelector('#market', { state: 'hidden' });
      assert.deepEqual(await hand(A), [0, 2, 3, 2, 4]);
      for (const p of rest) await p.waitForSelector('#market', { state: 'hidden' });
    } else {
      // The only player declined, so the offer closed.
      await A.waitForSelector('#market', { state: 'hidden' });
    }
    if (screen) assert.equal(await screen.locator('#tvTrade').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('ok', name, label);
  } catch (e) {
    for (const [i, p] of pages.entries()) await p.screenshot({ path: path.join(out, `fail-${name}-${label}-${i}.png`) }).catch(() => {});
    console.error('FAIL', name, label, errors);
    throw e;
  } finally {
    for (const p of pages) await p.context().close();
    proc.removeAllListeners('exit');
    proc.kill('SIGTERM');
  }
}

(async () => {
  const browser = await (name === 'webkit' ? webkit : chromium).launch();
  try {
    const all = {
      'desktop-5p': { seats: 5, device: desktop },
      'iphone-6p': { seats: 6, device: iphone },
      'iphone-2p': { seats: 2, device: iphone },
      'small-6p': { seats: 6, device: small, others: small, symbols: true },
      'landscape-5p': { seats: 5, device: landscape, others: landscape },
      'tv-5p': { seats: 5, tv: true, device: iphone },
    };
    for (const [label, options] of Object.entries(all))
      if (!process.env.ONLY || label.includes(process.env.ONLY)) await run(browser, label, options);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
