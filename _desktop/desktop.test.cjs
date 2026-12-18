const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
async function openDesktop(t, width = 1160, height = 760) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  p.setDefaultTimeout(12000);
  p.setDefaultNavigationTimeout(60000);
  await p.addInitScript(() => {
    window.__TAURI__ = {
      core: {
        convertFileSrc: (address) => localStorage.getItem(address),
        invoke: async (
          cmd,
          { index, value, key, original, thumb, mime, encoded, kind, discard = [], action } = {},
        ) => {
          if (cmd === 'import_photo') {
            localStorage.setItem('thumb-' + key, 'data:image/jpeg;base64,' + thumb);
            localStorage.setItem('photo-' + key, 'data:' + mime + ';base64,' + original);
            return;
          }
          if (cmd === 'read_photo') return localStorage.getItem('photo-' + key);
          if (cmd === 'export_png') {
            window.lastExport = { kind, size: encoded.length };
            return 'ok';
          }
          if (cmd === 'backups') {
            if (action === 'save') localStorage.setItem('backup', localStorage.getItem(0));
            if (action === 'manual') localStorage.setItem(0, localStorage.getItem('backup'));
            return [localStorage.getItem('backup') ? 1 : 0, 0, 0];
          }
          if (cmd === 'load_records') return [0, 1].map((i) => localStorage.getItem(i));
          if (cmd === 'write_record') {
            for (const k of discard) {
              if (value.includes(k)) throw Error('Media still referenced');
              localStorage.removeItem('thumb-' + k);
              localStorage.removeItem('photo-' + k);
            }
            return localStorage.setItem(index, value);
          }
          throw Error(cmd);
        },
      },
    };
  });
  await p.goto(pathToFileURL(path.join(__dirname, 'web/index.html')).href, {
    waitUntil: 'domcontentloaded',
  });
  await p.waitForSelector('#welcome');
  await p.evaluate(() => {
    data.mute = true;
  });
  return p;
}
async function shot(p, name) {
  if (process.env.SHOTS)
    await p.screenshot({ path: path.join(process.env.SHOTS, name + '.jpg'), quality: 87 });
}
async function start(p, mode) {
  await p.evaluate((value) => {
    id = 0;
    n = 6;
    free = value;
    play(true);
  }, mode);
  await p.waitForFunction(() => (free ? desk?.ready() : document.querySelector('.piece')));
  await p.waitForFunction(() => $('miniature').querySelector('img').naturalWidth);
}
async function point(p) {
  return p.evaluate(() => {
    const r = $('field').getBoundingClientRect(),
      c = desk.view();
    for (const g of [...job.groups].reverse()) {
      if (!onTable(g)) continue;
      const i = g.ids[0];
      const x = r.left + r.width / 2 + (g.x + (i % n) + 0.5 - c.x) * c.z;
      const y = r.top + r.height / 2 + (g.y + Math.floor(i / n) + 0.5 - c.y) * c.z;
      if (x > r.left + 10 && x < r.right - 10 && y > r.top + 10 && y < r.bottom - 10)
        return { x, y };
    }
    throw Error('Missing visible piece');
  });
}
test('Mac navigation and both layouts fit the supported window sizes', async (t) => {
  const p = await openDesktop(t);
  for (const [w, h] of [
    [1160, 760],
    [840, 600],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => go('home'));
    await shot(p, 'home' + w);
    await p.click('#journalTab');
    assert.equal(await p.evaluate(() => filter), 2);
    for (const mode of [true, false]) {
      await start(p, mode);
      await shot(p, (mode ? 'free' : 'guided') + w);
      assert.equal(
        await p.evaluate(() => {
          const bounds = (el) => el.getBoundingClientRect();
          const area = bounds($('field') || $('mat')),
            side = bounds($('rightDock'));
          const end = bounds($('shelfSave') || $('pieces'));
          const progress = bounds(app.querySelector('.summary,.progress'));
          const title = bounds(app.querySelector('.top b'));
          return (
            title.bottom <= progress.top &&
            progress.bottom <= area.top &&
            area.height > 300 &&
            area.right <= side.left &&
            side.right <= innerWidth &&
            end.bottom <= innerHeight &&
            end.height > 30 &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
        true,
        'Layout ' + w + ' ' + mode,
      );
      await p.keyboard.press('Tab');
      assert.equal(await p.isVisible('#rightDock'), false);
      await p.click('#foldDock');
      assert.equal(await p.isVisible('#rightDock'), true);
      await p.click('#miniature');
      await p.waitForSelector('dialog.photo[open]');
      await p.keyboard.press('Escape');
      await p.evaluate(() => go('home'));
    }
  }
});
test('Right click, cancel, stash, undo and drag back survive a restart', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const { x, y } = await point(p);
  await p.mouse.click(x, y, { button: 'right' });
  await p.waitForSelector('#pieceMenu');
  await shot(p, 'menu');
  await p.keyboard.press('Escape');
  assert.equal(await p.isVisible('dialog'), false);
  await p.mouse.click(x, y, { button: 'right' });
  await p.getByText('放入托盘', { exact: true }).click();
  await p.waitForSelector('#shelfItems button');
  await p.keyboard.press('Meta+z');
  await p.waitForSelector('#shelfItems button', { state: 'detached' });
  const a = await point(p),
    target = await p.locator('#shelfItems').boundingBox();
  await p.mouse.move(a.x, a.y);
  await p.mouse.down();
  await p.mouse.move(target.x + 30, target.y + 20, { steps: 12 });
  await p.mouse.up();
  await p.waitForSelector('#shelfItems button');
  await p.evaluate(() => desktopStorage.flushed());
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.click('.poster');
  await p.waitForSelector('#shelfItems button');
  await p.dragAndDrop('#shelfItems button', '#field');
  await p.waitForSelector('#shelfItems button', { state: 'detached' });
});
test('Middle pan leaves pieces intact, wheel anchors pointer, double-click focuses', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const { x, y } = await point(p);
  const state = () => p.evaluate(() => ({ view: desk.view(), groups: job.groups }));
  const a = await state();
  await p.mouse.move(x, y);
  await p.mouse.down({ button: 'middle' });
  await p.mouse.move(x + 45, y + 30, { steps: 5 });
  await p.mouse.up({ button: 'middle' });
  const b = await state();
  assert.deepEqual(a.groups, b.groups);
  assert.ok(Math.abs((a.view.x - b.view.x) * a.view.z - 45) < 0.01);
  const pt = await point(p);
  await p.mouse.move(pt.x, pt.y);
  await p.mouse.wheel(0, -105);
  await p.waitForFunction((z) => desk.view().z > z, b.view.z);
  const c = await state();
  const box = await p.locator('#field').boundingBox();
  const offset = pt.x - box.x - box.width / 2;
  assert.ok(Math.abs(b.view.x + offset / b.view.z - c.view.x - offset / c.view.z) < 0.01);
  await p.mouse.dblclick(pt.x, pt.y);
  assert.ok((await state()).view.z > c.view.z);
  await p.keyboard.press('f');
  await p.waitForSelector('.immersed');
  assert.equal(await p.isVisible('#rightDock'), false);
  await p.keyboard.press('f');
  await p.waitForSelector('#rightDock');
});
test('Guided mode has cursor zoom and contextual hints', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await start(p, false);
  await p.hover('#mat');
  await p.mouse.wheel(0, -140);
  await p.waitForFunction(() => scale > 1);
  await p.locator('.piece').first().click({ button: 'right' });
  await p.click('#pieceMenu button:first-child');
  assert.equal(await p.evaluate(() => hint >= 0 && hint === selected), true);
});

const click = (p, action) =>
  p
    .locator('[data-click="' + action + '"]')
    .first()
    .click();
async function importTest(p) {
  await p.click('#albumsTab');
  await click(p, 'folderNew');
  await p.fill('#newName', '旅途 & <山>');
  await p.click('#titleForm button');
  await p.setInputFiles(
    '#file',
    ['bay.jpg', 'cat.jpg', 'tea.jpg'].map((f) => path.join(__dirname, '../thumbs', f)),
  );
  await p.waitForFunction(() => document.querySelectorAll('.photoCover').length === 3);
  await p.evaluate(() =>
    Promise.all([...document.querySelectorAll('.photoCover img')].map((i) => i.decode())),
  );
}
test('Private photos, portrait crop, independent saves, favorites and recovery', async (t) => {
  const p = await openDesktop(t);
  await importTest(p);
  const k = await p.evaluate(() => data.photos[0].key);
  await click(p, 'like:' + k);
  await shot(p, 'albums');
  await click(p, 'folder:liked');
  assert.equal(await p.locator('.photoCover').count(), 1);
  await click(p, 'crop:' + k);
  await p.waitForSelector('#cropView');
  await click(p, 'ratio:3');
  await p.fill('#cropTitle', '在山里 <1>');
  await p.hover('#cropView');
  await p.mouse.wheel(0, -120);
  await p.waitForFunction(() => +$('cropZoom').value > 1);
  await shot(p, 'crop');
  await click(p, 'make');
  await p.waitForFunction(() => desk?.ready());
  await p.evaluate(() => {
    desk.suggest(2);
    desk.zoom();
  });
  const original = await p.evaluate(() => ({
    key: key(),
    groups: job.groups.length,
    ratio: album.ratio(),
    total: job.h.length,
  }));
  assert.equal(original.ratio, 0.75);
  assert.equal(original.total - 1, original.groups);
  await shot(p, 'portrait');
  await p.evaluate(() => go('saves'));
  await click(p, 'slot:' + original.key);
  await click(p, 'another:' + original.key);
  await p.fill('#newName', '第二局');
  await p.click('#titleForm button');
  await p.waitForFunction(() => desk?.ready());
  assert.equal(await p.evaluate(() => job.groups.length), original.total);
  await p.evaluate(() => go('saves'));
  await shot(p, 'slots');
  const second = await p.evaluate(() => Object.keys(data.jobs).at(-1));
  assert.notEqual(second, original.key);
  await click(p, 'slot:' + second);
  await click(p, 'slotName:' + second);
  await p.fill('#newName', '另一局');
  await p.click('#titleForm button');
  await click(p, 'backup');
  await click(p, 'snapshot');
  await p.waitForSelector('[data-click="restore:manual"]');
  await p.keyboard.press('Escape');
  await click(p, 'slot:' + second);
  await click(p, 'remove:' + second);
  await p.click('#commitAction');
  await p.waitForFunction(() => Object.keys(data.jobs).length === 1);
  await click(p, 'backup');
  await click(p, 'restore:manual');
  await p.click('#commitAction');
  await p.waitForSelector('#welcome');
  await p.click('#savesTab');
  await p.waitForSelector('.slotTile');
  assert.equal(await p.locator('.slotTile').count(), 2);
  assert.equal(await p.evaluate((k) => data.jobs[k].title, second), '另一局');
  await p.click('#albumsTab');
  await click(p, 'manage:' + k);
  await click(p, 'deletePhoto:' + k);
  await p.click('#commitAction');
  await p.waitForFunction(
    (key) => !data.photos.some((p) => p.key === key) && !localStorage.getItem('photo-' + key),
    k,
  );
  await p.click('#savesTab');
  await click(p, 'resume:' + original.key);
  await p.waitForFunction(() => desk?.ready());
  assert.equal(await p.evaluate(() => job.groups.length), original.groups);
  await p.evaluate(() => {
    for (let i = 0; i < 100 && !finished; i++) desk.suggest(2);
  });
  await p.waitForSelector('#framed');
  await p.click('#framed');
  await p.click('#playFilm');
  await p.waitForSelector('#filmCanvas');
  await p.keyboard.press('Escape');
  await click(p, 'souvenir');
  await p.fill('#cardNote', '窗前的山');
  await click(p, 'frame:3');
  await shot(p, 'keepsake');
  await p.click('#savePrint');
  await p.waitForFunction(() => window.lastExport?.kind === 'card');
  assert.ok(await p.evaluate(() => window.lastExport.size > 5000));
  await p.click('#wall');
  await p.waitForFunction(() => window.lastExport?.kind === 'wall');
  await p.keyboard.press('Escape');
  await p.evaluate(() => go('home'));
  assert.equal(await p.evaluate(() => Object.keys(data.jobs).length), 1);
});
test('Guided rectangular gameplay, area, dock and saved atmosphere on a compact Mac', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await importTest(p);
  await p.locator('.photoCover').first().click();
  await click(p, 'ratio:4');
  await click(p, 'mode:easy');
  await shot(p, 'cropSmall');
  await click(p, 'make');
  await p.waitForSelector('.piece');
  await shot(p, 'wide');
  assert.equal(await p.evaluate(() => job.h.length < n * n), true);
  await p.click('#zoneButton');
  await p.click('[data-area="3"]');
  await p.evaluate(() => tips(2));
  assert.equal(await p.evaluate(() => job.done.length), 1);
  await p.click('#tool-box');
  await click(p, 'customize');
  await click(p, 'preset:2');
  await click(p, 'snap:2');
  await click(p, 'savePreset');
  await p.fill('#newName', '林间');
  await p.click('#titleForm button');
  await click(p, 'donePrefs');
  await p.click('#foldDock');
  await p.evaluate(async () => {
    go('home');
    await desktopStorage.flushed();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.click('.poster');
  await p.waitForSelector('.piece');
  assert.deepEqual(
    await p.evaluate(() => [
      data.mac.presets.length,
      data.mac.snap,
      data.mac.folded,
      job.done.length,
    ]),
    [1, 1.48, true, 1],
  );
  await p.evaluate(() => {
    for (const i of job.order) place(i, i);
  });
  await p.waitForSelector('#framed');
});
