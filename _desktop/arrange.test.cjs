const test = require('node:test');
const assert = require('node:assert/strict');
const arrange = require('./arrange.js');

for (const [columns, rows] of [
  [4, 4],
  [6, 6],
  [8, 6],
  [6, 10],
  [10, 10],
  [14, 8],
]) {
  test(
    'Loose layout ' + columns + ' × ' + rows + ' keeps occupied cells clear and is stable',
    () => {
      for (const ratio of [0.55, 1, 1.4, 2.8]) {
        const fixed = [
          { ids: [0, 1, columns], x: 1, y: 1, locked: true },
          { ids: [2, 3], x: 1.73, y: 4 },
        ];
        const loose = Array.from({ length: columns * rows }, (_, i) => ({
          ids: [i],
          x: i % 3,
          y: i % 5,
        })).filter((g) => !fixed.some((a) => a.ids.includes(g.ids[0])));
        const groups = [...fixed, ...loose];
        const before = structuredClone(fixed);
        assert.equal(arrange(groups, columns, ratio).length, loose.length);
        assert.deepEqual(fixed, before);
        const occupied = groups.flatMap((g) =>
          g.ids.map((i) => [g.x + (i % columns), g.y + Math.floor(i / columns)]),
        );
        for (let i = 5; i < occupied.length; i++) {
          const [x, y] = occupied[i];
          for (let j = 0; j < i; j++) {
            const [a, b] = occupied[j];
            assert.ok(Math.max(Math.abs(x - a), Math.abs(y - b)) > 1.4);
          }
        }
        const result = structuredClone(groups);
        arrange(groups, columns, ratio);
        assert.deepEqual(groups, result);
      }
    },
  );
}

for (const mode of ['ring', 'grid', 'edge', 'color', 'scatter']) {
  test(mode + ' preserves bundles and keeps loose pieces clear of a portrait underlay', () => {
    const fixed = [
      { ids: [0, 1], x: 0, y: 0 },
      { ids: [2], bundle: 'clouds', x: 2, y: 1 },
      { ids: [3], bundle: 'clouds', x: 2, y: 2 },
      { ids: [4], locked: true, x: -6, y: -1 },
    ];
    const copy = structuredClone(fixed);
    const loose = Array.from({ length: 55 }, (_, i) => ({ ids: [i + 5], x: 0, y: 0 }));
    const rank = (g) =>
      mode === 'edge'
        ? Number(![0, 5].includes(g.ids[0] % 6) && g.ids[0] >= 6 && g.ids[0] < 54)
        : -g.ids[0];
    const cells = (groups) =>
      groups.flatMap((g) =>
        g.ids.map((i) => ({ x: g.x + (i % 6), y: g.y + Math.floor(i / 6), rank: rank(g) })),
      );
    const result = arrange([...fixed, ...loose], 6, 1.4, mode, rank, { x: 0, y: 0, w: 6, h: 10 });
    assert.equal(result.length, loose.length);
    assert.deepEqual(fixed, copy);
    const placed = cells(fixed),
      sorted = cells(loose).sort((a, b) => (Math.abs(a.y - b.y) < 1e-7 ? a.x - b.x : a.y - b.y));
    for (const { x, y } of sorted) {
      assert.ok(x < -4.4 || x > 3.4 || y < -6.4 || y > 5.4);
      for (const p of placed) assert.ok(Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 1.4);
      placed.push({ x, y });
    }
    if (['edge', 'color'].includes(mode))
      assert.deepEqual(
        sorted.map((p) => p.rank),
        loose.map(rank).sort((a, b) => a - b),
      );
  });
}
