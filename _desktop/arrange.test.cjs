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
