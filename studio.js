// In-game tools shared by the free desk and the guided board.
const textures = [
  ['paper', '奶油纸张'],
  ['oak', '浅色原木'],
  ['felt', '森林毛毡'],
  ['linen', '亚麻桌布'],
  ['night', '深夜书房'],
  ['walnut', '黑胡桃木'],
];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let studio = null;

function openTextures() {
  dialog(
    head('桌面材质') +
      '<div class="textures">' +
      textures
        .map(
          ([key, label]) =>
            '<button data-finish="' +
            key +
            '" aria-pressed="' +
            ((data.finish || 'paper') === key) +
            '"><span class="swatch">' +
            ic('check') +
            '</span>' +
            label +
            '</button>',
        )
        .join('') +
      '</div>',
  );
  modal.querySelectorAll('[data-finish]').forEach(
    (b) =>
      (b.onclick = () => {
        app.dataset.finish = data.finish = b.dataset.finish;
        save();
        modal.close();
      }),
  );
}

function mountStudio() {
  const ctrl = new AbortController(),
    opts = { signal: ctrl.signal };
  const header = app.querySelector('.top');
  const palette = document.createElement('div');
  palette.className = 'extras';
  palette.innerHTML =
    round('waves', 'openQuiet()', '声音与氛围') +
    round('texture', 'openTextures()', '桌面材质') +
    round('expand', 'studio.immerse()', '沉浸模式');
  header.firstElementChild.after(palette);
  app.dataset.finish = data.finish || 'paper';
  app.insertAdjacentHTML(
    'beforeend',
    '<div class="wake">' + round('etc', 'studio.reveal()', '显示工具') + '</div>',
  );
  const wake = app.querySelector('.wake');
  const toggle = palette.lastElementChild;
  toggle.classList.add('immersion-toggle');
  toggle.title = '沉浸模式 (F)';
  // Keep the original hit target when the header disappears. Fullscreen can
  // resize the viewport, so CSS constrains this position to the safe area.
  function setImmersed(active) {
    if (active === app.classList.contains('immersed')) return;
    const focused = document.activeElement === toggle;
    if (active) {
      const rect = toggle.getBoundingClientRect();
      wake.style.setProperty('--exit-x', rect.left + rect.width / 2 + 'px');
      wake.style.setProperty('--exit-y', rect.top + 'px');
      wake.prepend(toggle);
    } else {
      palette.append(toggle);
    }
    toggle.innerHTML = active ? ic('shrink') + '<span>退出</span>' : ic('expand');
    toggle.setAttribute('aria-label', active ? '退出沉浸' : '沉浸模式');
    toggle.title = active ? '退出沉浸 (F / Esc)' : '沉浸模式 (F)';
    app.classList.toggle('immersed', active);
    if (active) startIdle();
    if (focused) toggle.focus({ preventScroll: true });
    if (!ctrl.signal.aborted) ref?.clamp();
  }
  const tools = app.querySelector('.tools');
  let timer,
    native = false,
    ref;
  let idle;
  function startIdle() {
    clearTimeout(idle);
    app.classList.remove('resting');
    idle = setTimeout(() => {
      if (!modal.open && !app.querySelector('.wake :focus-visible')) app.classList.add('resting');
    }, 4200);
  }
  function reveal() {
    if (!app.classList.contains('immersed')) return;
    startIdle();
    clearTimeout(timer);
    app.classList.add('show-tools');
    timer = setTimeout(() => app.classList.remove('show-tools'), 3500);
  }
  function leave() {
    clearTimeout(timer);
    clearTimeout(idle);
    app.classList.remove('show-tools', 'resting');
    setImmersed(false);
    if (native && document.fullscreenElement === document.documentElement)
      document.exitFullscreen().catch(() => {});
    native = false;
  }
  async function immerse() {
    if (app.classList.contains('immersed')) return leave();
    modal.close();
    setImmersed(true);
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        native = true;
        if (ctrl.signal.aborted || !app.classList.contains('immersed')) leave();
      } catch {
        /* The borderless in-page desk is available on mobile Safari too. */
      }
    }
  }
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (!document.fullscreenElement && native) leave();
    },
    opts,
  );
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!app.classList.contains('immersed') || e.pointerType !== 'mouse' || e.buttons) return;
      if (innerHeight - e.clientY < 55 || tools.contains(e.target)) reveal();
      else if (app.classList.contains('resting')) startIdle();
    },
    opts,
  );
  app.addEventListener(
    'pointerdown',
    (e) => {
      if (!app.classList.contains('immersed')) return;
      startIdle();
      if (e.target.closest('.play') && !e.target.closest('#mat,.tray,.tools')) reveal();
    },
    opts,
  );
  wake.addEventListener('focusin', startIdle, opts);
  modal.addEventListener(
    'close',
    () => {
      if (app.classList.contains('immersed')) startIdle();
    },
    opts,
  );
  tools.addEventListener('pointerdown', reveal, opts);
  tools.addEventListener('focusin', reveal, opts);
  function reference() {
    if (!ref) ref = createReference();
    else ref.toggle();
  }
  window.addEventListener('resize', () => ref?.clamp(), opts);
  function dispose() {
    ctrl.abort();
    leave();
    ref?.remove();
    delete app.dataset.finish;
  }
  return { dispose, immerse, leave, reveal, reference };
}

function createReference() {
  const panel = document.createElement('aside');
  panel.id = 'reference';
  panel.setAttribute('aria-label', '原图参考');
  const tool = (icon, title, action) =>
    '<button type="button" data-ref="' +
    action +
    '" aria-label="' +
    title +
    '" title="' +
    title +
    '">' +
    ic(icon) +
    '</button>';
  panel.innerHTML =
    '<div class="ref-head"><div class="handle">' +
    ic('grip') +
    '原图</div>' +
    tool('image', '查看完整原图', 'full') +
    tool('minus', '收起原图', 'fold') +
    '</div>' +
    '<div class="ref-crop">' +
    img(id) +
    '</div><div class="ref-controls">' +
    tool('minus', '缩小原图', 'out') +
    tool('plus', '放大原图', 'in') +
    tool('opacity', '切换透明度', 'fade') +
    tool('resize', '拖动调整大小', 'resize') +
    '</div>';
  app.append(panel);
  const crop = panel.querySelector('.ref-crop'),
    image = crop.firstChild;
  const control = (name) => panel.querySelector('[data-ref="' + name + '"]');
  let z = 1,
    dx = 0,
    dy = 0,
    opacity = 1,
    active = null,
    gesture = null;
  const points = new Map();
  const bound = (v, min, max) => Math.max(min, Math.min(max, v));
  const compact = () => Math.min(innerWidth, innerHeight) < 600;
  function reposition(x, y, w) {
    const top = Math.max(
      6,
      app.querySelector('.top').getBoundingClientRect().bottom + 4,
      app.querySelector('.wake').getBoundingClientRect().bottom + 4,
    );
    const bottom = app.classList.contains('immersed')
      ? innerHeight - 8
      : app.querySelector('.tools').getBoundingClientRect().top - 4;
    const limit = Math.min(innerWidth - 16, Math.max(156, bottom - top - 64), 560);
    panel.style.width = bound(w, 156, limit) + 'px';
    const rect = panel.getBoundingClientRect();
    panel.style.left = bound(x, 6, innerWidth - rect.width - 6) + 'px';
    panel.style.top = bound(y, top, bottom - rect.height) + 'px';
  }
  function transform() {
    const max = (crop.clientWidth * (z - 1)) / 2;
    dx = bound(dx, -max, max);
    dy = bound(dy, -max, max);
    image.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + z + ')';
    control('out').disabled = z <= 1;
    control('in').disabled = z >= 5;
    crop.style.cursor = z === 1 ? 'move' : 'grab';
  }
  function clamp() {
    if (panel.hidden) return;
    const r = panel.getBoundingClientRect();
    reposition(r.left, r.top, parseFloat(panel.style.width));
    transform();
  }
  function toggle() {
    const folded = panel.classList.toggle('folded');
    control('fold').innerHTML = ic(folded ? 'plus' : 'minus');
    control('fold').setAttribute('aria-label', folded ? '展开原图' : '收起原图');
    control('fold').title = control('fold').getAttribute('aria-label');
    $('tool-eye').classList.toggle('selected', !folded);
    clamp();
  }
  function zoomAt(value, x = 0, y = 0) {
    const next = bound(value, 1, 5);
    dx = x - ((x - dx) * next) / z;
    dy = y - ((y - dy) * next) / z;
    z = next;
    transform();
  }
  control('fold').onclick = toggle;
  control('full').onclick = preview;
  control('in').onclick = () => zoomAt(z * 1.5);
  control('out').onclick = () => zoomAt(z / 1.5);
  control('fade').onclick = () => {
    opacity = opacity === 1 ? 0.72 : opacity === 0.72 ? 0.44 : 1;
    panel.style.setProperty('--alpha', opacity);
    control('fade').classList.toggle('selected', opacity !== 1);
  };
  crop.onwheel = (e) => {
    e.preventDefault();
    const r = crop.getBoundingClientRect();
    zoomAt(
      z * Math.exp(-e.deltaY * 0.002),
      e.clientX - r.left - r.width / 2,
      e.clientY - r.top - r.height / 2,
    );
  };
  crop.ondblclick = () => zoomAt(z === 1 ? 2 : 1);
  function pinch() {
    const [a, b] = points.values(),
      r = crop.getBoundingClientRect();
    return {
      dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      x: (a.x + b.x) / 2 - r.left - r.width / 2,
      y: (a.y + b.y) / 2 - r.top - r.height / 2,
    };
  }
  panel.onpointerdown = (e) => {
    if (e.button !== 0 || e.target.closest('button:not([data-ref="resize"])')) return;
    const rect = panel.getBoundingClientRect();
    panel.setPointerCapture(e.pointerId);
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size === 2) {
      gesture = { ...pinch(), z, dx, dy };
      active = null;
      return;
    }
    if (points.size > 2) return;
    const mode = control('resize').contains(e.target)
      ? 'resize'
      : crop.contains(e.target) && z > 1
        ? 'pan'
        : 'move';
    active = { mode, rect, x: e.clientX, y: e.clientY, dx, dy };
  };
  panel.onpointermove = (e) => {
    if (!points.has(e.pointerId)) return;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture && points.size === 2) {
      const now = pinch();
      z = bound((gesture.z * now.dist) / gesture.dist, 1, 5);
      dx = now.x - ((gesture.x - gesture.dx) * z) / gesture.z;
      dy = now.y - ((gesture.y - gesture.dy) * z) / gesture.z;
      transform();
      return;
    }
    if (!active) return;
    const x = e.clientX - active.x,
      y = e.clientY - active.y,
      r = active.rect;
    if (active.mode === 'pan') {
      dx = active.dx + x;
      dy = active.dy + y;
      transform();
    }
    if (active.mode === 'move') reposition(r.left + x, r.top + y, parseFloat(panel.style.width));
    if (active.mode === 'resize') {
      reposition(r.left, r.top, r.width + (Math.abs(x) > Math.abs(y) ? x : y));
      transform();
    }
  };
  panel.onpointerup =
    panel.onpointercancel =
    panel.onlostpointercapture =
      (e) => {
        points.delete(e.pointerId);
        if (points.size < 2) gesture = null;
        active = null;
      };
  reposition(
    compact() ? 12 : 34,
    app.classList.contains('immersed') ? 18 : $('table')?.getBoundingClientRect().top + 10 || 90,
    compact() ? 158 : Math.min(256, innerWidth * 0.24),
  );
  transform();
  $('tool-eye').classList.add('selected');
  return {
    toggle() {
      if (panel.classList.contains('folded')) return toggle();
      panel.hidden = !panel.hidden;
      $('tool-eye').classList.toggle('selected', !panel.hidden);
      if (!panel.hidden) clamp();
    },
    clamp,
    remove: () => panel.remove(),
  };
}

function overBin(e) {
  const box = $('tool-box').getBoundingClientRect();
  return (
    (!app.classList.contains('immersed') || app.classList.contains('show-tools')) &&
    e.clientX >= box.left &&
    e.clientX <= box.right &&
    e.clientY >= box.top &&
    e.clientY <= box.bottom
  );
}
function carrying(e) {
  app.classList.toggle('carrying', !!e);
  const receiving = !!e && overBin(e);
  $('tool-box')?.classList.toggle('receiving', receiving);
  return receiving;
}
// An assembly is always assigned to a box as a whole.
function inBox(g) {
  return job.stash?.[g.ids[0]] || 0;
}
function onTable(g) {
  return !inBox(g) && (!job.edges || g.ids.some(edge));
}
function units() {
  return free
    ? job.groups
    : job.order.filter((i) => !job.done.includes(i)).map((i) => ({ ids: [i] }));
}
function updateBins() {
  const tool = $('tool-box');
  if (!tool) return;
  const list = units();
  if (!list) return;
  const stored = list.filter(inBox).reduce((sum, g) => sum + g.ids.length, 0);
  tool.classList.toggle('selected', !!stored || !!job.edges);
  tool.dataset.count = stored || '';
  const clear = $('clearEdges');
  if (clear) clear.hidden = !job.edges;
  if (free) {
    const empty = $('emptyDesk');
    empty.hidden = list.some(onTable);
    empty.textContent = job.edges ? '没有可见的边缘碎片，查看分类盒' : '碎片已收起，打开分类盒';
  }
}
function storeIn(g, box) {
  job.stash ??= {};
  for (const i of g.ids) {
    if (box) job.stash[i] = box;
    else delete job.stash[i];
  }
}
function changeBins(change, message) {
  if (free) desk.manage(change, message);
  else {
    change();
    page = 0;
    edgeOnly = false;
    pick(-1);
    job.ts = Date.now();
    data.jobs[key()] = job;
    save();
    updateBins();
    toast(message);
  }
}
function toggleEdges() {
  if (!free) return;
  modal.close();
  desk.manage(
    () => (job.edges = !job.edges),
    job.edges ? '已显示全部桌面碎片' : '只显示边缘碎片和含边缘的组合',
  );
}
function openBoxes(focus, initialBox) {
  if (finished || drag || desk?.busy() || !(free ? desk?.ready() : art?.naturalWidth)) return;
  job.boxes ??= ['暂存'];
  const list = units(),
    picked = initialBox
      ? null
      : focus || (free ? desk.selected() : list.find((g) => g.ids[0] === selected));
  let source =
    initialBox ?? (picked ? inBox(picked) : list.length && list.every(inBox) ? inBox(list[0]) : 0);
  let chosen = new Set(picked ? [picked] : []),
    borderOnly = false;
  const count = (gs) => gs.reduce((s, g) => s + g.ids.length, 0);
  const label = (k) => (k ? job.boxes[k - 1] : free ? '桌面' : '托盘');
  const sourceItems = () =>
    list.filter((g) => inBox(g) === source && (!borderOnly || g.ids.some(edge)));
  const nameBox = (container, fn) => {
    container.replaceChildren();
    for (let k = 0; k <= job.boxes.length; k++) {
      if (container.id === 'destinations' && source === k) continue;
      const b = document.createElement('button');
      b.textContent = label(k);
      if (container.id === 'sources') {
        b.setAttribute('aria-pressed', source === k);
        b.textContent += ' ' + count(list.filter((g) => inBox(g) === k));
      }
      b.onclick = () => fn(k);
      container.append(b);
    }
  };
  dialog(
    head('分类盒') +
      '<div class="bin-options">' +
      (free
        ? '<button id="edgeMode" aria-pressed="' +
          !!job.edges +
          '">' +
          ic('frame') +
          (job.edges ? '显示全部' : '仅看边缘') +
          '</button>'
        : '') +
      '<button id="byColor">' +
      ic('sun') +
      '按色分盒</button><button id="addBox">' +
      ic('plus') +
      '新建盒</button></div>' +
      '<form id="boxForm" hidden><input aria-label="分类盒名称" placeholder="输入盒名" maxlength="10" required><button>添加</button></form>' +
      '<div id="sources" class="bin-row"></div><div class="row bin-picker"><button id="onlyEdges">筛选边缘片</button><button id="pickAll">全选</button></div>' +
      '<div id="binGrid"></div><div id="selection" aria-live="polite"></div><div id="destinations" class="bin-row"></div>',
  );
  modal.className = 'boxes';
  if (free) $('edgeMode').onclick = toggleEdges;
  function summary() {
    const amount = count([...chosen]);
    $('selection').textContent = amount
      ? '将选中的 ' + amount + ' 片移到'
      : '点选碎片，再选择要移入的位置';
    $('pickAll').textContent =
      chosen.size && chosen.size === sourceItems().length ? '取消全选' : '全选';
    $('pickAll').disabled = !sourceItems().length;
    for (const b of $('destinations').children) b.disabled = !amount;
  }
  function moveTo(k) {
    if (!chosen.size) return;
    modal.close();
    changeBins(
      () => {
        chosen.forEach((g) => storeIn(g, k));
        if (!k) job.edges = false;
      },
      '已将 ' + count([...chosen]) + ' 片移至「' + label(k) + '」',
    );
  }
  function drawBox() {
    nameBox($('sources'), (k) => {
      source = k;
      chosen.clear();
      borderOnly = false;
      drawBox();
    });
    nameBox($('destinations'), moveTo);
    $('onlyEdges').setAttribute('aria-pressed', borderOnly);
    $('onlyEdges').textContent = borderOnly ? '取消边缘筛选' : '筛选边缘片';
    const grid = $('binGrid');
    grid.replaceChildren();
    grid.scrollTop = 0;
    const src = free ? desk.photo : art;
    for (const g of sourceItems()) {
      const b = document.createElement('button'),
        canvas = document.createElement('canvas');
      canvas.width = canvas.height = 136;
      const c = canvas.getContext('2d'),
        box = limits(g, n),
        u = 1000 / n,
        s = 136 / (Math.max(box.w, box.h) + 0.46);
      c.translate(68, 68);
      c.scale(s / u, s / u);
      c.translate(-(box.l + box.w / 2) * u, -(box.t + box.h / 2) * u);
      const path = new Path2D();
      for (const i of g.ids) path.addPath(paths[i]);
      c.clip(path);
      c.drawImage(src, 0, 0, 1000, 1000);
      b.append(canvas);
      b.setAttribute('aria-label', '碎片 ' + (g.ids[0] + 1) + '，共 ' + g.ids.length + ' 片');
      if (g.ids.length > 1) b.dataset.size = g.ids.length;
      b.setAttribute('aria-pressed', chosen.has(g));
      b.onclick = () => {
        if (chosen.has(g)) chosen.delete(g);
        else chosen.add(g);
        b.setAttribute('aria-pressed', chosen.has(g));
        summary();
      };
      grid.append(b);
    }
    if (!grid.childElementCount)
      grid.textContent = borderOnly ? '这里没有边缘碎片' : '这里还没有碎片';
    summary();
  }
  $('byColor').title = free
    ? '将桌面上的所有散片按主色收纳，保留已拼好的组合'
    : '将托盘里的所有散片按主色收纳';
  $('onlyEdges').onclick = () => {
    chosen.clear();
    borderOnly = !borderOnly;
    drawBox();
  };
  $('pickAll').onclick = () => {
    chosen = chosen.size === sourceItems().length ? new Set() : new Set(sourceItems());
    drawBox();
  };
  $('addBox').onclick = () => {
    const f = $('boxForm');
    f.hidden = !f.hidden;
    if (!f.hidden) f.querySelector('input').focus();
  };
  $('boxForm').onsubmit = (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input'),
      name = input.value.trim();
    if (!name || [label(0), ...job.boxes].includes(name)) {
      input.setCustomValidity('请使用不重复的盒名');
      input.reportValidity();
      return;
    }
    job.boxes.push(name);
    input.value = '';
    e.target.hidden = true;
    if (chosen.size) moveTo(job.boxes.length);
    else {
      source = job.boxes.length;
      changeBins(() => {}, '已新建分类盒');
      drawBox();
    }
  };
  $('boxForm').querySelector('input').oninput = (e) => e.target.setCustomValidity('');
  $('byColor').onclick = () => {
    const singles = list.filter((g) => !inBox(g) && g.ids.length === 1);
    if (!singles.length) {
      $('selection').textContent = '没有可自动分类的散片';
      return;
    }
    const c = document.createElement('canvas');
    c.width = c.height = n * 8;
    const brush = c.getContext('2d');
    brush.drawImage(free ? desk.photo : art, 0, 0, c.width, c.height);
    const colors = new Map();
    try {
      for (const g of singles) {
        const i = g.ids[0],
          pixels = brush.getImageData((i % n) * 8, Math.floor(i / n) * 8, 8, 8).data;
        let r = 0,
          green = 0,
          b = 0;
        for (let j = 0; j < pixels.length; j += 4) {
          r += pixels[j] / 64;
          green += pixels[j + 1] / 64;
          b += pixels[j + 2] / 64;
        }
        const name =
          Math.max(r, green, b) - Math.min(r, green, b) < 25
            ? '中性色'
            : b > r && b > green
              ? '蓝色'
              : green > r
                ? '绿色'
                : '暖色';
        colors.set(g, name);
      }
    } catch {
      $('selection').textContent = '浏览器限制了本地图片取色，请手动分盒';
      return;
    }
    modal.close();
    changeBins(() => {
      for (const [g, name] of colors) {
        if (!job.boxes.includes(name)) job.boxes.push(name);
        storeIn(g, job.boxes.indexOf(name) + 1);
      }
      job.edges = false;
    }, '已按颜色收好散片');
    openBoxes(null, inBox(singles[0]));
  };
  drawBox();
}
