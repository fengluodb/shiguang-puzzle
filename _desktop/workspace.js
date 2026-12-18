const workspace = (() => {
  let activeJob, ctrl, clockTimer, viewTimer, stamp, previous, elapsed, noticeTimer;
  function capture() {
    if (!activeJob || job !== activeJob || finished) return;
    spaces.capture();
    const { light, hush } = data.calm;
    const { brightness, folded, width, reference } = data.mac;
    job.workspace = {
      mode: app.classList.contains('pure')
        ? 'pure'
        : app.classList.contains('immersed')
          ? 'immersed'
          : 'normal',
      softLight: data.calm.softLight,
      room: data.room,
      finish: data.finish,
      still: data.stillLight,
      light,
      stock: data.calm.stock,
      hush,
      mac: { brightness, folded, width, reference },
      quiet: { ...data.quiet },
    };
  }
  function restore() {
    spaces.restore();
    const v = job.workspace;
    if (!v) return;
    Object.assign(data, { finish: v.finish, room: v.room, stillLight: v.still });
    Object.assign(data.mac, v.mac);
    Object.assign(data.quiet, v.quiet);
    Object.assign(data.calm, {
      light: v.light,
      softLight: v.softLight ?? data.calm.softLight,
      hush: v.hush,
      stock: v.stock ?? data.calm.stock,
    });
  }
  function persistSoon() {
    clearTimeout(viewTimer);
    viewTimer = setTimeout(save, 260);
  }
  // Private designs may come from the separate shiguang: protocol. Read a
  // decoded local copy once on demand. Retain only a 6×6 RGB swatch per piece.
  const tones = new WeakMap(),
    colors = new WeakMap();
  async function prepareColor(photo) {
    if (tones.has(photo)) return;
    const design = data.designs[id];
    const local = design ? await album.full(design.key) : photo;
    if (screenId !== 'game' || photo !== (free ? desk?.photo : art)) return;
    const values = sampleColors(local);
    if (!values.length) throw Error('No colors');
    tones.set(photo, values);
    colors.set(photo, values.rgb);
  }
  function rank(mode, photo) {
    if (mode === 'edge') return (g) => (edge(g.ids[0]) ? 0 : 1);
    if (mode !== 'color') return () => 0;
    const key = tones.get(photo) || sampleColors(photo);
    return (g) => key[g.ids[0]] || 0;
  }
  function sampleColors(photo) {
    const sample = document.createElement('canvas');
    sample.width = n * 6;
    sample.height = album.rows() * 6;
    const c = sample.getContext('2d');
    c.drawImage(photo, 0, 0, sample.width, sample.height);
    const key = [];
    key.rgb = [];
    try {
      const data = c.getImageData(0, 0, sample.width, sample.height).data;
      key.rgb.samples = data;
      for (let i = 0; i < job.h.length; i++) {
        let r = 0,
          g = 0,
          b = 0;
        for (let y = 1; y < 5; y++)
          for (let x = 1; x < 5; x++) {
            const p = ((Math.floor(i / n) * 6 + y) * sample.width + (i % n) * 6 + x) * 4;
            r += data[p];
            g += data[p + 1];
            b += data[p + 2];
          }
        key.rgb.push([r / 16, g / 16, b / 16]);
        const shade = (r + g + b) / 12240;
        const hue = Math.atan2(1.732 * (g - b), 2 * r - g - b);
        key[i] =
          Math.max(r, g, b) - Math.min(r, g, b) < 320
            ? 9 + shade
            : Math.round(hue * 4) * 0.5 + shade * 0.49;
      }
    } catch {
      return [];
    }
    return key;
  }
  function layouts() {
    let mode = job.arrangement || 'ring',
      floor = job.underlay || 0;
    const modes = [
      ['ring', '环绕排列', '留出中央空地'],
      ['grid', '整齐排列', '逐排浏览散片'],
      ['edge', '边缘优先', '外边先排在一起'],
      ['color', '相近颜色', '按色调和明暗排列'],
      ['scatter', '自然散落', '留一点随机间距'],
    ];
    dialog(
      head('整理拼图桌') +
        `<div class="layoutGrid">${modes.map(([value, title, sub]) => `<button data-layout="${value}">${ic({ ring: 'frame', grid: 'grid', edge: 'focus', color: 'sun', scatter: 'shuffle' }[value])}<b>${title}</b><small>${sub}</small></button>`).join('')}</div>
    <h3>原图底板</h3><div class="segments">${[0, 10, 20, 35].map((v) => `<button data-floor="${v}" ${job.zone ? 'disabled' : ''}>${v ? v + '%' : '关闭'}</button>`).join('')}</div>
    <p>${job.zone ? '回到整桌可使用原图底板。' : '只整理可见散片，已拼组合和临时编组留在原处。'}按 ⌘Z 可撤回。</p>
    <button class="cta" id="applyLayout">应用排列</button>`,
    );
    modal.className = 'deskLayouts';
    function sync() {
      modal
        .querySelectorAll('[data-layout]')
        .forEach((b) => b.setAttribute('aria-pressed', b.dataset.layout === mode));
      modal
        .querySelectorAll('[data-floor]')
        .forEach((b) =>
          b.setAttribute('aria-pressed', Number(b.dataset.floor) === Math.round(floor * 100)),
        );
    }
    modal.querySelectorAll('[data-layout]').forEach(
      (b) =>
        (b.onclick = () => {
          mode = b.dataset.layout;
          sync();
        }),
    );
    modal.querySelectorAll('[data-floor]').forEach(
      (b) =>
        (b.onclick = () => {
          floor = Number(b.dataset.floor) / 100;
          sync();
        }),
    );
    $('applyLayout').onclick = async (e) => {
      const button = e.currentTarget;
      if (mode === 'color') {
        button.disabled = true;
        try {
          await prepareColor(desk.photo);
        } catch {
          button.disabled = false;
          button.textContent = '暂时无法取色，请选择其他排列';
          return;
        }
        if (!modal.open || !button.isConnected) return;
      }
      modal.close();
      desk.tidy(mode, floor);
    };
    sync();
  }
  // Shared, bounded window gestures for the reference, sorting box and pinned detail.
  function floating(panel, handle, state, resize, render) {
    let dragState;
    function clamp(snap = false) {
      const min = panel.id === 'reference' ? 168 : 208;
      const top = app.classList.contains('immersed') ? 8 : 60;
      const bottom = innerHeight - (app.classList.contains('immersed') ? 8 : 74);
      const cap =
        panel.id === 'reference' ? Math.max(min, (bottom - top - 80) * album.ratio()) : 490;
      state.w = Math.max(min, Math.min(state.w, innerWidth - 16, 620, cap));
      panel.style.width = state.w + 'px';
      if (state.h) {
        state.h = Math.max(150, Math.min(state.h, bottom - top));
        panel.style.height = state.h + 'px';
      }
      const right = innerWidth - panel.offsetWidth - 8,
        end = bottom - panel.offsetHeight;
      const bound = (p, a, b) =>
        snap && p < a + 26 ? a : snap && p > b - 26 ? b : Math.max(a, Math.min(b, p));
      state.x = bound(state.x, 8, right);
      state.y = bound(state.y, top, end);
      panel.style.left = state.x + 'px';
      panel.style.top = state.y + 'px';
      render?.();
    }
    for (const el of [handle, resize].filter(Boolean)) {
      el.onpointerdown = (e) => {
        if (e.button || (e.target.closest('button') && el === handle)) return;
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        dragState = { ...state, mx: e.clientX, my: e.clientY };
      };
      el.onpointermove = (e) => {
        if (!dragState || !el.hasPointerCapture(e.pointerId)) return;
        const dx = e.clientX - dragState.mx,
          dy = e.clientY - dragState.my;
        if (el === resize) {
          state.w = dragState.w + dx;
          if (state.h) state.h = dragState.h + dy;
        } else {
          state.x = dragState.x + dx;
          state.y = dragState.y + dy;
        }
        clamp();
      };
      el.onlostpointercapture = () => {
        dragState = null;
        clamp(true);
        save();
      };
    }
    clamp();
    return () => clamp();
  }
  function boxActions(k) {
    const form = $('boxForm');
    form.cancelRename?.();
    $('boxActions')?.remove();
    if (!k) return;
    $('sources').insertAdjacentHTML(
      'afterend',
      `<div id="boxActions"><button id="floatBox">${ic('expand')}${free ? '摆到桌面' : '浮动查看'}</button>${k > 1 ? '<button id="renameBox">改名</button><button id="deleteBox">移除分类盒</button>' : ''}</div>`,
    );
    $('floatBox').onclick = () => {
      modal.close();
      if (free) return trays.open(k);
      job.bin = { k, x: innerWidth - 320, y: 100, w: 270, h: 308 };
      showBox();
      save();
    };
    if (k === 1) return;
    $('renameBox').onclick = () => {
      const input = form.querySelector('input');
      form.cancelRename?.();
      const original = form.onsubmit,
        add = $('addBox').onclick,
        submit = form.querySelector('button'),
        title = submit.textContent;
      form.cancelRename = () => {
        form.onsubmit = original;
        $('addBox').onclick = add;
        input.setCustomValidity('');
        input.value = '';
        submit.textContent = title;
        form.hidden = true;
        delete form.cancelRename;
      };
      form.hidden = false;
      input.value = job.boxes[k - 1];
      input.select();
      form.querySelector('button').textContent = '改名';
      form.onsubmit = (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text || ['桌面', '托盘', ...job.boxes.filter((_, i) => i !== k - 1)].includes(text)) {
          input.setCustomValidity('请使用不重复的盒名');
          input.reportValidity();
          return;
        }
        changeBins(() => (job.boxes[k - 1] = text), '已更新盒名');
        openBoxes(null, k);
      };
      $('addBox').onclick = () => openBoxes(null, k);
    };
    $('deleteBox').onclick = () => {
      dialog(
        head('移除分类盒？') +
          '<p>盒中的碎片会移到暂存托盘。</p><button class="cta" id="removeBin">移除并保留碎片</button>',
      );
      $('removeBin').onclick = () => {
        changeBins(() => {
          for (const i of Object.keys(job.stash || {})) {
            const box = job.stash[i];
            if (box >= k) job.stash[i] = box === k ? 1 : box - 1;
          }
          job.boxes.splice(k - 1, 1);
          if (free) trays.removeIndex(k);
          if (job.bin?.k === k) delete job.bin;
          else if (job.bin?.k > k) job.bin.k--;
        }, '已移除分类盒');
        openBoxes(null, 1);
      };
    };
  }
  function showBox() {
    if (free) return trays.mount();
    $('floatBin')?.remove();
    if (!job.bin) return;
    app.insertAdjacentHTML(
      'beforeend',
      `<aside id="floatBin"><div class="boxGrip">${ic('grip')}<b></b><button title="分类管理">${ic('box')}</button><button title="收起">${ic('minus')}</button><button title="关闭">${ic('close')}</button></div><div id="binItems"></div><button class="corner" title="调整大小">${ic('resize')}</button></aside>`,
    );
    const el = $('floatBin'),
      state = job.bin;
    const [manage, fold, close] = el.querySelectorAll('.boxGrip button');
    manage.onclick = () => openBoxes(null, state.k);
    close.onclick = () => {
      delete job.bin;
      el.remove();
      save();
    };
    fold.onclick = () => {
      state.fold = !state.fold;
      el.classList.toggle('short', state.fold);
      save();
    };
    el.classList.toggle('short', !!state.fold);
    windowLight.pin(el);
    el.reposition = floating(el, el.firstElementChild, state, el.lastElementChild);
    updateBoxes();
  }
  function updateBoxes() {
    if (free) return trays.refresh();
    const panel = $('floatBin');
    if (!panel) return;
    const k = job.bin?.k;
    panel.hidden = !!job.zone || !job.boxes?.[k - 1];
    if (panel.hidden) return;
    const src = free ? desk?.photo : art;
    if (!src?.naturalWidth) return;
    const items = units().filter((g) => inBox(g) === k);
    panel.querySelector('b').textContent =
      job.boxes[k - 1] + ' · ' + items.reduce((v, g) => v + g.ids.length, 0);
    const key = items.map((g) => g.ids.join('.')).join('/');
    if (panel.dataset.key === key) return;
    panel.dataset.key = key;
    const grid = $('binItems');
    grid.replaceChildren();
    if (!items.length) grid.textContent = '盒里还没有碎片';
    for (const g of items) {
      const b = document.createElement('button');
      b.title = '放回桌面';
      b.append(thumbnail(g, src));
      b.onclick = () => {
        const current = units().find((item) => item.ids.includes(g.ids[0]));
        if (!current || inBox(current) !== k) return;
        changeBins(() => {
          storeIn(current, 0);
          job.edges = false;
          if (free) findLanding(current, job.groups);
        }, '已取回碎片');
        updateBoxes();
      };
      grid.append(b);
    }
  }
  function chapters(j, count, seek) {
    const total = count - 1;
    if (total < 1) return;
    const region = j.free
      ? j.film.steps.findIndex((step) => step.at(-1).length >= 6) + 1
      : Math.ceil(total / 4);
    const entries = [
      ['开场', 0],
      ['第一次', 1],
      ['初成', region || Math.ceil(total / 4)],
      ['过半', Math.ceil(total / 2)],
      ['完成', total],
    ];
    modal.insertAdjacentHTML(
      'beforeend',
      '<div class="chapters">' +
        entries.map(([title]) => '<button>' + title + '</button>').join('') +
        '</div>',
    );
    modal.querySelectorAll('.chapters button').forEach(
      (b, i) =>
        (b.onclick = () => {
          const pos = entries[i][1];
          seek.value = Number(seek.max) * (pos === total ? 1 : (0.94 * pos) / total);
          seek.dispatchEvent(new Event('input'));
          modal
            .querySelectorAll('.chapters button')
            .forEach((x) => x.setAttribute('aria-pressed', x === b));
        }),
    );
  }
  function tick() {
    const now = performance.now();
    if (!document.hidden && !modal.open && !finished && !data.calm.hush && data.calm.breakEvery)
      elapsed += Math.min(30000, now - stamp);
    stamp = now;
    if (
      finished ||
      app.classList.contains('pure') ||
      !data.calm.breakEvery ||
      elapsed < data.calm.breakEvery * 60000 ||
      modal.open ||
      document.hidden ||
      desk?.busy() ||
      drag ||
      data.calm.hush
    )
      return;
    elapsed = 0;
    $('teaNote')?.remove();
    app.insertAdjacentHTML(
      'beforeend',
      '<button id="teaNote">拼了好一会儿了，要不要喝口水？　休息一下</button>',
    );
    $('teaNote').onclick = () => {
      $('teaNote').remove();
      calm.pause();
    };
    noticeTimer = setTimeout(() => $('teaNote')?.remove(), 8500);
  }
  function pinLens() {
    if ($('pinnedLens')) {
      $('pinnedLens').remove();
      return;
    }
    if (!$('lens') || $('lens').hidden) return toast('先将鼠标移到碎片上，按住 Option 再按 L');
    app.insertAdjacentHTML(
      'beforeend',
      '<aside id="pinnedLens"><div class="boxGrip">' +
        ic('grip') +
        '细节对照<button title="取消固定">' +
        ic('close') +
        '</button></div><canvas width="288" height="288"></canvas></aside>',
    );
    const node = $('pinnedLens');
    node.querySelector('canvas').getContext('2d').drawImage($('lens'), 0, 0);
    node.querySelector('button').onclick = pinLens;
    windowLight.pin(node);
    node.reposition = floating(node, node.firstElementChild, { x: 32, y: 96, w: 210 });
  }
  function transition() {
    const host = $('table') || $('mat');
    if (!host) return;
    const current = getComputedStyle(host).background;
    const shade = $('sunlight');
    const key = current + '|' + shade?.dataset.light + '|' + shade?.hidden;
    if (previous && previous.key !== key && calm.motion() && !data.stillLight && !data.calm.hush) {
      $('oldLight')?.remove();
      const cover = document.createElement('div');
      cover.id = 'oldLight';
      cover.style.background = previous.surface;
      host.insertBefore(cover, $('field') || $('board'));
      const fade = cover.animate([{ opacity: 0.93 }, { opacity: 0 }], {
        duration: 1900,
        easing: 'ease-out',
      });
      fade.onfinish = () => cover.remove();
    }
    previous = { key, surface: current };
  }
  function hush() {
    app.classList.toggle('hushed', !!data.calm.hush);
    if (screenId === 'game') calm.light();
    sound.sync();
    save();
  }
  function mount() {
    activeJob = job;
    ctrl = new AbortController();
    const options = { signal: ctrl.signal };
    stamp = performance.now();
    elapsed = 0;
    clockTimer = setInterval(tick, 15000);
    app.classList.toggle('hushed', !!data.calm.hush);
    if (!free) {
      const mat = $('mat');
      const observer = new ResizeObserver(() => {
        const v = job.camera;
        if (!finished && !drag && v && mat.clientWidth && mat.clientHeight)
          transform(v.x * mat.clientWidth, v.y * mat.clientHeight);
      });
      observer.observe(mat);
      ctrl.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    spaces.mount();
    if (free || job.bin) showBox();
    windowLight.pin($('reference'));
    if (!free && job.bin) art.addEventListener('load', updateBoxes, options);
    if (
      !free &&
      !calm.fresh &&
      data.calm.resumeGlow &&
      job.lastJoin != null &&
      !data.calm.hush &&
      calm.motion()
    ) {
      const el = document.createElement('i');
      el.className = 'lastTile';
      Object.assign(el.style, {
        left: ((job.lastJoin % n) * 100) / n + '%',
        top: (Math.floor(job.lastJoin / n) * 100) / album.rows() + '%',
        width: 100 / n + '%',
        height: 100 / album.rows() + '%',
      });
      $('mat').append(el);
      el.onanimationend = () => el.remove();
    }
    window.addEventListener(
      'resize',
      () => {
        if (free) trays.resize();
        for (const id of ['floatBin', 'pinnedLens']) $(id)?.reposition?.();
      },
      options,
    );
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.metaKey ||
          e.ctrlKey ||
          modal.open ||
          finished ||
          e.repeat ||
          drag ||
          desk?.busy() ||
          e.target.closest('input,textarea,select')
        )
          return;
        if (free && e.code === 'KeyL') {
          e.preventDefault();
          pinLens();
        }
      },
      options,
    );
    $('shortcuts').addEventListener(
      'click',
      () => {
        $('keyList')?.insertAdjacentHTML(
          'beforeend',
          '<p>Shift 拖动框选，Shift 点击增减选择。拖动选中碎片批量移动。按住 Option 查看细节，再按 L 固定对照。点「整理」旁的箭头可切换排列方式与原图底板。</p>',
        );
      },
      options,
    );
    capture();
  }
  function dispose() {
    capture();
    spaces.dispose();
    activeJob = null;
    previous = null;
    ctrl?.abort();
    clearInterval(clockTimer);
    clearTimeout(noticeTimer);
    clearTimeout(viewTimer);
  }
  return {
    mount,
    dispose,
    capture,
    restore,
    rank,
    prepareColor,
    colors,
    layouts,
    boxActions,
    showBox,
    updateBoxes,
    floating,
    persistSoon,
    chapters,
    transition,
    hush,
  };
})();
