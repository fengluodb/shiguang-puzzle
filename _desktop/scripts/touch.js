// Runs inside mountDesk. Both pickup styles use the same move, drop and undo path.
function createTouchDesk() {
  const controller = new AbortController(),
    options = { capture: true, signal: controller.signal };
  const on = (el, k, fn) => el.addEventListener(k, fn, options);
  let carrying = false,
    pinchStart = null,
    filter = null,
    floating = [],
    hideWindows = false;
  const windows = () => app.querySelectorAll('#reference,#pinnedLens');
  function avoid(e) {
    app.classList.toggle('movingPieces', !!e);
    spaces.fade(e);
    if (!e) {
      for (const [el] of floating) el.classList.remove('passThrough');
      floating = [];
      return;
    }
    if (!floating.length)
      floating = Array.from(windows(), (el) => [el, el.getBoundingClientRect()]);
    for (const [el, r] of floating)
      el.classList.toggle(
        'passThrough',
        !el.classList.contains('stay') &&
          e.clientX >= r.left - 38 &&
          e.clientX <= r.right + 38 &&
          e.clientY >= r.top - 38 &&
          e.clientY <= r.bottom + 38,
      );
  }
  function reset() {
    steady.reset();
    carrying = false;
    pinchStart = null;
    avoid(null);
    field.classList.remove('carrying');
  }
  function pickup(a) {
    if (!data.calm.pickup || a.touch || a.moving || !a.g || a.g.locked || a.fromShelf) return false;
    carrying = true;
    field.classList.add('carrying');
    move(a.start, true);
    update('再次点击放下 · Esc 放回原位');
    return true;
  }
  on(window, 'pointerdown', (e) => {
    if (!carrying) return;
    if (e.button !== 0 || e.target !== field) {
      cancel();
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    touches.set(e.pointerId, point(e));
    field.onpointerup(e);
  });
  on(window, 'pointermove', (e) => {
    if (!carrying) return;
    if (e.buttons || modal.open) {
      cancel();
      return;
    }
    if (e.target === field) {
      move(point(e));
      avoid(e);
    } else if (action) {
      action.p = null;
      avoid(e);
    }
  });
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && (carrying || (filter && !modal.open))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (carrying) cancel();
      else setFilter(null);
      return;
    }
    if (
      e.code === 'KeyV' &&
      !modal.open &&
      !e.repeat &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !finished &&
      !e.target.closest('textarea,input,select')
    ) {
      if (!windows().length && !job.trays?.length && !spaces.current().map) return;
      hideWindows = !hideWindows;
      app.classList.toggle('noFloats', hideWindows);
      update(hideWindows ? '浮窗已隐藏 · 再按 V 恢复' : '已恢复浮窗');
    }
  });
  on(field, 'gesturestart', (e) => {
    e.preventDefault();
    if (ready && !finished && !action && !bench.busy()) pinchStart = { ...cam };
  });
  on(field, 'gesturechange', (e) => {
    e.preventDefault();
    if (!pinchStart || action || finished) return;
    const p = Number.isFinite(e.clientX) && e.clientX ? point(e) : { x: width / 2, y: height / 2 };
    zoomAround(p, pinchStart.z * Math.pow(e.scale, data.calm.zoomRate));
  });
  on(field, 'gestureend', (e) => {
    e.preventDefault();
    pinchStart = null;
    persist();
  });
  function wheel(e) {
    if (pinchStart) return;
    const track = data.calm.pan && !(e.ctrlKey || e.metaKey);
    if (track) {
      const scale = e.deltaMode ? 16 : 1;
      cam.x += (e.deltaX * scale) / cam.z;
      cam.y += (e.deltaY * scale) / cam.z / stretch;
      schedule();
    } else
      zoomAround(
        point(e),
        cam.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.0025) * data.calm.zoomRate),
      );
  }
  // Keep all obstacles still. Search concentric rings near the clicked piece.
  const cells = (g) => g.ids.map((i) => ({ x: g.x + (i % size), y: g.y + Math.floor(i / size) }));
  function spread() {
    if (!choice || finished || action || bench.busy()) return;
    const list = activeGroups(),
      center = cells(choice);
    const near = (a, b, d) => Math.abs(a.x - b.x) < d && Math.abs(a.y - b.y) < d;
    const loose = list.filter(
      (g) =>
        g !== choice &&
        !g.locked &&
        !g.bundle &&
        g.ids.length === 1 &&
        center.some((p) => near(p, cells(g)[0], 1.35)),
    );
    if (!loose.length) return update('附近没有重叠的散片');
    const fixed = list.filter((g) => !loose.includes(g)).flatMap(cells);
    remember(snapshot());
    bench.clear();
    const view = { x: cam.x - 0.5, y: cam.y - 0.5 },
      maxX = width / 2 / cam.z - 0.74,
      maxY = height / 2 / cam.z - 0.74;
    shifts = loose.map((g) => {
      const [start] = cells(g);
      let target, fallback;
      for (let ring = 1; ring < 30 && !target; ring++) {
        for (let k = 0; k < ring * 10; k++) {
          const theta = (k * Math.PI) / (ring * 5);
          const pt = {
            x: start.x + Math.cos(theta) * ring * 0.72,
            y: start.y + Math.sin(theta) * ring * 0.72,
          };
          if (fixed.some((v) => near(v, pt, 1.39))) continue;
          fallback ??= pt;
          if (Math.abs(pt.x - view.x) < maxX && Math.abs(pt.y - view.y) < maxY) {
            target = pt;
            break;
          }
        }
        if (ring > 6 && fallback) break;
      }
      target ??= fallback || start;
      fixed.push(target);
      const dx = target.x - start.x,
        dy = target.y - start.y;
      g.x += dx;
      g.y += dy;
      return { g, dx, dy };
    });
    shiftTime = performance.now();
    schedule();
    persist();
    update('已拨开 ' + loose.length + ' 片 · ⌘Z 撤回');
  }
  function lost() {
    const visible = activeGroups(),
      found = [],
      boxed = new Map();
    let outside = 0,
      covered = 0;
    for (const g of groups) {
      const k = inBox(g);
      if (k && !job.zone) {
        boxed.set(k, (boxed.get(k) || 0) + g.ids.length);
        continue;
      }
      if (!visible.includes(g)) continue;
      const pts = cells(g).map((p) => ({
        x: width / 2 + (p.x + 0.5 - cam.x) * cam.z,
        y: height / 2 + (p.y + 0.5 - cam.y) * cam.z,
      }));
      const inside = pts.filter((p) => p.x >= 0 && p.x < width && p.y >= 0 && p.y < height);
      if (!inside.length) {
        outside += g.ids.length;
        found.push(g);
      } else if (inside.every((p) => hit(p) !== g)) {
        covered += g.ids.length;
        found.push(g);
      }
    }
    return { outside, covered, boxed, found };
  }
  function locate(g) {
    if (!groups.includes(g) || !onTable(g)) return;
    choice = g;
    groups.splice(groups.indexOf(g), 1);
    groups.push(g);
    desk.inspect();
    update('已居中并移到最上层');
    schedule();
    persist();
  }
  function setFilter(ids) {
    filter = ids;
    $('filterStatus')?.remove();
    $('seekPieces').hidden = !!ids;
    if (ids) {
      $('seekPieces').insertAdjacentHTML(
        'afterend',
        '<button id="filterStatus" title="清除寻片筛选 (Esc)">' +
          ic('close') +
          '<span></span></button>',
      );
      $('filterStatus').onclick = () => setFilter(null);
      count();
    }
    schedule();
  }
  function count() {
    if (!filter || !$('filterStatus')) return;
    const num = activeGroups()
      .flatMap((g) => g.ids)
      .filter((i) => filter.has(i)).length;
    $('filterStatus').lastElementChild.textContent = num + ' 片匹配';
    $('filterStatus').setAttribute('aria-label', '清除筛选，' + num + ' 片匹配');
  }
  const bulb = $('tool-bulb');
  bulb.insertAdjacentHTML(
    'beforebegin',
    '<button id="seekPieces" title="按颜色、形状或区域寻片">' + ic('zoom') + '寻片</button>',
  );
  $('seekPieces').onclick = () => {
    if (ready && !finished && !action) finder.open(photo, lost(), locate, setFilter);
  };
  $('layouts').innerHTML = ic('down');
  $('layouts').setAttribute('aria-label', '排列方式与原图底板');
  $('tool-shuffle').after($('layouts'));
  return {
    avoid,
    reset,
    pickup,
    wheel,
    spread,
    count,
    busy: () => carrying,
    dim: (g) => filter && !g.ids.some((i) => filter.has(i)),
    dispose() {
      controller.abort();
      reset();
      app.classList.remove('noFloats');
    },
  };
}
