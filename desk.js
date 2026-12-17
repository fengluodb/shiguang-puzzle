function mountDesk() {
  app.classList.add('desk');
  app.innerHTML =
    topbar(names[id], "go('home')", round('more', 'gameMenu()', '拼图选项')) +
    '<div class="summary"><span>自由拼图 · ' +
    n * n +
    ' 片</span><div class="track"><div id="bar"></div></div><span id="joins"></span></div>' +
    '<div id="table"><canvas id="field" aria-label="自由拼图桌面"></canvas></div>' +
    '<div id="instruction" role="status"></div><div class="tools flex">' +
    [
      ['eye', '原图', 'preview()'],
      ['bulb', '提示', 'desk.suggest()'],
      ['undo', '撤回', 'desk.undo()'],
      ['shuffle', '整理', 'desk.tidy()'],
      ['fit', '全览', 'desk.fit()'],
      ['minus', '缩小', 'desk.zoom(1/1.42)'],
      ['plus', '放大', 'desk.zoom()'],
    ]
      .map(
        ([icon, label, fn]) =>
          '<button id="tool-' + icon + '" onclick="' + fn + '">' + ic(icon) + label + '</button>',
      )
      .join('') +
    '</div>';
  const field = $('field'),
    ctx = field.getContext('2d'),
    photo = new Image(),
    size = n,
    total = n * n;
  const status = $('instruction'),
    byKey = key(),
    history = [],
    touches = new Map(),
    cache = new WeakMap();
  let width,
    height,
    dpr,
    cam = { x: 0, y: 0, z: 1 },
    base = 1,
    ready = false,
    disposed = false,
    frame = 0;
  let action = null,
    pinch = null,
    choice = null,
    suggestion = null,
    flash = null,
    stamp = 0,
    winningTimer,
    saveTimer;
  let groups = job.groups || job.order.map((i) => ({ ids: [i], x: 0, y: 0 }));
  const localPaths = paths.map((p) => {
    const q = new Path2D();
    q.addPath(p, new DOMMatrix().scale(size / 1000));
    return q;
  });
  function union(g) {
    let val = cache.get(g);
    if (val) return val;
    const border = new Path2D(),
      box = limits(g, size);
    for (const i of g.ids) border.addPath(localPaths[i]);
    val = { border, box };
    cache.set(g, val);
    return val;
  }
  function raster(g) {
    const item = union(g);
    if (item.tile) return item;
    const { border, box } = item,
      px = Math.min(225, Math.ceil((photo.naturalWidth / size) * 1.15));
    const tile = document.createElement('canvas');
    tile.width = Math.ceil((box.w + 0.68) * px);
    tile.height = Math.ceil((box.h + 0.68) * px);
    const brush = tile.getContext('2d');
    brush.scale(px, px);
    brush.translate(0.34 - box.l, 0.34 - box.t);
    brush.save();
    brush.shadowBlur = px * 0.045;
    brush.shadowColor = '#4736165c';
    brush.shadowOffsetY = px * 0.045;
    brush.fillStyle = '#baa986';
    brush.translate(0, 0.022);
    brush.fill(border);
    brush.restore();
    brush.clip(border);
    brush.drawImage(photo, 0, 0, size, size);
    brush.strokeStyle = '#fffdf9a3';
    brush.lineWidth = 0.012;
    brush.stroke(border);
    item.tile = tile;
    item.px = px;
    return item;
  }
  function update(msg) {
    const joins = total - groups.length;
    $('joins').textContent = '已拼合 ' + joins + ' / ' + (total - 1) + ' 次';
    $('bar').style.width = (100 * joins) / (total - 1) + '%';
    $('tool-undo').disabled = !history.length || finished;
    $('tool-bulb').classList.toggle('selected', !!suggestion);
    status.textContent =
      msg ||
      (finished
        ? '拼好了！'
        : suggestion
          ? '把两处金色圆点对齐，松手拼合'
          : choice
            ? '已选中 ' + choice.ids.length + ' 片 · 拖动任意一片可移动整组'
            : joins
              ? matchMedia('(pointer:fine)').matches
                ? '拖动空白处平移，滚轮缩放，按住空格看原图'
                : '拖动空白处平移，双指缩放桌面'
              : '拖动相邻碎片，出现绿边时松手');
  }
  function extent() {
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const g of groups) {
      const box = union(g).box;
      l = Math.min(l, g.x + box.l);
      t = Math.min(t, g.y + box.t);
      r = Math.max(r, g.x + box.r);
      b = Math.max(b, g.y + box.b);
    }
    return {
      x: (l + r) / 2,
      y: (t + b) / 2,
      z: Math.min((width - 22) / (r - l + 0.44), (height - 22) / (b - t + 0.44)),
    };
  }
  function resize() {
    if (disposed) return;
    cancel();
    width = field.clientWidth;
    height = field.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
    field.width = Math.round(width * dpr);
    field.height = Math.round(height * dpr);
    if (!job.groups) {
      spread(groups, size, width / height);
      job.groups = groups;
    }
    const all = extent();
    base = all.z;
    if (!ready && job.view && Math.abs(job.view.r - width / height) < 0.05) {
      cam = { x: job.view.x, y: job.view.y, z: base * job.view.zoom };
    } else cam = all;
    schedule();
  }
  function persist() {
    if (disposed || finished || !ready || action?.moving) return;
    job.groups = groups;
    job.view = { x: cam.x, y: cam.y, r: width / height, zoom: cam.z / extent().z };
    job.ts = Date.now();
    data.jobs[byKey] = job;
    save();
  }
  function snapshot() {
    return JSON.stringify(groups);
  }
  function remember(before) {
    history.push(before);
    if (history.length > 25) history.shift();
  }
  function fit() {
    if (!ready || finished || action || touches.size) return;
    cam = extent();
    base = cam.z;
    schedule();
    persist();
  }
  function zoomAround(at, z, from = at, old = cam) {
    const next = Math.max(base * 0.46, Math.min(Math.max(235, base * 3), z));
    cam = {
      x: old.x + (from.x - width / 2) / old.z - (at.x - width / 2) / next,
      y: old.y + (from.y - height / 2) / old.z - (at.y - height / 2) / next,
      z: next,
    };
    schedule();
  }
  function zoom(factor = 1.42) {
    if (!ready || finished || action) return;
    const center = { x: width / 2, y: height / 2 };
    if (choice && factor > 1) {
      const { l, t, w, h } = union(choice).box;
      cam.x = choice.x + l + w / 2;
      cam.y = choice.y + t + h / 2;
    }
    zoomAround(center, cam.z * factor);
    persist();
  }
  function point(e) {
    const r = field.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function world(p) {
    return { x: cam.x + (p.x - width / 2) / cam.z, y: cam.y + (p.y - height / 2) / cam.z };
  }
  function hit(p) {
    const w = world(p);
    ctx.resetTransform();
    for (let k = groups.length - 1; k >= 0; k--) {
      const g = groups[k],
        { box, border } = union(g),
        x = w.x - g.x,
        y = w.y - g.y;
      if (
        x >= box.l - 0.2 &&
        x <= box.r + 0.2 &&
        y >= box.t - 0.2 &&
        y <= box.b + 0.2 &&
        ctx.isPointInPath(border, x, y)
      )
        return g;
    }
    return null;
  }
  function reach() {
    return Math.min(0.43, Math.max(0.22, 16 / cam.z));
  }
  function target(g) {
    const c = connections(groups, g, size)[0];
    return c?.d <= reach() ? c : null;
  }
  function ring(path, color, weight) {
    ctx.lineWidth = weight / cam.z;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }
  function schedule() {
    if (!frame && !disposed) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!ready || disposed) return;
    const held = action?.moving && action.g,
      near = held && target(held);
    if (held && action.p) {
      const speed = (v, max) =>
        v < 18
          ? -Math.min(4, (18 - v) * 0.19)
          : v > max - 18
            ? Math.min(4, (v - max + 18) * 0.19)
            : 0;
      const dx = speed(action.p.x, width),
        dy = speed(action.p.y, height);
      if (dx || dy) {
        cam.x += dx / cam.z;
        cam.y += dy / cam.z;
        held.x += dx / cam.z;
        held.y += dy / cam.z;
        schedule();
      }
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, field.width, field.height);
    ctx.setTransform(
      cam.z * dpr,
      0,
      0,
      cam.z * dpr,
      (width / 2 - cam.x * cam.z) * dpr,
      (height / 2 - cam.y * cam.z) * dpr,
    );
    if (finished) {
      ctx.drawImage(photo, groups[0].x, groups[0].y, size, size);
      return;
    }
    const bright = flash && now - stamp < 490;
    for (const g of groups) {
      const { box, border } = union(g);
      if (
        Math.abs(g.x + box.l + box.w / 2 - cam.x) > (width / cam.z + box.w) / 2 + 0.4 ||
        Math.abs(g.y + box.t + box.h / 2 - cam.y) > (height / cam.z + box.h) / 2 + 0.4
      )
        continue;
      const { tile, px } = raster(g);
      ctx.save();
      ctx.translate(g.x, g.y);
      if (g === held) {
        ctx.shadowColor = '#291c0b52';
        ctx.shadowBlur = 9 * dpr;
        ctx.shadowOffsetY = 6 * dpr;
      }
      ctx.drawImage(tile, box.l - 0.34, box.t - 0.34, tile.width / px, tile.height / px);
      ctx.shadowColor = 'transparent';
      if ((near && (near.g === g || g === held)) || (bright && g === flash)) {
        ring(border, '#fcfff6', 5);
        ring(border, '#289760', 2.8);
      } else if (held === g || choice === g) {
        ring(border, '#fffdf6', 3.5);
        ring(border, '#50745b', 1.3);
      }
      ctx.restore();
    }
    if (bright) schedule();
    if (suggestion && !near)
      for (const [g, i, j] of suggestion) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ring(localPaths[i], '#fff', 5);
        ring(localPaths[i], '#efa31a', 2.8);
        const x = (i % size) + 0.5,
          y = Math.floor(i / size) + 0.5;
        ctx.beginPath();
        ctx.arc(
          x + ((j % size) - (i % size)) * 0.5,
          y + (Math.floor(j / size) - Math.floor(i / size)) * 0.5,
          6 / cam.z,
          0,
          2 * Math.PI,
        );
        ctx.fillStyle = '#f4a421';
        ctx.fill();
        ctx.strokeStyle = 'white';
        ctx.lineWidth = 2 / cam.z;
        ctx.stroke();
        ctx.restore();
      }
  }
  function undo() {
    if (!ready || action || !history.length || finished) return;
    groups = JSON.parse(history.pop());
    job.groups = groups;
    choice = suggestion = flash = null;
    fit();
    update('已撤回上一次操作');
  }
  function tidy() {
    if (!ready || action || finished) return;
    remember(snapshot());
    choice = suggestion = flash = null;
    spread(groups, size, width / height);
    fit();
    update('已整理桌面，拼好的组合保持不变');
  }
  function suggest() {
    if (!ready || finished || action) return;
    if (suggestion) {
      suggestion = null;
      update();
      schedule();
      return;
    }
    let from, conn;
    for (const g of choice ? [choice] : groups) {
      const c = connections(groups, g, size)[0];
      if (c && (!conn || c.d < conn.d)) {
        conn = c;
        from = g;
      }
    }
    if (!conn) return;
    const { i, j, g } = conn;
    suggestion = [
      [from, i, j],
      [g, j, i],
    ];
    for (const q of [from, g]) {
      groups.splice(groups.indexOf(q), 1);
      groups.push(q);
    }
    fit();
    update();
  }
  function drop(g) {
    const joined = joinGroups(groups, g, size, reach());
    choice = suggestion = null;
    if (joined) {
      cache.delete(g);
      flash = g;
      stamp = performance.now();
      if (groups.length === 1) {
        finished = true;
        cam = extent();
        delete data.jobs[byKey];
        data.collection[byKey] = { id, n, free: true, ts: Date.now() };
        save();
        chime([523, 659, 784, 1046]);
        update();
        schedule();
        winningTimer = setTimeout(() => {
          if (!disposed) go('result');
        }, 850);
        return;
      }
      chime([554, 830]);
      update('已拼成 ' + g.ids.length + ' 片 · 拖动任意一片可移动整组');
    } else update();
    schedule();
    persist();
  }
  function pair() {
    const [p, q] = touches.values();
    return {
      x: (p.x + q.x) / 2,
      y: (p.y + q.y) / 2,
      d: Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)),
    };
  }
  function cancel() {
    if (action?.moving && action.g) {
      groups = JSON.parse(action.before);
      job.groups = groups;
      choice = suggestion = null;
    }
    touches.clear();
    action = pinch = null;
    if (ready && !disposed) {
      schedule();
      update();
    }
  }
  function move(p) {
    const dx = p.x - action.start.x,
      dy = p.y - action.start.y;
    if (!action.moving && Math.hypot(dx, dy) < 4) return;
    const g = action.g;
    if (!action.moving && g) {
      action.before = snapshot();
      groups.splice(groups.indexOf(g), 1);
      groups.push(g);
      choice = null;
      flash = null;
      if (!suggestion?.some((part) => part[0] === g)) suggestion = null;
      update(g.ids.length > 1 ? '正在移动 ' + g.ids.length + ' 片' : '绿边亮起时松手即可拼合');
    }
    action.moving = true;
    action.p = p;
    if (g) {
      const pos = world(p);
      g.x = pos.x - action.offset.x;
      g.y = pos.y - action.offset.y;
    } else {
      cam.x = action.camera.x - dx / cam.z;
      cam.y = action.camera.y - dy / cam.z;
    }
    schedule();
  }
  field.onpointerdown = (e) => {
    if (!ready || finished || e.button !== 0) return;
    e.preventDefault();
    field.setPointerCapture(e.pointerId);
    const p = point(e);
    touches.set(e.pointerId, p);
    if (touches.size === 1) {
      const g = hit(p),
        w = world(p);
      action = { start: p, camera: { ...cam }, g, offset: g && { x: w.x - g.x, y: w.y - g.y } };
    } else if (touches.size === 2) {
      if (action?.moving && action.g) {
        groups = JSON.parse(action.before);
        job.groups = groups;
        choice = suggestion = null;
      }
      action = null;
      pinch = { ...pair(), camera: { ...cam } };
      schedule();
      update();
    }
  };
  field.onpointermove = (e) => {
    if (!touches.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && ready) field.style.cursor = hit(point(e)) ? 'grab' : 'move';
      return;
    }
    const p = point(e);
    touches.set(e.pointerId, p);
    if (pinch && touches.size === 2) {
      const mid = pair();
      zoomAround(mid, (pinch.camera.z * mid.d) / pinch.d, pinch, pinch.camera);
    } else if (action) move(p);
  };
  field.onpointerup = (e) => {
    if (!touches.delete(e.pointerId)) return;
    if (pinch || !action) {
      if (!touches.size) {
        pinch = null;
        persist();
      }
      return;
    }
    move(point(e));
    const a = action;
    action = null;
    if (a.moving && a.g) {
      remember(a.before);
      drop(a.g);
    } else if (!a.moving) {
      choice = choice === a.g ? null : a.g;
      suggestion = null;
      if (choice) {
        groups.splice(groups.indexOf(choice), 1);
        groups.push(choice);
      }
      update(choice?.ids.length === 1 ? '已选中一块 · 点「提示」寻找相邻碎片' : undefined);
      schedule();
      persist();
    } else persist();
  };
  field.onpointercancel = cancel;
  field.onlostpointercapture = (e) => {
    if (touches.has(e.pointerId)) cancel();
  };
  field.onwheel = (e) => {
    e.preventDefault();
    if (!ready || finished || action) return;
    zoomAround(point(e), cam.z * Math.exp(-e.deltaY * 0.0025));
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 180);
  };
  function suspend() {
    cancel();
    persist();
  }
  function dispose() {
    suspend();
    disposed = true;
    cancelAnimationFrame(frame);
    clearTimeout(saveTimer);
    clearTimeout(winningTimer);
    observer.disconnect();
    window.removeEventListener('blur', suspend);
    window.removeEventListener('pagehide', suspend);
  }
  const shortcuts = { eye: '空格', bulb: 'H', fit: '0', undo: 'Z', plus: '+', minus: '−' };
  for (const [name, shortcut] of Object.entries(shortcuts)) {
    const b = $('tool-' + name);
    b.title = b.textContent + ' (' + shortcut + ')';
  }
  const observer = new ResizeObserver(() => {
    if (width !== field.clientWidth || height !== field.clientHeight) resize();
  });
  observer.observe(field);
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);
  resize();
  update();
  photo.onload = () => {
    if (disposed) return;
    ready = true;
    schedule();
    persist();
  };
  photo.src = images[id];
  return { dispose, suggest, undo, fit, zoom, tidy, busy: () => !!touches.size };
}
