function mountDesk() {
  app.classList.add('desk');
  app.innerHTML =
    topbar(names[id], "go('home')", round('more', 'gameMenu()', '拼图选项')) +
    '<div class="summary"><span>自由拼图 · ' +
    n * n +
    ' 片</span><div class="track"><div id="bar"></div></div><span id="joins"></span></div>' +
    '<div id="table"><canvas id="field" aria-label="自由拼图桌面"></canvas><button id="pinGroup" hidden></button><button id="clearEdges" hidden onclick="toggleEdges()">仅边缘 ×</button><button id="emptyDesk" hidden onclick="openBoxes()"></button><aside id="shelfPanel" hidden aria-label="暂存托盘"><button id="shelfClose" aria-label="收起托盘">' +
    ic('right') +
    '</button><b id="shelfTotal"></b><div id="shelfItems"></div><button id="shelfSave" disabled>收起选中</button></aside><div id="scrollGuide" hidden><i></i></div></div>' +
    '<div id="instruction" role="status"></div><div class="tools flex">' +
    [
      ['eye', '原图', 'studio.reference()'],
      ['box', '分类', 'openBoxes()'],
      ['shelf', '托盘', 'desk.toggleShelf()'],
      ['bulb', '提示', 'openHints()'],
      ['undo', '撤回', 'desk.undo()'],
      ['shuffle', '整理', 'desk.tidy()'],
      ['fit', '全览', 'desk.toggleView()'],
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
    release = null,
    flash = null,
    stamp = 0,
    saveTimer;
  const scrollGuide = $('scrollGuide');
  let wasImmersed = false;
  let phone = false,
    overview = false,
    previousView = null;
  const largeMode = () => phone && size === 6 && !job.zone;
  let groups = job.groups || job.order.map((i) => ({ ids: [i], x: 0, y: 0 }));
  const activeGroups = () =>
    groups.filter((g) => onTable(g) || (action?.fromShelf && action.moving && action.g === g));
  const shelf = $('shelfPanel'),
    rack = $('shelfItems'),
    shelfTool = $('tool-shelf');
  let shelfKey = '',
    pressed = null;
  shelfTool.setAttribute('aria-controls', 'shelfPanel');
  shelfTool.setAttribute('aria-expanded', 'false');
  function playScale() {
    return shelf.hidden
      ? phoneScale(width, height)
      : Math.min(phoneScale(width, height), Math.max(39, (width - 10) / 5.65));
  }
  let changingShelf = false;
  function toggleShelf() {
    if (job.zone) return;
    if (action || touches.size || finished || !ready) return;
    changingShelf = true;
    shelf.hidden = !shelf.hidden;
    $('table').classList.toggle('with-shelf', !shelf.hidden);
    shelfTool.setAttribute('aria-expanded', !shelf.hidden);
    shelfTool.classList.toggle('selected', !shelf.hidden);
    refreshShelf();
  }
  function refreshShelf() {
    const stored = groups.filter((g) => inBox(g) === 1);
    const count = stored.reduce((n, g) => n + g.ids.length, 0);
    shelfTool.dataset.count = count || '';
    $('shelfSave').disabled = !choice || !!choice.locked;
    $('shelfTotal').textContent = count + ' 片';
    if (shelf.hidden || !ready || action?.fromShelf) return;
    const next = stored.map((g) => g.ids.join(',')).join('|');
    if (next === shelfKey && rack.childElementCount) return;
    shelfKey = next;
    const scroll = rack.scrollTop;
    rack.replaceChildren();
    if (!stored.length) rack.innerHTML = '<span>拖到这里<br>暂存碎片</span>';
    for (const g of stored) {
      const b = document.createElement('button');
      b.dataset.piece = g.ids[0];
      b.setAttribute('aria-label', '取出碎片 ' + (g.ids[0] + 1) + '，共 ' + g.ids.length + ' 片');
      b.title = '点按取回，也可以拖到桌面';
      if (g.ids.length > 1) b.dataset.size = g.ids.length;
      b.append(thumbnail(g, photo));
      rack.append(b);
    }
    rack.scrollTop = scroll;
  }
  function overShelf(e) {
    if (job.zone) return false;
    const within = (el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width &&
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      );
    };
    return (
      (!shelf.hidden && within(shelf)) ||
      ((!app.classList.contains('immersed') || app.classList.contains('show-tools')) &&
        within(shelfTool))
    );
  }
  function setReceiving(e) {
    const receive = !!e && !!overShelf(e);
    shelf.classList.toggle('receiving', receive);
    shelfTool.classList.toggle('receiving', receive);
    return carrying(e) || receive;
  }
  function stash(g, before) {
    if (!g || g.locked || job.zone || finished || action || touches.size || inBox(g)) return;
    remember(before || snapshot());
    if (before) {
      const original = JSON.parse(before).find((item) => item.ids[0] === g.ids[0]);
      g.x = original.x;
      g.y = original.y;
    }
    job.boxes ??= ['暂存'];
    storeIn(g, 1);
    choice = suggestion = flash = null;
    update('已放入托盘 · 点按或拖出即可取回');
    schedule();
    persist();
  }
  function bringBack(g) {
    storeIn(g, 0);
    if (job.edges && !g.ids.some(edge)) job.edges = false;
    groups.splice(groups.indexOf(g), 1);
    groups.push(g);
    choice = suggestion = flash = null;
  }
  function take(g) {
    if (!g || !inBox(g) || action || touches.size || finished) return;
    remember(snapshot());
    bringBack(g);
    const b = union(g).box;
    g.x = cam.x - b.l - b.w / 2;
    g.y = cam.y - b.t - b.h / 2;
    separate(g);
    choice = g;
    update('已放回桌面中央');
    schedule();
    persist();
  }
  function shelfGroup(el) {
    const card = el.closest('[data-piece]');
    return card && groups.find((g) => g.ids[0] === Number(card.dataset.piece) && inBox(g) === 1);
  }
  $('shelfClose').onclick = toggleShelf;
  $('shelfSave').onclick = () => stash(choice);
  rack.onpointerdown = (e) => {
    const g = shelfGroup(e.target);
    if (!g || e.button !== 0 || pressed || touches.size || finished) return;
    rack.setPointerCapture(e.pointerId);
    pressed = { g, id: e.pointerId, x: e.clientX, y: e.clientY, top: rack.scrollTop };
  };
  rack.onpointermove = (e) => {
    if (!pressed || e.pointerId !== pressed.id) return;
    if (!action) {
      const dx = e.clientX - pressed.x,
        dy = e.clientY - pressed.y;
      if (touches.size || Math.hypot(dx, dy) < 7) return;
      // Commit vertical swipes to the rack. A diagonal pull toward the board
      // must keep pointer capture even if the drop point is far below the card.
      if (
        pressed.scroll ||
        (rack.scrollHeight > rack.clientHeight && Math.abs(dy) > Math.abs(dx) * 2)
      ) {
        pressed.scroll = true;
        rack.scrollTop = pressed.top - dy;
        return;
      }
      if (dx >= -6) return;
      const g = pressed.g,
        b = union(g).box;
      touches.set(e.pointerId, point(e));
      action = {
        g,
        fromShelf: true,
        start: point({ clientX: pressed.x, clientY: pressed.y }),
        offset: { x: b.l + b.w / 2, y: b.t + b.h / 2 },
        touch: e.pointerType === 'touch',
        lift: phone && e.pointerType === 'touch' ? fingerLift(cam.z) : 0,
      };
    }
    if (action.fromShelf) field.onpointermove(e);
  };
  rack.onpointerup = (e) => {
    if (!pressed || e.pointerId !== pressed.id) return;
    const start = pressed;
    pressed = null;
    if (action?.fromShelf) field.onpointerup(e);
    else if (!start.scroll && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8)
      take(start.g);
  };
  rack.onlostpointercapture = rack.onpointercancel = (e) => {
    if (pressed?.id === e.pointerId) {
      pressed = null;
      if (action?.fromShelf) cancel();
    }
  };
  rack.onclick = (e) => {
    if (e.detail === 0) take(shelfGroup(e.target));
  };
  let shifts = [],
    shiftTime = 0;
  function separate(g) {
    shifts = exposePieces(activeGroups(), g, size, {
      l: cam.x - width / (2 * cam.z) + 0.35,
      r: cam.x + width / (2 * cam.z) - 0.35,
      t: cam.y - height / (2 * cam.z) + 0.35,
      b: cam.y + height / (2 * cam.z) - 0.35,
    });
    shiftTime = performance.now();
  }

  function setArea(index) {
    manage(
      () => {
        restoreRegion(groups);
        if (index < 0) return;
        const saved = {};
        for (const g of groups.filter((g) => inRegion(g, index, size))) {
          saved[g.ids[0]] = { x: g.x, y: g.y, length: g.ids.length, box: inBox(g) };
          storeIn(g, 0);
        }
        job.zone = { index, saved, edges: !!job.edges };
        job.edges = false;
        spread(activeGroups(), size, width / height);
      },
      index < 0 ? '已回到整桌' : regionLabels[id][index] + ' · 点「整桌」返回',
    );
  }
  const pin = $('pinGroup');
  pin.onclick = () => {
    if (!choice || action || finished || touches.size) return;
    remember(snapshot());
    const lock = !choice.locked;
    for (const g of groups) delete g.locked;
    if (lock) choice.locked = true;
    schedule();
    persist();
    update(lock ? '已锁定位置，仍可拼入其他碎片' : '组合已解锁');
  };
  function manage(change, message) {
    if (!ready || action || finished || touches.size) return;
    remember(snapshot());
    change();
    choice = suggestion = flash = null;
    overview = false;
    previousView = null;
    const all = extent();
    base = all.z;
    cam = closeView(all);
    schedule();
    persist();
    update(message);
  }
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
    brush.fillStyle = '#ac8966';
    brush.translate(0, 0.028);
    brush.fill(border);
    brush.restore();
    brush.fillStyle = '#dcc6a4';
    brush.save();
    brush.translate(0, 0.014);
    brush.fill(border);
    brush.restore();
    brush.clip(border);
    brush.drawImage(photo, 0, 0, size, size);
    const bevel = brush.createLinearGradient(box.l, box.t, box.l + 0.55 * box.w, box.t + box.h);
    bevel.addColorStop(0, '#fffef1e5');
    bevel.addColorStop(0.62, '#fffdf985');
    bevel.addColorStop(1, '#87684a88');
    brush.globalAlpha = Math.max(0.14, 1 / Math.sqrt(g.ids.length));
    // One-sided highlights and contact edges along each die-cut contour.
    brush.save();
    brush.translate(0.009, 0.014);
    brush.lineWidth = 0.027;
    brush.strokeStyle = '#fffce995';
    brush.stroke(border);
    brush.translate(-0.018, -0.027);
    brush.strokeStyle = '#41220949';
    brush.stroke(border);
    brush.restore();
    brush.strokeStyle = bevel;
    brush.lineWidth = 0.008;
    brush.stroke(border);
    item.tile = tile;
    item.px = px;
    return item;
  }
  function update(msg) {
    updateBins();
    if (job.zone && !shelf.hidden) {
      shelf.hidden = true;
      $('table').classList.remove('with-shelf');
      shelfTool.classList.remove('selected');
      shelfTool.setAttribute('aria-expanded', 'false');
    }
    refreshShelf();
    pin.hidden = !choice || choice.ids.length < 2 || !!action?.moving;
    if (!pin.hidden)
      pin.innerHTML = choice.locked
        ? ic('unlock') + '解锁'
        : ic('lock') + (groups.some((g) => g.locked) ? '改锁这组' : '锁定这组');
    const count = job.zone ? total / 4 : total;
    const joins = count - (job.zone ? activeGroups().length : groups.length);
    app.querySelector('.summary span:first-child').textContent =
      (job.zone ? '局部专注' : '自由拼图') + ' · ' + count + ' 片';
    $('joins').textContent =
      job.zone && joins === count - 1
        ? '这一区拼好了'
        : '已拼合 ' + joins + ' / ' + (count - 1) + ' 次';
    $('bar').style.width = (100 * joins) / (count - 1) + '%';
    $('tool-undo').disabled = !history.length || finished;
    $('tool-bulb').classList.toggle('selected', !!suggestion);
    const viewButton = $('tool-fit');
    const back = largeMode() && overview;
    viewButton.innerHTML = ic(back ? 'zoom' : 'fit') + (back ? '大块' : '全览');
    viewButton.title = back ? '返回大块视图' : '全览 (0)';
    status.textContent =
      (job.zone && regionDone(job.zone.index) ? '这一区拼好了 · 点「整桌」继续' : '') ||
      msg ||
      (finished
        ? '拼好了！'
        : suggestion
          ? suggestion.length === 1
            ? '看看这块碎片的颜色和形状'
            : '把两处金色圆点对齐，松手拼合'
          : choice
            ? choice.locked
              ? '组合已锁定 · 点「解锁」可以移动'
              : '已选中 ' + choice.ids.length + ' 片 · 拖动任意一片可移动整组'
            : largeMode() && !overview
              ? '滑动空白处找碎片 · 拖动时拼块会浮在指尖上方'
              : joins
                ? matchMedia('(pointer:fine)').matches
                  ? '拖动空白处平移，滚轮缩放，按住空格看原图'
                  : '拖动空白处平移，双指缩放桌面'
                : '拖动相邻碎片，出现绿边时松手');
  }
  function extent() {
    const displayed = activeGroups();
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const g of displayed.length ? displayed : groups) {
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
  function closeView(all) {
    if (!largeMode()) return all;
    const z = Math.max(all.z, playScale());
    // A sparse selection may have no pieces at its centre at phone scale.
    let nearest = null;
    for (const g of activeGroups()) {
      for (const i of g.ids) {
        const x = g.x + (i % size) + 0.5,
          y = g.y + Math.floor(i / size) + 0.5;
        const dx = (x - all.x) * z,
          dy = (y - all.y) * z;
        if (Math.abs(dx) < width / 2 - 18 && Math.abs(dy) < height / 2 - 18) return { ...all, z };
        const distance = Math.hypot(dx, dy);
        if (!nearest || distance < nearest.distance) nearest = { x, y, distance };
      }
    }
    return nearest ? { x: nearest.x, y: nearest.y, z } : { ...all, z };
  }
  function resize() {
    if (disposed) return;
    cancel();
    const previousSize = width ? Math.max(base, phoneScale(width, height)) : 0;
    const keepZoom = changingShelf && cam.z > previousSize * 1.12;
    width = field.clientWidth;
    height = field.clientHeight;
    phone = matchMedia('(any-pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 700;
    dpr = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
    field.width = Math.round(width * dpr);
    field.height = Math.round(height * dpr);
    const preserve =
      ready && width > 0 && height > 0 && (app.classList.contains('immersed') || wasImmersed);
    wasImmersed = app.classList.contains('immersed');
    if (!job.groups) {
      spread(groups, size, width / height, phone);
      job.groups = groups;
    }
    if (!job.film) startFilm(job, groups);
    const all = extent();
    base = all.z;
    if (changingShelf) {
      changingShelf = false;
      if (!keepZoom) {
        const next = overview ? all : closeView(all);
        if (!overview && largeMode() && height > width) {
          next.y = cam.y;
        }
        cam = next;
      }
      previousView = null;
      update();
      schedule();
      persist();
      return;
    }
    previousView = null;
    overview = false;
    if (preserve) {
      update();
      schedule();
      return;
    }
    if (!ready && job.view && Math.abs(job.view.r - width / height) < 0.05) {
      const saved = job.view;
      overview = largeMode() && !!saved.overview;
      const z = base * saved.zoom;
      // Upgrade an old all-pieces view without rearranging saved assemblies.
      cam = {
        x: saved.x,
        y: saved.y,
        z: largeMode() && saved.overview === undefined ? Math.max(z, playScale()) : z,
      };
    } else cam = closeView(all);
    update();
    schedule();
  }
  function persist() {
    if (disposed || finished || !ready || action?.moving) return;
    job.groups = groups;
    job.view = { x: cam.x, y: cam.y, r: width / height, zoom: cam.z / extent().z, overview };
    job.ts = Date.now();
    data.jobs[byKey] = job;
    save();
  }
  function snapshot() {
    return JSON.stringify(groups);
  }
  function remember(before) {
    history.push({
      before,
      zone: job.zone,
      frames: job.film.steps.length,
      stash: { ...job.stash },
      edges: !!job.edges,
    });
    if (history.length > 25) history.shift();
  }
  function fit() {
    if (!ready || finished || action || touches.size) return;
    if (largeMode() && !overview) previousView = { ...cam };
    overview = largeMode();
    cam = extent();
    base = cam.z;
    update();
    schedule();
    persist();
  }
  function toggleView() {
    if (!ready || finished || action || touches.size) return;
    if (!overview) return fit();
    cam = previousView || closeView(extent());
    overview = false;
    previousView = null;
    update();
    schedule();
    persist();
  }
  function zoomAround(at, z, from = at, old = cam) {
    if (overview) {
      overview = false;
      previousView = null;
      update();
    }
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
  function hit(p, touch = false) {
    const w = world(p);
    ctx.resetTransform();
    for (let k = groups.length - 1; k >= 0; k--) {
      const g = groups[k];
      if (!onTable(g)) continue;
      const { box, border } = union(g),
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
    // True contours always win. A small halo helps catch narrow tabs.
    if (touch) {
      let best = null,
        distance = Math.min(0.63, 0.5 + 6 / cam.z);
      for (const g of activeGroups())
        for (const i of g.ids) {
          const d = Math.hypot(
            w.x - g.x - (i % size) - 0.5,
            w.y - g.y - Math.floor(i / size) - 0.5,
          );
          if (d < distance) {
            distance = d;
            best = g;
          }
        }
      return best;
    }
    return null;
  }
  function reach() {
    return snapRadius(cam.z, action?.speed);
  }
  function target(g) {
    const c = connections(activeGroups(), g, size)[0];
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
  function showRange() {
    if (!largeMode() || finished) {
      scrollGuide.hidden = true;
      return;
    }
    const vertical = height >= width;
    const axis = vertical ? 'y' : 'x';
    const half = (vertical ? height : width) / (2 * cam.z);
    const mid = cam[axis];
    let low = mid - half,
      high = mid + half;
    for (const g of activeGroups()) {
      const b = union(g).box;
      low = Math.min(low, g[axis] + (vertical ? b.t : b.l) - 0.2);
      high = Math.max(high, g[axis] + (vertical ? b.b : b.r) + 0.2);
    }
    scrollGuide.hidden = high - low < 2 * half + 0.08;
    if (scrollGuide.hidden) return;
    scrollGuide.className = vertical ? 'vertical' : 'horizontal';
    const start = ((mid - half - low) * 100) / (high - low);
    const end = ((high - mid - half) * 100) / (high - low);
    scrollGuide.firstChild.style.inset = vertical
      ? start + '% 0 ' + end + '%'
      : '0 ' + end + '% 0 ' + start + '%';
  }
  function paint(now) {
    frame = 0;
    if (!ready || disposed) return;
    const held = action?.moving && !action.g?.locked && action.g;
    showRange();
    if (held && action.p && !action.overBin && !(action.lift && target(held))) {
      const speed = (v, max) =>
        v < 18
          ? -Math.min(4, (18 - v) * 0.19)
          : v > max - 18
            ? Math.min(4, (v - max + 18) * 0.19)
            : 0;
      const dx = speed(action.p.x, width),
        dy = action.lift
          ? speed(action.finger.y - action.lift, height - action.lift)
          : speed(action.p.y, height);
      if (dx || dy) {
        cam.x += dx / cam.z;
        cam.y += dy / cam.z;
        held.x += dx / cam.z;
        held.y += dy / cam.z;
        schedule();
      }
    }
    // Ease the preview toward a valid neighbour, leaving the pointer and
    // spatial coordinates untouched until the player actually lets go.
    const candidate = held && !action.overBin && connections(activeGroups(), held, size)[0];
    const near = candidate?.d <= reach() ? candidate : null;
    let projected = held;
    if (near) projected = near.g;
    else if (candidate && !reducedMotion.matches) {
      const t = Math.max(0, 1 - (candidate.d - reach()) / Math.min(0.26, 18 / cam.z));
      const pull = (0.59 - 0.29 * Math.min(1, (action.speed || 0) / 1.1)) * t * t * (3 - 2 * t);
      projected = {
        x: held.x + (candidate.g.x - held.x) * pull,
        y: held.y + (candidate.g.y - held.y) * pull,
      };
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
      ctx.save();
      ctx.translate(groups[0].x, groups[0].y);
      ctx.scale(size / 1000, size / 1000);
      traceSeams(ctx);
      ctx.restore();
      return;
    }
    const age = Math.max(0, now - stamp);
    const bright = flash && age < 420;
    const motion = !reducedMotion.matches;
    const blend = bright ? age / 420 : 1;
    const liftLeft =
      release && motion && !held ? Math.pow(Math.max(0, 1 - (now - release.time) / 185), 2) : 0;
    if (liftLeft) schedule();
    else release = null;
    const shiftLeft = motion && !held ? Math.pow(Math.max(0, 1 - (now - shiftTime) / 200), 3) : 0;
    if (!shiftLeft) shifts = [];
    if (shifts.length) schedule();
    for (const g of activeGroups()) {
      const { box, border } = union(g);
      if (
        Math.abs(g.x + box.l + box.w / 2 - cam.x) > (width / cam.z + box.w) / 2 + 0.4 ||
        Math.abs(g.y + box.t + box.h / 2 - cam.y) > (height / cam.z + box.h) / 2 + 0.4
      )
        continue;
      const { tile, px } = raster(g);
      ctx.save();
      const position = g === held ? projected : g;
      const shift = shifts.find((s) => s.g === g);
      ctx.translate(
        position.x - (shift ? shift.dx * shiftLeft : 0),
        position.y - (shift ? shift.dy * shiftLeft : 0),
      );
      const settling = g === flash && bright && motion;
      const landing = release?.g === g ? liftLeft : 0;
      if ((g === held && !near && motion) || settling || landing) {
        const k = Math.min(1, 2 / Math.max(box.w, box.h));
        const factor = settling
          ? 1 + 0.033 * k * Math.sin(blend * Math.PI * 3) * Math.exp(-blend * 4)
          : landing
            ? 1 + k * 0.048 * landing
            : 1 + k * 0.048 * Math.min(1, Math.max(0, (now - action.started) / 100));
        const x = box.l + box.w / 2,
          y = box.t + box.h / 2;
        ctx.translate(x, y);
        ctx.scale(factor, factor);
        ctx.translate(-x, -y);
        if (g === held && now - action.started < 105) schedule();
      }
      if (g === held || settling || landing) {
        const lift =
          landing ||
          (settling
            ? 0.42 * Math.max(0, 1 - blend * 2.6)
            : motion
              ? Math.min(1, (now - action.started) / 105) * (near ? 0.26 : 1)
              : 0.62);
        ctx.shadowColor = '#25190e68';
        ctx.shadowBlur = (3 + 11 * lift) * dpr;
        ctx.shadowOffsetX = (1 + 3 * lift) * dpr;
        ctx.shadowOffsetY = (2 + 8 * lift) * dpr;
      }
      ctx.drawImage(tile, box.l - 0.34, box.t - 0.34, tile.width / px, tile.height / px);
      ctx.shadowColor = 'transparent';
      if (near && (near.g === g || g === held)) {
        ctx.shadowColor = '#baffe0';
        ctx.shadowBlur = motion ? 9 * dpr : 0;
        ring(border, '#ffffef', 4.5);
        ctx.shadowBlur = 0;
        ring(border, '#379864', 2.3);
      } else if (bright && g === flash) {
        ctx.globalAlpha = motion ? 1 - blend : 1;
        ctx.shadowColor = '#ffca59';
        ctx.shadowBlur = motion ? 10 * dpr : 0;
        ring(border, '#fff4c7', motion ? 3 + blend * 2 : 3);
        ctx.globalAlpha = 1;
      } else if (held === g || choice === g) {
        ring(border, '#fffdf6', 3.5);
        ring(border, '#50745b', 1.3);
      }
      if (g.locked) {
        const i = g.ids[0];
        ctx.translate((i % size) + 0.22, Math.floor(i / size) + 0.22);
        ctx.scale(1 / cam.z, 1 / cam.z);
        ctx.fillStyle = '#264d40ec';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(-7, -7);
        ctx.scale(0.58, 0.58);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#fff';
        ctx.stroke(new Path2D(I.lock));
      }
      ctx.restore();
    }
    if (held && action.lift && !near && action.finger.y - action.p.y > cam.z * 0.7) {
      const start = world(action.p),
        end = world(action.finger);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#315e4fd9';
      ctx.lineWidth = 2 / cam.z;
      ctx.setLineDash([2 / cam.z, 5 / cam.z]);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y + 0.69);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();
    }
    if (bright) schedule();
    if (suggestion && !near)
      for (const [g, i, j] of suggestion) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ring(localPaths[i], '#fff', 5);
        ring(localPaths[i], '#efa31a', 2.8);
        if (suggestion.length === 1) {
          ctx.restore();
          continue;
        }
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
    const last = history.pop();
    groups = JSON.parse(last.before);
    job.zone = last.zone;
    job.film.steps.length = last.frames;
    job.stash = last.stash;
    job.edges = last.edges;
    job.groups = groups;
    choice = suggestion = flash = null;
    if (largeMode()) {
      previousView = null;
      overview = false;
      const all = extent();
      base = all.z;
      if (
        !activeGroups().some((g) => {
          const b = union(g).box;
          return (
            Math.abs(g.x + b.l + b.w / 2 - cam.x) < width / (2 * cam.z) &&
            Math.abs(g.y + b.t + b.h / 2 - cam.y) < height / (2 * cam.z)
          );
        })
      )
        cam = closeView(all);
      schedule();
      persist();
    } else fit();
    update('已撤回上一次操作');
  }
  function tidy() {
    if (!ready || action || finished) return;
    remember(snapshot());
    choice = suggestion = flash = null;
    spread(activeGroups(), size, width / height, phone);
    previousView = null;
    overview = false;
    const all = extent();
    base = all.z;
    cam = closeView(all);
    schedule();
    persist();
    update('已整理桌面，拼好的组合保持不变');
  }
  function suggest(level = 1) {
    if (!ready || finished || action) return;
    suggestion = null;
    let from, conn;
    const shown = activeGroups();
    for (const g of choice ? [choice] : shown) {
      const c = connections(shown, g, size)[0];
      if (c && (!conn || c.d < conn.d)) {
        conn = c;
        from = g;
      }
    }
    if (!conn)
      return update(
        choice ? '当前碎片没有可见的邻片，试试其他碎片' : '请从分类盒取出更多碎片，或取消边缘筛选',
      );
    const { i, j, g } = conn;
    if (level === 2) {
      const moving = from.locked || (!g.locked && from.ids.length > g.ids.length) ? g : from;
      const target = moving === from ? g : from;
      remember(snapshot());
      moving.x = target.x;
      moving.y = target.y;
      groups.splice(groups.indexOf(moving), 1);
      groups.push(moving);
      drop(moving, 0, target);
      if (!finished) fit();
      return;
    }
    suggestion = [
      [from, i, j],
      [g, j, i],
    ];
    if (level === 0) suggestion.length = 1;
    for (const q of level === 0 ? [from] : [from, g]) {
      groups.splice(groups.indexOf(q), 1);
      groups.push(q);
    }
    if (largeMode()) {
      const a = { x: from.x + (i % size) + 0.5, y: from.y + Math.floor(i / size) + 0.5 };
      const b = { x: g.x + (j % size) + 0.5, y: g.y + Math.floor(j / size) + 0.5 };
      cam = {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        z: Math.min(
          Math.max(cam.z, playScale()),
          (width - 20) / (Math.abs(a.x - b.x) + 1.4),
          (height - 20) / (Math.abs(a.y - b.y) + 1.4),
        ),
      };
      overview = false;
      previousView = null;
      schedule();
      persist();
    } else fit();
    update();
  }
  function drop(g, radius, assistedTarget) {
    const joined = joinGroups(
      groups,
      g,
      size,
      radius,
      assistedTarget ? (other) => other === assistedTarget || other === g : onTable,
    );
    release = joined ? null : { g, time: performance.now() };
    separate(g);
    choice = suggestion = null;
    if (joined) {
      captureJoin(job, groups, g);
      cache.delete(g);
      flash = g;
      stamp = performance.now();
      if (groups.length === 1) {
        const r = field.getBoundingClientRect();
        schedule();
        completePuzzle({
          x: r.left + width / 2 + (g.x - cam.x) * cam.z,
          y: r.top + height / 2 + (g.y - cam.y) * cam.z,
          width: size * cam.z,
        });
        return;
      }
      sound.feedback();
      update(
        '已拼成 ' + g.ids.length + (g.locked ? ' 片 · 位置已锁定' : ' 片 · 轻点组合可锁定位置'),
      );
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
    if (action?.moving && action.g && !action.g.locked) {
      groups = JSON.parse(action.before);
      job.groups = groups;
      choice = suggestion = null;
    }
    setReceiving(null);
    pressed = null;
    touches.clear();
    action = pinch = null;
    if (ready && !disposed) {
      schedule();
      update();
    }
  }
  function move(p) {
    const now = performance.now();
    if (action.prev) {
      const delta = Math.hypot(p.x - action.prev.x, p.y - action.prev.y);
      if (delta > 0 || now - action.last > 90)
        action.speed = 0.55 * (action.speed || 0) + (0.45 * delta) / Math.max(8, now - action.last);
    }
    action.last = now;
    action.prev = p;
    const dx = p.x - action.start.x,
      dy = p.y - action.start.y;
    if (!action.moving && Math.hypot(dx, dy) < (action.touch ? 7 : 4)) return;
    const g = action.g;
    if (g?.locked) {
      if (!action.moving) {
        action.moving = true;
        choice = g;
        suggestion = null;
        schedule();
        update('这组已锁定，轻点后可解锁');
      }
      return;
    }
    if (!action.moving && g) {
      action.started = performance.now();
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
      if (action.lift) {
        action.finger = p;
        // Move the real grab point, so the outline, snap test and drop
        // all use the same coordinates. The canvas captures the finger
        // below its lower edge as well.
        const margin = Math.min(cam.z * 0.62, height * 0.18);
        action.p = { x: p.x, y: Math.max(margin, Math.min(height - margin, p.y - action.lift)) };
      }
      const pos = world(action.p);
      g.x = pos.x - action.offset.x;
      g.y = pos.y - action.offset.y;
    } else {
      cam.x = action.camera.x - dx / cam.z;
      cam.y = action.camera.y - dy / cam.z;
      // Small sideways drift should not hide the outer lanes while scrolling.
      if (largeMode() && !overview) {
        if (Math.abs(cam.z - playScale()) < 0.01) {
          if (width <= height && Math.abs(dx) < Math.abs(dy) * 0.35) cam.x = action.camera.x;
          if (width > height && Math.abs(dy) < Math.abs(dx) * 0.35) cam.y = action.camera.y;
        }
      }
    }
    schedule();
  }
  field.onpointerdown = (e) => {
    if (!ready || finished || pressed || e.button !== 0) return;
    e.preventDefault();
    field.setPointerCapture(e.pointerId);
    const p = point(e);
    touches.set(e.pointerId, p);
    if (touches.size === 1) {
      const touch = phone && e.pointerType === 'touch';
      const g = hit(p, touch),
        w = world(p);
      let offset = g && { x: w.x - g.x, y: w.y - g.y };
      if (g && touch) {
        // Anchor at the nearest piece centre, even for an off-centre grip.
        const distance = (i) =>
          Math.hypot(offset.x - (i % size) - 0.5, offset.y - Math.floor(i / size) - 0.5);
        const i = g.ids.reduce((a, b) => (distance(a) < distance(b) ? a : b));
        offset = { x: (i % size) + 0.5, y: Math.floor(i / size) + 0.5 };
      }
      action = {
        start: p,
        camera: { ...cam },
        g,
        offset,
        touch,
        lift: touch && g ? fingerLift(cam.z) : 0,
      };
    } else if (touches.size === 2) {
      if (action?.moving && action.g && !action.g.locked) {
        groups = JSON.parse(action.before);
        job.groups = groups;
        choice = suggestion = null;
      }
      setReceiving(null);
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
    } else if (action) {
      move(p);
      if (action.moving && action.g && !action.g.locked) {
        action.overBin = setReceiving(e);
      }
    }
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
    const a = action,
      radius = reach();
    action = null;
    if (a.moving && a.g?.locked) {
      update();
      schedule();
      return;
    }
    if (a.moving && a.g) {
      setReceiving(null);
      if (a.fromShelf) {
        const p = point(e);
        if (p.x < 0 || p.y < 0 || p.x > width || p.y > height || overBin(e) || overShelf(e)) {
          groups = JSON.parse(a.before);
          job.groups = groups;
          suggestion = flash = choice = null;
          update();
          schedule();
          return;
        }
        remember(a.before);
        bringBack(a.g);
        drop(a.g, radius);
        return;
      }
      if (overShelf(e)) {
        stash(a.g, a.before);
        return;
      }
      if (overBin(e)) {
        groups = JSON.parse(a.before);
        job.groups = groups;
        suggestion = flash = null;
        choice = groups.find((g) => g.ids.includes(a.g.ids[0]));
        schedule();
        update();
        openBoxes(choice);
        return;
      }
      remember(a.before);
      drop(a.g, radius);
    } else if (!a.moving) {
      if (!a.g) studio.reveal();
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
    refreshShelf();
    schedule();
    persist();
  };
  photo.src = images[id];
  return {
    photo,
    ready: () => ready,
    selected: () => choice,
    manage,
    setArea,
    toggleShelf,
    dispose,
    suggest,
    undo,
    fit,
    toggleView,
    zoom,
    tidy,
    busy: () => !!touches.size || !!pressed,
  };
}
