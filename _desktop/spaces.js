const spaces = (() => {
  const themes = [
    ['清晨窗台', 'balcony', 'plant coffee book', '#cea478'],
    ['雨天书房', 'books', 'book tea lamp', '#855943'],
    ['森林小屋', 'garden', 'plant tea cone', '#698376'],
    ['深夜独处', 'camp', 'lamp coffee book', '#3f4149'],
    ['冬日暖炉', 'kotatsu', 'candle tea cone', '#c7946b'],
    ['海边假日', 'coast', 'shell coffee plant', '#dfb990'],
  ];
  const shades = [
    ['鼠尾草', '#93a896'],
    ['奶油白', '#f5e6c8'],
    ['雾蓝', '#94b1bc'],
    ['炭灰', '#434b50'],
    ['亚麻', '#ccae87'],
  ];
  const defaults = () => ({
    theme: 0,
    decor: false,
    cat: false,
    positions: {},
    disabled: [],
    pad: false,
    scale: 1.12,
    shade: 0,
    map: false,
    x: 0,
    y: 0,
    lock: false,
    stereo: 45,
  });
  function init() {
    // Earlier versions enabled the mat when editing it and props when switching
    // themes. Migrate each setting once, preserving all other customizations.
    if (data.padOptInVersion && data.decorOptInVersion) return;
    for (const entry of [
      data,
      data.newSpace,
      ...Object.values(data.jobs),
      ...(data.spaces || []).map((s) => s.state),
    ]) {
      if (!entry?.corner) continue;
      if (!data.padOptInVersion) entry.corner.pad = false;
      if (!data.decorOptInVersion) entry.corner.decor = false;
    }
    data.padOptInVersion = 1;
    data.decorOptInVersion = 1;
  }
  const current = () => (data.corner ??= defaults());
  let listening, stage, rects;
  const strength = () => (listening?.corner || current()).stereo / 100;
  function theme(i, state) {
    macStudio.theme(i, state);
    state.corner ??= defaults();
    Object.assign(state.corner, { theme: i, positions: {}, disabled: [] });
    if (state === data && screenId === 'game') mount();
  }
  function capture() {
    job.corner = structuredClone(current());
  }
  function layout(states) {
    const existing = job.trays || [];
    job.trays = [];
    for (const { name, ...p } of states) {
      job.boxes ??= ['暂存'];
      if (!job.boxes.includes(name)) job.boxes.push(name);
      const k = job.boxes.indexOf(name) + 1;
      job.trays.push({ ...p, k, order: existing.find((t) => t.k === k)?.order });
    }
  }
  function restore() {
    if (job.corner) data.corner = structuredClone(job.corner);
    else if (calm.fresh) {
      const preset = data.newSpace;
      if (preset) {
        const {
          corner,
          room,
          finish,
          stillLight,
          mac,
          calm: prefs,
          quiet,
        } = structuredClone(preset);
        Object.assign(data, { corner, room, finish, stillLight });
        Object.assign(data.mac, mac);
        Object.assign(data.calm, prefs);
        Object.assign(data.quiet, quiet);
        if (free) {
          layout(preset.trays);
          job.underlay = preset.underlay;
        }
      } else data.corner = defaults();
    } else data.corner = defaults();
  }
  function snapshot() {
    const { presets, ...mac } = data.mac,
      { mixes, ...prefs } = data.calm;
    const active = screenId === 'game' && free;
    const trays = active
      ? (job.trays || []).map(({ k, order, ...p }) => ({ ...p, name: job.boxes[k - 1] }))
      : data.newSpace?.trays || [];
    return structuredClone({
      mac,
      calm: prefs,
      quiet: { ...data.quiet, layers: mixer.levels() },
      room: data.room,
      finish: data.finish,
      stillLight: data.stillLight,
      corner: screenId === 'game' ? current() : { ...current(), pad: false, decor: false },
      trays,
      underlay: active ? job.underlay || 0 : data.newSpace?.underlay || 0,
    });
  }
  function apply(draft) {
    const {
      mac,
      calm: prefs,
      quiet,
      room,
      finish,
      stillLight,
      corner,
      trays: panels,
      underlay,
    } = structuredClone(draft);
    Object.assign(data, { room, finish, stillLight, corner });
    Object.assign(data.mac, mac);
    Object.assign(data.calm, prefs);
    Object.assign(data.quiet, quiet);
    if (screenId !== 'game') data.newSpace = structuredClone(draft);
    if (screenId === 'game') {
      document.body.classList.toggle('night', quiet.night);
      app.classList.toggle('hushed', !!prefs.hush);
      if (free) {
        desk?.tableTop.arm(false);
        layout(panels);
        job.underlay = underlay;
        trays.mount();
      }
      macStudio.prepare();
      applyRoom();
      mount();
      desk?.restyle();
      sound.sync();
    }
    save();
  }
  function petCat(node) {
    if (!node || !calm.motion() || data.stillLight) return;
    const head = node.querySelector('.catHead');
    head.animate(
      [
        { transform: 'translateY(0)' },
        { transform: 'translate(4px,-10px) rotate(5deg)' },
        { transform: 'translateY(0)' },
      ],
      { duration: 1650, easing: 'ease-in-out' },
    );
  }
  function pet(e) {
    const cat = stage?.querySelector('.cat');
    if (!cat) return false;
    const b = cat.getBoundingClientRect();
    if (
      !b.width ||
      Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2) > b.width * 0.4
    )
      return false;
    petCat(cat);
    return true;
  }
  function decorate(el, c, edit = false) {
    el.replaceChildren();
    if (!c.decor) return;
    const items = themes[c.theme][2].split(' ').concat('cat');
    const positions = [
      [5, 10],
      [94, 16],
      [4, 88],
      [92, 87],
    ];
    items.forEach((key, i) => {
      if (key === 'cat' ? !c.cat : c.disabled.includes(key)) return;
      const prop = document.createElement('div');
      prop.className = 'prop ' + key;
      prop.title = cornerArt.names[key];
      prop.innerHTML = cornerArt.svg(key);
      const place = ([x, y]) => {
        prop.style.left = x + '%';
        prop.style.setProperty('--propX', [10, 69, 29, 89][i] + '%');
        prop.style.top = y + '%';
      };
      place(c.positions[key] || positions[i]);
      el.append(prop);
      if (edit) {
        let start;
        prop.onpointerdown = (e) => {
          if (e.button) return;
          start = e;
          prop.setPointerCapture(e.pointerId);
        };
        prop.onpointermove = (e) => {
          if (!start || Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 3)
            return;
          const b = el.getBoundingClientRect(),
            v = (x, n) => Math.min(97, Math.max(3, (x / n) * 100));
          place(
            (c.positions[key] = [v(e.clientX - b.left, b.width), v(e.clientY - b.top, b.height)]),
          );
        };
        prop.onlostpointercapture = () => (start = null);
      }
      if (key === 'cat') prop.onclick = () => petCat(prop);
    });
  }
  function motion() {
    for (const el of document.querySelectorAll('.stageProps,.spaceView,.enjoy'))
      el.classList.toggle(
        'stilled',
        document.hidden ||
          !calm.motion() ||
          !!data.stillLight ||
          app.classList.contains('onBreak') ||
          (el === stage && modal.open),
      );
  }
  function mount() {
    if (!$('field')) return;
    stage?.remove();
    dispose();
    if (!current().decor) return;
    stage = document.createElement('div');
    stage.className = 'stageProps';
    stage.setAttribute('aria-hidden', 'true');
    $('field').before(stage);
    decorate(stage, current());
    motion();
  }
  function fade(e) {
    if (!stage) return;
    if (!e) {
      for (const [p] of rects || []) p.classList.remove('dimmed');
      rects = null;
      return;
    }
    rects ??= Array.from(stage.children, (p) => [p, p.getBoundingClientRect()]);
    for (const [p, b] of rects)
      p.classList.toggle(
        'dimmed',
        e.clientX > b.left - 50 &&
          e.clientX < b.right + 50 &&
          e.clientY > b.top - 50 &&
          e.clientY < b.bottom + 50,
      );
  }
  function dispose() {
    stage = null;
    rects = null;
  }
  document.addEventListener('visibilitychange', motion);
  function stop() {
    if (!listening) return;
    listening = null;
    sound.enter(screenId === 'game' || screenId === 'result');
  }
  function enjoy(draft) {
    draft.silent = !!(data.mute || data.calm.hush);
    listening = draft;
    const [name, img, , wood] = themes[draft.corner.theme];
    dialog(
      `<section class="enjoy" style="--wood:${wood}" data-weather="${draft.corner.theme}"><div class="viewOutside" style="background-image:url('${img}.jpg')"><i></i></div><div class="sill"></div><div id="lifeStill"></div><div class="enjoyBar"><b>${name}</b><button id="enjoyAudio"></button><button id="backFromRest">${screenId === 'game' ? '继续拼图' : '回到首页'}　Esc</button></div></section>`,
    );
    modal.className = 'spaceRest';
    decorate($('lifeStill'), draft.corner);
    const audio = () => {
      $('enjoyAudio').textContent = draft.silent ? '打开声音' : '静音';
      sound.enter(true);
    };
    $('enjoyAudio').onclick = () => {
      draft.silent = !draft.silent;
      audio();
    };
    $('backFromRest').onclick = () => modal.close();
    motion();
    audio();
  }
  function open() {
    if (desk?.busy() || modal.open) return;
    let draft = screenId !== 'game' && data.newSpace ? structuredClone(data.newSpace) : snapshot();
    data.spaces ??= [];
    const game = screenId === 'game',
      full = !game || free;
    dialog(
      head('我的空间') +
        `<div id="sceneTiles">${themes.map(([title, file], i) => `<button data-space="${i}"><img src="thumbs/${file}.jpg" alt="">${title}</button>`).join('')}</div>
 <div class="spaceColumns"><section><div class="spaceView"><div id="previewPad"></div><div id="propEdit"></div></div>
 <div id="objectSwitch"></div><small id="decorHelp"></small>
 <label class="stereoLine">立体声<input id="direction" type="range" min="0" max="100"><output id="panAmount"></output></label>
 <div class="spacePair"><input id="spaceName" maxlength="18" placeholder="给这个角落取个名字" aria-label="空间名称"><button id="saveSpace">保存空间</button></div>
 <div id="savedSpaces"></div></section>
 <section id="matOptions"></section></div>
 <footer class="spaceActions"><button id="enjoy">静享模式</button>${game ? '' : '<button id="toSaves">继续存档</button><button id="toLibrary">选图开拼</button>'}<button id="applySpace">${game ? '应用到拼图桌' : '设为新局默认'}</button></footer>`,
    );
    modal.className = 'spaceEditor';
    motion();
    const closed = () => {
      if (modal.open) return;
      modal.removeEventListener('close', closed);
      stop();
      motion();
    };
    modal.addEventListener('close', closed);
    const btn = (id, label, on) => `<button id="${id}" aria-pressed="${!!on}">${label}</button>`;
    function render() {
      const c = draft.corner;
      modal.querySelectorAll('[data-space]').forEach((b, i) => {
        b.setAttribute('aria-pressed', i === c.theme);
        b.onclick = () => {
          theme(i, draft);
          render();
        };
      });
      const view = modal.querySelector('.spaceView');
      view.style.setProperty('--wood', themes[c.theme][3]);
      decorate($('propEdit'), c, true);
      const pad = $('previewPad');
      pad.hidden = !c.pad;
      pad.style.background = shades[c.shade][1];
      pad.style.width = c.scale * 27 + '%';
      const items = themes[c.theme][2].split(' ');
      $('objectSwitch').innerHTML =
        btn('decor', c.decor ? '摆件 · 已开启' : '摆件 · 已关闭', c.decor) +
        (c.decor
          ? items.map((k) => btn('obj' + k, cornerArt.names[k], !c.disabled.includes(k))).join('') +
            btn('petCat', '团子', c.cat)
          : '');
      $('decorHelp').textContent = c.decor
        ? '拖动预览中的物件调整位置。小窗与纯净模式自动收起摆件。'
        : '开启后可挑选桌面摆件，也可以让小猫团子陪你拼图。';
      toggle('decor', 'decor');
      if (c.decor) {
        toggle('petCat', 'cat');
        for (const k of items)
          $('obj' + k).onclick = () => {
            c.disabled = c.disabled.includes(k)
              ? c.disabled.filter((v) => v !== k)
              : [...c.disabled, k];
            render();
          };
      }
      $('direction').value = c.stereo;
      $('direction').oninput = () => {
        c.stereo = +$('direction').value;
        $('panAmount').textContent = c.stereo ? c.stereo + '%' : '关闭';
      };
      $('direction').oninput();
      $('matOptions').innerHTML = `<div>
 ${btn('padOn', c.pad ? '拼图垫 · 已开启' : '拼图垫 · 已关闭', c.pad)}
 ${c.pad ? btn('lockPad', c.lock ? '位置已锁定' : '锁定位置', c.lock) : ''}</div>
 ${
   c.pad
     ? ` <div id="swatches">${shades.map(([t, col], i) => `<button title="${t}" aria-label="${t}" aria-pressed="${c.shade === i}" style="--tint:${col}"></button>`).join('')}</div>
 <label>边距<input id="padSize" type="range" min="100" max="150" step="2" value="${Math.round(c.scale * 100)}"></label>
`
     : ''
 }
 <label>原图底板<input id="floorLevel" type="range" min="0" max="40" step="5" value="${draft.underlay * 100}"></label>
 <div>${btn('mapOn', '小地图 · N', c.map)}${c.pad ? '<button id="padReset">垫子归中</button>' : ''}</div>
 ${c.pad && game && free && !job.zone ? '<div><button id="movePad">移动垫子</button><button id="centerPad">定位 · G</button></div>' : ''}
 <small>${!full || (game && job.zone) ? '拼图垫与收纳盘用于自由拼图整桌。' : '长按碎片或按 R 翻找，按住 I 细看。在「分类」中选一个盒子，点「摆到桌面」即可打开收纳盘。'}</small>`;
      function toggle(id, key) {
        $(id).onclick = () => {
          c[key] = !c[key];
          render();
          $(id).focus({ preventScroll: true });
        };
      }
      toggle('padOn', 'pad');
      toggle('mapOn', 'map');
      $('floorLevel').oninput = (e) => (draft.underlay = +e.target.value / 100);
      motion();
      if (!c.pad) return;
      toggle('lockPad', 'lock');
      $('swatches')
        .querySelectorAll('button')
        .forEach(
          (b, i) =>
            (b.onclick = () => {
              c.shade = i;

              render();
            }),
        );
      $('padSize').oninput = (e) => {
        c.scale = +e.target.value / 100;

        pad.style.width = c.scale * 27 + '%';
      };
      $('padReset').disabled = c.lock;
      $('padReset').onclick = () => {
        c.x = c.y = 0;
        render();
      };
      if ($('movePad')) {
        $('movePad').disabled = c.lock;
        $('movePad').onclick = () => {
          commit();
          desk.tableTop.arm();
        };
        $('centerPad').onclick = () => {
          commit();
          desk.tableTop.center();
        };
      }
    }
    function bank() {
      const list = $('savedSpaces');
      list.replaceChildren();
      data.spaces.forEach(({ name, state }, i) => {
        const row = document.createElement('div');
        row.innerHTML = '<button></button><button title="删除空间">×</button>';
        row.firstChild.textContent = name;
        row.firstChild.onclick = () => {
          draft = structuredClone(state);
          $('spaceName').value = name;
          render();
        };
        row.lastChild.onclick = (e) => {
          if (e.target.textContent === '×') {
            e.target.textContent = '确认删除';
            return;
          }
          data.spaces.splice(i, 1);
          save();
          bank();
        };
        list.append(row);
      });
    }
    function commit() {
      modal.close();
      apply(draft);
    }
    $('saveSpace').onclick = () => {
      const name = $('spaceName').value.trim() || themes[draft.corner.theme][0];
      const i = data.spaces.findIndex((s) => s.name === name);
      data.spaces[i < 0 ? data.spaces.length : i] = { name, state: structuredClone(draft) };
      save();
      bank();
      $('saveSpace').textContent = '已保存';
      setTimeout(() => {
        if ($('saveSpace')) $('saveSpace').textContent = '保存空间';
      }, 1400);
    };
    $('applySpace').onclick = commit;
    $('enjoy').onclick = () => enjoy(draft);
    if (!game) {
      $('toSaves').onclick = () => {
        modal.close();
        go('saves');
      };
      $('toLibrary').onclick = () => {
        commit();
        go('library');
      };
    }
    render();
    bank();
  }
  return {
    init,
    open,
    restore,
    capture,
    mount,
    dispose,
    fade,
    pet,
    theme,
    current,
    motion,
    strength,
    shades,
    get listening() {
      return listening;
    },
  };
})();
