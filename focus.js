// The cut follows piece boundaries at each difficulty. Regions are in reading order.
const regionLabels = [
  ['树梢', '灯塔', '海湾', '小猫'],
  ['窗景', '花架', '毯子', '午睡'],
  ['雪山', '山林', '花海', '列车'],
  ['月夜', '屋顶', '石街', '面包房'],
  ['左上', '右上', '左下', '右下'],
  ['樱枝', '山寺', '石灯', '锦鲤'],
  ['暮色', '雪峰', '灯火', '雪径'],
  ['秋林', '枫叶', '水车', '苹果'],
  ['屋檐', '花树', '绣球', '小径'],
  ['书架', '雨窗', '书堆', '座椅'],
  ['花瓶', '窗景', '茶点', '瓷壶'],
  ['夕阳', '藤蔓', '花盆', '小桌'],
  ['星空', '晚霞', '帐篷', '湖水'],
  ['花架', '店门', '郁金香', '小猫'],
  ['雪窗', '暖桌', '橘子', '橘猫'],
  ['柠檬', '远山', '石阶', '港湾'],
  ['星云', '蓝鲸', '花岛', '风车'],
];
function regionOf(i, size) {
  return Number(i % size >= size / 2) + 2 * Number(i >= (size * size) / 2);
}
function inRegion(g, index, size) {
  return g.ids.some((i) => regionOf(i, size) === index);
}
function regionDone(index) {
  return free
    ? job.groups.filter((g) => inRegion(g, index, n)).length === 1
    : job.done.filter((i) => regionOf(i, n) === index).length === (n * n) / 4;
}
function updateRegion() {
  const active = job.zone;
  const button = $('zoneButton');
  if (!button) return;
  button.setAttribute('aria-pressed', !!active);
  button.innerHTML = ic('focus') + (active ? regionLabels[id][active.index] : '专注');
  const bin = $('tool-box');
  bin.innerHTML = active ? ic('grid') + '整桌' : ic('box') + '分类';
  bin.title = active ? '返回整桌' : '分类';
  if (active) bin.removeAttribute('data-count');
  if ($('tool-shelf')) $('tool-shelf').disabled = !!active;
}
function openFocus() {
  if (finished || drag || desk?.busy() || !(free ? desk?.ready() : art?.naturalWidth)) return;
  dialog(
    head('局部专注') +
      `<p>选一处慢慢拼，随时可以回到整桌。</p>
 <div class="regions">${regionLabels[id]
   .map(
     (name, i) =>
       `<button data-area="${i}" aria-pressed="${job.zone?.index === i}" onclick="setRegion(${i})">${img(id, false, true)}<span>${name} ${regionDone(i) ? ic('check') : ''}</span></button>`,
   )
   .join('')}</div>
 <small>每区 ${(n * n) / 4} 片${free ? '，跨区的组合会一起带来。' : '，只显示这一区的待拼碎片。'}</small>
 ${job.zone ? '<button class="cta" onclick="setRegion(-1)">返回整桌</button>' : ''}`,
  );
  modal.className = 'regionsDialog';
}
function guideRegion() {
  const r = job.zone;
  scale = r ? 1.78 : 1;
  const edge = $('mat').clientWidth * (1 - scale);
  transform(r?.index % 2 ? edge : 0, r?.index >= 2 ? edge : 0);
}
// Only the groups brought into the temporary workspace need a return address.
// Unchanged groups go back into their original slots, including boxes.
function restoreRegion(groups) {
  if (!job.zone) return;
  const { saved, edges } = job.zone;
  const assembled = [];
  job.edges = edges;
  for (const g of groups) {
    const previous = g.ids
      .map((i) => saved[i])
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    if (!previous.length) continue;
    const base = previous[0];
    if (!g.locked) {
      g.x = base.x;
      g.y = base.y;
    }
    if (previous.length === 1 && base.box && !g.locked) storeIn(g, base.box);
    if (previous.length > 1 && !g.locked) assembled.push(g);
  }
  delete job.zone;
  // A new shape may no longer fit in its old slot. Keep the other pieces still.
  for (const g of assembled) findLanding(g, groups);
}
function findLanding(g, groups) {
  const occupied = [];
  for (const other of groups) {
    if (other === g || inBox(other)) continue;
    for (const i of other.ids) occupied.push([other.x + (i % n), other.y + Math.floor(i / n)]);
  }
  const fits = (dx, dy) =>
    g.ids.every((i) => {
      const x = g.x + (i % n) + dx,
        y = g.y + Math.floor(i / n) + dy;
      return !occupied.some(([a, b]) => Math.abs(a - x) < 0.94 && Math.abs(b - y) < 0.94);
    });
  if (fits(0, 0)) return;
  for (let step = 1; step <= n * 4; step++) {
    for (let j = 0; j < 16; j++) {
      const angle = (j * Math.PI) / 8,
        dx = step * 0.55 * Math.cos(angle),
        dy = step * 0.55 * Math.sin(angle);
      if (fits(dx, dy)) {
        g.x += dx;
        g.y += dy;
        return;
      }
    }
  }
}
function setRegion(index) {
  if (finished || drag || desk?.busy()) return;
  modal.close();
  if (index === job.zone?.index) return;
  if (free) desk.setArea(index);
  else {
    if (index < 0) delete job.zone;
    else job.zone = { index };
    edgeOnly = false;
    page = 0;
    guideRegion();
    pick(-1);
    job.ts = Date.now();
    save();
  }
  updateRegion();
}
function openHints() {
  if (finished || drag || desk?.busy() || !(free ? desk?.ready() : art?.naturalWidth)) return;
  if (job.zone && regionDone(job.zone.index)) return toast('这一区拼好了，点「整桌」继续');
  const options = [
    ['sun', '轻轻提醒', '点亮一块值得留意的碎片'],
    ['bulb', '帮我找找', free ? '标出两条能拼合的边' : '标出碎片和它的位置'],
    ['puzzle', '帮我拼一下', free ? '拼合一对相邻碎片，可撤回' : '放好一片碎片'],
  ];
  dialog(
    head('需要一点帮助吗？') +
      `<div class="hint-options">${options
        .map(
          ([icon, label, description], i) =>
            `<button data-help="${i}" onclick="useHint(${i})">${ic(icon)}<span>${label}<small>${description}</small></span>${ic('right')}</button>`,
        )
        .join('')}</div>`,
  );
}
function useHint(level) {
  modal.close();
  if (free) desk.suggest(level);
  else tips(level);
}
