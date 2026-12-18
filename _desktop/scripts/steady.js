// Inside mountDesk. The camera is stored in world coordinates, with scale
// measured in CSS pixels per cell. A held Q never changes the saved camera.
function createSteady() {
  const events = new AbortController();
  const on = (el, type, fn) =>
    el.addEventListener(type, fn, { capture: true, signal: events.signal });
  let peek = null,
    cursor,
    wake,
    settle;
  function resize() {
    if (disposed || !field.clientWidth || !field.clientHeight) return;
    restore();
    if (action || touches.size || pressed) cancel();
    width = field.clientWidth;
    height = field.clientHeight / stretch;
    dpr = Math.min(devicePixelRatio || 1, 2, 2600 / Math.max(width, height));
    const w = Math.round(width * dpr),
      h = Math.round(height * dpr);
    if (field.width !== w) field.width = w;
    if (field.height !== h) field.height = h;
    if (!job.groups) {
      spread(groups, size, width / height, false);
      const pad = tableTop.bounds();
      if (pad) arrangeLoose(groups, size, width / height, 'ring', undefined, pad);
      job.groups = groups;
    }
    if (!job.film) startFilm(job, groups);
    const all = extent();
    base = all.z;
    if (!ready) {
      const v = job.view;
      cam = v ? { x: v.x, y: v.y, z: v.z || base * (v.zoom || 1) } : all;
    }
    update();
    // A resize clears the backing store after normal frame callbacks.
    // Redraw inside ResizeObserver so the compositor never sees a blank desk.
    if (ready) {
      cancelAnimationFrame(frame);
      paint(performance.now());
    } else schedule();
  }
  function restore() {
    if (!peek) return;
    cam = peek;
    peek = null;
    field.classList.remove('readingDesk');
    schedule();
  }
  on(field, 'pointermove', (e) => {
    cursor = point(e);
  });
  on(field, 'pointerleave', () => {
    cursor = null;
  });
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape' && !modal.open && (peek || action || pressed || pinch)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (peek) restore();
      else {
        cancel();
        persist();
      }
      return;
    }
    if (
      e.code !== 'KeyQ' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.shiftKey ||
      e.repeat ||
      e.isComposing ||
      e.target.closest('input,textarea,select,[contenteditable]') ||
      modal.open ||
      !ready ||
      finished ||
      desk?.busy() ||
      $('pieceMenu')
    )
      return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const at = cursor || { x: width / 2, y: height / 2 };
    peek = cam;
    const focus = world(at),
      z = cam.z * 1.95;
    cam = { x: focus.x - (at.x - width / 2) / z, y: focus.y - (at.y - height / 2) / z, z };
    field.classList.add('readingDesk');
    schedule();
  });
  on(window, 'keyup', (e) => {
    if (e.code === 'KeyQ') restore();
  });
  on(window, 'pointerdown', (e) => {
    if (!peek) return;
    restore();
    // Don't pick up another fragment underneath a temporary close-up.
    if (e.target === field) e.stopImmediatePropagation();
  });
  on(window, 'wheel', restore);
  on(window, 'blur', (e) => {
    if (e.target === window) restore();
  });
  on(document, 'visibilitychange', restore);
  function reset() {
    clearTimeout(wake);
    clearTimeout(settle);
    app.classList.remove('movingPieces');
  }
  function sample(p, now) {
    const a = action;
    if (!a.g || a.g.locked) return;
    if (!a.moving && Math.hypot(p.x - a.start.x, p.y - a.start.y) < 5) return;
    const prev = a.prev || a.start;
    const x = p.x - prev.x,
      y = p.y - prev.y,
      d = Math.hypot(x, y);
    if (d > 0.25) {
      const dt = Math.max(6, now - (a.last ?? now - 16));
      a.speed = 0.38 * (a.speed || 0) + (0.62 * d) / dt;
      a.dx = x / d;
      a.dy = y / d;
      a.last = now;
      clearTimeout(settle);
      if (a.speed > 0.14)
        settle = setTimeout(() => {
          if (action === a) {
            a.speed = 0;
            schedule();
          }
        }, 100);
    }
    a.prev = p;
    sound.position(p.x / width);
  }
  function radius() {
    const v = action?.speed || 0;
    const rush = Math.min(1, Math.max(0, (v - 0.32) / 1.15));
    return Math.min(0.48, snapRadius(cam.z, v) * (1.04 - 0.38 * rush)) * data.mac.snap;
  }
  function candidate(g, r) {
    // Membership cannot change during a captured drag. Only the held group
    // moves, so reuse the adjacency list until this gesture ends.
    const pairs = (action.neighbours ??= connections(activeGroups(), g, size));
    let first;
    for (const p of pairs) {
      p.d = Math.hypot(p.g.x - g.x, p.g.y - g.y);
      if (!first || p.d < first.d) first = p;
    }
    if (!first || first.d > r || first.d < 0.025 || (!action?.dx && !action?.dy)) return first;
    // Direction breaks only close ties. A more distant or out-of-range
    // neighbour must never win just because the pointer moved towards it.
    let best = first,
      cost = Infinity;
    const bias = Math.min(0.058, 4 / cam.z);
    for (const p of pairs) {
      if (p.d > r || p.d > first.d + bias) continue;
      const alignment = ((p.g.x - g.x) * action.dx + (p.g.y - g.y) * action.dy) / p.d;
      const score = p.d - bias * 0.5 * alignment;
      if (score < cost) {
        best = p;
        cost = score;
      }
    }
    return best;
  }
  function slide(now, held) {
    const a = action;
    if (!held || !a.p || a.overBin || a.onTray) {
      if (a) a.edge = null;
      return;
    }
    const velocity = (v, max) =>
      v < 22 ? -Math.min(1, (22 - v) / 22) : v > max - 22 ? Math.min(1, (v - max + 22) / 22) : 0;
    const vx = velocity(a.p.x, width),
      vy = velocity(a.p.y, height);
    if (!vx && !vy) {
      a.edge = null;
      clearTimeout(wake);
      return;
    }
    const dir = Math.sign(vx) + 3 * Math.sign(vy);
    if (a.edge?.dir !== dir) {
      a.edge = { dir, start: now + 190 };
      clearTimeout(wake);
      wake = setTimeout(() => {
        if (action === a) schedule();
      }, 197);
      return;
    }
    const elapsed = now - a.edge.start;
    if (elapsed < 0) {
      if (elapsed > -18) schedule();
      return;
    }
    const dt = Math.min(32, now - (a.edge.last ?? now - 16));
    a.edge.last = now;
    const speed = (0.245 * dt * Math.min(1, elapsed / 210)) / cam.z;
    const dx = speed * vx * Math.abs(vx),
      dy = speed * vy * Math.abs(vy);
    cam.x += dx;
    cam.y += dy;
    held.x += dx;
    held.y += dy;
    schedule();
  }
  return {
    resize,
    reset,
    restore,
    sample,
    radius,
    candidate,
    slide,
    view: () => peek || cam,
    reading: () => !!peek,
    dispose() {
      reset();
      events.abort();
    },
  };
}
