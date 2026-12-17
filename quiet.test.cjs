// Browser tests use isolated storage and synthetic touch, with no external media.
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

test(
  'Quiet play and completion',
  { skip: !chromium && 'Install Playwright to run browser tests' },
  async (t) => {
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 844, height: 390 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      const key = 'shiguang-puzzle-v1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ mute: true }));
      // Meter the actual Web Audio output without recording any device audio.
      const original = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest, ...args) {
        if (dest instanceof AudioDestinationNode) {
          const meter = this.context.createAnalyser();
          original.call(this, meter);
          const samples = new Float32Array(meter.fftSize);
          window.peak = () => {
            meter.getFloatTimeDomainData(samples);
            return Math.max(...samples.map(Math.abs));
          };
        }
        return original.call(this, dest, ...args);
      };
    });
    const tap = (selector) => page.locator(selector).first().tap();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await tap('.poster');
    await tap('.levels button:first-child');
    await tap('.mode button:last-child');
    await tap('.wide');
    await page.waitForSelector('.piece');
    await tap('[aria-label="声音与氛围"]');
    assert.equal(await page.getAttribute('#silence', 'aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => typeof window.peak), 'undefined');
    await tap('#silence');
    for (let i = 0; i < 6; i++) {
      await tap('[data-sound="' + i + '"]');
      await page.waitForFunction(() => window.peak() > 0.001);
      assert.equal(await page.getAttribute('[data-sound="' + i + '"]', 'aria-pressed'), 'true');
    }
    await tap('#autoScene');
    // Simulate a background tab and restore it without changing sound settings.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => window.peak() < 0.00001);
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => window.peak() > 0.001);
    await tap('#pref-night');
    await tap('#silence');
    await page.waitForFunction(() => window.peak() < 0.00001);
    await tap('dialog [aria-label="关闭"]');
    // The last placement must not also activate the newly mounted photo.
    await page.evaluate(() => {
      job.done = Array.from({ length: n * n - 1 }, (_, i) => i);
      pieces();
      draw();
    });
    await tap('.piece');
    const b = await page.locator('#board').boundingBox();
    await page.touchscreen.tap(b.x + b.width * 0.875, b.y + b.height * 0.875);
    await page.waitForSelector('#framed');
    assert.equal(await page.locator('dialog[open], #framed canvas').count(), 0);
    await tap('#framed');
    await tap('[data-sample="2"]');
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await tap('nav button:nth-child(3)');
    await tap('.item');
    assert.equal(await page.getAttribute('#framed', 'data-frame'), '2');
    assert.equal(await page.locator('body.night').count(), 1);
    await tap('.finish-actions .cta');
    await tap('nav button:first-child');
    for (const i of [1, 2, 3]) {
      await tap('nav button:nth-child(2)');
      await tap('.shelf .item:nth-child(' + (i + 1) + ')');
      await tap('.wide');
      await tap('[aria-label="声音与氛围"]');
      assert.equal(await page.getAttribute('[data-sound="' + i + '"]', 'aria-pressed'), 'true');
      await tap('dialog [aria-label="关闭"]');
      await tap('.game .top > button:first-child');
    }
    assert.deepEqual(errors, []);
  },
);
