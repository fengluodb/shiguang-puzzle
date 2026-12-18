const macStudio = (() => {
  const { button, escape, invoke } = album;
  const palettes = ['#fdf9ef', '#e5c49e', '#493b32', '#325548', '#252727', '#fff'];
  const scenes = [
    ['清晨窗台', 'oak', 2, false, 1.05],
    ['雨天书房', 'walnut', 1, false, 0.95],
    ['森林午后', 'felt', 2, false, 1],
    ['深夜独处', 'night', 4, true, 0.85],
    ['冬日暖炉', 'linen', 3, false, 0.96],
    ['海边黄昏', 'oak', 0, false, 1.06],
  ];
  function settings() {
    app.querySelector('.profile h1').textContent = '偏好设置';
    app.querySelector('.profile .list').insertAdjacentHTML(
      'afterend',
      `<div class="list">
    ${button('customize', ic('texture') + '拼图桌与氛围<span>' + ic('right') + '</span>')}
    ${button('backup', ic('box') + '本地备份与恢复<span>' + ic('right') + '</span>')}
    ${button('exports', ic('image') + '打开导出目录<span>' + ic('right') + '</span>')}</div>`,
    );
  }
  function apply() {
    if (screenId !== 'game') return;
    const m = data.mac;
    app.style.setProperty('--ratio', album.ratio());
    app.style.setProperty('--ref', m.reference + '%');
    app.style.setProperty('--lightness', m.brightness);
    if (m.width) app.style.setProperty('--dock', 'min(' + m.width + 'px, 32vw)');
    else app.style.removeProperty('--dock');
  }
  function prepare() {
    apply();
    app.classList.toggle('folded', !!data.mac.folded);
  }
  function mount() {
    apply();
    if (data.mac.folded) {
      app.classList.add('folded');
      if (free) $('shelfPanel').hidden = true;
    }
    app
      .querySelector('.extras')
      .insertAdjacentHTML(
        'afterbegin',
        `<button class="round" title="拼图桌偏好" aria-label="拼图桌偏好" data-click="customize">${ic('sun')}</button>`,
      );
    if (!free) return;
    const dock = $('rightDock');
    dock.insertAdjacentHTML(
      'afterbegin',
      '<div id="dockHandle" title="拖动调整侧栏宽度，双击复位"></div>',
    );
    const handle = $('dockHandle');
    handle.onpointerdown = (e) => {
      if (e.button === 0) handle.setPointerCapture(e.pointerId);
    };
    handle.onpointermove = (e) => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      data.mac.width = Math.round(Math.max(194, Math.min(370, innerWidth - e.clientX - 16)));
      apply();
    };
    handle.onlostpointercapture = () => save();
    handle.ondblclick = () => {
      data.mac.width = 0;
      apply();
      save();
    };
  }
  function customize() {
    const previous =
      modal.open && modal.classList.contains('preferencesMac') ? Number(modal.dataset.tab) : 0;
    const m = data.mac;
    const range = (k, label, min, max, step) =>
      `<label class="controlLine">${label}<input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${m[k]}" data-pref="${k}"><output></output></label>`;
    dialog(
      head('我的拼图桌') +
        `<div class="segments" id="prefTabs"><button>窗边氛围</button><button>拼图手感</button><button>习惯与收藏</button></div>
    <section id="moods"><div class="sceneChoices">${scenes.map(([label], i) => button('preset:' + i, '<img alt="" src="thumbs/' + ['balcony', 'books', 'garden', 'camp', 'kotatsu', 'coast'][i] + '.jpg"><b>' + label + '</b>')).join('')}</div>
   ${calm.options()}${range('brightness', '桌面亮度', 0.65, 1.2, 0.05)}</section>
   <section id="handling"><div class="calmOptions"></div>${free && screenId === 'game' ? '<button class="secondary" id="matchMat">根据画面推荐桌布</button>' : ''}<h3>碎片吸附</h3><div class="segments">${['精确', '自然', '宽松'].map((t, i) => button('snap:' + i, t)).join('')}</div>
   ${range('reference', '参考图大小', 55, 100, 5)}

   ${range('shadow', '碎片阴影', 0, 1.5, 0.1)}
   ${range('edge', '拼缝轮廓', 0, 1.5, 0.1)}
   <small>自由拼图中，点击轻放后按 Esc 可放回原位。开启双指平移后，捏合或按 ⌘ 滚动可缩放。</small></section>
   <section id="habits"><div class="calmOptions"></div><div class="row"><h3>我的氛围</h3>${button('savePreset', '保存当前组合', 'link')}</div>
   <div class="presetList">${m.presets.map((p, i) => `<div>${button('loadPreset:' + i, escape(p.name))}${button('delPreset:' + i, '×')}</div>`).join('') || '<small>保存桌面材质、亮度、声音和拼图偏好。</small>'}</div>
   </section>${button('donePrefs', '完成', 'cta')}`,
    );
    modal.className = 'preferencesMac';
    const sections = Array.from(modal.querySelectorAll('section'));
    const tabs = Array.from($('prefTabs').children);
    function show(index) {
      modal.dataset.tab = index;
      sections.forEach((node, k) => (node.hidden = k !== index));
      tabs.forEach((node, k) => node.setAttribute('aria-pressed', k === index));
      modal.scrollTop = 0;
    }
    tabs.forEach((node, k) => (node.onclick = () => show(k)));
    for (const [section, keys] of [
      [
        'handling',
        ['stock', 'zoomRate', 'loupe', 'lensScale', 'pickup', 'pan', 'joinAudio', 'moveAudio'],
      ],
      ['habits', ['breakEvery', 'intro', 'resumeGlow', 'keepSound']],
    ]) {
      const list = $(section).querySelector('.calmOptions');
      for (const key of keys)
        list.append(modal.querySelector('[data-calm="' + key + '"]').parentElement);
    }
    const scenesUI = $('moods').querySelectorAll('[data-click]');
    const highlight = () =>
      scenesUI.forEach((node, i) =>
        node.setAttribute(
          'aria-pressed',
          data.calm.light === [0, 1, 2, 4, 3, 6][i] && data.finish === scenes[i][1],
        ),
      );
    highlight();
    $('moods').onchange = highlight;
    show(previous || 0);
    calm.bindOptions();
    if ($('matchMat'))
      $('matchMat').onclick = async (e) => {
        const b = e.currentTarget,
          photo = desk.photo;
        try {
          await workspace.prepareColor(photo);
          if (!b.isConnected || !modal.open) return;
          const rgb = workspace.colors.get(photo),
            avg = (k) => rgb.reduce((s, v) => s + v[k], 0) / rgb.length;
          const [r, g, blue] = [0, 1, 2].map(avg);
          const [value, name] =
            r + g + blue > 545
              ? ['walnut', '胡桃木']
              : r + g + blue < 275
                ? ['linen', '亚麻']
                : r > blue + 18
                  ? ['felt', '绿绒']
                  : ['oak', '橡木'];
          b.textContent = '推荐「' + name + '」 · 点击应用';
          b.onclick = () => {
            data.finish = value;
            data.room = -2;
            sync();
          };
        } catch {
          b.textContent = '暂时无法分析画面';
        }
      };
    modal.querySelectorAll('[data-pref]').forEach((node) => {
      const key = node.dataset.pref;
      const update = () =>
        (node.nextElementSibling.value =
          (key === 'reference' ? m[key] : Math.round(m[key] * 100)) + '%');
      update();
      node.oninput = () => {
        m[key] = Number(node.value);
        update();
        apply();
      };
      node.onchange = () => {
        save();
        desk?.restyle();
      };
    });
    modal
      .querySelectorAll('[data-click^="snap:"]')
      .forEach((b, i) => b.setAttribute('aria-pressed', [0.62, 1, 1.48][i] === m.snap));
  }
  function sync() {
    save();
    apply();
    if (screenId === 'game') {
      document.body.classList.toggle('night', data.quiet.night);
      applyRoom();
      desk?.restyle();
      sound.sync();
    }
    customize();
  }
  function result() {
    const j = data.collection[entryKey];
    app.querySelector('.dedication h1').textContent = j.title || album.rawName(id);
    windowLight.gallery(j);
    $('framed').style.setProperty('--artRatio', album.ratio());
    $('framed').classList.toggle('rectArt', album.ratio() !== 1);
    app
      .querySelector('.memory-links')
      .insertAdjacentHTML('beforeend', button('souvenir', ic('image') + '纪念卡'));
  }
  function draw(c, pic, x, y, w, h, cover) {
    const factor = (cover ? Math.max : Math.min)(w / pic.width, h / pic.height);
    const iw = pic.width * factor,
      ih = pic.height * factor;
    c.drawImage(pic, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  async function souvenir() {
    const j = data.collection[entryKey];
    const pic = data.designs[id]
      ? await album.full(data.designs[id].key)
      : await album.image(images[id]);
    if (screenId !== 'result' || data.collection[entryKey] !== j) return;
    dialog(
      head('时光纪念卡') +
        `<div class="cardEditor"><canvas id="printPreview" width="1600" height="2000"></canvas><div class="cropForm">
    <label>作品名称<input id="cardTitle" maxlength="36"></label>
    <label>此刻的心情<textarea id="cardNote" rows="3" maxlength="56"></textarea></label>
    <label class="minimalCard"><input type="checkbox" id="minimalCard">只保留画作与日期</label><b>卡片边框</b><div class="segments" id="cardStyle">${frameNames.map((name, i) => button('frame:' + i, name)).join('')}</div>
    <button class="cta" id="savePrint">保存高清纪念卡</button><button class="secondary" id="wall">导出 4K 壁纸</button>
    <small>PNG 将保存在「图片 / 拾光拼图」</small>${button('exports', '打开导出目录', 'link')}<output id="exportStatus"></output>
    </div></div>`,
    );
    modal.className = 'cropDialog';
    const title = $('cardTitle'),
      note = $('cardNote'),
      card = $('printPreview');
    title.value = j.card?.title ?? j.title ?? album.rawName(id);
    note.value = j.card?.note ?? (j.note || lines[id]).slice(0, 56);
    let frame = j.card?.frame ?? j.frame ?? 0;
    const minimal = $('minimalCard');
    minimal.checked = !!j.card?.minimal;
    const paint = () => {
      const c = card.getContext('2d');
      c.fillStyle = palettes[frame];
      c.fillRect(0, 0, 1600, 2000);
      c.fillStyle = frame > 1 ? '#ffffff26' : '#93784a38';
      c.strokeStyle = c.fillStyle;
      c.lineWidth = 3;
      c.strokeRect(42, 42, 1516, 1916);
      c.textAlign = 'center';
      c.fillStyle = frame > 1 && frame !== 5 ? '#fff8e6' : '#304d40';
      if (minimal.checked) {
        draw(c, pic, 86, 105, 1428, 1610, false);
        c.font = '46px Songti SC,serif';
        c.fillText(dateLabel(j), 800, 1850);
      } else {
        c.font = '46px Songti SC, serif';
        c.fillText('拾  光  拼  图', 800, 137);
        draw(c, pic, 112, 207, 1376, 1152, false);
        c.font = 'bold 78px Songti SC,serif';
        c.fillText(title.value, 800, 1492, 1350);
        c.font = '39px PingFang SC,sans-serif';
        c.fillText(
          [dateLabel(j), j.h.length + ' 片', j.lightName, durationLabel(j.elapsed || 0)]
            .filter(Boolean)
            .join('  ·  '),
          800,
          1587,
          1360,
        );
        c.font = '48px Songti SC,serif';
        const text = Array.from(note.value.replace(/\s+/g, ' '));
        for (let i = 0; i < text.length; i += 24)
          c.fillText(text.slice(i, i + 24).join(''), 800, 1700 + (i / 24) * 66, 1360);
        c.font = '34px Songti SC,serif';
        c.fillText('慢慢拼，慢慢生活。', 800, 1920);
      }
      for (const [i, b] of Array.from($('cardStyle').children).entries())
        b.setAttribute('aria-pressed', i === frame);
    };
    minimal.onchange = () => {
      title.disabled = note.disabled = minimal.checked;
      paint();
    };
    minimal.onchange();
    title.oninput = note.oninput = paint;
    album.actions.frame = (i) => {
      frame = +i;
      paint();
    };
    paint();
    const out = $('exportStatus');
    async function write(kind, node) {
      node.disabled = true;
      out.textContent = '正在保存…';
      try {
        j.card = { title: title.value, note: note.value, frame, minimal: minimal.checked };
        save();
        let output = card;
        if (kind === 'wall') {
          output = album.canvas(3840, 2160);
          const c = output.getContext('2d');
          c.fillStyle = palettes[frame];
          c.fillRect(0, 0, 3840, 2160);
          draw(c, pic, 0, 0, 3840, 2160, false);
        }
        await invoke('export_png', { kind, encoded: output.toDataURL('image/png').split(',')[1] });
        out.textContent = '已保存到「图片 / 拾光拼图」';
      } catch (e) {
        out.textContent = '保存失败，请检查图片文件夹权限';
      } finally {
        node.disabled = false;
      }
    }
    $('savePrint').onclick = (e) => write('card', e.target);
    $('wall').onclick = (e) => write('wall', e.target);
  }
  Object.assign(album.actions, {
    customize,
    souvenir,
    exports: () => invoke('reveal_exports'),
    snap: (i) => {
      data.mac.snap = [0.62, 1, 1.48][i];
      sync();
    },
    preset: (i) => {
      spaces.theme(i, data);
      sync();
    },
    savePreset: () =>
      album.promptName('保存当前氛围', '我的午后', (name) => {
        const { presets, ...mac } = data.mac;
        presets.push({
          name,
          mac,
          finish: data.finish,
          room: data.room,
          quiet: { ...data.quiet },
          stock: data.calm.stock,
          light: data.calm.light,
          mute: data.mute,
        });
        sync();
      }),
    loadPreset: (i) => {
      const a = data.mac.presets[i];
      Object.assign(data.mac, a.mac);
      Object.assign(data, { finish: a.finish, room: a.room, mute: a.mute });
      Object.assign(data.quiet, { layers: null }, a.quiet);
      data.calm.stock = a.stock ?? data.calm.stock;
      data.calm.light = a.light ?? -1;
      sync();
    },
    delPreset: (i) => {
      data.mac.presets.splice(i, 1);
      sync();
    },
    donePrefs: () => modal.close(),
  });
  function theme(i, state) {
    const [, finish, scene, night, brightness] = scenes[i];
    state.room = -2;
    state.finish = finish;
    const [layers, instrument, music] = [
      [[0, 0, 60, 0, 0, 0], 0, 16],
      [[0, 84, 10, 0, 0, 0], 0, 9],
      [[0, 0, 88, 0, 0, 0], 1, 12],
      [[0, 0, 0, 0, 0, 10], 0, 9],
      [[0, 0, 0, 72, 0, 22], 2, 0],
      [[85, 0, 6, 0, 0, 0], 2, 7],
    ][i];
    Object.assign(state.quiet, { scene, night, layers, instrument, music });
    state.calm.light = [0, 1, 2, 4, 3, 6][i];
    state.mac.brightness = brightness;
  }
  return { prepare, mount, settings, result, theme };
})();
