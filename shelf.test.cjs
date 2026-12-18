const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}
test(
  'Touch shelf scrolls vertically and returns intact groups on a diagonal drag',
  {
    skip: !chromium && 'Install Playwright to run browser tests',
  },
  async (t) => {
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    t.after(() => browser.close());
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(process.env.GAME_URL || pathToFileURL(path.join(__dirname, 'index.html')).href, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    const tap = (s) => p.locator(s).first().tap();
    await tap('.poster');
    await tap('.levels button:nth-child(2)');
    await tap('.wide');
    await p.waitForFunction(() => desk?.ready());
    // Set up one existing assembly and enough singles to overflow the rail.
    await p.evaluate(() => {
      const groups = job.groups;
      const pair = groups.find((g) => g.ids[0] === 0);
      groups.splice(groups.indexOf(pair), 1);
      groups.splice(
        groups.findIndex((g) => g.ids[0] === 1),
        1,
      );
      pair.ids.push(1);
      groups.unshift(pair);
      job.boxes = ['暂存'];
      desk.manage(() => groups.slice(0, 20).forEach((g) => storeIn(g, 1)));
    });
    await tap('#tool-shelf');
    await p.waitForSelector('#shelfItems [data-size="2"]');
    const center = async (s) => {
      const b = await p.locator(s).first().boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const cdp = await p.context().newCDPSession(p);
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    async function drag(a, b, cancel = false) {
      await send('touchStart', [a]);
      // Pace synthetic moves like a finger, and stop at the destination before
      // lifting. A burst of CDP moves can become a fling that consumes the next tap.
      for (let i = 1; i <= 7; i++) {
        await p.waitForTimeout(25);
        await send('touchMove', [
          { x: a.x + ((b.x - a.x) * i) / 7, y: a.y + ((b.y - a.y) * i) / 7 },
        ]);
      }
      await p.waitForTimeout(160);
      await send(cancel ? 'touchCancel' : 'touchEnd', []);
    }
    const count = () => p.evaluate(() => Object.keys(job.stash).length);
    const rack = await center('#shelfItems');
    await drag(rack, { x: rack.x, y: rack.y - 155 });
    assert((await p.evaluate(() => $('shelfItems').scrollTop)) > 100);
    assert.equal(await count(), 21);
    await drag(rack, { x: rack.x, y: rack.y + 222 });
    const pair = await center('#shelfItems [data-size="2"]'),
      table = await center('#field');
    await drag(pair, table, true);
    assert.equal(await count(), 21);
    await drag(pair, table);
    assert.equal(await count(), 19);
    assert(
      await p.evaluate(() =>
        job.groups.some((g) => g.ids.includes(0) && g.ids.includes(1) && !inBox(g)),
      ),
    );
    // Check the rendered pair and the persisted piece count independently.
    const assembly = p.locator('#shelfItems [data-size="2"]');
    // Leave time to move from the middle of the board to the toolbar.
    await p.waitForTimeout(450);
    await p.evaluate(() => {
      window.undoTrace = [];
      for (const type of ['pointerdown', 'pointerup', 'click'])
        document.addEventListener(
          type,
          (event) => {
            window.undoTrace.push([type, event.target.closest('button')?.id, desk.busy()]);
          },
          { capture: true, once: true },
        );
    });
    await tap('#tool-undo');
    try {
      await assembly.waitFor({ state: 'visible', timeout: 3000 });
    } catch (error) {
      const state = await p.evaluate(() => [window.undoTrace, $('instruction').textContent]);
      throw new Error('Undo did not restore the pair: ' + JSON.stringify(state), { cause: error });
    }
    assert.equal(await count(), 21);
    await assembly.tap();
    await assembly.waitFor({ state: 'detached', timeout: 3000 });
    assert.equal(await count(), 19);
    await tap('#shelfSave');
    await assembly.waitFor({ state: 'visible', timeout: 3000 });
    assert.equal(await count(), 21);
    await tap('#shelfClose');
    await tap('[aria-label=桌面材质]');
    await tap('[data-room-pick="4"]');
    await p.waitForSelector('#app[data-room="coffee"]');
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await tap('.poster');
    await p.waitForFunction(() => desk?.ready());
    assert.equal(await count(), 21);
    assert.equal(await p.getAttribute('#app', 'data-room'), 'coffee');
    await tap('#tool-shelf');
    await p.waitForSelector('#shelfItems [data-size="2"]');
    assert.deepEqual(errors, []);
  },
);
