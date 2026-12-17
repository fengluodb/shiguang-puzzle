// Optional browser regression test. Run with node --test immersion.test.cjs and Playwright.
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const url = process.env.GAME_URL || pathToFileURL(path.join(__dirname, 'index.html')).href;
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
}

test(
  'Immersion toggles off when the player presses the same spot twice',
  {
    skip: !chromium && 'Install Playwright to run browser tests',
  },
  async (t) => {
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    t.after(() => browser.close());
    for (const [width, height, touch, guided] of [
      [1366, 820, false, false],
      [390, 844, true, false],
      [844, 390, true, true],
      [820, 1180, true, true],
    ]) {
      await t.test(width + 'px', async () => {
        const page = await browser.newPage({
          viewport: { width, height },
          isMobile: touch,
          hasTouch: touch,
        });
        if (guided)
          await page.addInitScript(() => {
            Object.defineProperty(document, 'fullscreenEnabled', { value: false });
          });
        await page.goto(url);
        await page.locator('.poster').first().click();
        if (guided) await page.locator('.mode button:last-child').click();
        await page.locator('.wide').click();
        await page.waitForSelector(guided ? '#board' : '#field');
        const b = await page.getByRole('button', { name: '沉浸模式', exact: true }).boundingBox();
        const x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        const press = () => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        await press();
        await page.waitForSelector('#app.immersed');
        await page.waitForFunction(
          () => !document.fullscreenEnabled || !!document.fullscreenElement,
        );
        await press();
        await page.waitForFunction(
          () => !document.fullscreenElement && !document.querySelector('#app.immersed'),
          null,
          { timeout: 3000 },
        );
        const state = await page.evaluate(() => ({
          immersed: document.querySelector('#app').classList.contains('immersed'),
          fullscreen: !!document.fullscreenElement,
          header: !!document.querySelector('.top').offsetHeight,
        }));
        assert.deepEqual(state, { immersed: false, fullscreen: false, header: true });
        // Activate the visible control by name too, and test keyboard entry/exit.
        if (!touch) await page.keyboard.press('f');
        else await press();
        await page.getByRole('button', { name: '退出沉浸' }).click();
        await page.waitForSelector('.top');
        await page.waitForFunction(() => !document.fullscreenElement);
        if (!touch) {
          await page.keyboard.press('f');
          await page.waitForSelector('#app.immersed');
          await page.keyboard.press('Escape');
          await page.waitForSelector('.top');
          await page.waitForFunction(() => !document.fullscreenElement);
        }
        await page.close();
      });
    }
  },
);
