// The privacy policy is served at /privacy as one self-contained page, linked from the menus.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('/privacy serves the policy page with no other assets from this site', async () => {
  const port = 32300 + Math.floor(Math.random() * 500);
  const rooms = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-privacy-')), 'rooms.json');
  const proc = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
    env: { ...process.env, PORT: String(port), HEXLANDS_ROOMS_FILE: rooms }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await new Promise((resolve, reject) => {
      let out = '';
      const t = setTimeout(() => reject(new Error('server did not start: ' + out)), 5000);
      proc.stdout.on('data', (d) => { out += d; if (out.includes('running on')) { clearTimeout(t); resolve(); } });
      proc.on('exit', (c) => reject(new Error(`server exited ${c}: ${out}`)));
    });
    const res = await fetch(`http://127.0.0.1:${port}/privacy`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^text\/html/);
    const html = await res.text();
    assert.match(html, /<h1>Privacy policy<\/h1>/);
    assert.match(html, /Limited Use/);
    // Only /privacy is open to signed-out visitors, so the page must not load anything else from this site.
    assert.doesNotMatch(html, /<(?:link|script|img)[^>]+(?:href|src)="(?!data:|https:)/);
  } finally {
    proc.kill('SIGTERM');
  }
});

test('the main menu and the game menu link to the policy', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  assert.equal(html.match(/<a href="\/privacy"/g)?.length, 2);
});
