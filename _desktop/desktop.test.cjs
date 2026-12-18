const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { chromium } = require('playwright');
let browser;
test.after(async () => browser?.close());
async function openDesktop(t, width = 1160, height = 760, source = () => __dirname) {
  browser ??= await chromium.launch({ executablePath: process.env.CHROME_PATH });
  const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  t.after(() => p.context().close());
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  t.after(() => assert.deepEqual(errors, []));
  p.setDefaultTimeout(25000);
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
  // A single offline origin matches WebKit's tauri://localhost and permits
  // pixel reads. Never fall through to DNS or a live server.
  await p.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (
      url.origin !== 'https://desktop.test' ||
      !/^\/(?:thumbs\/|audio\/)?[a-z0-9.-]+$/i.test(url.pathname)
    )
      return route.abort();
    return route.fulfill({ path: path.join(source(), 'web', url.pathname) });
  });
  await p.goto('https://desktop.test/index.html', {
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
      if (
        x > r.left + 10 &&
        x < r.right - 10 &&
        y > r.top + 10 &&
        y < r.bottom - 10 &&
        !document.elementFromPoint(x, y)?.closest('.physical')
      )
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
  const stored = await p.evaluate(() => job.groups.filter(inBox));
  await p.click('#tool-shuffle');
  assert.deepEqual(await p.evaluate(() => job.groups.filter(inBox)), stored);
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
  await p.locator('.chapters button').nth(3).click();
  assert.ok(await p.evaluate(() => Number($('seekFilm').value) > 0));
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
  await p.locator('#prefTabs button').nth(1).click();
  await click(p, 'snap:2');
  await p.locator('#prefTabs button').nth(2).click();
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
  await p.mouse.move(300, 300);
  await p.waitForSelector('#afterglow.awake');
  await p.click('#afterglow button');
  assert.equal(await p.isVisible('#afterglow'), false);
});
test('Pure mode, edge dwell, drag guard, keyboard and same-position exit', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const original = await p.evaluate(() => desk.view());
  const b = await p.locator('.immersion-toggle').boundingBox();
  const toggle = () => p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await toggle();
  await p.waitForSelector('.immersed .wake');
  await toggle();
  await p.waitForSelector('#rightDock');
  assert.equal((await p.locator('.immersion-toggle').boundingBox()).x, b.x);
  await p.click('#pureMode');
  await p.waitForSelector('.pure');
  assert.equal(await p.isVisible('.wake'), false);
  await shot(p, 'pure');
  assert.deepEqual(await p.evaluate(() => desk.view()), original);
  const pt = await point(p);
  await p.mouse.move(pt.x, pt.y);
  await p.mouse.down();
  await p.mouse.move(1158, 340, { steps: 5 });
  await p.waitForTimeout(420);
  assert.equal(await p.isVisible('#rightDock'), false);
  await p.mouse.up();
  await p.mouse.move(1155, 341);
  await p.waitForSelector('.dock-open #rightDock');
  await p.keyboard.press('b');
  await p.mouse.move(520, 758);
  await p.waitForSelector('.show-tools');
  await p.locator('.tools .hiddenTool').last().click();
  await p.waitForSelector('#rightDock');
  await p.keyboard.press('Shift+f');
  await p.keyboard.press('Shift+f');
  assert.equal(await p.evaluate(() => app.classList.contains('immersed')), false);
  await p.keyboard.press('Tab');
  await p.keyboard.press('Shift+f');
  await p.keyboard.press('Tab');
  await p.waitForSelector('#shelfPanel');
  await p.keyboard.press('Escape');
  assert.equal(await p.isVisible('#rightDock'), false);

  await start(p, false);
  await p.keyboard.press('Shift+f');
  assert.equal(await p.isVisible('.tray'), false);
  await p.keyboard.press('b');
  await p.waitForSelector('.tray .piece');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.top');
});
test('Fresh-only skippable intro, pause, local light, low-power stillness and idle canvas', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.evaluate(() => {
    id = 0;
    free = true;
    n = 6;
    play(true);
  });
  await p.waitForSelector('dialog[open] #skipIntro');
  await shot(p, 'dawn');
  await p.click('#skipIntro');
  await p.waitForFunction(() => desk.ready());
  await p.waitForSelector('dialog', { state: 'hidden' });
  await p.keyboard.press('p');
  await p.waitForSelector('#resumeDesk');
  await p.uncheck('#holdSound');
  await shot(p, 'rest4');
  assert.equal(
    await p.evaluate(() => !visit.running && $('sunlight').classList.contains('asleep')),
    true,
  );
  await p.click('#resumeDesk');
  await p.waitForFunction(() => !app.classList.contains('onBreak'));
  await p.click('[data-click="customize"]');
  await p.waitForTimeout(300);
  await shot(p, 'options4');
  await p.selectOption('[data-calm="light"]', '-2');
  assert.deepEqual(
    await p.evaluate(() => [5, 6, 10, 16, 19, 23].map(calm.byHour)),
    [4, 0, 2, 3, 4, 5],
  );
  await p.selectOption('[data-calm="light"]', '2');
  await p.locator('#prefTabs button').nth(1).click();
  await p.selectOption('[data-calm="loupe"]', 'hover');
  await p.click('[data-click="donePrefs"]');
  await p.evaluate(() => {
    window.paints = 0;
    const ctx = $('field').getContext('2d'),
      clear = ctx.clearRect.bind(ctx);
    ctx.clearRect = (...args) => {
      window.paints++;
      clear(...args);
    };
  });
  const pt = await point(p);
  await p.mouse.move(pt.x, pt.y);
  await p.waitForSelector('#lens');
  await p.evaluate(() => {
    window.paints = 0;
  });
  await p.waitForTimeout(250);
  await shot(p, 'lens4');
  assert.ok(await p.evaluate(() => $('sunlight').getAnimations({ subtree: true }).length > 0));
  assert.equal(await p.evaluate(() => window.paints), 0);
  await p.click('[data-click="customize"]');
  await p.check('[data-calm="eco"]');
  await p.click('[data-click="donePrefs"]');
  assert.equal(await p.evaluate(() => $('sunlight').getAnimations({ subtree: true }).length), 0);
  await p.evaluate(() => {
    data.calm.eco = false;
    go('home');
    play();
  });
  await p.waitForFunction(() => desk.ready());
  assert.equal(await p.isVisible('dialog'), false);
});
test('Concurrent audio layers, music, mute and saved mix controls', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await p.evaluate(() => {
    const original = AudioContext.prototype.createBufferSource;
    window.loops = 0;
    AudioContext.prototype.createBufferSource = function () {
      const source = original.call(this),
        start = source.start.bind(source);
      source.start = (...args) => {
        if (source.loop && source.buffer.duration === 4) window.loops++;
        return start(...args);
      };
      return source;
    };
  });
  await start(p, true);
  await p.keyboard.press('m');
  await p.evaluate(() => openQuiet());
  const slider = (k, v) =>
    p.locator('[data-level="' + k + '"]').evaluate((b, v) => {
      b.value = v;
      b.dispatchEvent(new Event('input'));
      b.dispatchEvent(new Event('change'));
    }, v);
  await slider(0, 40);
  await slider(1, 65);
  await slider(3, 22);
  const loops = await p.evaluate(() => window.loops);
  assert.equal(loops, 7); // 2 sea beds, 3 rain beds, 2 fire beds, independent of asynchronous field recordings
  await slider(1, 36);
  assert.equal(await p.evaluate(() => window.loops), loops);
  for (let i of [3, 2, 0, 1]) await p.click('[data-score="' + i + '"]');
  await p.click('#saveMix');
  await p.fill('#newName', '雨天');
  await p.click('#titleForm button');
  await p.click('#autoScene');
  await p.click('#mixBank button:first-child');
  await shot(p, 'mixer4');
  await p.click('#silence');
  await p.evaluate(() => desktopStorage.flushed());
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#welcome');
  assert.deepEqual(
    await p.evaluate(() => [
      data.quiet.layers,
      data.quiet.instrument,
      data.mute,
      data.calm.mixes.length,
    ]),
    [[40, 36, 0, 22, 0, 0], 1, true, 1],
  );
});
test('Locked assemblies survive tidying and undo, including after save', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.evaluate(() => {
    // Position the fixture on a grid so a random first join cannot cover the next target.
    for (const g of job.groups) {
      const i = g.ids[0];
      g.x = (i % n) * 0.8 - 5;
      g.y = Math.floor(i / n) * 0.8 - 5;
    }
    desk.fit();
    for (const i of [0, 24]) {
      const g = job.groups.find((g) => g.ids.includes(i));
      const r = $('field').getBoundingClientRect(),
        c = desk.view();
      desk.selectAt({
        clientX: r.left + r.width / 2 + (g.x + (i % n) + 0.5 - c.x) * c.z,
        clientY: r.top + r.height / 2 + (g.y + Math.floor(i / n) + 0.5 - c.y) * c.z,
      });
      desk.suggest(2);
      const built = job.groups.find((g) => g.ids.includes(i));
      Object.assign(c, desk.view());
      desk.selectAt({
        clientX: r.left + r.width / 2 + (built.x + (i % n) + 0.5 - c.x) * c.z,
        clientY: r.top + r.height / 2 + (built.y + Math.floor(i / n) + 0.5 - c.y) * c.z,
      });
      $('pinGroup').click();
    }
    desk.fit();
  });
  const snapshot = () => p.evaluate(() => job.groups);
  const before = await snapshot();
  assert.equal(before.filter((g) => g.locked).length, 2);
  await p.click('#tool-shuffle');
  const after = await snapshot();
  assert.deepEqual(
    after.filter((g) => g.locked),
    before.filter((g) => g.locked),
  );
  assert.notDeepEqual(before, after);
  await p.keyboard.press('Meta+z');
  assert.deepEqual(await snapshot(), before);
  await p.evaluate(() => desktopStorage.flushed());
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.click('.poster');
  await p.waitForFunction(() => desk?.ready());
  assert.deepEqual(await snapshot(), before);
  await p.evaluate(() => desk.unlockAll());
  assert.equal(
    (await snapshot()).some((g) => g.locked),
    false,
  );
});
async function selectPair(p) {
  const pts = await p.evaluate(() => {
    const c = desk.view(),
      r = $('field').getBoundingClientRect();
    return job.groups
      .filter((g) => g.ids.length === 1 && onTable(g))
      .map((g) => {
        const i = g.ids[0];
        return {
          x: r.left + r.width / 2 + (g.x + (i % n) + 0.5 - c.x) * c.z,
          y: r.top + r.height / 2 + (g.y + Math.floor(i / n) + 0.5 - c.y) * c.z,
        };
      })
      .sort((a, b) => b.y - a.y)
      .slice(0, 2)
      .sort((a, b) => a.x - b.x);
  });
  await p.keyboard.down('Shift');
  for (const q of pts) await p.mouse.click(q.x, q.y);
  await p.keyboard.up('Shift');
  await p.waitForSelector('#batchBar');
  assert.equal(await p.textContent('#batchBar b'), '2 片');
  return pts;
}
test('Workbench selects, moves, bundles and stashes without changing puzzle topology', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.click('#markTool');
  await p.waitForSelector('#markTool[aria-pressed=true]');
  // The table clips its 21px rounded corners. Start inside the visible canvas.
  const [from, to] = await p.locator('#field').evaluate((field) => {
    const r = field.getBoundingClientRect();
    return [
      [r.left + 20, r.top + 20],
      [r.right - 20, r.bottom - 20],
    ].map(([x, y]) => ({ x, y, hit: document.elementFromPoint(x, y) === field }));
  });
  assert.ok(from.hit && to.hit, 'Marquee endpoints must hit the puzzle canvas');
  await p.mouse.move(from.x, from.y);
  await p.mouse.down();
  await p.mouse.move(to.x, to.y, { steps: 5 });
  await p.mouse.up();
  assert.equal(await p.textContent('#batchBar b'), '36 片');
  await p.keyboard.press('Escape');
  const [pt] = await selectPair(p);
  await p.click('#bindGroup');
  const state = () => p.evaluate(() => job.groups.filter((g) => g.bundle));
  const before = await state();
  assert.equal(before.length, 2);
  await p.mouse.move(pt.x, pt.y);
  await p.mouse.down();
  await p.mouse.move(pt.x + 12, pt.y - 62, { steps: 6 });
  await p.mouse.up();
  const after = await state();
  assert.ok(after[0].y < before[0].y);
  assert.ok(Math.abs(after[0].x - before[0].x - after[1].x + before[1].x) < 1e-9);
  assert.equal(await p.evaluate(() => job.film.steps.length), 0);
  await shot(p, 'batch5');
  await p.keyboard.press('Meta+z');
  assert.deepEqual(await state(), before);
  await p.mouse.click(pt.x, pt.y);
  await p.click('#bindGroup');
  assert.equal((await state()).length, 0);
  await selectPair(p);
  await p.click('#batchStash');
  assert.equal(await p.locator('#shelfItems button').count(), 2);
  await p.keyboard.press('Meta+z');
  assert.equal(await p.locator('#shelfItems button').count(), 0);
});
test('Custom bins keep selected pieces through rename, floating view, deletion and undo', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await selectPair(p);
  await p.click('#batchBox');
  await p.click('#addBox');
  await p.fill('#boxForm input', '海风');
  await p.click('#boxForm button');
  assert.equal(await p.evaluate(() => job.groups.filter((g) => inBox(g) === 2).length), 2);
  await p.click('#tool-box');
  await p.locator('#sources button').last().click();
  await p.click('#renameBox');
  await p.fill('#boxForm input', '蓝色海湾');
  await p.click('#boxForm button');
  await p.click('#floatBox');
  assert.equal(await p.textContent('#floatBin b'), '蓝色海湾 · 2');
  await p.locator('#floatBin .boxGrip button').nth(1).click();
  assert.equal(await p.isVisible('#binItems'), false);
  await p.locator('#floatBin .boxGrip button').nth(1).click();
  await shot(p, 'bin5');
  await p.locator('#binItems button').first().click();
  assert.equal(await p.locator('#binItems button').count(), 1);
  await p.locator('#floatBin .boxGrip button').first().click();
  await p.click('#deleteBox');
  await p.click('#removeBin');
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('#shelfItems button').count(), 1);
  await p.keyboard.press('Meta+z');
  assert.equal(await p.evaluate(() => job.boxes[1]), '蓝色海湾');
  assert.equal(await p.textContent('#floatBin b'), '蓝色海湾 · 1');
  assert.equal(await p.evaluate(() => job.groups.filter((g) => inBox(g) === 2).length), 1);
});
test('Reference crop, pinned detail, underlay, independent atmosphere and old jobs', async (t) => {
  const p = await openDesktop(t, 1000, 700);
  await start(p, true);
  await p.click('#layouts');
  await p.click('[data-layout=color]');
  await p.click('[data-floor="20"]');
  await shot(p, 'layouts5');
  await p.click('#applyLayout');
  await p.waitForFunction(() => job.arrangement === 'color');
  assert.ok(
    await p.evaluate(() => new Set(job.groups.map(workspace.rank('color', desk.photo))).size > 1),
  );
  assert.deepEqual(await p.evaluate(() => [job.arrangement, job.underlay]), ['color', 0.2]);
  const pt = await point(p);
  await p.mouse.move(pt.x, pt.y);
  await p.keyboard.down('Alt');
  await p.waitForSelector('#lens');
  await p.keyboard.press('l');
  await p.keyboard.up('Alt');
  await p.waitForSelector('#pinnedLens');
  await p.click('#pinnedLens button');
  await p.click('#tool-eye');
  await p.click('[data-ref=area]');
  const box = await p.locator('.ref-crop').boundingBox();
  await p.mouse.move(box.x + 40, box.y + 30);
  await p.mouse.down();
  await p.mouse.move(box.x + 130, box.y + 110, { steps: 4 });
  await p.mouse.up();
  await p.click('[data-ref=fade]');
  const saved = await p.evaluate(() => ({ ...job.reference }));
  assert.ok(saved.z > 2);
  assert.equal(saved.opacity, 0.72);
  await shot(p, 'ref5');
  await p.click('#pureMode');
  assert.equal(await p.isVisible('#reference'), true);
  await p.keyboard.press('Escape');
  await p.waitForSelector('#reference');
  await p.evaluate(() => {
    openQuiet();
  });
  await p.click('#hush');
  await p.keyboard.press('Escape');
  await p.evaluate(async () => {
    data.calm.light = 2;
    data.quiet.layers = [55, 20, 0, 0, 0, 0];
    save();
    const k = key();
    go('home');
    id = 2;
    free = true;
    n = 4;
    play(true);
    window.savedKey = k;
  });
  await p.waitForFunction(() => desk.ready());
  await p.evaluate(async () => {
    data.calm.light = 0;
    data.calm.hush = false;
    data.quiet.layers = null;
    save();
    go('home');
    await desktopStorage.flushed();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#welcome');
  await p.evaluate(() => {
    id = 0;
    free = true;
    n = 6;
    play();
  });
  await p.waitForFunction(() => desk?.ready());
  assert.deepEqual(
    await p.evaluate(() => [
      job.reference,
      data.calm.light,
      data.calm.hush,
      data.quiet.layers,
      job.underlay,
    ]),
    [saved, 2, true, [55, 20, 0, 0, 0, 0], 0.2],
  );
  await p.dblclick('.ref-crop');
  assert.equal(await p.evaluate(() => job.reference.z), 1);
  const legacy = await p.evaluate(() => {
    go('home');
    delete job.workspace;
    delete job.reference;
    delete job.underlay;
    const ids = JSON.stringify(job.groups);
    play();
    return ids;
  });
  await p.waitForFunction(() => desk?.ready());
  assert.equal(await p.evaluate(() => JSON.stringify(job.groups)), legacy);
});

test('Click pickup, escape, drop and trackpad navigation share ordinary desk history', async (t) => {
  const p = await openDesktop(t, 1160, 760);
  await start(p, true);
  await click(p, 'customize');
  await click(p, 'preset:5');
  await shot(p, 'scenes6');
  assert.equal(await p.getAttribute('#sunlight', 'data-light'), '6');
  await p.locator('#prefTabs button').nth(1).click();
  await p.check('[data-calm=pickup]');
  await p.check('[data-calm=pan]');
  await p.selectOption('[data-calm=stock]', '2');
  await p.click('#matchMat');
  await p.waitForFunction(() => $('matchMat').textContent.startsWith('推荐'));
  await shot(p, 'stock6');
  await click(p, 'donePrefs');
  const g = () => p.evaluate(() => job.groups);
  const before = await g(),
    pt = await point(p),
    r = await p.locator('#field').boundingBox();
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await p.mouse.click(pt.x, pt.y);
  await p.mouse.move(x, y, { steps: 4 });
  assert.ok(await p.evaluate(() => desk.busy()));
  await p.keyboard.press('Escape');
  assert.deepEqual(await g(), before);
  await p.mouse.click(pt.x, pt.y);
  await p.mouse.move(x, y, { steps: 5 });
  await p.mouse.click(x, y);
  assert.notDeepEqual(await g(), before);
  assert.equal(await p.evaluate(() => desk.busy()), false);
  await p.keyboard.press('Meta+z');
  assert.deepEqual(await g(), before);
  const view = () => p.evaluate(() => desk.view()),
    old = await view();
  await p.mouse.wheel(20, 45);
  await p.waitForFunction((v) => desk.view().x !== v, old.x);
  assert.equal((await view()).z, old.z);
  await p.evaluate(() =>
    $('field').dispatchEvent(
      new WheelEvent('wheel', {
        ctrlKey: true,
        deltaY: -12,
        clientX: 400,
        clientY: 300,
        cancelable: true,
      }),
    ),
  );
  assert.ok((await view()).z > old.z);
  await p.click('#tool-eye');
  await p.click('#reference .stayBtn');
  await p.keyboard.press('v');
  assert.equal(await p.isVisible('#reference'), false);
  await p.keyboard.press('v');
  assert.equal(await p.isVisible('#reference'), true);
});
test('Color, shape, region and lost filters do not move or solve pieces', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await start(p, true);
  const snapshot = () => p.evaluate(() => JSON.stringify(job.groups));
  const before = await snapshot();
  await p.click('#seekPieces');
  await p.waitForFunction(() => workspace.colors.has(desk.photo));
  await p.click('#sourcePick');
  await p.click('#applySeek');
  await p.waitForSelector('#filterStatus');
  await p.keyboard.press('Escape');
  await p.click('#seekPieces');
  const tab = (i) => p.locator('#seekTabs button').nth(i).click();
  await tab(1);
  await p.locator('#shapePick select').first().selectOption({ label: '角落片' });
  assert.match(await p.textContent('#seekCopy'), /4 片/);
  await shot(p, 'shape6');
  await p.click('#applySeek');
  assert.match(await p.textContent('#filterStatus'), /4 片/);
  await p.click('#filterStatus');
  await p.click('#seekPieces');
  await tab(2);
  const box = await p.locator('#sourcePick').boundingBox();
  await p.mouse.move(box.x + 8, box.y + 8);
  await p.mouse.down();
  await p.mouse.move(box.x + 0.44 * box.width, box.y + 0.45 * box.height, { steps: 5 });
  await p.mouse.up();
  assert.match(await p.textContent('#seekCopy'), /9 片/);
  await shot(p, 'region6');
  await p.click('#applySeek');
  await shot(p, 'seek6');
  await p.keyboard.press('Escape');
  assert.equal(await snapshot(), before);
  await p.click('#tool-plus');
  await p.click('#tool-plus');
  await p.click('#seekPieces');
  await tab(3);
  await p.locator('#lostPick button').first().click();
  assert.equal(await p.evaluate(() => job.film.steps.length), 0);
  assert.ok(await p.evaluate(() => !!desk.selected()));
});
test('Local spread clears only overlapping loose pieces and can be undone', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const target = await p.evaluate(() => {
    const first = job.groups.at(-1),
      other = job.groups[0],
      a = first.ids[0],
      b = other.ids[0];
    other.x = first.x + (a % n) - (b % n);
    other.y = first.y + Math.floor(a / n) - Math.floor(b / n);
    desk.fit();
    return JSON.stringify(job.groups);
  });
  const pt = await point(p);
  await p.mouse.click(pt.x, pt.y, { button: 'right' });
  await p.getByText('轻轻拨开', { exact: true }).click();
  const after = await p.evaluate(() => job.groups);
  assert.notDeepEqual(after[0], JSON.parse(target)[0]);
  assert.deepEqual(after.slice(1), JSON.parse(target).slice(1));
  await p.keyboard.press('Meta+z');
  assert.equal(await p.evaluate(() => JSON.stringify(job.groups)), target);
});
test('Slow afternoon, quiet night and a framed keepsake with reversible seams', async (t) => {
  const p = await openDesktop(t, 1160, 760);
  await start(p, true);
  assert.deepEqual(
    await p.evaluate(() => {
      data.calm.light = -4;
      return [0, 1200000, 2600000].map((ms) => {
        job.elapsed = ms;
        calm.light();
        return $('sunlight').dataset.light;
      });
    }),
    ['2', '6', '4'],
  );
  await p.evaluate(() => {
    for (let i = 0; i < 50 && !finished; i++) desk.suggest(2);
  });
  await p.waitForSelector('.admiring #framed');
  await p.click('#framed');
  await p.click('[data-sample="4"]');
  await p.click('#cuts');
  await p.waitForSelector('#framed .cuts');
  await shot(p, 'finish6');
  await p.click('#exportFrame');
  await p.waitForFunction(() => window.lastExport?.kind === 'frame');
  await p.click('#framed');
  await p.waitForSelector('.admiring #framed .cuts');
  await shot(p, 'frame6');
  await p.click('#framed');
  await p.click('#cuts');
  assert.equal(await p.locator('#framed .cuts').count(), 0);
  await click(p, 'souvenir');
  await p.check('#minimalCard');
  await p.click('#savePrint');
  await p.waitForFunction(() => window.lastExport?.kind === 'card');
  assert.ok(await p.evaluate(() => data.collection[entryKey].card.minimal));
});

if (process.env.LEGACY_DESKTOP)
  for (const [version, title] of [
    ['0.4', '沉浸时光'],
    ['0.5', '自在拼图桌'],
    ['0.6', '窗边慢时光'],
    ['0.7', '我的生活角落'],
  ]) {
    test('Upgrade V' + version + ' with two saves and a private portrait', async (t) => {
      let desktopDir = path.join(process.env.LEGACY_DESKTOP, version, '_desktop');
      const p = await openDesktop(t, 1160, 760, () => desktopDir);
      assert.ok((await p.title()).includes(title));
      await start(p, true);
      await p.evaluate(async () => {
        desk.suggest(2);
        go('home');
        await desktopStorage.flushed();
      });
      await importTest(p);
      const k = await p.evaluate(() => data.photos[0].key);
      await click(p, 'crop:' + k);
      await p.waitForSelector('#cropView');
      await click(p, 'ratio:3');
      await p.fill('#cropTitle', '海边的午后');
      await click(p, 'make');
      await p.waitForFunction(() => desk?.ready());
      const before = await p.evaluate(async () => {
        desk.suggest(2);
        desk.zoom();
        data.calm.light = 2;
        save();
        const snapshot = {
          key: key(),
          groups: job.groups,
          ratio: album.ratio(),
          title: job.title,
          joins: job.film.steps.length,
        };
        go('home');
        await desktopStorage.flushed();
        return snapshot;
      });
      desktopDir = __dirname;
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForSelector('#welcome');
      assert.match(await p.title(), /静心拾光/);
      assert.deepEqual(
        await p.evaluate(() => [
          Object.keys(data.jobs).length,
          data.photos.length,
          data.calm.light,
        ]),
        [2, 3, 2],
      );
      await p.evaluate(() => go('saves'));
      await click(p, 'resume:' + before.key);
      await p.waitForFunction(() => desk?.ready());
      assert.deepEqual(
        await p.evaluate(() => ({
          key: key(),
          groups: job.groups,
          ratio: album.ratio(),
          title: job.title,
          joins: job.film.steps.length,
        })),
        before,
      );
      await p.click('#layouts');
      await p.click('[data-layout=color]');
      await p.click('#applyLayout');
      await p.waitForFunction(() => job.arrangement === 'color');
      assert.ok(
        await p.evaluate(
          () => new Set(job.groups.map(workspace.rank('color', desk.photo))).size > 1,
        ),
      );
      await p.evaluate(() => go('saves'));
      await click(p, 'resume:0-6-free');
      await p.waitForFunction(() => desk?.ready());
      assert.equal(await p.evaluate(() => job.groups.length), 35);
    });
  }

test('100 pieces reuse textured tiles, stop painting at rest and pause light when hidden', async (t) => {
  const p = await openDesktop(t, 1440, 900);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.evaluate(() => {
    data.calm.intro = false;
    data.calm.stock = 1;
    data.calm.light = 6;
    window.tilePatterns = 0;
    const proto = CanvasRenderingContext2D.prototype,
      original = proto.createPattern;
    proto.createPattern = function (...args) {
      window.tilePatterns++;
      return original.apply(this, args);
    };
    id = 2;
    free = true;
    n = 10;
    play(true);
  });
  await p.waitForFunction(() => desk?.ready() && window.tilePatterns >= 100);
  const result = await p.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const ctx = $('field').getContext('2d'),
      clear = ctx.clearRect.bind(ctx);
    let paints = 0;
    ctx.clearRect = (...args) => {
      paints++;
      clear(...args);
    };
    const patterns = window.tilePatterns;
    for (let i = 0; i < 25; i++) desk.tidy();
    await wait(700);
    const active = paints;
    await wait(2000);
    const idle = paints - active,
      node = $('sunlight');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await wait(80);
    const hidden = node.getAnimations({ subtree: true }).map((a) => a.playState);
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    data.calm.eco = true;
    calm.light();
    return {
      groups: job.groups.length,
      active,
      idle,
      hidden,
      eco: node.getAnimations({ subtree: true }).length,
      newPatterns: window.tilePatterns - patterns,
    };
  });
  assert.equal(result.groups, 100);
  assert.ok(result.active > 0);
  assert.equal(result.idle, 0);
  assert.equal(result.newPatterns, 0);
  assert.ok(result.hidden.length && result.hidden.every((x) => x === 'paused'));
  assert.equal(result.eco, 0);
});

test('Corner profiles, movable mat, navigation, ambience escape and restoration', async (t) => {
  const p = await openDesktop(t, 1320, 850);
  await p.click('#spacesHome');
  await p.click('[data-space="1"]');
  await p.click('#decor');
  await p.click('#petCat');
  await p.click('#padOn');
  await p.click('#mapOn');
  await p.fill('#spaceName', '檐下听雨');
  await p.click('#saveSpace');
  await shot(p, 'spaces7');
  await p.click('[data-space="5"]');
  await p.click('#savedSpaces button:first-child');
  await p.click('#applySpace');
  await start(p, true);
  await p.waitForSelector('#deskMap');
  assert.equal(await p.locator('.stageProps .cat').count(), 1);
  const pieces = await p.evaluate(() => job.groups);
  await p.click('#spacesGame');
  await p.click('#movePad');
  const r = await p.locator('#field').boundingBox();
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 64, y + 12, { steps: 6 });
  await p.mouse.up();
  const a = await p.evaluate(() => spaces.current().x);
  assert.ok(
    a > 0,
    await p.evaluate(
      ([x, y]) =>
        JSON.stringify([
          spaces.current(),
          $('field').className,
          document.elementFromPoint(x, y)?.id,
        ]),
      [x, y],
    ),
  );
  await p.keyboard.press('g');
  assert.equal(await p.evaluate(() => desk.view().x), a);
  await p.click('#deskMap', { position: { x: 52, y: 36 } });
  assert.notEqual(await p.evaluate(() => desk.view().x), a);
  await p.keyboard.press('n');
  await p.waitForSelector('#deskMap', { state: 'hidden' });
  await p.evaluate(() => desk.fit());
  await p.evaluate(() => ($('toast').hidden = true));
  await shot(p, 'table7');
  await p.click('#spacesGame');
  await p.click('[data-space="2"]');
  await p.click('#enjoy');
  await p.waitForSelector('#lifeStill');
  await p.evaluate(async () => {
    const img = new Image();
    img.src = 'garden.jpg';
    await img.decode();
  });
  await p.waitForSelector('#backFromRest');
  await shot(p, 'rest7');
  await p.click('#enjoyAudio');
  assert.equal(await p.evaluate(() => spaces.listening.silent), false);
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !modal.open && !spaces.listening);
  assert.deepEqual(await p.evaluate(() => job.groups), pieces);
  assert.equal(await p.evaluate(() => spaces.current().theme), 1);
  assert.equal(await p.evaluate(() => data.mute), true);
  const k = await p.evaluate(async () => {
    const k = key();
    go('home');
    await desktopStorage.flushed();
    return k;
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#welcome');
  await p.evaluate(() => go('saves'));
  await click(p, 'resume:' + k);
  await p.waitForFunction(() => desk?.ready());
  assert.equal(await p.evaluate(() => spaces.current().x), a);
  assert.deepEqual(await p.evaluate(() => job.groups), pieces);
});
test('Corner trays accept assemblies, exchange, undo, recolor and scatter', async (t) => {
  const p = await openDesktop(t, 1300, 820);
  await start(p, true);
  await p.evaluate(() => {
    desk.suggest(2);
    job.boxes = ['暂存', '湖水'];
    trays.open(1);
    trays.open(2);
    desk.tableTop.put([job.groups.find((g) => g.ids.length === 2)], 1);
  });
  assert.equal(await p.textContent('#floatBin b'), '暂存 · 2');
  await p.locator('#binItems button').first().dragTo(p.locator('[data-bin="2"] .trayGrid'));
  assert.equal(await p.textContent('[data-bin="2"] b'), '湖水 · 2');
  await p.click('[data-bin="2"] .trayTools button:first-child');
  await shot(p, 'trays7');
  await p.click('#spacesGame');
  await p.fill('#spaceName', '盘子');
  await p.click('#saveSpace');
  await p.keyboard.press('Escape');
  await p.click('[data-bin="2"] .trayTools button:last-child');
  assert.equal(await p.evaluate(() => job.groups.filter(inBox).length), 0);
  await p.keyboard.press('Meta+z');
  assert.equal(await p.textContent('[data-bin="2"] b'), '湖水 · 2');
  await p.locator('[data-bin="2"] .trayGrid button').dragTo(p.locator('#field'));
  assert.equal(await p.evaluate(() => job.groups.filter(inBox).length), 0);
  await p.keyboard.press('v');
  const pt = await point(p);
  await p.mouse.move(pt.x, pt.y);
  await p.keyboard.down('i');
  await p.waitForSelector('#pieceInspect');
  assert.equal(await p.locator('#pieceInspect canvas').evaluate((c) => c.width), 448);
  await p.keyboard.up('i');
  await p.keyboard.press('r');
  await p.waitForSelector('#pieceFan');
  await p.keyboard.press('Escape');
  await p.mouse.down();
  await p.waitForSelector('#pieceFan');
  await p.mouse.up();
  await p.keyboard.press('Escape');
  await p.keyboard.press('v');
  const target = await p.locator('#floatBin').boundingBox();
  const pt2 = await point(p);
  await p.mouse.move(pt2.x, pt2.y);
  await p.mouse.down();
  await p.mouse.move(target.x + 60, target.y + 85, { steps: 8 });
  await p.mouse.up();
  assert.ok(await p.evaluate(() => job.groups.some((g) => inBox(g) === 1)));
  const before = await p.evaluate(() => ({
    key: key(),
    stash: job.stash,
    panels: job.trays.map((t) => t.color),
  }));
  await p.evaluate(() => {
    go('home');
    id = 2;
    free = true;
    n = 6;
    play(true);
  });
  await p.waitForFunction(() => desk?.ready());
  await p.click('#spacesGame');
  await p.click('#savedSpaces button:first-child');
  await p.click('#applySpace');
  assert.deepEqual(await p.evaluate(() => job.trays.map((t) => t.color)), before.panels);
  assert.equal(await p.evaluate(() => job.groups.filter(inBox).length), 0);
  assert.deepEqual(await p.evaluate((k) => data.jobs[k].stash, before.key), before.stash);
});
test('Corner small window, silent audio preview, compact layout and all six themes', async (t) => {
  const p = await openDesktop(t, 840, 600);
  await start(p, true);
  await p.click('#spacesGame');
  await p.click('#decor');
  for (let i = 0; i < 6; i++) {
    await p.click('[data-space="' + i + '"]');
    assert.equal(await p.locator('#propEdit svg').count(), 3);
  }
  await p.click('#applySpace');
  assert.equal(await p.isVisible('.stageProps'), false);
  await p.evaluate(() => {
    data.mute = false;
    sound.enter(true);
  });
  await p.click('#spacesGame');
  await p.click('#enjoy');
  await p.click('#enjoyAudio');
  await p.click('#backFromRest');
  await p.waitForFunction(() => !spaces.listening);
  assert.equal(await p.evaluate(() => data.mute), false);
});

test('Mat is opt-in only, independent of themes, navigation and other games', async (t) => {
  const p = await openDesktop(t);
  async function off() {
    assert.equal(await p.getAttribute('#padOn', 'aria-pressed'), 'false');
    assert.equal(await p.isVisible('#previewPad'), false);
    assert.equal(
      await p.locator('#swatches,#padSize,#padReset,#movePad,#centerPad,#lockPad').count(),
      0,
    );
  }
  await p.click('#spacesHome');
  await off();
  await p.click('[data-space="1"]');
  await p.click('#mapOn');
  await off();
  await p.click('#applySpace');
  await start(p, true);
  assert.equal(await p.evaluate(() => desk.tableTop.bounds()), null);
  await p.click('#spacesGame');
  await off();
  await shot(p, 'matOff71');
  await p.click('#padOn');
  await p.click('#swatches button:nth-child(3)');
  await p.click('#applySpace');
  assert.ok(await p.evaluate(() => desk.tableTop.bounds()));
  const original = await p.evaluate(() => [job.groups, desk.view()]);
  await p.click('#spacesGame');
  await p.click('#movePad');
  await p.click('#spacesGame');
  await p.click('#padOn');
  await off();
  await p.click('#applySpace');
  await p.keyboard.press('g');
  assert.deepEqual(await p.evaluate(() => [job.groups, desk.view()]), original);
  assert.deepEqual(
    await p.evaluate(() => [
      desk.tableTop.bounds(),
      spaces.current().shade,
      spaces.current().map,
      $('field').classList.contains('movingMat'),
    ]),
    [null, 2, true, false],
  );
  await p.click('#spacesGame');
  await p.click('#padOn');
  await p.click('#applySpace');
  await p.evaluate(() => {
    go('home');
    id = 2;
    free = true;
    play(true);
  });
  await p.waitForFunction(() => desk?.ready());
  assert.equal(await p.evaluate(() => desk.tableTop.bounds()), null);
});
test('Mat upgrade clears inherited flags once, keeping customizations and puzzle positions', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.click('#spacesGame');
  await p.click('#padOn');
  await p.click('#swatches button:nth-child(4)');
  await p.click('#saveSpace');
  await p.click('#applySpace');
  const before = await p.evaluate(async () => {
    const k = key();
    go('home');
    data.newSpace = structuredClone(data.spaces[0].state);
    delete data.padOptInVersion;
    save();
    await desktopStorage.flushed();
    return { k, groups: data.jobs[k].groups };
  });
  async function resume() {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#welcome');
    await p.evaluate(() => go('saves'));
    await click(p, 'resume:' + before.k);
    await p.waitForFunction(() => desk?.ready());
  }
  await resume();
  assert.deepEqual(
    await p.evaluate(() => [
      spaces.current().pad,
      spaces.current().shade,
      data.spaces[0].state.corner.pad,
      data.newSpace.corner.pad,
      desk.tableTop.bounds(),
    ]),
    [false, 3, false, false, null],
  );
  assert.deepEqual(await p.evaluate(() => job.groups), before.groups);
  await p.click('#spacesGame');
  await p.click('#padOn');
  await p.click('#applySpace');
  await p.evaluate(async () => {
    go('home');
    await desktopStorage.flushed();
  });
  await resume();
  assert.equal(await p.evaluate(() => spaces.current().pad), true);
});

test('Decorations stay off through scene changes and disappear completely when disabled', async (t) => {
  const p = await openDesktop(t);
  const off = async () => {
    assert.equal(await p.getAttribute('#decor', 'aria-pressed'), 'false');
    assert.equal(await p.locator('#propEdit .prop,#petCat,#objectSwitch [id^=obj]').count(), 0);
  };
  await p.click('#spacesHome');
  await off();
  for (let i = 0; i < 6; i++) {
    await p.click('[data-space="' + i + '"]');
    await off();
  }
  await p.click('#applySpace');
  await start(p, true);
  assert.equal(await p.locator('.stageProps').count(), 0);
  const before = await p.evaluate(() => [job.groups, desk.view()]);
  await p.evaluate(() => spaces.theme(1, data));
  assert.equal(await p.locator('.stageProps').count(), 0);
  await p.click('#spacesGame');
  await off();
  await shot(p, 'decorOff72');
  await p.click('#decor');
  await p.click('#petCat');
  await p.click('#objbook');
  await p.click('#applySpace');
  assert.equal(await p.locator('.stageProps .prop').count(), 3);
  assert.equal(await p.locator('.stageProps .cat').count(), 1);
  await p.click('#spacesGame');
  await p.click('#decor');
  await off();
  await p.click('#applySpace');
  assert.equal(await p.locator('.stageProps').count(), 0);
  assert.deepEqual(await p.evaluate(() => [job.groups, desk.view()]), before);
  await shot(p, 'deskOff72');
  await p.click('#spacesGame');
  await p.click('#enjoy');
  assert.equal(await p.locator('#lifeStill .prop').count(), 0);
  await p.click('#backFromRest');
  await p.waitForFunction(() => !spaces.listening);
  await p.click('#spacesGame');
  await p.click('#decor');
  assert.equal(await p.locator('#propEdit .cat').count(), 1);
  assert.equal(await p.locator('#propEdit .book').count(), 0);
});
test('Decor upgrade hides old props once without resetting the mat or layout', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.evaluate(() => {
    Object.assign(spaces.current(), {
      decor: true,
      cat: true,
      pad: true,
      positions: { plant: [13, 22] },
      disabled: ['book'],
    });
    save();
  });
  await p.click('#spacesGame');
  await p.click('#saveSpace');
  await p.click('#applySpace');
  const k = await p.evaluate(async () => {
    const k = key();
    go('home');
    data.newSpace = structuredClone(data.spaces[0].state);
    delete data.decorOptInVersion;
    save();
    await desktopStorage.flushed();
    return k;
  });
  async function resume() {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('#welcome');
    await p.evaluate(() => go('saves'));
    await click(p, 'resume:' + k);
    await p.waitForFunction(() => desk?.ready());
  }
  await resume();
  assert.deepEqual(
    await p.evaluate(() => [
      spaces.current().decor,
      spaces.current().pad,
      data.spaces[0].state.corner.decor,
      data.newSpace.corner.decor,
    ]),
    [false, true, false, false],
  );
  assert.equal(await p.locator('.stageProps').count(), 0);
  await p.click('#spacesGame');
  await p.click('#savedSpaces button:first-child');
  assert.equal(await p.getAttribute('#decor', 'aria-pressed'), 'false');
  await p.click('#decor');
  await p.click('#applySpace');
  await p.evaluate(async () => {
    go('home');
    await desktopStorage.flushed();
  });
  await resume();
  assert.equal(await p.locator('.stageProps .cat').count(), 1);
  assert.equal(await p.locator('.stageProps .book').count(), 0);
  assert.deepEqual(await p.evaluate(() => spaces.current().positions.plant), [13, 22]);
});

test('Still desk holds centre and cell size on resize, Q, toolbar, undo and resume in pure mode', async (t) => {
  const p = await openDesktop(t, 1320, 850);
  await start(p, true);
  const camera = () => p.evaluate(() => desk.view());
  const settle = () =>
    p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  await p.evaluate(() => {
    desk.tidy();
    desk.zoom(1.35);
  });
  const r = await p.locator('#field').boundingBox();
  const x = Math.round(r.x + r.width * 0.4),
    y = Math.round(r.y + r.height * 0.53);
  await p.mouse.move(x, y);
  await p.mouse.down({ button: 'middle' });
  await p.mouse.move(x + 38, y + 21);
  await p.mouse.up({ button: 'middle' });
  const before = await camera();
  await p.keyboard.down('q');
  const enlarged = await camera();
  const world = (v) => [
    v.x + (x + 38 - r.x - r.width / 2) / v.z,
    v.y + (y + 21 - r.y - r.height / 2) / v.z,
  ];
  assert.ok(enlarged.z > before.z * 1.8);
  assert.ok(world(enlarged).every((u, i) => Math.abs(u - world(before)[i]) < 0.001));
  await p.keyboard.up('q');
  assert.deepEqual(await camera(), before);
  await p.keyboard.press('Meta+z');
  assert.deepEqual(await camera(), before);
  await p.click('#foldDock');
  await settle();
  assert.deepEqual(await camera(), before);
  await p.setViewportSize({ width: 1090, height: 720 });
  await settle();
  assert.deepEqual(await camera(), before);
  await p.click('#tool-eye');
  await p.click('[data-ref=in]');
  await p.click('#pureMode');
  await settle();
  assert.deepEqual(await camera(), before);
  assert.equal(await p.isVisible('#reference'), true);
  await p.mouse.move(565, 356);
  await shot(p, 'pure8');
  await p.evaluate(async () => {
    go('home');
    await desktopStorage.flushed();
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.click('.poster');
  await p.waitForFunction(() => desk?.ready());
  await settle();
  assert.deepEqual(await camera(), before);
  assert.deepEqual(
    await p.evaluate(() => [app.classList.contains('pure'), job.reference.z, job.reference.open]),
    [true, 1.5, true],
  );
  await p.keyboard.press('Escape');
  await settle();
  assert.equal(await p.isVisible('.top'), true);
  assert.deepEqual(await camera(), before);
  await p.keyboard.press('f');
  await p.evaluate(async () => {
    go('home');
    await desktopStorage.flushed();
  });
  await p.click('.poster');
  await p.waitForFunction(() => desk?.ready());
  assert.deepEqual(
    await p.evaluate(() => [app.classList.contains('immersed'), app.classList.contains('pure')]),
    [true, false],
  );
});
test('Still desk delays edge pan, preserves grip, and cancels held drags without undo', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.evaluate(() => {
    data.calm.eco = false;
    data.calm.intro = false;
    data.calm.hush = false;
    data.calm.light = 0;
    calm.light();
  });
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.keyboard.press('Shift+f');
  await p.waitForSelector('.pure');
  const state = () => p.evaluate(() => [desk.view(), job.groups, $('tool-undo').disabled]);
  const before = await state(),
    pt = await point(p);
  const r = await p.locator('#field').boundingBox();
  await p.mouse.move(pt.x, pt.y);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width - 3, r.y + r.height / 2, { steps: 4 });
  const held = await state();
  assert.deepEqual(held[0], before[0]);
  assert.equal(
    await p.evaluate(() => getComputedStyle($('sunlight').firstElementChild).animationPlayState),
    'paused',
  );
  await p.waitForFunction((x) => desk.view().x > x + 0.08, before[0].x);
  const moved = await state();
  assert.ok(Math.abs(held[1].at(-1).x - held[0].x - (moved[1].at(-1).x - moved[0].x)) < 1e-6);
  assert.equal(await p.isVisible('#rightDock'), false);
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.deepEqual(await state(), before);
  assert.equal(
    await p.evaluate(
      () => app.classList.contains('pure') && !app.classList.contains('movingPieces'),
    ),
    true,
  );
  await p.keyboard.press('Escape');
  await p.waitForSelector('.top');
});
test('Still desk resolves overlapping shapes, directional joins and exact undo', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const fixture = await p.evaluate(() => {
    for (const g of job.groups) {
      const i = g.ids[0];
      g.x = (i % n) * 0.55 - 4;
      g.y = Math.floor(i / n) * 0.55 - 4;
    }
    const piece = (i) => job.groups.find((g) => g.ids[0] === i);
    const put = (i, x, y) => Object.assign(piece(i), { x, y });
    put(0, -1.3, 0);
    put(1, 0.1, 0);
    put(6, -0.09, 0);
    const a = put(34, -4, -5),
      b = put(35, -5, -5);
    for (const g of [a, b]) {
      job.groups.splice(job.groups.indexOf(g), 1);
      job.groups.push(g);
    }
    desk.fit();
    const r = $('field').getBoundingClientRect(),
      v = desk.view();
    const pt = (x, y) => [
      r.x + r.width / 2 + (x - v.x) * v.z,
      r.y + r.height / 2 + (y - v.y) * v.z,
    ];
    return { stack: pt(0.5, 0.5), start: pt(-0.8, 0.5), end: pt(0.5, 0.5), groups: job.groups };
  });
  await p.mouse.move(...fixture.stack);
  await p.keyboard.press('r');
  assert.equal(await p.locator('#pieceFan button').nth(1).getAttribute('data-piece-id'), '34');
  await p.locator('#pieceFan button').nth(1).click();
  assert.equal(await p.evaluate(() => desk.selected().ids[0]), 34);
  await p.evaluate(() => {
    for (const g of job.groups.filter((g) => g.ids[0] >= 34)) g.y -= 2;
    desk.restyle();
  });
  const snapshot = await p.evaluate(() => job.groups);
  await p.mouse.move(...fixture.start);
  await p.mouse.down();
  await p.mouse.move(...fixture.end, { steps: 8 });
  await p.waitForTimeout(145);
  await p.mouse.up();
  const joined = await p.evaluate(() => job.groups.find((g) => g.ids.includes(0)));
  assert.equal(joined.x, 0.1);
  assert.ok(joined.ids.includes(1));
  await p.keyboard.press('Meta+z');
  assert.deepEqual(await p.evaluate(() => job.groups), snapshot);
});
test('Still desk soft lighting, rest by click and independent ambient controls', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  await p.click('[data-click="customize"]');
  const soft = p.locator('[data-calm="softLight"]');
  assert.equal(await soft.isChecked(), true);
  await soft.uncheck();
  assert.equal(await p.evaluate(() => $('sunlight').classList.contains('softLight')), false);
  await soft.check();
  await p.selectOption('[data-calm="light"]', '-3');
  assert.equal(await p.isVisible('#sunlight'), false);
  await p.selectOption('[data-calm="light"]', '0');
  await p.keyboard.press('Escape');
  const original = await p.evaluate(() => [job.groups, desk.view(), data.quiet]);
  await p.keyboard.press('p');
  await p.waitForSelector('#resumeDesk');
  await shot(p, 'pause8');
  await p.click('dialog.restMac h2');
  await p.waitForFunction(() => !modal.open && !app.classList.contains('onBreak'));
  assert.deepEqual(await p.evaluate(() => [job.groups, desk.view(), data.quiet]), original);
});

test('Still desk paints resized canvases before display and does not move after a shaky click', async (t) => {
  const p = await openDesktop(t);
  await start(p, true);
  const pt = await point(p);
  const positions = () =>
    p.evaluate(() => job.groups.map((g) => [g.ids[0], g.x, g.y]).sort((a, b) => a[0] - b[0]));
  const before = await positions();
  await p.mouse.move(pt.x, pt.y);
  await p.mouse.down();
  await p.mouse.move(pt.x + 2, pt.y + 2);
  await p.mouse.up();
  assert.deepEqual(await positions(), before);
  await p.evaluate(() => {
    const field = $('field'),
      ctx = field.getContext('2d');
    window.resizeChecks = [];
    const observer = new ResizeObserver(() => {
      const pixels = ctx.getImageData(0, 0, field.width, field.height).data;
      let visible = false;
      for (let i = 3; i < pixels.length; i += 4 * 17)
        if (pixels[i]) {
          visible = true;
          break;
        }
      window.resizeChecks.push([field.width, visible]);
    });
    observer.observe(field);
    window.testResizeObserver = observer;
  });
  await p.waitForFunction(() => resizeChecks.length);
  await p.keyboard.press('Shift+f');
  await p.waitForFunction(() => resizeChecks.some(([w]) => w > resizeChecks[0][0]));
  await shot(p, 'quiet8');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => resizeChecks.length >= 3);
  assert.ok(await p.evaluate(() => resizeChecks.every(([, painted]) => painted)));
  await p.evaluate(() => testResizeObserver.disconnect());
});
test('Still desk keeps the same guided crop and lets the completed piece stay on view', async (t) => {
  const p = await openDesktop(t, 1160, 760);
  await start(p, false);
  await p.click('#zoom');
  const before = await p.evaluate(() => job.camera);
  await p.setViewportSize({ width: 940, height: 670 });
  await p.keyboard.press('Shift+f');
  await p.waitForSelector('.pure');
  await p.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const pos = await p.evaluate(() => job.camera);
  assert.equal(pos.scale, before.scale);
  assert.ok(Math.abs(pos.x - before.x) < 0.002 && Math.abs(pos.y - before.y) < 0.002);
  await p.keyboard.press('Escape');
  await p.evaluate(() => {
    for (const i of job.order) place(i, i);
  });
  await p.waitForSelector('.afterglow.admiring #framed');
  await p.mouse.move(300, 300);
  await p.waitForSelector('#afterglow.awake');
  await p.waitForSelector('#afterglow:not(.awake)', { state: 'attached', timeout: 9000 });
  assert.equal(await p.isVisible('.admiring #framed'), true);
  await shot(p, 'art8');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.dedication');
});
