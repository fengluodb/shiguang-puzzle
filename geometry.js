function shape(i, h, v, n) {
  const x = i % n,
    y = Math.floor(i / n),
    u = 1000 / n;
  let d = 'M' + x * u + ' ' + y * u;
  function edge(a, b, dx, dy, dir) {
    const pt = (t, z = 0) =>
      [(a + dx * t + dy * z * dir) * u, (b + dy * t - dx * z * dir) * u].join(' ');
    if (dir) {
      const curves = [
        [0.15, 0, 0.26, 0.035, 0.38, 0.012],
        [0.48, -0.01, 0.344, 0.18, 0.5, 0.18],
        [0.656, 0.18, 0.52, -0.01, 0.62, 0.012],
        [0.74, 0.035, 0.85, 0, 1, 0],
      ];
      for (const c of curves)
        d += ' C' + pt(c[0], c[1]) + ' ' + pt(c[2], c[3]) + ' ' + pt(c[4], c[5]);
    } else d += ' L' + pt(1);
  }
  edge(x, y, 1, 0, y ? -v[i - n] : 0);
  edge(x + 1, y, 0, 1, x < n - 1 ? h[i] : 0);
  edge(x + 1, y + 1, -1, 0, y < n - 1 ? v[i] : 0);
  edge(x, y + 1, 0, -1, x ? -h[i - 1] : 0);
  return d + ' Z';
}

// Each cluster has one translation relative to the solved image, in piece widths.
// Equal translations line up every shared edge, independent of the camera.
function neighbours(i, size) {
  const a = [];
  if (i % size > 0) a.push(i - 1);
  if (i % size < size - 1) a.push(i + 1);
  if (i >= size) a.push(i - size);
  if (i < size * (size - 1)) a.push(i + size);
  return a;
}
function connections(groups, active, size) {
  const owner = [];
  for (const g of groups) for (const i of g.ids) owner[i] = g;
  const pairs = [];
  for (const i of active.ids)
    for (const j of neighbours(i, size)) {
      const g = owner[j];
      if (g && g !== active) pairs.push({ i, j, g, d: Math.hypot(g.x - active.x, g.y - active.y) });
    }
  return pairs.sort((a, b) => a.d - b.d);
}
function joinGroups(groups, active, size, reach) {
  let hit = connections(groups, active, size)[0];
  if (!hit || hit.d > reach) return false;
  active.x = hit.g.x;
  active.y = hit.g.y;
  do {
    active.ids.push(...hit.g.ids);
    groups.splice(groups.indexOf(hit.g), 1);
    hit = connections(groups, active, size)[0];
  } while (hit && hit.d <= reach);
  return true;
}
function limits(g, size) {
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const i of g.ids) {
    const x = i % size,
      y = Math.floor(i / size);
    l = Math.min(l, x);
    r = Math.max(r, x + 1);
    t = Math.min(t, y);
    b = Math.max(b, y + 1);
  }
  return { l, t, r, b, w: r - l, h: b - t };
}
function spread(groups, size, ratio) {
  // Arrange intact assemblies in the centre, then fill the outside with singles.
  const single = groups.filter((g) => g.ids.length === 1);
  const built = groups.filter((g) => g.ids.length > 1).sort((a, b) => b.ids.length - a.ids.length);
  const placed = [];
  function put(g, l, t) {
    const box = limits(g, size);
    g.x = l - box.l;
    g.y = t - box.t;
    placed.push({ l, t, r: l + box.w, b: t + box.h });
  }
  function available(x, y, w, h) {
    return placed.every(
      (p) => p.l >= x + w + 0.395 || p.r <= x - 0.395 || p.t >= y + h + 0.395 || p.b <= y - 0.395,
    );
  }
  for (const g of built) {
    const { w, h } = limits(g, size);
    let best = null,
      score = Infinity;
    const xs = [-w / 2],
      ys = [-h / 2];
    for (const p of placed) {
      xs.push(p.l - w - 0.5, p.r + 0.5);
      ys.push(p.t - h - 0.5, p.b + 0.5);
    }
    for (const x of xs)
      for (const y of ys) {
        const d = Math.hypot((x + w / 2) / ratio, y + h / 2);
        if (d < score && available(x, y, w, h)) {
          best = { x, y };
          score = d;
        }
      }
    put(g, best.x, best.y);
  }
  if (!single.length) return;
  let cols = 1,
    rows = 1,
    best = Infinity;
  const needed = Math.ceil(size * size * 1.24);
  for (let c = 2; c <= needed; c++) {
    const r = Math.ceil(needed / c);
    const score = Math.abs(Math.log(c / r / ratio)) + (0.36 * (c * r - needed)) / needed;
    if (score < best) {
      best = score;
      cols = c;
      rows = r;
    }
  }
  const cells = [];
  for (let extra = 0; cells.length < single.length; extra++) {
    cells.length = 0;
    const w = cols + extra * 2,
      h = rows + extra * 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = (x - (w - 1) / 2) * 1.44,
          b = (y - (h - 1) / 2) * 1.44;
        if (available(a - 0.5, b - 0.5, 1, 1)) cells.push({ x: a, y: b, dist: Math.hypot(a, b) });
      }
  }
  cells.sort((a, b) => (built.length ? a.dist - b.dist : b.dist - a.dist));
  single.forEach((g, k) => {
    const { x, y } = cells[k],
      i = g.ids[0];
    g.x = x - 0.5 - (i % size) + (Math.random() - 0.5) * 0.068;
    g.y = y - 0.5 - Math.floor(i / size) + (Math.random() - 0.5) * 0.068;
  });
}

if (typeof module !== 'undefined')
  module.exports = { shape, neighbours, connections, joinGroups, limits, spread };
