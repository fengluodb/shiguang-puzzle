function mount() {
  const sid = ++session;
  app.innerHTML =
    topbar(names[id], "go('home')", round('more', 'gameMenu()', '拼图选项')) +
    '<div class="progress flex"><div class="track"><div id="bar"></div></div><b id="count"></b></div><div class="play"><div><div id="mat"><canvas id="board" width="1600" height="1600" aria-label="拼图区域"></canvas></div><div class="tools flex"><button id="tool-eye" onclick="studio.reference()">' +
    ic('eye') +
    '原图</button><button id="tool-box" onclick="openBoxes()">' +
    ic('box') +
    '分类</button><button class="lit" id="tool-bulb" onclick="openHints()">' +
    ic('bulb') +
    '提示</button><button onclick="reorder()">' +
    ic('shuffle') +
    '整理</button><button id="zoom" onclick="zoom()">' +
    ic('zoom') +
    '放大</button></div></div><div class="tray"><div class="row"><div id="filters" class="filters compact"></div><div class="paging flex">' +
    round('left', 'paging(-1)', '上一页') +
    '<span id="pg"></span>' +
    round('right', 'paging(1)', '下一页') +
    '</div></div><div id="pieces"></div></div></div>';
  art = new Image();
  art.onload = () => {
    if (sid !== session || screenId !== 'game') return;
    draw();
    pieces();
    bindBoard();
    if (job.zone) guideRegion();
    $('pieces').onpointerdown = grab;
  };
  art.src = images[id];
}
function draw() {
  const board = $('board');
  if (!board || !art.naturalWidth) return;
  const ctx = board.getContext('2d');
  ctx.setTransform(1.6, 0, 0, 1.6, 0, 0);
  ctx.clearRect(0, 0, 1000, 1000);
  ctx.globalAlpha = job.guide ? 0.42 : 0;
  ctx.drawImage(art, 0, 0, 1000, 1000);
  ctx.globalAlpha = 1;
  if (finished) {
    ctx.drawImage(art, 0, 0, 1000, 1000);
    traceSeams(ctx);
  } else {
    const full = new Path2D();
    job.done.forEach((i) => full.addPath(paths[i]));
    ctx.save();
    ctx.clip(full);
    ctx.drawImage(art, 0, 0, 1000, 1000);
    ctx.restore();
    ctx.strokeStyle = '#ffffffe8';
    ctx.lineWidth = 1.85;
    paths.forEach((p, i) => {
      ctx.globalAlpha = job.done.includes(i) ? 0.19 : 1;
      ctx.stroke(p);
    });
    ctx.globalAlpha = 1;
    for (const i of [hover, hint])
      if (i >= 0 && !job.done.includes(i)) {
        ctx.fillStyle = i === hint ? '#ffc23496' : '#fffa';
        ctx.strokeStyle = i === hint ? '#ec9f20' : 'white';
        ctx.lineWidth = 5;
        ctx.fill(paths[i]);
        ctx.stroke(paths[i]);
      }
  }
  const total = job.zone ? (n * n) / 4 : n * n;
  const amount = job.zone
    ? job.done.filter((i) => regionOf(i, n) === job.zone.index).length
    : job.done.length;
  $('count').textContent = (job.zone ? '这一区 · ' : '') + amount + ' / ' + total;
  $('bar').style.width = (amount * 100) / total + '%';
}
function edge(i) {
  return i < n || i >= n * (n - 1) || i % n === 0 || i % n === n - 1;
}
function remaining() {
  return job.order.filter(
    (i) =>
      (job.zone ? regionOf(i, n) === job.zone.index : !job.stash?.[i]) &&
      !job.done.includes(i) &&
      (!edgeOnly || edge(i)),
  );
}
function pieceCanvas(i) {
  const c = document.createElement('canvas');
  c.width = c.height = 320;
  const ctx = c.getContext('2d'),
    u = 1000 / n;
  ctx.scale(320 / (1.4 * u), 320 / (1.4 * u));
  ctx.translate((0.2 - (i % n)) * u, (0.2 - Math.floor(i / n)) * u);
  ctx.save();
  ctx.translate(0, 0.022 * u);
  ctx.fillStyle = '#b3956c';
  ctx.fill(paths[i]);
  ctx.restore();
  ctx.clip(paths[i]);
  ctx.drawImage(art, 0, 0, 1000, 1000);
  ctx.save();
  ctx.translate(0.009 * u, 0.014 * u);
  ctx.strokeStyle = '#fff6dcbd';
  ctx.lineWidth = 0.028 * u;
  ctx.stroke(paths[i]);
  ctx.translate(-0.018 * u, -0.027 * u);
  ctx.strokeStyle = '#41200944';
  ctx.stroke(paths[i]);
  ctx.restore();
  ctx.strokeStyle = '#ffffffaf';
  ctx.lineWidth = 0.009 * u;
  ctx.stroke(paths[i]);
  return c;
}
function pieces() {
  if (!$('pieces') || !art.naturalWidth) return;
  cap = innerWidth >= 700 && (innerHeight > 550 || innerHeight >= innerWidth) ? 12 : 8;
  let left = remaining();
  if (!left.length && edgeOnly) {
    edgeOnly = false;
    left = remaining();
  }
  updateBins();
  const pages = Math.max(1, Math.ceil(left.length / cap));
  page = Math.max(0, Math.min(pages - 1, page));
  $('filters').innerHTML = ['全部', '边缘']
    .map(
      (t, i) =>
        '<button class="' +
        (i === +edgeOnly ? 'on' : '') +
        '" onclick="changeFilter(' +
        i +
        ')">' +
        t +
        '</button>',
    )
    .join('');
  $('pg').textContent = page + 1 + ' / ' + pages;
  $('pg').previousElementSibling.disabled = !page;
  $('pg').nextElementSibling.disabled = page >= pages - 1;
  const box = $('pieces');
  box.replaceChildren();
  if (!left.length && !finished) {
    const take = document.createElement('button');
    take.className = 'takeOut secondary';
    take.textContent = job.zone ? '这一区拼好了 · 返回整桌' : '打开分类盒取回碎片';
    take.onclick = () => openBoxes();
    box.append(take);
  }
  for (const i of left.slice(page * cap, page * cap + cap)) {
    const b = document.createElement('button');
    b.className = 'piece' + (i === selected ? ' selected' : '');
    b.dataset.i = i;
    b.setAttribute('aria-label', '碎片 ' + (i + 1));
    b.style.setProperty('--angle', ((i * 19) % 11) - 5 + 'deg');
    b.append(pieceCanvas(i));
    box.append(b);
    b.onclick = (e) => {
      if (e.detail === 0) pick(i);
    };
  }
}
function changeFilter(v) {
  if (v && !job.order.some((i) => edge(i) && !job.stash?.[i] && !job.done.includes(i)))
    return toast('托盘里没有边缘碎片');
  edgeOnly = !!v;
  page = 0;
  pick(-1);
}
function pick(i) {
  selected = i;
  hint = -1;
  draw();
  pieces();
}
function paging(dir) {
  page += dir;
  pick(-1);
}
function reorder() {
  shuffled(job.order);
  page = 0;
  pick(-1);
  save();
}
function tips(level = 1) {
  if (finished) return;
  if (!$('pieces').querySelector('.piece'))
    return toast(job.zone ? '这一区拼好了' : '请从分类盒取回碎片');
  if (selected < 0) selected = Number($('pieces').firstChild.dataset.i);
  if (level === 2) return place(selected, selected);
  hint = level === 0 ? -1 : selected;
  if (level === 1) guideRegion();
  pieces();
  draw();
}
function place(i, dest) {
  if (finished || i < 0 || job.done.includes(i)) return;
  if (dest !== i) {
    if (dest >= 0) toast('再试试别的位置');
    draw();
    return;
  }
  if (job.zone ? regionOf(i, n) !== job.zone.index : job.stash?.[i]) return;
  if (job.zone) storeIn({ ids: [i] }, 0);
  job.done.push(i);
  job.ts = Date.now();
  selected = hint = hover = -1;
  if (job.done.length === n * n) {
    completePuzzle($('board').getBoundingClientRect());
    draw();
    pieces();
    return;
  }
  data.jobs[key()] = job;
  sound.feedback();
  save();
  draw();
  pieces();
  if (!reducedMotion.matches) {
    const r = $('board').getBoundingClientRect(),
      m = $('mat').getBoundingClientRect();
    const tile = pieceCanvas(i);
    const cell = r.width / n;
    tile.className = 'settle-piece';
    tile.style.width = cell * 1.4 + 'px';
    tile.style.left = r.left - m.left + ((i % n) + 0.5) * cell - $('mat').clientLeft + 'px';
    tile.style.top = r.top - m.top + (Math.floor(i / n) + 0.5) * cell - $('mat').clientTop + 'px';
    $('mat').append(tile);
    tile.onanimationend = () => tile.remove();
    const glow = document.createElement('div');
    glow.className = 'snapGlow';
    glow.style.cssText =
      'left:' +
      (r.left - m.left + (((i % n) + 0.5) * r.width) / n - 6) +
      'px;top:' +
      (r.top - m.top + ((Math.floor(i / n) + 0.5) * r.height) / n - 6) +
      'px;width:' +
      (r.width / n) * 1.45 +
      'px';
    $('mat').append(glow);
    glow.onanimationend = () => glow.remove();
  }
}
function dragTarget(d, e) {
  const dest = locate(e.clientX, e.clientY - d.dy);
  if (dest === d.i || (d.touch && locate(e.clientX, e.clientY) === d.i)) return d.i;
  const r = $('board').getBoundingClientRect(),
    cell = r.width / n;
  const dx = e.clientX - r.x - ((d.i % n) + 0.5) * cell,
    dy = e.clientY - d.dy - r.y - (Math.floor(d.i / n) + 0.5) * cell;
  const margin = Math.min(cell * 0.11, 8);
  return Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.5 + margin ? d.i : dest;
}
function locate(x, y) {
  const r = $('board').getBoundingClientRect(),
    a = (x - r.left) / r.width,
    b = (y - r.top) / r.height;
  const m = $('mat').getBoundingClientRect();
  if (x < m.left || x > m.right || y < m.top || y > m.bottom || a < 0 || a >= 1 || b < 0 || b >= 1)
    return -1;
  const ctx = $('board').getContext('2d');
  return paths.findIndex((p) => ctx.isPointInPath(p, a * 1600, b * 1600));
}
function transform(x, y) {
  const lim = $('mat').clientWidth * (1 - scale);
  tx = Math.min(0, Math.max(x, lim));
  ty = Math.min(0, Math.max(y, lim));
  $('board').style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
  $('zoom').innerHTML = scale > 1 ? ic('fit') + '复位' : ic('zoom') + '放大';
}
function zoom() {
  scale = scale > 1 ? 1 : 2;
  const mid = ($('mat').clientWidth * (1 - scale)) / 2;
  transform(mid, mid);
}
function bindBoard() {
  const m = $('mat'),
    pts = new Map();
  let init, pan;
  function point(e) {
    return { x: e.clientX, y: e.clientY };
  }
  function pair() {
    const [a, b] = [...pts.values()],
      r = m.getBoundingClientRect();
    return {
      x: (a.x + b.x) / 2 - r.left,
      y: (a.y + b.y) / 2 - r.top,
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  m.onpointerdown = (e) => {
    if (drag || finished) return;
    m.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, point(e));
    if (pts.size === 1) pan = { ...point(e), tx, ty };
    else if (pts.size === 2) {
      pan = null;
      init = { ...pair(), scale, tx, ty };
    }
  };
  m.onpointermove = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, point(e));
    if (pts.size === 2 && init) {
      const p = pair();
      scale = Math.max(1, Math.min(3, (init.scale * p.d) / init.d));
      transform(
        p.x - ((init.x - init.tx) * scale) / init.scale,
        p.y - ((init.y - init.ty) * scale) / init.scale,
      );
    } else if (pan && scale > 1) transform(pan.tx + e.clientX - pan.x, pan.ty + e.clientY - pan.y);
  };
  m.onpointerup = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (pan && Math.hypot(e.clientX - pan.x, e.clientY - pan.y) < 8) {
      if (selected >= 0) place(selected, locate(e.clientX, e.clientY));
      else studio.reveal();
    }
    pan = init = null;
  };
  m.onpointercancel = () => {
    pts.clear();
    pan = init = null;
  };
}
function grab(e) {
  if (e.target.closest('.takeOut') || !e.isPrimary || drag || finished || e.button !== 0) return;
  const b = e.target.closest('.piece');
  e.preventDefault();
  $('pieces').setPointerCapture(e.pointerId);
  drag = {
    pid: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    b,
    i: b ? Number(b.dataset.i) : -1,
    touch: e.pointerType === 'touch',
  };
  if (b)
    drag.timer = setTimeout(() => {
      if (drag && !drag.mode) {
        drag.mode = 'hold';
        showGhost(drag.x, drag.y, true);
      }
    }, 390);
}
function showGhost(x, y, large) {
  if (!drag.b) return;
  const size = large ? 145 : Math.max(72, ($('board').getBoundingClientRect().width * 1.4) / n);
  if (ghost.hidden) {
    ghost.width = ghost.height = 320;
    ghost.getContext('2d').drawImage(drag.b.firstChild, 0, 0);
    ghost.hidden = false;
    drag.b.style.opacity = 0.32;
  }
  drag.dy = drag.touch ? Math.min(size * 0.54 + 12, 98) : 0;
  ghost.style.cssText =
    'width:' +
    size +
    'px;left:' +
    Math.max(0, Math.min(innerWidth, x)) +
    'px;top:' +
    Math.max(0, y - drag.dy) +
    'px';
}
function stopDrag() {
  if (!drag) return;
  clearTimeout(drag.timer);
  if (drag.b) drag.b.style.opacity = '';
  carrying(null);
  ghost.hidden = true;
  ghost.classList.remove('aligned');
  drag = null;
  hover = -1;
}
function bindGuidedEvents() {
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.pid !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 8 && !drag.mode) return;
    if (drag.mode === 'swipe' && drag.b && dy < -34) {
      drag.mode = 'move';
      selected = drag.i;
      hint = -1;
    }
    if (!drag.mode || (drag.mode === 'hold' && Math.hypot(dx, dy) > 9)) {
      clearTimeout(drag.timer);
      drag.mode =
        drag.mode !== 'hold' &&
        drag.touch &&
        Math.abs(dx) > Math.abs(dy) * 1.65 &&
        (innerWidth < innerHeight || !drag.b)
          ? 'swipe'
          : 'move';
      if (drag.mode === 'move' && drag.b) {
        selected = drag.i;
        hint = -1;
      }
    }
    if (drag.mode === 'move' && drag.b) {
      carrying(e);
      showGhost(e.clientX, e.clientY, false);
      const dest = dragTarget(drag, e);
      ghost.classList.toggle('aligned', dest === drag.i);
      if (dest === drag.i && !reducedMotion.matches) {
        const r = $('board').getBoundingClientRect(),
          cell = r.width / n;
        ghost.style.left = r.x + ((drag.i % n) + 0.5) * cell + 'px';
        ghost.style.top = r.y + (Math.floor(drag.i / n) + 0.5) * cell + 'px';
        ghost.style.width = cell * 1.4 + 'px';
      }
      if (dest !== hover) {
        hover = dest;
        draw();
      }
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag || drag.pid !== e.pointerId) return;
    const d = drag,
      dx = e.clientX - d.x;
    stopDrag();
    if (d.mode === 'swipe') {
      if (Math.abs(dx) > 32) paging(dx < 0 ? 1 : -1);
      return;
    }
    if (!d.b) return;
    if (d.mode === 'move') {
      const dest = dragTarget(d, e);
      if (overBin(e)) {
        pick(d.i);
        openBoxes();
        return;
      }
      pieces();
      place(d.i, dest);
    } else pick(selected === d.i ? -1 : d.i);
  });
  window.addEventListener('pointercancel', () => {
    stopDrag();
    if (screenId === 'game' && !free) draw();
  });
  window.addEventListener('resize', () => {
    if (screenId === 'game' && !free) {
      stopDrag();
      if (job.zone) guideRegion();
      else transform(tx, ty);
      pieces();
      draw();
    } else if (screenId === 'home') {
      render();
    }
  });
}
