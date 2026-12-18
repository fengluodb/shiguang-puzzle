// One lifetime per desk. The light lives behind the puzzle, never in its paint loop.
const calm = (() => {
  let controller,
    clock,
    introTimer,
    revealTimer,
    edgeTimer,
    dockTimer,
    lensTimer,
    edge,
    lastPoint,
    finaleCtrl;
  const immersed = () => app.classList.contains('immersed');
  const busy = () => finished || drag || desk?.busy() || modal.open || !!$('pieceMenu');
  const motion = () => !data.calm.eco && !data.calm.hush && !reducedMotion.matches;
  const lights = ['晨光窗格', '雨窗微光', '林间午后', '炉火黄昏', '深夜台灯', '雪夜', '海边黄昏'];
  function init() {
    data.calm = {
      stock: 0,
      pickup: false,
      joinAudio: true,
      moveAudio: true,
      pan: false,
      zoomRate: 1,
      quality: 'medium',
      softLight: true,
      lensScale: 2,
      breakEvery: 0,
      hush: false,
      natural: true,
      resumeGlow: true,
      light: -1,
      loupe: 'option',
      eco: false,
      intro: true,
      keepSound: true,
      mixes: [],
      ...data.calm,
    };
    data.quiet.instrument ??= 0;
  }
  function byHour(hour) {
    return hour < 6 ? 4 : hour < 10 ? 0 : hour < 16 ? 2 : hour < 19 ? 3 : hour < 23 ? 4 : 5;
  }
  function light() {
    clearTimeout(clock);
    if (screenId !== 'game') return;
    const host = $('table') || $('mat');
    let node = $('sunlight');
    if (!node) {
      node = document.createElement('div');
      node.id = 'sunlight';
      node.setAttribute('aria-hidden', 'true');
      node.innerHTML = '<i></i><b></b>';
      host.prepend(node);
    }
    const pick = data.calm.light;
    const now = new Date();
    const materialMood = { paper: 0, oak: 0, walnut: 1, felt: 2, linen: 3, night: 4 };
    const index =
      pick === -4
        ? windowLight.phase(job.elapsed || 0).index
        : pick === -2
          ? byHour(now.getHours())
          : pick === -1
            ? roomIndex() < 0
              ? materialMood[material()]
              : roomIndex()
            : pick;
    node.dataset.light = index;
    node.hidden = pick === -3;
    node.classList.toggle('static', !motion() || !!data.stillLight);
    node.classList.toggle('asleep', document.hidden || app.classList.contains('onBreak'));
    node.classList.toggle('softLight', !!data.calm.softLight);
    windowLight.render(node);
    spaces.motion();
    workspace.transition();
    if (pick === -4 && !document.hidden && !app.classList.contains('onBreak'))
      clock = setTimeout(() => {
        clockTick();
        light();
      }, 15000);
    if (pick === -2 && !document.hidden)
      clock = setTimeout(light, 3600000 - (now.getMinutes() * 60 + now.getSeconds()) * 1000);
  }
  function options() {
    const toggle = (k, t, checked) =>
      `<label><input type="checkbox" data-calm="${k}" ${checked ? 'checked' : ''}>${t}</label>`;
    const select = (k, t, entries) =>
      `<label>${t}<select data-calm="${k}">${entries.map(([value, title]) => `<option value="${value}" ${data.calm[k] === value ? 'selected' : ''}>${title}</option>`).join('')}</select></label>`;
    return `<div class="calmOptions">${select('light', '自然光影', [[-1, '跟随场景'], [-2, '当地时间'], [-4, '慢时光 · 45 分钟'], ...lights.map((v, i) => [i, v]), [-3, '关闭']])}
  ${select('quality', '动态效果', [
    ['low', '低'],
    ['medium', '中'],
    ['high', '高'],
  ])}
  ${select('stock', '碎片材质', [
    [0, '经典纸板'],
    [1, '水彩棉纸'],
    [2, '木质拼图'],
    [3, '简洁'],
  ])}
  ${select('zoomRate', '缩放速度', [
    [0.6, '慢'],
    [1, '标准'],
    [1.6, '快'],
  ])}
  ${toggle('pickup', '点击轻放', data.calm.pickup)}
  ${toggle('pan', '双指滚动平移', data.calm.pan)}
  ${toggle('joinAudio', '拼合音效', data.calm.joinAudio)}
  ${toggle('moveAudio', '拿放音效', data.calm.moveAudio)}
  ${select('loupe', '放大镜', [
    ['option', '按住 Option'],
    ['hover', '悬停 0.4 秒'],
    ['off', '关闭'],
  ])}
  ${select('lensScale', '放大倍数', [
    [1.5, '1.5 ×'],
    [2, '2 ×'],
    [3, '3 ×'],
  ])}
  ${select('breakEvery', '休息提醒', [
    [0, '关闭'],
    [30, '30 分钟'],
    [45, '45 分钟'],
    [60, '60 分钟'],
  ])}
  ${toggle('hush', '极静模式', data.calm.hush)}${toggle('natural', '自然音量变化', data.calm.natural)}
  ${toggle('resumeGlow', '续拼亮起上次位置', data.calm.resumeGlow)}
  ${toggle('softLight', '柔和光影', data.calm.softLight)}${toggle('dynamic', '动态光影', !data.stillLight)}${toggle('eco', '节能模式', data.calm.eco)}
  ${toggle('intro', '开局赏画', data.calm.intro)}${toggle('keepSound', '休息时保留声音', data.calm.keepSound)}</div>
  <small>慢时光随本局拼图时间从午后过渡到夜晚。节能时光影静止。</small>`;
  }
  function bindOptions() {
    modal.querySelectorAll('[data-calm]').forEach(
      (el) =>
        (el.onchange = () => {
          const k = el.dataset.calm;
          if (k === 'dynamic') data.stillLight = !el.checked;
          else
            data.calm[k] =
              el.type === 'checkbox'
                ? el.checked
                : ['stock', 'zoomRate', 'light', 'breakEvery', 'lensScale'].includes(k)
                  ? Number(el.value)
                  : el.value;
          if (screenId === 'game' && (k === 'stock' || k === 'light')) {
            if (free) desk?.restyle();
            else if (k === 'stock' && art?.naturalWidth) pieces();
          }
          if (k === 'hush' || k === 'natural' || k === 'eco') workspace.hush();
          else {
            light();
            save();
          }
        }),
    );
  }
  function resetEdge() {
    clearTimeout(edgeTimer);
    edge = null;
  }
  function hideLens() {
    clearTimeout(lensTimer);
    const lens = $('lens');
    if (lens) lens.hidden = true;
  }
  function magnify(e) {
    const lens = $('lens');
    if (busy() || !e || !lens || data.calm.loupe === 'off' || !desk?.detail(e, lens))
      return hideLens();
    lens.style.left = e.clientX + (e.clientX > innerWidth - 175 ? -165 : 20) + 'px';
    lens.style.top = Math.max(8, Math.min(innerHeight - 155, e.clientY - 84)) + 'px';
    lens.hidden = false;
  }
  function dock(value) {
    clearTimeout(dockTimer);
    dockTimer = null;
    app.classList.toggle('dock-open', value);
    if (free && desk) {
      desk.peekShelf(value);
      $('tool-shelf').setAttribute(
        'aria-expanded',
        immersed() ? value && !job.zone : !data.mac.folded && !job.zone,
      );
    }
  }
  function toggleDock() {
    if (!immersed()) return $('foldDock').click();
    dock(!app.classList.contains('dock-open'));
  }
  function onMode(active) {
    resetEdge();
    hideLens();
    clearTimeout(revealTimer);
    app.classList.remove('show-tools');
    if (!active) {
      app.classList.remove('pure');
      $('teaNote')?.remove();
    }
    dock(false);
  }
  function pure() {
    modal.close();
    if (app.classList.contains('pure')) return studio.leave();
    if (!immersed()) studio.immerse();
    onMode(true);
    app.classList.add('pure');
    $('teaNote')?.remove();
    desk?.bench.clear();
    workspace.persistSoon();
    document.activeElement?.blur();
  }
  function reveal() {
    if (!immersed() || busy()) return;
    app.classList.add('show-tools');
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => {
      revealTimer = null;
      if (app.querySelector('.tools:hover')) return;
      app.classList.remove('show-tools');
    }, 2500);
  }
  function pointer(e) {
    if (
      e.buttons &&
      drag?.mode === 'move' &&
      app.classList.contains('pure') &&
      app.classList.contains('dock-open')
    )
      dock(false);
    if (app.classList.contains('movingPieces') && immersed()) {
      app.classList.remove('show-tools');
      if (app.classList.contains('dock-open') && !e.target.closest('.tray,#rightDock')) dock(false);
    }
    if (e.buttons || busy() || app.classList.contains('movingPieces')) {
      resetEdge();
      hideLens();
      return;
    }
    lastPoint = e.target.id === 'field' ? e : null;
    if (lastPoint && e.altKey) magnify(e);
    else {
      hideLens();
      if (lastPoint && !app.classList.contains('pure') && data.calm.loupe === 'hover')
        lensTimer = setTimeout(() => magnify(e), 400);
    }
    if (!immersed()) return;
    const overTools = !!e.target.closest('.tools');
    const overDock = !!e.target.closest('#rightDock,.tray');
    const next =
      innerWidth - e.clientX <= 16 ? 'dock' : innerHeight - e.clientY <= 22 ? 'tools' : null;
    if (overTools || next === 'tools') {
      clearTimeout(revealTimer);
      revealTimer = null;
    } else if (app.classList.contains('show-tools') && !revealTimer)
      revealTimer = setTimeout(() => app.classList.remove('show-tools'), 620);
    if (overDock || next === 'dock') {
      clearTimeout(dockTimer);
      dockTimer = null;
    } else if (app.classList.contains('dock-open') && !dockTimer)
      dockTimer = setTimeout(() => {
        dockTimer = null;
        if (!busy()) dock(false);
      }, 650);
    if (next === edge) return;
    resetEdge();
    edge = next;
    if (next)
      edgeTimer = setTimeout(
        () => {
          if (!immersed() || busy()) return;
          if (next === 'dock') dock(true);
          else reveal();
        },
        app.classList.contains('pure') ? 320 : 160,
      );
  }
  function keys(e) {
    if (e.key === 'Escape' && drag && !free && !modal.open) {
      e.preventDefault();
      e.stopImmediatePropagation();
      stopDrag();
      draw();
      return;
    }
    if (
      busy() ||
      e.metaKey ||
      e.ctrlKey ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return;
    if (e.key === 'Alt' && !e.repeat) return magnify(lastPoint);
    if (e.altKey) return;
    const k = e.key.toLowerCase();
    const fn =
      k === 'f' && e.shiftKey
        ? pure
        : k === 'p'
          ? pause
          : k === 'm'
            ? toggleAudio
            : k === 'b' || (immersed() && k === 'tab')
              ? toggleDock
              : null;
    if (fn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) fn();
    }
  }
  function pause() {
    if (finished || drag || desk?.busy()) return;
    hideLens();
    resetEdge();
    dialog(`<div class="breakIcon">${ic('cup')}</div><h2>休息一下</h2><p>轻点空白处，随时继续。</p>
    <label><input type="checkbox" id="holdSound" ${data.calm.keepSound ? 'checked' : ''}>保留声音</label>
    <button class="cta" id="resumeDesk">继续拼图</button><button id="restHome" class="secondary">返回首页</button>`);
    modal.className = 'restMac';
    app.classList.add('onBreak');
    saveVisit();
    light();
    sound.enter(data.calm.keepSound);
    $('holdSound').onchange = (e) => {
      data.calm.keepSound = e.target.checked;
      save();
      sound.enter(data.calm.keepSound);
    };
    $('resumeDesk').onclick = () => modal.close();
    $('restHome').onclick = () => go('home');
  }
  function intro() {
    if (!calm.fresh || !motion() || !data.calm.intro) return;
    dialog(
      `<button id="skipIntro" aria-label="跳过开场">${img(id)}<span>${album.escape(job.title)}</span><small>点击开始拼图</small></button>`,
    );
    modal.className = 'dawnMac';
    $('skipIntro').onclick = () => modal.close();
    const photo = $('skipIntro').querySelector('img');
    const schedule = () => {
      if (!photo.isConnected || !modal.open || screenId !== 'game') return;
      introTimer = setTimeout(() => {
        if (photo.isConnected && modal.open) modal.close();
      }, 2350);
    };
    if (photo.complete) schedule();
    else photo.onload = photo.onerror = schedule;
  }
  function endFinale() {
    finaleCtrl?.abort();
    $('afterglow')?.remove();
    if (app.classList.contains('afterglow')) {
      app.classList.remove('afterglow');
      sound.sync();
    }
  }
  function finale() {
    finaleCtrl = new AbortController();
    app.classList.add('afterglow');
    sound.sync();
    const bar = document.createElement('div');
    bar.id = 'afterglow';
    bar.innerHTML = '<span>今天，又拼好了一段美好的时光。</span><button>查看收藏</button>';
    app.append(bar);
    bar.querySelector('button').onclick = leaveArtwork;
    const signal = finaleCtrl.signal;
    let idle,
      lastWake = -Infinity;
    const show = () => {
      const now = performance.now();
      if (now - lastWake < 180) return;
      lastWake = now;
      bar.classList.add('awake');
      clearTimeout(idle);
      idle = setTimeout(() => {
        if (!bar.matches(':hover,:focus-within')) bar.classList.remove('awake');
      }, 3300);
    };
    signal.addEventListener('abort', () => clearTimeout(idle), { once: true });
    window.addEventListener('pointermove', show, { signal, passive: true });
    window.addEventListener('keydown', show, { signal });
    bar.addEventListener('pointerleave', show, { signal });
  }
  function mount() {
    controller = new AbortController();
    const on = (node, type, fn, opts = {}) =>
      node.addEventListener(type, fn, { ...opts, signal: controller.signal });
    const extras = app.querySelector('.extras');
    extras.insertAdjacentHTML(
      'beforeend',
      `<button id="pureMode" title="纯净模式 (Shift + F)">${ic('breeze')}纯净</button>${round('pause', 'calm.pause()', '休息一下 (P)')}`,
    );
    $('pureMode').onclick = pure;
    extras
      .querySelectorAll('button[aria-label]')
      .forEach((b) => (b.title = b.title || b.getAttribute('aria-label')));
    app
      .querySelector('.tools')
      .insertAdjacentHTML(
        'beforeend',
        `<button class="hiddenTool" onclick="openQuiet()">${ic('waves')}声音</button><button class="hiddenTool" onclick="calm.pause()">${ic('pause')}休息</button><button class="hiddenTool" onclick="studio.leave()">${ic('shrink')}退出</button>`,
      );
    if (free) {
      app.insertAdjacentHTML(
        'beforeend',
        '<canvas id="lens" width="288" height="288" hidden></canvas>',
      );
      $('tool-shuffle').title = '仅整理可见散片，保留组合位置（可撤回）';
    }
    on(window, 'pointermove', pointer, { passive: true });
    const reset = () => {
      lastPoint = null;
      resetEdge();
      hideLens();
    };
    on(window, 'pointerdown', reset, { capture: true });
    on(window, 'blur', reset);
    on(window, 'wheel', reset, { passive: true });
    on(document, 'pointerleave', reset);
    on(window, 'keydown', keys, { capture: true });
    on(window, 'keyup', (e) => {
      if (e.key === 'Alt') hideLens();
    });
    on(document, 'visibilitychange', () => {
      reset();
      light();
    });
    // A queued close from the previous dialog can arrive after rest opens.
    on(modal, 'click', (e) => {
      if (
        modal.open &&
        modal.classList.contains('restMac') &&
        !e.target.closest('button,input,label')
      )
        modal.close();
    });
    on(modal, 'close', () => {
      if (modal.open) return;
      if (modal.classList.contains('restMac')) {
        app.classList.remove('onBreak');
        sound.enter(true);
        light();
      }
      if (modal.classList.contains('dawnMac')) {
        clearTimeout(introTimer);
        if (free) desk?.scatter();
      }
    });
    const mode = job.workspace?.mode;
    if (!calm.fresh && mode === 'pure') pure();
    else if (!calm.fresh && mode === 'immersed') studio.immerse();
    else intro();
  }
  function dispose() {
    controller?.abort();
    endFinale();
    resetEdge();
    hideLens();
    lastPoint = null;
    for (const timer of [clock, introTimer, revealTimer, dockTimer]) clearTimeout(timer);
    dockTimer = revealTimer = null;
  }
  return {
    init,
    mount,
    dispose,
    light,
    motion,
    byHour,
    options,
    bindOptions,
    onMode,
    pure,
    reveal,
    toggleDock,
    pause,
    finale,
    endFinale,
  };
})();
