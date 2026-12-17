// Positions are offsets from the solved grid, in hundredths of a piece.
// Each step only stores groups that moved since the last successful join.
function packGroup(g) {
  return [Math.round(g.x * 100), Math.round(g.y * 100), ...g.ids];
}
function startFilm(j, groups) {
  j.film = { start: groups.map(packGroup), steps: [], partial: groups.length < j.n ** 2 };
}
function updateOffsets(offsets, moves) {
  for (const [x, y, ...ids] of moves) for (const i of ids) offsets[i] = [x, y];
}
function captureJoin(j, groups, joined) {
  const offsets = [];
  updateOffsets(offsets, j.film.start);
  for (const step of j.film.steps) updateOffsets(offsets, step);
  const changes = groups
    .filter((g) => g !== joined)
    .map(packGroup)
    .filter(([x, y, i]) => offsets[i][0] !== x || offsets[i][1] !== y);
  changes.push(packGroup(joined));
  j.film.steps.push(changes);
}
function layouts(j) {
  if (!j.free)
    return Array.from({ length: j.film.order.length + 1 }, (_, i) => j.film.order.slice(0, i));
  const offsets = [];
  return [j.film.start, ...j.film.steps].map((moves) => {
    updateOffsets(offsets, moves);
    return offsets.map(([x, y], i) => ({
      i,
      x: (i % j.n) + x / 100,
      y: Math.floor(i / j.n) + y / 100,
    }));
  });
}
// Render the cutouts once so a 100-piece film only blits small sprites per frame.
function makePainter(canvas, photo, j) {
  const ctx = canvas.getContext('2d'),
    size = j.n,
    u = 1000 / size;
  const atlas = document.createElement('canvas');
  const px = Math.ceil(1080 / size),
    cell = Math.ceil(px * 1.44),
    pad = (cell - px) / 2;
  atlas.width = atlas.height = cell * size;
  const brush = atlas.getContext('2d');
  const tiles = Array.from({ length: size ** 2 }, (_, i) => {
    const col = i % size,
      row = Math.floor(i / size),
      path = new Path2D(shape(i, j.h, j.v, size));
    const x = col * cell,
      y = row * cell;
    brush.save();
    brush.setTransform(px / u, 0, 0, px / u, x + pad - col * px, y + pad - row * px);
    brush.clip(path);
    brush.drawImage(photo, 0, 0, 1000, 1000);
    brush.lineWidth = 2.5;
    brush.strokeStyle = '#fff9';
    brush.stroke(path);
    brush.restore();
    return { x, y };
  });
  function tile(i, x, y, z, opacity = 1) {
    const t = tiles[i],
      p = (z * pad) / px;
    ctx.globalAlpha = opacity;
    ctx.drawImage(atlas, t.x, t.y, cell, cell, x - p, y - p, z + 2 * p, z + 2 * p);
    ctx.globalAlpha = 1;
  }
  function fit(items) {
    const xs = items.map((p) => p.x),
      ys = items.map((p) => p.y);
    const l = Math.min(...xs),
      r = Math.max(...xs) + 1,
      t = Math.min(...ys),
      b = Math.max(...ys) + 1;
    const z = Math.min(canvas.width / (r - l + 0.65), canvas.height / (b - t + 0.65));
    return items.map((p) => ({
      i: p.i,
      x: canvas.width / 2 + (p.x - (l + r) / 2) * z,
      y: canvas.height / 2 + (p.y - (t + b) / 2) * z,
      z,
    }));
  }
  function frame(a, b, t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const side = Math.min(canvas.width, canvas.height) * 0.93;
    const left = (canvas.width - side) / 2,
      top = (canvas.height - side) / 2;
    if (!j.free) {
      ctx.fillStyle = '#fff9ed';
      ctx.fillRect(left, top, side, side);
      ctx.globalAlpha = j.guide === false ? 0 : 0.23;
      ctx.drawImage(photo, left, top, side, side);
      ctx.globalAlpha = 1;
      const z = side / size;
      for (const i of b) {
        const fade = b !== a && i === b[b.length - 1] ? t : 1;
        tile(
          i,
          left + (i % size) * z,
          top + Math.floor(i / size) * z - (1 - fade) * z * 0.3,
          z,
          fade,
        );
      }
      return;
    }
    for (const [index, p] of a.entries()) {
      const q = b[index];
      tile(p.i, p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t);
    }
  }
  return { fit, frame };
}
let previewObserver;
function resumePreview(j) {
  const canvas = $('resumeArt'),
    photo = canvas.previousElementSibling;
  canvas.style.backgroundColor =
    { oak: '#d9b790', felt: '#768d76', walnut: '#846451', night: '#414958', linen: '#e0d7c8' }[
      j.finish
    ] || '#e4daca';
  function drawPreview() {
    if (!canvas.isConnected || !photo.naturalWidth) return;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
    const painter = makePainter(canvas, photo, j);
    let state = j.done;
    if (j.free) {
      const visible = j.groups.filter((g) =>
        j.zone
          ? inRegion(g, j.zone.index, j.n)
          : !j.stash?.[g.ids[0]] &&
            (!j.edges ||
              g.ids.some(
                (i) => i < j.n || i >= j.n * (j.n - 1) || i % j.n === 0 || i % j.n === j.n - 1,
              )),
      );
      const items = (visible.length ? visible : j.groups).flatMap((g) =>
        g.ids.map((i) => ({ i, x: g.x + (i % j.n), y: g.y + Math.floor(i / j.n) })),
      );
      state = painter.fit(items);
    }
    painter.frame(state, state, 1);
  }
  photo.onload = drawPreview;
  previewObserver = new ResizeObserver(drawPreview);
  previewObserver.observe(canvas);
}
function openFilm() {
  const j = data.collection[entryKey],
    photo = $('framed').querySelector('img');
  const seconds = Math.max(15, Math.min(30, Math.round(10 + j.n ** 2 * 0.2)));
  dialog(
    head(j.film.partial ? '从续拼处回放' : '拼图回放') +
      `<canvas width="1000" height="1000" id="filmCanvas" aria-label="${names[j.id]}的拼图回放"></canvas>
 <div class="film-controls"><button class="round" id="filmToggle"></button><input id="seekFilm" type="range" min="0" max="${seconds * 1000}" value="0" aria-label="回放进度"><small>${seconds} 秒</small></div>`,
  );
  modal.className = 'film';
  const canvas = $('filmCanvas'),
    seek = $('seekFilm'),
    toggle = $('filmToggle');
  let request = 0,
    position = 0,
    last = 0,
    playing = false;
  const duration = seconds * 1000;
  const start = () => {
    if (!canvas.isConnected || !modal.open) return;
    const painter = makePainter(canvas, photo, j);
    const states = layouts(j);
    if (j.free) {
      for (let i = 0; i < states.length; i++) states[i] = painter.fit(states[i]);
    }
    function paint() {
      const time = position / duration;
      const step = Math.min(1, time / 0.94) * (states.length - 1);
      const i = Math.min(Math.floor(step), states.length - 2);
      const f = step - i;
      painter.frame(
        states[i],
        states[i + 1],
        reducedMotion.matches ? Math.round(f) : f * f * (3 - 2 * f),
      );
      if (time >= 0.94) {
        const ctx = canvas.getContext('2d');
        ctx.globalAlpha = Math.min(1, (time - 0.94) * 40);
        const side = j.free ? (1000 * j.n) / (j.n + 0.65) : 930;
        ctx.drawImage(photo, (1000 - side) / 2, (1000 - side) / 2, side, side);
        ctx.globalAlpha = 1;
      }
      seek.value = position;
    }
    function tick(now) {
      if (!modal.open || !canvas.isConnected || !playing) return;
      position = Math.min(duration, position + Math.max(0, now - last));
      last = now;
      paint();
      if (position >= duration) change(false);
      else request = requestAnimationFrame(tick);
    }
    function change(play) {
      cancelAnimationFrame(request);
      playing = play;
      if (play) {
        if (position === duration) position = 0;
        last = performance.now();
        request = requestAnimationFrame(tick);
      }
      const ended = position === duration;
      toggle.innerHTML = ic(play ? 'pause' : ended ? 'restart' : 'movie');
      toggle.setAttribute('aria-label', play ? '暂停回放' : ended ? '重新播放' : '继续回放');
    }
    toggle.onclick = () => change(!playing);
    seek.oninput = () => {
      position = Number(seek.value);
      paint();
      change(false);
    };
    const pause = () => {
      if (document.hidden) change(false);
    };
    document.addEventListener('visibilitychange', pause);
    modal.addEventListener(
      'close',
      () => {
        cancelAnimationFrame(request);
        document.removeEventListener('visibilitychange', pause);
        if (canvas.isConnected) modal.replaceChildren();
      },
      { once: true },
    );
    paint();
    change(true);
  };
  if (photo.naturalWidth) start();
  else photo.addEventListener('load', start, { once: true });
}
