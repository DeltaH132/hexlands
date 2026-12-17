// The accessibility statement is served at /accessibility as one self-contained page, linked wherever Privacy is.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('/accessibility serves the statement with no other assets from this site', async () => {
  const port = 32800 + Math.floor(Math.random() * 500);
  const rooms = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hx-a11y-')), 'rooms.json');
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
    for (const url of ['/accessibility', '/accessibility.html']) {
      const res = await fetch(`http://127.0.0.1:${port}${url}`);
      assert.equal(res.status, 200, url);
      assert.match(res.headers.get('content-type'), /^text\/html/);
      assert.equal(res.headers.get('cache-control'), 'no-cache');
      const html = await res.text();
      assert.match(html, /<h1>Accessibility statement<\/h1>/);
      assert.match(html, /WCAG 2\.2/);
      assert.match(html, /partially conformant/i);
      assert.match(html, /mailto:privacy@mrhatt\.com/);
      assert.doesNotMatch(html, /<(?:link|script|img)[^>]+(?:href|src)="(?!data:|https:)/);
    }
  } finally {
    proc.kill('SIGTERM');
  }
});

test('every Privacy link has an Accessibility link beside it', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  const privacy = html.match(/<a href="\/privacy"/g)?.length;
  assert.ok(privacy >= 2);
  assert.equal(html.match(/<a href="\/accessibility"/g)?.length, privacy);
  const policy = fs.readFileSync(path.join(ROOT, 'public', 'privacy.html'), 'utf8');
  assert.match(policy, /<a href="\/accessibility">/);
});

test('the built client includes the statement', () => {
  const build = fs.readFileSync(path.join(ROOT, 'scripts', 'build-client.js'), 'utf8');
  assert.match(build, /accessibility\.html/);
});
