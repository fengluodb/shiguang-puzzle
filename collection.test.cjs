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
async function open(t, width, height) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const touch = width < 1000;
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: 'reduce',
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
for (const [w, h] of [
  [390, 844],
  [844, 390],
  [820, 1180],
  [1366, 820],
]) {
  test('Catalog, progress, journal and guided film at ' + w, options, async (t) => {
    const { p, errors, press, shot } = await open(t, w, h);
    await press('nav button:nth-child(2)');
    assert.equal(await p.locator('.shelf .item').count(), 16);
    await p.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll('.item img')].map((img) => {
          img.loading = 'eager';
          return img.decode();
        }),
      ),
    );
    await shot('catalog');
    await press('[data-list=series] button:nth-of-type(3)');
    await press('[data-list=mood] button:nth-of-type(5)');
    assert.equal(await p.locator('.item').count(), 1);
    await press('.item');
    await press('.mode button:last-child');
    await press('.levels button:first-child');
    await press('.wide');
    await p.waitForSelector('.piece');
    await p.evaluate(() => [3, 6, 4, 7, 11, 9].forEach((i) => place(i, i)));
    await press('.game .top > button:first-child');
    await p.waitForFunction(() => document.querySelector('#resumeArt')?.width > 300);
    await shot('resume');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await press('.poster');
    await p.waitForSelector('.piece');
    assert.equal(await p.evaluate(() => job.done.length), 6);
    await p.evaluate(() =>
      job.order.filter((i) => !job.done.includes(i)).forEach((i) => place(i, i)),
    );
    await p.waitForSelector('#framed');
    await shot('end');
    await press('#playFilm');
    await p.waitForFunction(() => Number(document.querySelector('#seekFilm')?.value) > 0);
    await press('#filmToggle');
    await p.evaluate(() => {
      const range = document.querySelector('#seekFilm');
      range.value = 8600;
      range.dispatchEvent(new Event('input'));
    });
    assert.equal(
      await p.evaluate(() => modal.scrollHeight <= modal.clientHeight + 1),
      true,
      'replay should fit without scrolling',
    );
    await shot('movie');
    await press('#filmToggle');
    await press('dialog [aria-label=关闭]');
    await press('#writeNote');
    assert.match(await p.innerText('.journal p'), /分 2 次拼完/);
    const note = '花瓣落在水上。<b>晚安<\/b>';
    await p.fill('#noteText', note);
    await shot('diary');
    await press('#saveNote');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await press('nav button:nth-child(3)');
    await press('.filters button:last-child');
    assert.equal(await p.innerText('.excerpt'), note);
    await press('.diary-row');
    assert.equal(await p.inputValue('#noteText'), note);
    await press('dialog [aria-label=关闭]');
    await press('.finish-actions .secondary');
    await press('.wide');
    await p.waitForSelector('.piece');
    await p.evaluate(() => job.order.forEach((i) => place(i, i)));
    await p.waitForSelector('#framed');
    await press('.finish-actions .cta');
    assert.equal(await p.locator('.collected').count(), 2);
    await press('.collected:last-child');
    await press('#writeNote');
    assert.equal(await p.inputValue('#noteText'), note);
    assert.deepEqual(errors, []);
  });
}
test('Free desk joins, undo, reload and finish a legacy save', options, async (t) => {
  const { p, press, shot, errors } = await open(t, 1280, 800);
  await p.evaluate(() => {
    const order = Array.from({ length: 16 }, (_, i) => i);
    const groups = [
      { ids: [0], x: -2, y: 0 },
      { ids: [1], x: 0, y: -2 },
      { ids: order.slice(2), x: 0, y: 0 },
    ];
    data.collection['1-4'] = { id: 1, n: 4, frame: 3, ts: Date.now() };
    data.jobs['0-4-free'] = {
      id: 0,
      n: 4,
      h: order.map(() => 1),
      v: order.map(() => -1),
      order,
      done: [],
      groups,
      ts: Date.now(),
      free: true,
    };
    save();
    render();
  });
  await press('.poster');
  await p.waitForFunction(() => desk?.ready());
  async function move(from, to) {
    const b = await p.locator('#field').boundingBox(),
      z = Math.min(b.width - 22, b.height - 22) / 6.44;
    const point = ([x, y]) => [b.x + b.width / 2 + (x - 1) * z, b.y + b.height / 2 + (y - 1) * z];
    await p.mouse.move(...point(from));
    await p.mouse.down();
    await p.mouse.move(...point(to), { steps: 10 });
    await p.mouse.up();
  }
  await move([-1.5, 0.5], [0.5, 0.5]);
  assert.equal(await p.evaluate(() => job.film.steps.length), 1);
  await press('#tool-undo');
  assert.equal(await p.evaluate(() => job.film.steps.length), 0);
  await move([-1.5, 0.5], [0.5, 0.5]);
  await press('.game .top > button:first-child');
  await p.waitForFunction(() => document.querySelector('#resumeArt')?.width > 300);
  await shot('deskPreview');
  await press('.poster');
  await p.waitForFunction(() => desk?.ready());
  await move([1.5, -1.5], [1.5, 0.5]);
  await p.waitForSelector('#framed');
  assert.equal(await p.evaluate(() => data.collection[entryKey].film.steps.length), 2);
  await press('#playFilm');
  await p.waitForFunction(() => Number(document.querySelector('#seekFilm')?.value) > 0);
  assert.equal(
    await p.evaluate(() => modal.scrollHeight <= modal.clientHeight + 1),
    true,
    'desktop controls fit',
  );
  await shot('freeMovie');
  await press('dialog [aria-label=关闭]');
  await press('.finish-actions .cta');
  await press('.item:last-child');
  assert.equal(await p.locator('#playFilm').count(), 0);
  assert.equal(await p.getAttribute('#framed', 'data-frame'), '3');
  assert.deepEqual(errors, []);
});
