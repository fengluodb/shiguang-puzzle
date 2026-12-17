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
function joinGroups(groups, active, size, reach, visible = () => true) {
  let hit = connections(groups.filter(visible), active, size)[0];
  if (!hit || hit.d > reach) return false;
  active.x = hit.g.x;
  active.y = hit.g.y;
  do {
    if (hit.g.locked) {
      active.locked = true;
      active.x = hit.g.x;
      active.y = hit.g.y;
    }
    active.ids.push(...hit.g.ids);
    groups.splice(groups.indexOf(hit.g), 1);
    hit = connections(groups.filter(visible), active, size)[0];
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
// Keep four lanes across the short axis on a phone and leave room to join
// pieces in the middle. Only lay out loose pieces, never split a cluster.
function spread(groups, size, ratio, phone = false) {
  if (phone && size === 6 && groups.length === 36 && groups.every((g) => g.ids.length === 1)) {
    let k = 0;
    for (let row = 0; row < 11; row++) {
      for (let col = 0; col < 4; col++) {
        if (row >= 3 && row <= 6 && (col === 1 || col === 2)) continue;
        const g = groups[k++],
          i = g.ids[0];
        const across = (col - 1.5) * 1.44;
        const along = (row - 5) * 1.44;
        g.x = (ratio <= 1 ? across : along) - 0.5 - (i % size);
        g.y = (ratio <= 1 ? along : across) - 0.5 - Math.floor(i / size);
      }
    }
    return;
  }
  // Arrange intact assemblies in the centre, then fill the outside with singles.
  const single = groups.filter((g) => g.ids.length === 1);
  const built = groups.filter((g) => g.ids.length > 1).sort((a, b) => b.ids.length - a.ids.length);
  const placed = [];
  const pinned = built.find((g) => g.locked);
  const centre = pinned ? limits(pinned, size) : null;
  const cx = pinned ? pinned.x + centre.l + centre.w / 2 : 0,
    cy = pinned ? pinned.y + centre.t + centre.h / 2 : 0;
  function put(g, l, t) {
    const box = limits(g, size);
    g.x = cx + l - box.l;
    g.y = cy + t - box.t;
    placed.push({ l, t, r: l + box.w, b: t + box.h });
  }
  function available(x, y, w, h) {
    return placed.every(
      (p) => p.l >= x + w + 0.395 || p.r <= x - 0.395 || p.t >= y + h + 0.395 || p.b <= y - 0.395,
    );
  }
  if (pinned) placed.push({ l: -centre.w / 2, t: -centre.h / 2, r: centre.w / 2, b: centre.h / 2 });
  for (const g of built) {
    if (g === pinned) continue;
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
  const needed = Math.ceil(groups.length * 1.24);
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
    g.x = cx + x - 0.5 - (i % size) + (Math.random() - 0.5) * 0.068;
    g.y = cy + y - 0.5 - Math.floor(i / size) + (Math.random() - 0.5) * 0.068;
  });
}

// CSS pixels, independent of device pixel ratio. An extra finger-width gap
// below the tab keeps the touched piece visible even when zoomed in.
function fingerLift(scale) {
  return Math.min(112, Math.max(54, scale * 0.68 + 26));
}
function phoneScale(width, height) {
  return Math.min(78, Math.max(54, (Math.min(width, height) - 16) / (4 * 1.44)));
}
// Distances are measured in piece widths. Slow, deliberate drags get a
// wider catchment. The green outline and pointerup both use this threshold.
function snapRadius(scale, speed = 0) {
  const slow = 1 - Math.min(1, Math.max(0, speed) / 1.1);
  return Math.min(0.46, Math.max(0.22, 16 / scale) + 0.032 * slow);
}

// Only separate pieces that would be almost entirely covered. Keep intact
// assemblies where the player put them, and leave small overlaps alone.
function exposePieces(groups, moved, size, viewport) {
  const cells = [];
  for (const g of groups)
    for (const id of g.ids)
      cells.push({ g, x: g.x + (id % size) + 0.5, y: g.y + Math.floor(id / size) + 0.5 });
  const covering = cells.filter((p) => p.g === moved);
  const coincides = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < 0.36;
  const hidden = cells.filter((p) => p.g !== moved && covering.some((c) => coincides(c, p)));
  const loose = hidden.filter((p) => p.g.ids.length === 1);
  if (moved.ids.length === 1 && hidden.some((p) => p.g.ids.length > 1))
    loose.splice(0, loose.length, covering[0]);
  const shifts = [];
  for (const piece of loose) {
    let best = null;
    for (const r of [0.58, 0.78, 1.05, 1.34]) {
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8,
          dx = r * Math.cos(angle),
          dy = r * Math.sin(angle);
        const x = piece.x + dx,
          y = piece.y + dy;
        if (viewport && (x < viewport.l || x > viewport.r || y < viewport.t || y > viewport.b))
          continue;
        let gap = 1;
        for (const other of cells)
          if (other !== piece)
            gap = Math.min(gap, Math.max(Math.abs(x - other.x), Math.abs(y - other.y)));
        if (gap < 0.43) continue;
        const score = Math.min(gap, 0.64) - 0.32 * r;
        if (!best || score > best.score) best = { dx, dy, score };
      }
      if (best && best.score > 0.32) break;
    }
    if (!best) continue;
    const { dx, dy } = best;
    piece.x += dx;
    piece.y += dy;
    piece.g.x += dx;
    piece.g.y += dy;
    shifts.push({ g: piece.g, dx, dy });
  }
  return shifts;
}

if (typeof module !== 'undefined')
  module.exports = {
    shape,
    neighbours,
    connections,
    joinGroups,
    limits,
    spread,
    phoneScale,
    fingerLift,
    snapRadius,
    exposePieces,
  };
