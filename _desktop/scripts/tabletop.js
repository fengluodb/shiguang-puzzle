// Included in mountDesk. Mat and navigator use the same world units as groups.
function createTabletop() {
  const ctrl = new AbortController();
  const on = (el, event, fn) =>
    el.addEventListener(event, fn, { signal: ctrl.signal, capture: true });
  const map = document.createElement('canvas');
  map.id = 'deskMap';
  map.width = 320;
  map.height = 188;
  map.hidden = true;
  map.title = '点击或拖动定位 · N 收起';
  $('table').append(map);
  let projection,
    nav,
    armed = false,
    moving,
    hoverAt,
    press,
    timer,
    overlay;
  function bounds() {
    const c = spaces.current();
    if (job.zone || (!c.pad && !job.underlay)) return null;
    return { x: c.x, y: c.y, w: size * (c.pad ? c.scale : 1), h: rows * (c.pad ? c.scale : 1) };
  }
  function floor() {
    if (app.classList.contains('pure')) return;
    const c = spaces.current(),
      pad = bounds();
    if (pad) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      if (c.pad) {
        const { w, h } = pad;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, 0.14);
        ctx.fillStyle = spaces.shades[c.shade][1];
        ctx.globalAlpha = 0.93;
        ctx.fill();
        ctx.strokeStyle = '#3b2e2455';
        ctx.lineWidth = 0.022;
        ctx.stroke();
        ctx.strokeStyle = '#fff8e1aa';
        ctx.lineWidth = 0.017;
        ctx.setLineDash([0.055, 0.05]);
        ctx.beginPath();
        ctx.roundRect(-w / 2 + 0.08, -h / 2 + 0.08, w - 0.16, h - 0.16, 0.1);
        ctx.stroke();
      }
      if (job.underlay) {
        ctx.globalAlpha = job.underlay;
        ctx.drawImage(photo, -size / 2, -rows / 2, size, rows);
      }
      ctx.restore();
    }
    map.hidden = !c.map || !!job.zone;
    if (map.hidden || app.classList.contains('pure')) return;
    const view = extent(),
      s = Math.min(280 / (width / view.z), 154 / (height / view.z)),
      k = map.getContext('2d');
    projection = { x: view.x, y: view.y, s };
    k.resetTransform();
    k.clearRect(0, 0, 320, 188);
    k.translate(160, 94);
    k.scale(s, s);
    k.translate(-view.x, -view.y);
    if (pad) {
      k.fillStyle = '#b7a68877';
      k.fillRect(pad.x - pad.w / 2, pad.y - pad.h / 2, pad.w, pad.h);
    }
    for (const g of activeGroups()) {
      k.fillStyle = g.ids.length > 1 ? '#286355' : '#aa7849';
      for (const i of g.ids) k.fillRect(g.x + (i % size), g.y + Math.floor(i / size), 0.92, 0.92);
    }
    k.strokeStyle = '#13473e';
    k.lineWidth = 3 / s;
    k.strokeRect(
      cam.x - width / 2 / cam.z,
      cam.y - height / 2 / cam.z,
      width / cam.z,
      height / cam.z,
    );
  }
  function center() {
    if (!ready || action || job.zone || app.classList.contains('pure') || !spaces.current().pad)
      return;
    const p = bounds();
    overview = false;
    previousView = null;
    cam = { x: p.x, y: p.y, z: Math.min(width / (p.w + 1), height / (p.h + 1)) };
    schedule();
    update();
    persist();
  }
  function navigate(e) {
    if (!nav) return;
    const rect = map.getBoundingClientRect();
    overview = false;
    previousView = null;
    cam.x = nav.x + (((e.clientX - rect.left) / rect.width - 0.5) * 320) / nav.s;
    cam.y = nav.y + (((e.clientY - rect.top) / rect.height - 0.5) * 188) / nav.s;
    schedule();
  }
  on(map, 'pointerdown', (e) => {
    if (!projection || action || finished) return;
    map.setPointerCapture(e.pointerId);
    nav = projection;
    navigate(e);
  });
  on(map, 'pointermove', navigate);
  on(map, 'lostpointercapture', () => {
    nav = null;
    update();
    persist();
  });
  function put(list, k, before = snapshot()) {
    if (finished || job.zone || !job.boxes?.[k - 1] || list.some((g) => g.locked)) return;
    remember(before);
    // Keep the original landing coordinates when the pointer ends over a floating tray.
    const previous = JSON.parse(before);
    for (const g of list) {
      const p = previous.find((p) => p.ids[0] === g.ids[0]);
      if (p) {
        g.x = p.x;
        g.y = p.y;
      }
      storeIn(g, k);
    }
    choice = suggestion = flash = null;
    update('已收进「' + job.boxes[k - 1] + '」');
    schedule();
    persist();
  }
  function pull(id, e) {
    const g = groups.find((g) => g.ids.includes(id));
    if (!g || !inBox(g) || action || finished || job.zone) return;
    if (!e) return take(g);
    const k = trays.at(e);
    if (k) return k === inBox(g) ? undefined : put([g], k);
    if (document.elementFromPoint(e.clientX, e.clientY) !== field) return;
    remember(snapshot());
    bringBack(g);
    const b = union(g).box,
      p = world(point(e));
    g.x = p.x - b.l - b.w / 2;
    g.y = p.y - b.t - b.h / 2;
    sound.position(point(e).x / width);
    drop(g, reach());
  }
  function empty(k) {
    const list = groups.filter((g) => inBox(g) === k);
    if (!list.length || job.zone) return;
    manage(() => {
      job.edges = false;
      for (const g of list) {
        storeIn(g, 0);
        findLanding(g, groups);
      }
    }, '整盘已铺回桌面');
  }
  function close() {
    overlay?.remove();
    overlay = null;
    clearTimeout(timer);
    press = null;
  }
  function fan(e, detail = false) {
    if (!ready || finished || modal.open || action || !e) return;
    close();
    const pt = point(e),
      w = world(pt),
      top = hit(pt) || choice;
    if (!top) return;
    const d = (g) =>
      Math.min(
        ...g.ids.map((i) =>
          Math.hypot(g.x + (i % size) + 0.5 - w.x, g.y + Math.floor(i / size) + 0.5 - w.y),
        ),
      );
    const list = [top];
    if (!detail) {
      // Test the actual contours under the pointer, then the centres of
      // neighbouring pieces. Compute this only when the fan is requested.
      ctx.resetTransform();
      const nearby = [];
      for (const g of activeGroups()) {
        if (g === top) continue;
        const distance = d(g);
        if (distance >= 2) continue;
        const covered = ctx.isPointInPath(union(g).border, w.x - g.x, w.y - g.y)
          ? 2
          : Number(
              g.ids.some((i) => {
                const x = g.x + (i % size) + 0.5,
                  y = g.y + Math.floor(i / size) + 0.5;
                if (Math.hypot(x - w.x, y - w.y) >= 2) return false;
                const owner = hit({
                  x: (x - cam.x) * cam.z + width / 2,
                  y: (y - cam.y) * cam.z + height / 2,
                });
                return owner && owner !== g;
              }),
            );
        nearby.push({ g, covered, distance });
      }
      nearby.sort((a, b) => b.covered - a.covered || a.distance - b.distance);
      list.push(...nearby.slice(0, 5).map((p) => p.g));
    }
    overlay = document.createElement('div');
    overlay.id = detail ? 'pieceInspect' : 'pieceFan';
    for (const g of list) {
      const b = document.createElement('button');
      b.dataset.pieceId = g.ids[0];
      b.append(thumbnail(g, photo, detail ? 448 : 156));
      b.title = '拿到最上面';
      b.onclick = () => {
        if (groups.includes(g) && onTable(g)) {
          groups.splice(groups.indexOf(g), 1);
          groups.push(g);
          choice = g;
          suggestion = null;
          schedule();
          update();
          persist();
        }
        close();
      };
      overlay.append(b);
    }
    app.append(overlay);
    const { offsetWidth: a, offsetHeight: b } = overlay;
    overlay.style.left = Math.max(8, Math.min(innerWidth - a - 8, e.clientX - a / 2)) + 'px';
    overlay.style.top =
      (e.clientY > b + 28 ? e.clientY - b - 18 : Math.min(innerHeight - b - 8, e.clientY + 18)) +
      'px';
  }
  function arm(value = true) {
    armed = value;
    field.classList.toggle('movingMat', armed);
    if (value) toast('拖动桌面调整拼图垫 · Esc 取消');
  }
  on(window, 'pointerdown', (e) => {
    if (steady.reading()) return;
    if (overlay && !overlay.contains(e.target)) close();
    if (
      e.target !== field ||
      e.button ||
      !ready ||
      finished ||
      action ||
      modal.open ||
      e.shiftKey ||
      e.altKey ||
      bench.busy()
    )
      return;
    const c = spaces.current(),
      at = point(e);
    if (armed && c.pad && !c.lock && !job.zone && !app.classList.contains('pure')) {
      e.stopImmediatePropagation();
      field.setPointerCapture(e.pointerId);
      moving = { pt: world(at), x: c.x, y: c.y, id: e.pointerId };
      return;
    }
    const g = hit(at);
    if (!g) {
      if (spaces.pet(e)) e.stopImmediatePropagation();
      return;
    }
    hoverAt = press = e;
    timer = setTimeout(() => {
      if (!press || !action || action.moving || bench.busy() || touches.size > 1) return;
      cancel();
      fan(e);
    }, 530);
  });
  on(window, 'pointermove', (e) => {
    if (e.target === field) hoverAt = e;
    if (press && Math.hypot(press.clientX - e.clientX, press.clientY - e.clientY) > 5) {
      clearTimeout(timer);
      press = null;
    }
    if (moving && moving.id === e.pointerId) {
      e.stopImmediatePropagation();
      const p = world(point(e)),
        c = spaces.current();
      c.x = moving.x + p.x - moving.pt.x;
      c.y = moving.y + p.y - moving.pt.y;
      schedule();
    }
  });
  function end(e) {
    clearTimeout(timer);
    press = null;
    if (!moving) return;
    e?.stopImmediatePropagation();
    if (e?.type !== 'pointerup') Object.assign(spaces.current(), { x: moving.x, y: moving.y });
    moving = null;
    arm(false);
    schedule();
    persist();
  }
  on(window, 'pointerup', end);
  on(window, 'pointercancel', end);
  on(window, 'blur', (e) => {
    if (e.target !== window) return;
    end();
    close();
  });
  on(window, 'keydown', (e) => {
    if (
      modal.open ||
      finished ||
      e.repeat ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target.closest('input,textarea,select')
    )
      return;
    if (e.key === 'Escape' && (armed || overlay)) {
      e.stopImmediatePropagation();
      end();
      arm(false);
      close();
      return;
    }
    if (action || bench.busy() || steady.reading()) return;
    if (e.code === 'KeyG') center();
    if (e.code === 'KeyN') {
      const c = spaces.current();
      c.map = !c.map;
      schedule();
      save();
    }
    if (e.code === 'KeyI' || e.code === 'KeyR') fan(hoverAt, e.code === 'KeyI');
  });
  on(window, 'keyup', (e) => {
    if (e.code === 'KeyI' && overlay?.id === 'pieceInspect') close();
  });
  return {
    bounds,
    floor,
    put,
    pull,
    empty,
    arm,
    center,
    dispose() {
      close();
      ctrl.abort();
      map.remove();
    },
  };
}
