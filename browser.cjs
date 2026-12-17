const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const url = process.env.GAME_URL || pathToFileURL(path.join(__dirname, 'index.html')).href;
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
}
const options = { skip: !chromium && 'Install Playwright to run browser tests' };
async function open(t, width, height, motion = 'reduce') {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const touch = width < 1000;
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: motion,
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const press = (selector) => p.locator(selector).first()[touch ? 'tap' : 'click']();
  const shot = async (name) => {
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      name,
    );
    if (process.env.SHOTS) await p.waitForTimeout(210);
    if (process.env.SHOTS)
      await p.screenshot({
        path: path.join(process.env.SHOTS, name + width + '.jpg'),
        quality: 78,
        fullPage: true,
      });
  };
  await p.evaluate(() => {
    data.mute = true;
  });
  return { p, errors, press, shot };
}
module.exports = { open, options, test, assert };
