// Browser check for the idle warning, with a shortened idle config. Not part of `node --test`:
// Playwright is not a dependency. Run after `npm run build`:
//   PW_DIR=/path/with/node_modules CHROME=/path/to/chrome node scripts/e2e/idleWarning.e2e.js [outDir]
// PW_DIR must hold playwright-core and axe-core. Screenshots and results.json go to outDir.
const path = require('node:path');
const fs = require('node:fs');
const net = require('node:net');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const PW = process.env.PW_DIR || '';
const { chromium, devices } = require(path.join(PW, 'node_modules/playwright-core'));
const AXE = fs.readFileSync(path.join(PW, 'node_modules/axe-core/axe.min.js'), 'utf8');
const OUT = process.argv[2] || '/tmp/idle-warn';
const ROOT = path.join(__dirname, '..', '..');
// Warn 20 s after the last activity, close 20 s later; a stay buys 28 s (warns again at 8 s).
const ENV = { HEXLANDS_IDLE_MS: '40000', HEXLANDS_IDLE_WARN_MS: '20000', HEXLANDS_IDLE_STAY_MS: '28000' };

const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, () => { const { port } = s.address(); s.close(() => r(port)); }); });
const results = [];
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log('ok  ', name); }
  catch (e) { results.push({ name, ok: false, error: String(e.stack || e) }); console.log('FAIL', name, '\n', e); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const port = await freePort();
  const file = path.join(fs.mkdtempSync('/tmp/hx-idle-e2e-'), 'rooms.json');
  const server = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--built'], {
    env: { ...process.env, ...ENV, PORT: String(port), HEXLANDS_ROOMS_FILE: file }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  server.stdout.on('data', (d) => { log += d; });
  server.stderr.on('data', (d) => { log += d; });
  await new Promise((r) => { const i = setInterval(() => { if (log.includes('running on')) { clearInterval(i); r(); } }, 50); });
  const base = `http://localhost:${port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  // Every text the table announcer (#tableUpdates) is given, in order.
  const ctx = async (opts) => {
    const page = await (await browser.newContext({ reducedMotion: 'reduce', ...opts })).newPage();
    await page.addInitScript(() => {
      window.__said = [];
      document.addEventListener('DOMContentLoaded', () => {
        const ch = document.getElementById('tableUpdates');
        new MutationObserver(() => { if (ch.textContent) window.__said.push(ch.textContent); })
          .observe(ch, { childList: true, characterData: true, subtree: true });
      });
    });
    return page;
  };
  const tv = await ctx({ viewport: { width: 1920, height: 1080 } });
  const desk = await ctx({ viewport: { width: 1280, height: 800 } });
  const phone = await ctx({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  const pages = { tv, desk, phone };
  const errors = [];
  for (const [n, p] of Object.entries(pages)) p.on('pageerror', (e) => errors.push(n + ': ' + e.message));
  const banner = (p) => p.locator('.idleWarn');
  const shown = (p, ms = 30000) => banner(p).waitFor({ state: 'visible', timeout: ms });
  const gone = (p, ms = 5000) => banner(p).waitFor({ state: 'hidden', timeout: ms });
  const axe = async (p, include) => {
    await p.addScriptTag({ content: AXE });
    return p.evaluate(async (inc) => {
      const r = await axe.run(inc ? { include: [inc] } : document, { resultTypes: ['violations'] });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
    }, include);
  };
  const axeReport = {};

  let code;
  await step('TV host opens a room, a phone and a desktop seat join, both players ready up', async () => {
    await tv.goto(base + '/tv');
    await tv.click('#createBtn');
    await tv.waitForURL(/[?&]room=[A-Z0-9]{4}/, { timeout: 10000 });
    code = new URL(tv.url()).searchParams.get('room');
    await phone.goto(base + '/play');
    await phone.fill('#nameInput', 'Pip');
    await phone.fill('#codeInput', code);
    await phone.click('#joinBtn');
    await desk.goto(base + '/?room=' + code);
    await desk.fill('#nameInput', 'Dee');
    await desk.fill('#codeInput', code);
    await desk.click('#joinBtn');
    await phone.locator("#roster").getByText(/Dee/).waitFor();
    for (const p of [phone, desk]) await p.click("#readyButton");
    for (const p of [tv, desk, phone]) await p.locator('#game:not(.hidden)').waitFor({ timeout: 15000 });
  });

  let typedFocus;
  await step('desktop player starts typing a chat message before the warning', async () => {
    await desk.click('#historyBtn');
    await desk.locator('#chatInput').waitFor({ state: 'visible', timeout: 5000 });
    await desk.focus('#chatInput');
    await desk.keyboard.type('hold on');
  });

  await step('the warning appears on every screen with the same mm:ss countdown', async () => {
    await Promise.all([tv, desk, phone].map((p) => shown(p)));
    const times = await Promise.all([tv, desk, phone].map((p) => p.locator('.idleWarnTime').textContent()));
    for (const t of times) assert.match(t, /^0:[0-2]\d$/);
    const secs = times.map((t) => Number(t.split(':')[1]));
    assert.ok(Math.max(...secs) - Math.min(...secs) <= 1, 'countdowns differ: ' + times);
  });

  await step('focus goes to Stay on the TV and phone, but stays in the desktop chat box (typing)', async () => {
    assert.equal(await tv.evaluate(() => document.activeElement?.className), 'idleWarnStay');
    assert.equal(await phone.evaluate(() => document.activeElement?.className), 'idleWarnStay');
    typedFocus = await desk.evaluate(() => document.activeElement?.id);
    assert.equal(typedFocus, 'chatInput');
    assert.equal(await desk.inputValue('#chatInput'), 'hold on');
  });

  await step('announced once through the table announcer', async () => {
    // 20 s left in this shortened config, so the first message already says one minute.
    // The desktop has the chat dialog open (modal): the announcer waits for it to close, and the
    // banner sits inside the dialog so it stays usable.
    assert.equal(await desk.evaluate(() => !!document.querySelector('dialog:modal .idleWarn')), true, 'banner not in the modal');
    assert.deepEqual((await desk.evaluate(() => window.__said)).filter((t) => /Room closes in/.test(t)), []);
    for (const [n, p] of Object.entries({ tv, phone })) {
      const said = (await p.evaluate(() => window.__said)).filter((t) => /Room closes in/.test(t));
      assert.deepEqual(said, ['Room closes in 1 minute due to inactivity. Press Stay to keep playing.'], n + ': ' + JSON.stringify(said));
    }
  });

  await step('the countdown ticks', async () => {
    const a = await phone.locator('.idleWarnTime').textContent();
    await phone.waitForTimeout(2100);
    const b = await phone.locator('.idleWarnTime').textContent();
    const s = (t) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
    assert.ok(s(a) - s(b) >= 2, `${a} -> ${b}`);
  });

  await step('Stay button is at least 44 by 44 CSS px on every screen', async () => {
    for (const p of [tv, desk, phone]) {
      const box = await p.locator('.idleWarnStay').boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box));
    }
  });

  await step('Escape does not dismiss it; it says why', async () => {
    await phone.keyboard.press('Escape');
    await phone.waitForTimeout(200);
    assert.ok(await banner(phone).isVisible());
    assert.ok(await phone.locator('.idleWarnHint').isVisible());
  });

  await step('keyboard-only Stay on the TV hides the warning for every screen', async () => {
    assert.equal(await tv.evaluate(() => document.activeElement?.className), 'idleWarnStay');
    await tv.keyboard.press('Enter');
    await Promise.all([tv, desk, phone].map((p) => gone(p)));
    // The desktop player's half-typed message survived.
    assert.equal(await desk.inputValue('#chatInput'), 'hold on');
  });

  await step('the extension: the warning returns about STAY - WARN (8 s) after the stay, not sooner', async () => {
    const t0 = Date.now();
    await shown(phone, 15000);
    const after = Date.now() - t0;
    assert.ok(after > 6000 && after < 11000, `came back after ${after} ms`);
    const t = await phone.locator('.idleWarnTime').textContent();
    assert.match(t, /^0:[0-2]\d$/);
  });

  await step('screenshots with the warning showing', async () => {
    await tv.screenshot({ path: path.join(OUT, 'tv.png') });
    await desk.screenshot({ path: path.join(OUT, 'desktop.png') });
    await phone.screenshot({ path: path.join(OUT, 'phone.png') });
  });

  await step('axe: the banner has no violations on any screen', async () => {
    for (const [n, p] of Object.entries(pages)) {
      axeReport[n] = { banner: await axe(p, '.idleWarn'), page: await axe(p) };
      assert.deepEqual(axeReport[n].banner, [], n + ': ' + JSON.stringify(axeReport[n].banner));
    }
  });

  await step('keyboard-only Stay via Tab from the page on the desktop', async () => {
    // Focus starts in the chat box; Tab through the page until Stay, then Space.
    await desk.press('#chatInput', 'Escape').catch(() => {});
    await desk.evaluate(() => document.activeElement?.blur());
    await desk.waitForTimeout(400);
    await desk.screenshot({ path: path.join(OUT, 'desktop-table.png') });
    let found = false;
    for (let i = 0; i < 250 && !found; i++) {
      await desk.keyboard.press('Tab');
      found = await desk.evaluate(() => document.activeElement?.className === 'idleWarnStay');
    }
    assert.ok(found, 'Stay is not in the tab order');
    await desk.keyboard.press('Space');
    await Promise.all([tv, desk, phone].map((p) => gone(p)));
  });

  await step('playing (a chat message) also clears the warning for everyone', async () => {
    await Promise.all([tv, desk, phone].map((p) => shown(p, 15000)));
    // Like a player would: open the chat, type, press Enter.
    await desk.click('#historyBtn');
    await desk.fill('#chatInput', 'still here');
    await desk.press('#chatInput', 'Enter');
    const sent = Date.now(), took = {};
    try { await Promise.all(Object.entries(pages).map(async ([n, p]) => { await gone(p, 12000); took[n] = Date.now() - sent; })); console.log('hidden after', took); }
    catch (e) {
      const vis = {};
      for (const [n, p] of Object.entries(pages)) vis[n] = await banner(p).isVisible();
      throw new Error(e.message + ' visible: ' + JSON.stringify(vis) + ' chatInput=' + await desk.inputValue('#chatInput'));
    }
  });

  await step('note: frame rate of each screen in this headless (software WebGL) browser', async () => {
    for (const [n, p] of Object.entries(pages)) {
      const fps = await p.evaluate(() => new Promise((r) => { let f = 0; const t = performance.now();
        const go = () => { f++; if (performance.now() - t < 2000) requestAnimationFrame(go); else r(f / 2); }; requestAnimationFrame(go); }));
      console.log('fps', n, fps);
      results.push({ name: 'fps ' + n, ok: true, fps });
    }
  });

  await step('no page errors', async () => { assert.deepEqual(errors, []); });

  await browser.close();
  server.kill('SIGTERM');
  const summary = { passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results, axe: axeReport, env: ENV };
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(summary, null, 2));
  console.log(`${summary.passed} passed, ${summary.failed} failed`);
  process.exit(summary.failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
