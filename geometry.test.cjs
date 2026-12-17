const assert = require('node:assert/strict');
const test = require('node:test');
const { shape, neighbours, connections, joinGroups, limits, spread } = require('./geometry.js');
const piece = (i, x = 0, y = 0) => ({ ids: [i], x, y });
for (const size of [4, 6, 8, 10]) {
  test(size + ' × ' + size + ' — only real neighbours snap within tolerance', () => {
    for (const [a, b] of [
      [0, size + 1],
      [0, 2],
      [size - 1, size],
      [3, 3 + size * 2],
    ]) {
      const groups = [piece(a), piece(b)];
      assert.equal(joinGroups(groups, groups[0], size, 0.43), false);
    }
    const distant = [piece(0), piece(1, 0.6)];
    assert.equal(joinGroups(distant, distant[0], size, 0.43), false);
    const bridge = [piece(0), piece(2), piece(1, 0.22, -0.1), piece(size + 1)];
    assert(joinGroups(bridge, bridge[2], size, 0.31));
    assert.equal(bridge.length, 1);
    assert.deepEqual(
      bridge[0].ids.sort((a, b) => a - b),
      [0, 1, 2, size + 1],
    );
    const signs = Array(size * size).fill(1);
    for (let i = 0; i < signs.length; i++) {
      for (const j of neighbours(i, size)) assert(neighbours(j, size).includes(i));
      assert.doesNotMatch(shape(i, signs, signs, size), /NaN|undefined/);
    }
  });
  test(size + ' × ' + size + ' — assemble, rearrange and solve in 60 orders', () => {
    let seed = 76423;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let run = 0; run < 60; run++) {
      const count = size * size,
        ratio = [0.5, 1, 1.6, 3][run % 4];
      const groups = Array.from({ length: count }, (_, i) => piece(i));
      const tidy = () => {
        spread(groups, size, ratio);
        const all = groups.flatMap((g) => g.ids);
        assert.equal(new Set(all).size, count);
        assert.equal(all.length, count);
        const rects = groups.map((g) => ({ ...limits(g, size), x: g.x, y: g.y }));
        for (const a of rects)
          for (const b of rects)
            if (a !== b) {
              assert(
                a.x + a.r + 0.35 < b.x + b.l ||
                  a.y + a.b + 0.35 < b.y + b.t ||
                  b.x + b.r + 0.35 < a.x + a.l ||
                  b.y + b.b + 0.35 < a.y + a.t,
              );
            }
      };
      tidy();
      while (groups.length > 1) {
        const active = groups[Math.floor(random() * groups.length)];
        const hits = connections(groups, active, size);
        const target = hits[Math.floor(random() * hits.length)].g;
        active.x = target.x + 0.14;
        active.y = target.y + 0.16;
        assert(joinGroups(groups, active, size, 0.36));
        if (random() < 0.05) tidy();
      }
      assert.equal(groups[0].ids.length, count);
    }
  });
}

test('36-piece phone layout keeps four lanes and leaves central working space', () => {
  const { phoneScale, fingerLift } = require('./geometry.js');
  for (const [w, h] of [
    [355, 480],
    [370, 657],
    [410, 745],
    [824, 270],
  ]) {
    const groups = Array.from({ length: 36 }, (_, i) => piece(i));
    spread(groups, 6, w / h, true);
    const xs = groups.map(({ ids: [i], x }) => x + (i % 6) + 0.5);
    const ys = groups.map(({ ids: [i], y }) => y + Math.floor(i / 6) + 0.5);
    const across = w < h ? xs : ys;
    assert.equal(new Set(across.map((x) => x.toFixed(2))).size, 4);
    for (let i = 0; i < groups.length; i++)
      for (let j = 0; j < i; j++) {
        assert(Math.max(Math.abs(xs[i] - xs[j]), Math.abs(ys[i] - ys[j])) > 1.4);
      }
    const px = phoneScale(w, h);
    assert(px >= 54);
    assert(fingerLift(px) - px * 0.68 >= 25);
    if (w >= 350 && h > w) assert(px >= 57 && px * 5.76 < w);
  }
});
test('Hidden pieces cannot attract a neighbour or join through a visible group', () => {
  const a = piece(0),
    b = piece(1),
    c = piece(2),
    items = [a, b, c];
  assert.equal(
    joinGroups(items, a, 6, 0.3, (g) => g !== b),
    false,
  );
  assert(joinGroups(items, a, 6, 0.3, (g) => g !== c));
  assert.deepEqual(a.ids, [0, 1]);
  assert.deepEqual(items, [a, c]);
});
test('A filtered phone layout can be rearranged without the missing pieces', () => {
  for (const count of [0, 1, 12, 20, 35]) {
    const items = Array.from({ length: count }, (_, i) => piece(i));
    spread(items, 6, 0.52, true);
    assert(items.every((g) => Number.isFinite(g.x) && Number.isFinite(g.y)));
  }
});

const { snapRadius, exposePieces } = require('./geometry.js');
test('Deliberate drags have a slightly larger catchment and fast drags stay bounded', () => {
  assert(snapRadius(67, 0) > snapRadius(67, 1.4));
  assert(snapRadius(12, 0) < 0.5);
  assert(snapRadius(220, 4) >= 0.22);
});
test('Keep the dropped assembly fixed, uncover a loose piece inside the viewport', () => {
  const group = { ids: [0, 1], x: 0, y: 0 },
    covered = piece(9, -1, -2),
    neighbour = piece(6, 0, 0);
  const shifts = exposePieces([group, covered, neighbour], group, 4, {
    l: 0.4,
    r: 3,
    t: 0.4,
    b: 2.5,
  });
  assert.equal(shifts.length, 1);
  assert.equal(shifts[0].g, covered);
  assert(covered.y + 2.5 >= 0.4);
  assert(Math.hypot(covered.x + 1, covered.y + 2) > 0.4);
  assert.deepEqual(group, { ids: [0, 1], x: 0, y: 0 });
  assert.deepEqual(neighbour, piece(6));
});
test('Light overlaps stay put and a single cannot bury itself within an assembly', () => {
  const fixed = { ids: [0, 1, 4], x: 0, y: 0 },
    single = piece(15, -3, -3);
  assert.equal(exposePieces([fixed, single], single, 4)[0].g, single);
  const before = { ...single };
  assert.deepEqual(exposePieces([fixed, single], single, 4), []);
  assert.deepEqual(single, before);
  assert.deepEqual(fixed, { ids: [0, 1, 4], x: 0, y: 0 });
});

test('A pinned assembly stays anchored through a join and tidying', () => {
  const a = { ids: [1, 2], x: 3.25, y: -1.5, locked: true };
  const b = piece(0, 3.2, -1.45);
  const groups = [a, b, { ids: [4, 5], x: -3, y: 4 }, piece(7)];
  assert.equal(joinGroups(groups, b, 4, 0.1), true);
  assert.equal(b.locked, true);
  for (const ratio of [0.48, 1, 2.5]) {
    spread(groups, 4, ratio);
    assert.deepEqual([b.x, b.y], [3.25, -1.5]);
    for (const other of groups.filter((g) => g !== b)) {
      for (const i of other.ids)
        for (const j of b.ids)
          assert.ok(
            Math.max(
              Math.abs(other.x + (i % 4) - b.x - (j % 4)),
              Math.abs(other.y + Math.floor(i / 4) - b.y - Math.floor(j / 4)),
            ) > 1,
          );
    }
  }
});
