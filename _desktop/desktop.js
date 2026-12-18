// Only loaded in the bundled application. The game remains the owner of save and undo state.
const desktopUI = (() => {
  let events, menu;
  function closeMenu() {
    menu?.remove();
    menu = null;
  }
  function dispose() {
    closeMenu();
    events?.abort();
  }
  function decorate() {
    if (nav.hidden) return;
    const note = document.createElement('button');
    note.id = 'journalTab';
    note.innerHTML = ic('pen') + '日记';
    note.onclick = () => {
      go('gallery');
      filter = 2;
      render();
    };
    nav.lastElementChild.before(note);
    if (screenId === 'gallery' && filter === 2) {
      nav.querySelector('.current')?.classList.remove('current');
      note.className = 'current';
    }
    nav.querySelector('.current')?.setAttribute('aria-current', 'page');
    if (screenId !== 'home') return;
    const hour = new Date().getHours();
    const greeting =
      hour < 6
        ? '夜深了'
        : hour < 11
          ? '早上好'
          : hour < 14
            ? '中午好'
            : hour < 18
              ? '下午好'
              : '晚上好';
    const welcome = document.createElement('div');
    welcome.id = 'welcome';
    welcome.innerHTML =
      '<h1>我的拼图桌</h1><span>' +
      greeting +
      '，' +
      ($('resumeArt') ? '接着拼上次的风景吧。' : '今天想拼哪一幅？') +
      '</span>';
    welcome.insertAdjacentHTML(
      'beforeend',
      '<button id="spacesHome">' + ic('home') + '我的空间</button>',
    );
    app.prepend(welcome);
    $('spacesHome').onclick = spaces.open;
  }
  function sync() {
    if (!$('rightDock')) return;
    const folded = app.classList.contains('folded');
    $('foldDock').setAttribute('aria-expanded', !folded);
    $('foldDock').title = (folded ? '展开' : '收起') + '侧栏 (Tab)';
    $('foldDock').setAttribute('aria-label', $('foldDock').title);
    $('focusMark').hidden = !job.zone;
    if (job.zone) {
      $('focusMark').style.left = (job.zone.index % 2) * 50 + '%';
      $('focusMark').style.top = Math.floor(job.zone.index / 2) * 50 + '%';
    }
    if (free) {
      $('tool-shelf').classList.toggle('selected', !folded && !job.zone);
      $('tool-shelf').setAttribute('aria-expanded', !folded && !job.zone);
      $('zoneInfo').hidden = !job.zone;
      $('dockBoxes').innerHTML = job.zone ? ic('grid') + '整桌' : ic('box') + '分类盒';
    }
  }
  function toggle() {
    data.mac.folded = app.classList.toggle('folded');
    save();
    sync();
  }
  function show(e, entries) {
    closeMenu();
    menu = document.createElement('div');
    menu.id = 'pieceMenu';
    menu.setAttribute('role', 'group');
    menu.setAttribute('aria-label', '碎片操作');
    for (const entry of entries.filter(Boolean)) {
      const [icon, label, action] = entry;
      const button = document.createElement('button');
      button.innerHTML = ic(icon) + label;
      button.onclick = () => {
        closeMenu();
        action();
      };
      menu.append(button);
    }
    app.append(menu);
    menu.style.left = Math.max(6, Math.min(e.clientX, innerWidth - menu.offsetWidth - 6)) + 'px';
    menu.style.top = Math.max(6, Math.min(e.clientY, innerHeight - menu.offsetHeight - 6)) + 'px';
    menu.firstElementChild.focus({ preventScroll: true });
  }
  function freeMenu(e) {
    const g = desk.selectAt(e);
    if (!g) return desk.hasLocks() && show(e, [['unlock', '解锁所有组合', desk.unlockAll]]);
    show(e, [
      desk.hasLocks() && ['unlock', '解锁所有组合', desk.unlockAll],
      ['zoom', '居中查看', desk.inspect],
      ['shuffle', '轻轻拨开', desk.spread],
      ['bulb', '看看相邻碎片', () => desk.suggest(1)],
      g.ids.length > 1 && [
        g.locked ? 'unlock' : 'lock',
        g.locked ? '解锁这组' : '锁定这组',
        () => $('pinGroup').click(),
      ],
      !job.zone && !g.locked && ['shelf', '放入托盘', () => $('shelfSave').click()],
      !job.zone && !g.locked && ['box', '移到分类盒…', () => openBoxes(g)],
    ]);
  }
  function guidedMenu(e) {
    const item = e.target.closest('.piece');
    if (!item) return;
    pick(Number(item.dataset.i));
    show(e, [
      ['bulb', '看看位置', () => tips(1)],
      !job.zone && ['box', '移到分类盒…', () => openBoxes()],
    ]);
  }
  function guidedZoom(e) {
    e.preventDefault();
    if (drag || finished) return;
    const m = $('mat'),
      r = m.getBoundingClientRect(),
      x = e.clientX - r.left - m.clientLeft,
      y = e.clientY - r.top - m.clientTop;
    const old = scale;
    scale = Math.max(1, Math.min(3, scale * Math.exp(-e.deltaY * 0.0025)));
    transform(x - ((x - tx) * scale) / old, y - ((y - ty) * scale) / old);
  }
  function keydown(e) {
    if (menu) {
      if (['ArrowDown', 'ArrowUp', 'Escape', 'Tab'].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const b = document.activeElement;
        if (e.key === 'ArrowDown') (b.nextElementSibling || menu.firstElementChild).focus();
        else if (e.key === 'ArrowUp') (b.previousElementSibling || menu.lastElementChild).focus();
        else closeMenu();
        return;
      }
      if (e.key === 'Enter' || e.code === 'Space') {
        e.stopImmediatePropagation();
        return;
      }
      closeMenu();
    }
    if (
      e.key !== 'Tab' ||
      e.shiftKey ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      modal.open ||
      finished ||
      app.inert ||
      e.target.closest('input,textarea,[contenteditable]')
    )
      return;
    if (app.classList.contains('immersed')) return;
    e.preventDefault();
    if (!e.repeat && !drag && !desk?.busy()) $('foldDock').click();
  }
  function mount() {
    events = new AbortController();
    const on = (node, type, fn, options = {}) =>
      node.addEventListener(type, fn, { signal: events.signal, ...options });
    const dock = document.createElement('aside');
    dock.id = 'rightDock';
    dock.setAttribute('aria-label', '拼图助手');
    dock.innerHTML = `<div class="dockHeading"><b>参考图</b><button id="shortcuts" title="鼠标与快捷键">操作说明</button></div>
      <button id="miniature" title="查看原图（按住空格）"><img alt="原图" draggable="false"><i id="focusMark" hidden></i></button>`;
    dock.querySelector('img').src = images[id];
    dock.querySelector('#miniature').onclick = () => preview();
    dock.querySelector('#shortcuts').onclick = () =>
      dialog(
        head('鼠标与快捷键') +
          '<div id="keyList"><p>左键拖动碎片，右键打开碎片菜单。滚动鼠标滚轮，围绕指针缩放。</p><p>' +
          (free
            ? '按住 Q 临时放大指针附近，松开复原。拖动中按 Esc 取消。开启拼图垫后按 G 定位，N 开关小地图。长按碎片或按 R 翻找，按住 I 查看细节。V 隐藏或恢复浮窗。点击轻放模式下按 Esc 放回原位。拖动空白处或按住中键平移。双击碎片居中查看，双击空白回到全览。按 ⌘Z 撤回。'
            : '放大后按住中键平移，点「复位」查看全图。') +
          '</p><p>按住空格查看原图，Tab 收放参考栏，H 查看提示，F 切换沉浸，Shift + F 切换纯净模式。底部停留呼出工具，右侧停留打开侧栏，Esc 退出。</p><p>B 打开托盘，M 静音，P 休息。自由模式按住 Option 查看细节，0 回到全览。</p></div>',
      );
    $('zoneButton').insertAdjacentHTML(
      'afterend',
      '<button id="foldDock" aria-controls="rightDock">' + ic('right') + '</button>',
    );
    $('foldDock').insertAdjacentHTML(
      'beforebegin',
      '<button id="spacesGame" title="我的空间" aria-label="我的空间">' + ic('home') + '</button>',
    );
    $('spacesGame').onclick = spaces.open;
    $('foldDock').onclick = () => (free ? desk.toggleShelf() : toggle());
    if (free) {
      app.append(dock);
      $('tool-shelf').onclick = () => {
        if (app.classList.contains('immersed')) return calm.toggleDock();
        desk.toggleShelf();
      };
      dock.insertAdjacentHTML(
        'beforeend',
        '<div class="dockButtons"><button id="dockBoxes"></button><button id="dockFocus">' +
          ic('focus') +
          '选区域</button></div><div id="zoneInfo" hidden>正在专注这一角<br>回到整桌可使用暂存托盘</div>',
      );
      $('dockBoxes').onclick = () => openBoxes();
      $('dockFocus').onclick = openFocus;
      dock.append($('shelfPanel'));
      $('shelfTotal').insertAdjacentHTML('beforebegin', '<strong>暂存托盘</strong>');
      $('tool-plus').before(
        Object.assign(document.createElement('output'), {
          id: 'zoomLevel',
          title: '相对全览的缩放比例',
        }),
      );
      on($('field'), 'contextmenu', freeMenu);
      on($('field'), 'dblclick', (e) => {
        if (e.button !== 0 || desk.busy() || data.calm.pickup) return;
        if (desk.selectAt(e)) desk.inspect();
        else desk.fit();
      });
    } else {
      app.querySelector('.tray').prepend(dock);
      on($('mat'), 'wheel', guidedZoom, { passive: false });
      on($('pieces'), 'contextmenu', guidedMenu);
    }
    on(window, 'keydown', keydown, { capture: true });
    on(
      window,
      'pointerdown',
      (e) => {
        if (menu && !menu.contains(e.target)) closeMenu();
      },
      { capture: true },
    );
    on(window, 'blur', closeMenu);
    on(window, 'resize', closeMenu);
    on(window, 'wheel', closeMenu, { passive: true });
  }
  function zoom(ratio) {
    const out = $('zoomLevel');
    const value = Math.round(ratio * 100) + '%';
    if (out && out.value !== value) out.value = value;
  }
  return { mount, decorate, sync, dispose, toggle, zoom };
})();
