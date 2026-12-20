// Run with Playwright on NODE_PATH and a test gateway URL as the first argument.
// A direct game server skips the guest message policy that caused this regression.
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require('playwright');

async function run(base) {
  const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const landscape of [false, true]) {
      const tv = await browser.newPage();
      await tv.goto(new URL('/tv', base).href);
      await tv.click('#createBtn');
      await tv.waitForURL(/[?&]room=[A-Z0-9]{4}/);
      const code = new URL(tv.url()).searchParams.get('room');
      const phones = [];
      for (const name of ['iPhone 13', 'Pixel 7']) {
        const device = devices[name];
        const { width, height } = device.viewport;
        const phone = await browser.newPage({
          ...device, hasTouch: true,
          viewport: landscape ? { width: height, height: width } : device.viewport
        });
        phones.push(phone);
        await phone.goto(new URL('/play', base).href);
        await phone.fill('#nameInput', name);
        await phone.fill('#codeInput', code);
        await phone.tap('#joinBtn');
        await phone.waitForSelector('#readyButton');
      }
      // Joining resets votes. Wait until the first phone has the new revision.
      await phones[0].locator('#roster').getByText(/Pixel/).waitFor();
      for (const phone of phones) await phone.tap('#readyButton');
      await phones[0].waitForSelector('#board .openingSpot');
      for (const page of [tv, ...phones]) {
        await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
        const digits = page.locator('.modelBoard #board .tokenFace text');
        await digits.first().waitFor();
        assert.ok(await digits.evaluateAll(nodes => nodes.length > 0 &&
          nodes.every(node => node.getComputedTextLength() > 0 &&
            getComputedStyle(node).textRendering.toLowerCase() === 'geometricprecision')),
          'Token digits should have nonzero width and use continuous metrics during rotation');
        if (page === tv) {
          assert.equal(await page.locator('#board :is(.buildGhost,.v-target,.e-target,.hex-target), #tvPanel [data-drop]').count(), 0);
        } else if (!landscape) {
          assert.equal(await page.locator('#mapToggle').isVisible(), false);
          await page.waitForSelector('#boardCamera .switchView');
          await page.waitForFunction(() => {
            const board = document.querySelector('#game .board-wrap').getBoundingClientRect();
            return board.left === 0 && board.top === 0 && board.width === innerWidth && board.height === innerHeight;
          });
        }
        await page.context().close();
      }
      console.log('TV and both phones started', landscape ? 'landscape' : 'portrait');
    }
  } finally {
    await browser.close();
  }
}

if (require.main === module) run(process.argv[2] || 'http://localhost:3000');
module.exports = run;
