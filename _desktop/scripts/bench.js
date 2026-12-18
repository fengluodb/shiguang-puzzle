// Staged inside mountDesk so hit testing, history, camera and cache stay shared.
function createBench() {
  const selected = new Set();
  let stroke,
    hovered,
    armed = false,
    preview,
    focusPiece,
    fadeTimer;
  const ctrl = new AbortController();
  const on = (el, type, fn) =>
    el.addEventListener(type, fn, { capture: true, signal: ctrl.signal });
  const visible = () => activeGroups().filter((g) => !g.locked);
  const table = $('table');
  table.insertAdjacentHTML(
    'beforeend',
    `<div id="marquee" hidden></div>
    <div id="batchBar" hidden><b></b><button id="bindGroup">临时编组</button><button id="batchStash">收进托盘</button><button id="batchBox">分类…</button><button id="clearBatch" aria-label="取消选择">${ic('close')}</button></div>`,
  );
  $('tool-box').insertAdjacentHTML(
    'beforebegin',
    `<button id="markTool" title="按住 Shift 框选或逐个点选">${ic('focus')}框选</button>`,
  );
  $('tool-shuffle').insertAdjacentHTML(
    'afterend',
    `<button id="layouts" title="选择散片整理方式与底图">${ic('down')}排列</button>`,
  );
  const bar = $('batchBar'),
    rect = $('marquee');
  function refresh() {
    for (const g of selected)
      if (!groups.includes(g) || !onTable(g) || g.locked) selected.delete(g);
    bar.hidden = !selected.size;
    const list = [...selected];
    if (list.length) {
      const points = list.flatMap((g) =>
        g.ids.map((i) => (g.y + Math.floor(i / size) + 0.5 - cam.y) * cam.z),
      );
      bar.classList.toggle(
        'lower',
        Math.min(...points) < -height / 2 + 68 && Math.max(...points) < height / 2 - 68,
      );
    }
    bar.querySelector('b').textContent = list.reduce((s, g) => s + g.ids.length, 0) + ' 片';
    $('bindGroup').textContent = list.some((g) => g.bundle) ? '取消编组' : '临时编组';
    $('bindGroup').disabled = list.length < 2 && !list[0]?.bundle;
    $('batchStash').hidden = $('batchBox').hidden = !!job.zone;
    $('markTool').classList.toggle('selected', armed);
    $('markTool').setAttribute('aria-pressed', armed);
    field.classList.toggle('marking', armed);
    schedule();
  }
  function clear() {
    selected.clear();
    armed = false;
    refresh();
  }
  function expand(g) {
    return g.bundle ? visible().filter((x) => x.bundle === g.bundle) : [g];
  }
  function select(list) {
    selected.clear();
    for (const g of list) for (const other of expand(g)) selected.add(other);
    choice = suggestion = null;
    update();
    refresh();
  }
  function bundle() {
    const ids = new Set([...selected].map((g) => g.bundle).filter(Boolean));
    remember(snapshot());
    if (ids.size) {
      for (const g of groups) if (ids.has(g.bundle)) delete g.bundle;
    } else {
      const tag = crypto.getRandomValues(new Uint32Array(4)).join('-');
      for (const g of selected) g.bundle = tag;
    }
    clear();
    update(ids.size ? '已取消临时编组' : '已编组 · 拖动任意一片一起移动，点选后可取消编组');
    persist();
  }
  function putAway(box) {
    if (!selected.size || job.zone) return;
    const list = [...selected];
    clear();
    if (!box) return openBoxes(list);
    manage(() => {
      job.boxes ??= ['暂存'];
      for (const g of list) storeIn(g, box);
    }, '已将所选碎片放入托盘');
  }
  $('bindGroup').onclick = bundle;
  $('batchStash').onclick = () => putAway(1);
  $('batchBox').onclick = () => putAway(0);
  $('clearBatch').onclick = clear;
  $('markTool').onclick = () => {
    if (armed) clear();
    else {
      armed = true;
      refresh();
      update('拖出方框选择碎片 · Shift 点击可增减选择');
    }
  };
  $('layouts').onclick = () => workspace.layouts();
  $('tool-shuffle').onclick = async () => {
    if (!ready || disposed) return;
    if (job.arrangement === 'color') {
      try {
        await workspace.prepareColor(photo);
      } catch {
        if (!disposed) toast('暂时无法取色，请选择其他排列');
        return;
      }
    }
    if (!disposed) tidy();
  };
  $('tool-shuffle').oncontextmenu = (e) => {
    e.preventDefault();
    workspace.layouts();
  };
  function start(e) {
    if (!ready || finished || e.button !== 0 || pressed || touches.size || stroke || action) return;
    const p = point(e),
      g = hit(p);
    if (!armed && !e.shiftKey && !selected.has(g) && !g?.bundle) {
      if (selected.size) clear();
      return;
    }
    if (g?.locked && !armed && !e.shiftKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    field.setPointerCapture(e.pointerId);
    const box = armed || e.shiftKey;
    if (!box && !selected.has(g)) select([g]);
    stroke = {
      id: e.pointerId,
      p,
      g,
      box,
      prior: new Set(selected),
      add: e.shiftKey,
      cam: { ...cam },
    };
    hovered = null;
  }
  function moveSelection(e) {
    if (stroke?.id !== e.pointerId) return;
    e.stopImmediatePropagation();
    const { p, box } = stroke,
      q = point(e),
      x = q.x - p.x,
      y = q.y - p.y;
    if (!stroke.moved && Math.hypot(x, y) < 4) return;
    if (!stroke.moved && !box) sound.paper('lift');
    stroke.moved = true;
    if (box) {
      rect.hidden = false;
      Object.assign(rect.style, {
        left: Math.min(p.x, q.x) + 'px',
        top: Math.min(p.y, q.y) * stretch + 'px',
        width: Math.abs(x) + 'px',
        height: Math.abs(y) * stretch + 'px',
      });
      const a = world(p),
        b = world(q);
      selected.clear();
      if (stroke.add) for (const g of stroke.prior) selected.add(g);
      for (const g of visible()) {
        if (
          g.ids.some((i) => {
            const cx = g.x + (i % size) + 0.5,
              cy = g.y + Math.floor(i / size) + 0.5;
            return (cx - a.x) * (cx - b.x) <= 0 && (cy - a.y) * (cy - b.y) <= 0;
          })
        )
          for (const item of expand(g)) selected.add(item);
      }
    } else {
      preview = { x: x / cam.z, y: y / cam.z };
      touchDesk.avoid(e);
      setReceiving(e);
      sound.paper('slide', selected.size);
    }
    schedule();
  }
  function cancelBatch() {
    if (!stroke) return;
    selected.clear();
    for (const g of stroke.prior) selected.add(g);
    stroke = preview = null;
    rect.hidden = true;
    touchDesk.avoid(null);
    setReceiving(null);
    refresh();
  }
  function end(e) {
    if (stroke?.id !== e.pointerId) return;
    moveSelection(e);
    const { box, g, moved } = stroke;
    stroke = null;
    rect.hidden = true;
    armed = false;
    if (box) {
      if (!moved && g && !g.locked) {
        const remove = selected.has(g);
        for (const item of expand(g)) remove ? selected.delete(item) : selected.add(item);
      }
      choice = suggestion = null;
      update();
    } else if (preview) {
      const delta = preview;
      preview = null;
      touchDesk.avoid(null);
      setReceiving(null);
      const k = trays.at(e);
      if (k) {
        tableTop.put([...selected], k);
        clear();
        return;
      }
      if (overShelf(e) || overBin(e)) return putAway(overShelf(e) ? 1 : 0);
      remember(snapshot());
      for (const item of selected) {
        item.x += delta.x;
        item.y += delta.y;
      }
      sound.paper('place', selected.size);
      update('已一起移动 · 保留各自的拼合关系');
      persist();
    }
    refresh();
  }
  on(field, 'pointerdown', start);
  on(field, 'pointermove', moveSelection);
  on(field, 'pointerup', end);
  for (const type of ['pointercancel', 'lostpointercapture']) on(field, type, cancelBatch);
  on(window, 'blur', cancelBatch);
  on(window, 'keydown', (e) => {
    if (modal.open || e.key !== 'Escape' || (!stroke && !selected.size && !armed)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    cancelBatch();
    clear();
  });
  on(field, 'pointerleave', () => hover(null));
  function hover(g) {
    if (app.classList.contains('pure')) {
      hovered = null;
      return;
    }
    if (hovered === g) return;
    hovered = g;
    schedule();
  }
  function outline(g, border) {
    if (app.classList.contains('pure') && !selected.has(g)) return;
    if (selected.has(g)) ring(border, '#6fcfa3', 3);
    else if (g === hovered && !action && !stroke) ring(border, '#fff9daf0', 2);
    else if (g.bundle) ring(border, '#a8dbc7', 1.35);
    if (focusPiece != null && g.ids.includes(focusPiece)) ring(border, '#fff1a1', 3);
  }
  function spotlight() {
    if (
      calm.fresh ||
      !data.calm.resumeGlow ||
      job.lastJoin == null ||
      !calm.motion() ||
      data.calm.hush
    )
      return;
    focusPiece = job.lastJoin;
    fadeTimer = setTimeout(() => {
      focusPiece = null;
      schedule();
    }, 2300);
  }
  function floor() {
    tableTop.floor();
  }
  return {
    clear,
    refresh,
    hover,
    outline,
    spotlight,
    floor,
    offset: (g) => (preview && selected.has(g) ? preview : null),
    busy: () => !!stroke,
    has: (g) => selected.has(g),
    dispose() {
      ctrl.abort();
      clearTimeout(fadeTimer);
    },
  };
}
