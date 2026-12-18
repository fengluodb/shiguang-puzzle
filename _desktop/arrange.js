// Positions are translations in cell units, including for non-square photos.
// Work only on the visible subset supplied by the desk.
function arrangeLoose(groups, columns, ratio, mode = 'ring', rank = () => 0, reserve = null) {
  const loose = [],
    occupied = [];
  const cell = (g, i) => ({ x: g.x + (i % columns), y: g.y + Math.floor(i / columns) });
  for (const g of groups) {
    if (g.ids.length === 1 && !g.locked && !g.bundle) loose.push(g);
    else for (const i of g.ids) occupied.push(cell(g, i));
  }
  if (!loose.length) return [];
  const center = (k) => {
    const coords = occupied.map((p) => p[k]);
    return coords.length ? (Math.min(...coords) + Math.max(...coords)) / 2 : -0.5;
  };
  const cx = reserve ? reserve.x - 0.5 : center('x'),
    cy = reserve ? reserve.y - 0.5 : center('y');
  if (reserve)
    for (let y = 0; y < reserve.h; y++)
      for (let x = 0; x < reserve.w; x++)
        occupied.push({ x: reserve.x + x - reserve.w / 2, y: reserve.y + y - reserve.h / 2 });
  const ordered = ['color', 'edge', 'grid'].includes(mode);
  if (ordered) loose.sort((a, b) => rank(a) - rank(b));
  // A tab protrudes up to .18 cells. Leave clearance even for two opposing tabs.
  const pitch = mode === 'scatter' ? 1.75 : 1.44;
  const aspect = Math.max(0.55, Math.min(2.5, ratio));
  let slots = [];
  for (let area = loose.length + 4; slots.length < loose.length; area += 4) {
    slots = [];
    const w = Math.max(3, Math.round(Math.sqrt(area * aspect)));
    const h = Math.max(3, Math.ceil(area / w));
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = cx + (i - (w - 1) / 2) * pitch,
          y = cy + (j - (h - 1) / 2) * pitch;
        if (mode !== 'grid' && Math.abs(x - cx) < pitch && Math.abs(y - cy) < pitch) continue;
        if (occupied.some((p) => Math.abs(x - p.x) < pitch && Math.abs(y - p.y) < pitch)) continue;
        slots.push({ x, y, depth: Math.min(i, j, w - i - 1, h - j - 1) });
      }
  }
  if (!ordered) slots.sort((a, b) => a.depth - b.depth);
  slots.length = loose.length;
  return loose.map((g) => {
    const i = g.ids[0],
      p = cell(g, i);
    const dist = (s) => (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
    let nearest = 0;
    if (!ordered)
      for (let k = 1; k < slots.length; k++) if (dist(slots[k]) < dist(slots[nearest])) nearest = k;
    const [target] = slots.splice(nearest, 1);
    if (mode === 'scatter') {
      target.x += (Math.random() - 0.5) * 0.29;
      target.y += (Math.random() - 0.5) * 0.29;
    }
    const dx = target.x - p.x,
      dy = target.y - p.y;
    g.x = target.x - (i % columns);
    g.y = target.y - Math.floor(i / columns);
    return { g, dx, dy };
  });
}
if (typeof module !== 'undefined') module.exports = arrangeLoose;
