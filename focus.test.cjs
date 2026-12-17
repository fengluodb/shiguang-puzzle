const { open, options, test, assert } = require('./browser.cjs');
for (const [w, h] of [
  [390, 844],
  [844, 390],
  [820, 1180],
  [1366, 820],
  [320, 640],
]) {
  test('Regional workspace and adaptive hints at ' + w, options, async (t) => {
    const { p, errors, press, shot } = await open(t, w, h, 'no-preference');
    const hint = async (level) => {
      await press('#tool-bulb');
      await press('[data-help="' + level + '"]');
    };
    await press('.poster');
    await press('.levels button:nth-child(2)');
    await press('.wide');
    await p.waitForFunction(() => desk?.ready());
    await shot('free7');
    await press('[aria-label="桌面材质"]');
    await shot('rooms7');
    await press('[data-room-pick="5"]');
    assert.ok((await p.locator('#table .air.snow i').count()) > 0);
    await press('[aria-label="声音与氛围"]');
    assert.equal(await p.getAttribute('[data-sound="5"]', 'aria-pressed'), 'true');
    await shot('sounds7');
    await press('dialog [aria-label=关闭]');
    await p.evaluate(() => {
      job.boxes = ['暂存'];
      desk.manage(() =>
        storeIn(
          job.groups.find((g) => g.ids[0] === 0),
          1,
        ),
      );
    });
    const before = await p.evaluate(() => JSON.stringify(job.groups));
    await press('#zoneButton');
    await shot('areas7');
    await press('[data-area="0"]');
    assert.equal(await p.evaluate(() => job.groups.filter(onTable).length), 9);
    await press('#tool-box');
    assert.equal(await p.evaluate(() => JSON.stringify(job.groups)), before);
    assert.equal(await p.evaluate(() => job.stash[0]), 1);
    await press('#zoneButton');
    await press('[data-area="3"]');
    await hint(0);
    await shot('focus7');
    await hint(1);
    assert.equal(await p.evaluate(() => job.groups.length), 36);
    await hint(2);
    assert.equal(await p.evaluate(() => job.groups.length), 35);
    await press('#tool-undo');
    assert.equal(await p.evaluate(() => job.groups.length), 36);
    await hint(2);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await press('.poster');
    await p.waitForFunction(() => desk?.ready());
    assert.equal(await p.evaluate(() => job.zone.index), 3);
    assert.equal(await p.evaluate(() => job.groups.filter(onTable).length), 8);
    await p.evaluate(() => {
      for (let i = 0; i < 7; i++) desk.suggest(2);
    });
    assert.equal(await p.evaluate(() => job.groups.filter(onTable).length), 1);
    const center = await p.evaluate(() => {
      const g = job.groups.find(onTable),
        box = limits(g, n),
        b = $('field').getBoundingClientRect();
      const z = Math.min((b.width - 22) / (box.w + 0.44), (b.height - 22) / (box.h + 0.44));
      return [b.x + b.width / 2, b.y + b.height / 2, z];
    });
    const [x, y, z] = center;
    await p.mouse.click(x, y);
    await press('#pinGroup');
    const anchor = await p.evaluate(() => {
      const g = job.groups.find(onTable);
      return [g.x, g.y, g.locked];
    });
    assert.equal(anchor[2], true);
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + z * 0.6, y + z * 0.5, { steps: 5 });
    await p.mouse.up();
    await press('#tool-shuffle');
    assert.deepEqual(
      await p.evaluate(() => {
        const g = job.groups.find(onTable);
        return [g.x, g.y, g.locked];
      }),
      anchor,
    );
    await shot('lock7');
    await press('#tool-box');
    assert.equal(await p.evaluate(() => job.groups.filter(onTable).length), 27);
    await p.evaluate(() =>
      desk.manage(() =>
        storeIn(
          job.groups.find((g) => g.ids[0] === 0),
          0,
        ),
      ),
    );
    await p.evaluate(() => {
      for (let i = 0; i < 27; i++) desk.suggest(2);
    });
    await p.waitForSelector('.admiring');
    assert.equal(await p.locator('#playFilm').isVisible(), false);
    await press('#framed');
    assert.equal(await p.locator('#playFilm').isVisible(), true);
    await press('.finish-actions .cta');
    await press('nav button:nth-child(2)');
    await press('.shelf .item:nth-child(5)');
    await press('.mode button:last-child');
    await press('.levels button:first-child');
    await press('.wide');
    await p.waitForSelector('.piece');
    await press('#zoneButton');
    await press('[data-area="2"]');
    assert.equal(await p.locator('.piece').count(), 4);
    await hint(0);
    assert.equal(await p.evaluate(() => hint), -1);
    await hint(1);
    assert.ok(await p.evaluate(() => hint >= 0));
    await shot('guided7');
    await hint(2);
    assert.equal(await p.evaluate(() => job.done.length), 1);
    await p.evaluate(() => {
      for (let i = 0; i < 3; i++) tips(2);
    });
    await press('.takeOut');
    assert.equal(await p.evaluate(() => remaining().length), 12);
    await p.evaluate(() => job.order.forEach((i) => place(i, i)));
    await p.waitForSelector('.admiring .petals');
    await p.waitForTimeout(1550);
    await shot('still7');
    await press('#framed');
    await press('[aria-label=静静欣赏]');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#writeNote').isVisible(), true);
    assert.deepEqual(errors, []);
  });
}

test(
  'Six weather layers, reduced motion, mixed assemblies and stashed pieces',
  options,
  async (t) => {
    const { p, errors, press } = await open(t, 390, 844, 'no-preference');
    await press('.poster');
    await press('.levels button:first-child');
    await press('.wide');
    await p.waitForFunction(() => desk?.ready());
    for (const [i, layer] of ['dawn', 'rain', 'leaves', 'embers', 'lamps', 'snow'].entries()) {
      await press('[aria-label="桌面材质"]');
      await press('[data-room-pick="' + i + '"]');
      assert.equal(await p.locator('#table .air.' + layer).count(), 1);
    }
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await p.waitForSelector('.air', { state: 'detached' });
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await p.waitForSelector('.air.snow');
    await press('[aria-label="桌面材质"]');
    await press('#dynamicLight');
    await press('dialog [aria-label="关闭"]');
    assert.equal(await p.locator('.air').count(), 0);
    const preserved = await p.evaluate(() => {
      const groups = job.groups;
      const a = groups.find((g) => g.ids[0] === 1);
      groups.splice(
        groups.findIndex((g) => g.ids[0] === 2),
        1,
      );
      a.ids.push(2);
      job.boxes = ['暂存'];
      storeIn(
        groups.find((g) => g.ids[0] === 0),
        1,
      );
      const untouched = groups.find((g) => g.ids[0] === 15);
      const original = JSON.stringify(untouched);
      setRegion(0);
      const cross = job.groups.find((g) => g.ids.includes(1));
      const ok = onTable(cross) && cross.ids.length === 2;
      setRegion(1);
      const kept = onTable(cross) && job.stash[0] === 1;
      setRegion(-1);
      const same = JSON.stringify(untouched) === original;
      return { ok, kept, same };
    });
    assert.deepEqual(preserved, { ok: true, kept: true, same: true });
    await p.evaluate(() =>
      desk.manage(() =>
        storeIn(
          job.groups.find((g) => g.ids[0] === 0),
          0,
        ),
      ),
    );
    await p.evaluate(() => {
      while (job.groups.length > 1) {
        const before = job.groups.length;
        desk.suggest(2);
        if (job.groups.length !== before - 1) throw Error('Unexpected join count');
      }
    });
    await p.waitForSelector('.admiring');
    assert.equal(await p.locator('.air').count(), 0);
    await p.touchscreen.tap(100, 100);
    await p.waitForSelector('#writeNote');
    assert.deepEqual(errors, []);
  },
);
