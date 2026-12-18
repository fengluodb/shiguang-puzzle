const album = (() => {
  const invoke = (cmd, args) => window.__TAURI__.core.invoke(cmd, args);
  const escape = (v) =>
    String(v ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const uid = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
  const rows = () => data.designs[id]?.rows || n;
  const ratio = (i = id) => data.designs[i]?.ratio || 1;
  const rawName = (i) => data.designs[i]?.name || names[i];
  const asset = (key, small = false) =>
    window.__TAURI__.core.convertFileSrc((small ? 'thumb-' : 'photo-') + key, 'shiguang');
  const sorted = () => Object.entries(data.jobs).sort(([, a], [, b]) => b.ts - a.ts);
  const keyOf = (j) => j && Object.keys(data.jobs).find((k) => data.jobs[k] === j);
  const base = (i, size, f) => i + '-' + size + (f ? '-free' : '');
  function key(i, size, f) {
    const k = base(i, size, f);
    if (album.active === k || album.active?.startsWith(k + '~')) return album.active;
    return sorted().find(([, j]) => j.id === i && j.n === size && !!j.free === f)?.[0] || k;
  }
  const button = (action, text, cls = '') =>
    `<button type="button" class="${cls}" data-click="${action}">${text}</button>`;
  const iconButton = (action, icon, label) =>
    `<button type="button" data-click="${action}" aria-label="${label}" title="${label}">${ic(icon)}</button>`;
  const canvas = (w, h) =>
    Object.assign(document.createElement('canvas'), {
      width: Math.round(w),
      height: Math.round(h),
    });
  function thumbnailOf(img) {
    const scale = Math.min(1, 440 / Math.max(img.width, img.height)),
      c = canvas(img.width * scale, img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82).split(',')[1];
  }
  const readFile = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  async function image(src) {
    const pic = new Image();
    pic.src = src;
    await pic.decode();
    return pic;
  }
  async function full(key) {
    return image(await invoke('read_photo', { key }));
  }
  let selectedAlbum = 'all',
    order = 'recent',
    phase = 'all',
    saving = false,
    edit = null;
  function register(i, d) {
    names[i] = escape(d.name);
    images[i] = asset(d.key);
    lines[i] = '把这一刻，拼成一幅画。';
    themes[i] = '我的相册';
    regionLabels[i] = regionLabels[4];
  }
  function init() {
    data.photos ??= [];
    data.folders ??= [];
    data.designs ??= {};
    data.serial ??= 100;
    data.mac ??= {
      snap: 1,
      shadow: 1,
      edge: 1,
      brightness: 1,
      width: 0,
      folded: false,
      reference: 100,
      presets: [],
    };
    for (const [i, d] of Object.entries(data.designs)) register(+i, d);
    $('file').multiple = true;
    $('file').onchange = (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      batch(files);
    };
    document.addEventListener('click', (e) => {
      const node = e.target.closest('[data-click]');
      if (!node) return;
      const [op, arg] = node.dataset.click.split(':');
      Promise.resolve()
        .then(() => actions[op](arg, node))
        .catch((err) => {
          console.error(err);
          toast('未能完成操作，请检查本地文件和磁盘空间');
        });
    });
    document.addEventListener('dragover', (e) => {
      if (e.dataTransfer.types.includes('Files')) {
        e.preventDefault();
        if (!modal.open && ['home', 'albums', 'library'].includes(screenId)) {
          e.dataTransfer.dropEffect = 'copy';
          document.body.classList.add('dropPhotos');
        }
      }
    });
    document.addEventListener('dragleave', (e) => {
      if (!e.relatedTarget) document.body.classList.remove('dropPhotos');
    });
    document.addEventListener('drop', (e) => {
      e.preventDefault();
      document.body.classList.remove('dropPhotos');
      if (!modal.open && ['home', 'albums', 'library'].includes(screenId))
        batch([...e.dataTransfer.files]);
    });
  }
  async function persist(discard = []) {
    desktopStorage.setItem(storeKey, JSON.stringify(data), discard);
    await desktopStorage.flushed();
  }
  function promptName(heading, value, fn) {
    dialog(
      head(heading) +
        '<form id="titleForm"><input id="newName" required maxlength="36" autocomplete="off"><button class="cta">确定</button></form>',
    );
    $('newName').value = value;
    $('newName').select();
    $('titleForm').onsubmit = (e) => {
      e.preventDefault();
      const text = $('newName').value.trim();
      if (!text) return;
      $('titleForm').querySelector('button').disabled = true;
      modal.close();
      fn(text);
    };
  }
  function confirmAction(heading, text, label, fn) {
    dialog(
      head(heading) +
        '<p>' +
        escape(text) +
        '</p><button class="cta" id="commitAction">' +
        label +
        '</button><button class="secondary" onclick="modal.close()">取消</button>',
    );
    $('commitAction').onclick = async () => {
      $('commitAction').disabled = true;
      modal.close();
      try {
        await fn();
      } catch (e) {
        toast('操作未完成，请检查本地存储');
        console.error(e);
      }
    };
  }
  const photo = (k) => data.photos.find((a) => a.key === k);
  const folder = (k) => data.folders.find((a) => a.key === k);
  const related = (p, store) =>
    Object.values(store).some((j) => data.designs[j.id]?.source === p.key);
  const status = (p) =>
    related(p, data.jobs) ? '正在拼' : related(p, data.collection) ? '已完成' : '未开始';
  async function batch(files) {
    if (!files.length || saving) return;
    if (screenId !== 'albums') {
      selectedAlbum = 'all';
      go('albums');
    }
    const dest = folder(selectedAlbum)?.key || '';
    saving = true;
    phase = 'all';
    if (!dest) selectedAlbum = 'all';
    let loaded = 0;
    try {
      for (const [i, file] of files.entries()) {
        toast('正在导入 ' + (i + 1) + ' / ' + files.length);
        if (
          !/^image\/(png|jpeg|webp|heic|heif|avif|gif)$/.test(file.type) ||
          file.size > 64 * 1024 * 1024
        )
          continue;
        const url = URL.createObjectURL(file);
        try {
          const pic = await image(url),
            k = uid();
          const item = {
            key: k,
            folder: folder(dest)?.key || '',
            name: file.name.replace(/\.[^.]+$/, '').slice(0, 36) || '照片',
            ts: Date.now(),
            w: pic.width,
            h: pic.height,
          };
          await invoke('import_photo', {
            key: k,
            mime: file.type,
            original: await readFile(file),
            thumb: thumbnailOf(pic),
          });
          data.photos.unshift(item);
          try {
            await persist();
          } catch (e) {
            data.photos.shift();
            throw e;
          }
          loaded++;
        } catch (error) {
          console.warn('照片未导入', error);
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } finally {
      saving = false;
      if (screenId === 'albums') render();
      toast(
        '已导入 ' +
          loaded +
          ' 张' +
          (files.length > loaded
            ? '，跳过 ' + (files.length - loaded) + ' 张过大、无法读取或未保存的图片'
            : ''),
      );
    }
  }
  function page() {
    const sets = [
      ['all', '全部照片', data.photos.length],
      ['liked', '我的收藏', data.photos.filter((p) => p.like).length],
      ...data.folders.map((f) => [
        f.key,
        f.name,
        data.photos.filter((p) => p.folder === f.key).length,
      ]),
    ];
    const items = data.photos
      .filter(
        (p) =>
          (selectedAlbum === 'all' ||
            (selectedAlbum === 'liked' ? p.like : p.folder === selectedAlbum)) &&
          (phase === 'all' || status(p) === phase),
      )
      .sort((a, b) => (order === 'recent' ? b.ts - a.ts : a.ts - b.ts));
    const f = folder(selectedAlbum);
    return `<section class="macPage"><div class="macTitle"><div><h1>我的相册</h1><small>照片仅保存在这台 Mac 上</small></div>
    ${button('folderNew', ic('plus') + '新建相册', 'secondary')}${button('import', ic('image') + '导入照片', 'cta')}</div>
    <div class="albumTabs">${sets.map(([k, t, num]) => button('folder:' + k, escape(t) + ' <small>' + num + '</small>', selectedAlbum === k ? 'chosen' : '')).join('')}</div>
    <div class="albumBar">${f ? button('folderName', '重命名') + button('folderDelete', '删除相册') : '<span>拖入照片，或点选一张开始制作</span>'}
    <select aria-label="拼图状态" id="phase">${['all', '未开始', '正在拼', '已完成'].map((s) => `<option value="${s}" ${s === phase ? 'selected' : ''}>${s === 'all' ? '全部状态' : s}</option>`).join('')}</select>
    ${button('sort', order === 'recent' ? '最新导入 ↓' : '最早导入 ↑')}</div>
    ${
      items.length
        ? `<div class="macGrid">${items
            .map(
              (p) => `<article class="macTile">
     <button class="photoCover" data-click="crop:${p.key}"><img loading="lazy" src="${asset(p.key, true)}" alt="${escape(p.name)}"><span>${status(p)}</span></button>
     <div class="tileLine"><b>${escape(p.name)}</b>${iconButton('like:' + p.key, 'heart', p.like ? '取消收藏' : '收藏')}${iconButton('manage:' + p.key, 'more', '管理照片')}</div>
    </article>`,
            )
            .join('')}</div>`
        : `<div class="dropArea">${ic('image')}<h2>${phase !== 'all' ? '没有符合条件的照片' : selectedAlbum === 'liked' ? '点亮照片旁的爱心' : '把喜欢的瞬间，拼成一幅画'}</h2><p>从访达拖入一张或多张照片，单张不超过 64 MB</p>${button('import', '选择本机照片', 'cta')}</div>`
    }</section>`;
  }
  function manage(k) {
    const p = photo(k);
    dialog(
      head('管理照片') +
        `<div class="photoInfo"><img src="${asset(k, true)}"><b>${escape(p.name)}</b><small>${p.w} × ${p.h}</small></div>
    <label>所属相册 <select id="movePhoto"><option value="">全部照片</option>${data.folders.map((f) => `<option value="${f.key}" ${f.key === p.folder ? 'selected' : ''}>${escape(f.name)}</option>`).join('')}</select></label>
    ${button('renamePhoto:' + k, '重命名照片', 'secondary')}${button('deletePhoto:' + k, '移除本机副本', 'secondary danger')}${button('finishPhoto:' + k, '完成', 'cta')}`,
    );
  }
  function slotCards(entries) {
    return `<div class="macGrid">${entries
      .map(([k, j]) => {
        const total = j.h.length,
          pc = Math.floor(
            100 * (j.free ? (total - j.groups.length) / (total - 1) : j.done.length / total),
          );
        return `<article class="macTile slotTile"><button class="photoCover" data-click="resume:${k}">${img(j.id, true, true)}<span>${pc}%</span></button>
     <div class="tileLine"><b>${escape(j.title)}</b>${iconButton('slot:' + k, 'more', '管理存档')}</div>
     <div class="slotMeta"><small>${j.free ? '自由' : '轻松'} · ${total} 片</small><small>${new Date(j.ts).toLocaleDateString('zh-CN')}</small></div><progress value="${pc}" max="100"></progress></article>`;
      })
      .join('')}</div>`;
  }
  function saves() {
    return `<section class="macPage"><div class="macTitle"><div><h1>正在拼</h1><small>共 ${sorted().length} 局 · 按最近游玩排序</small></div>${button('backup', '备份与恢复', 'secondary')}${button('library', ic('plus') + '新拼图', 'cta')}</div>
  ${sorted().length ? slotCards(sorted()) : '<div class="dropArea">' + ic('puzzle') + '<h2>每一次停下，都会为你留好位置</h2>' + button('library', '去选一幅画', 'cta') + '</div>'}</section>`;
  }
  function resume(k, fresh = false) {
    const j = data.jobs[k];
    id = j.id;
    free = !!j.free;
    n = j.n;
    album.active = k;
    origin = 'saves';
    album.title = j.title;
    play(fresh);
  }
  function slot(k) {
    const j = data.jobs[k];
    dialog(
      head('管理存档') +
        `<p>${escape(j.title)} · ${count(j)}</p>${button('resume:' + k, '继续拼图', 'cta')}${button('slotName:' + k, '重命名', 'secondary')}${button('another:' + k, '保留进度，另开一局', 'secondary')}${button('again:' + k, '重新开始', 'secondary')}${button('remove:' + k, '删除存档', 'secondary danger')}`,
    );
  }
  function another() {
    promptName('新存档名称', rawName(id) + ' · 新一局', (name) => {
      album.title = name;
      album.active = base(id, n, free) + '~' + uid();
      play(true);
    });
  }
  function decorate() {
    if (!nav.hidden) {
      const add = (where, label, icon) => {
        const b = document.createElement('button');
        b.id = where + 'Tab';
        b.innerHTML = ic(icon) + label;
        b.onclick = () => go(where);
        if (screenId === where) {
          b.className = 'current';
          b.setAttribute('aria-current', 'page');
        }
        nav.children[2 + (where === 'saves' ? 1 : 0)].before(b);
      };
      add('albums', '我的相册', 'image');
      add('saves', '正在拼', 'clock');
      nav.lastElementChild.innerHTML = ic('user') + '偏好设置';
    }
    if (screenId === 'albums') {
      $('phase').onchange = (e) => {
        phase = e.target.value;
        render();
      };
    }
    if (screenId === 'home') {
      const quick = app.querySelector('.photoAction');
      quick.innerHTML = ic('image') + '我的相册' + ic('right');
      if (sorted().length > 1)
        app.insertAdjacentHTML(
          'beforeend',
          '<section class="recent"><div class="macTitle"><h2>正在拼</h2>' +
            button('saves', '全部存档 ' + ic('right')) +
            '</div>' +
            slotCards(sorted().slice(0, 4)) +
            '</section>',
        );
    }
    if (screenId === 'gallery') {
      const cards = app.querySelectorAll('.collected h3,.diary-row h3');
      cards.forEach((el, i) => {
        const j = data.collection[galleryKeys[i]];
        if (j?.title) el.firstChild.textContent = j.title;
      });
    }
    if (screenId === 'choose' && data.jobs[key()] && !data.designs[id])
      app
        .querySelector('.details')
        .insertAdjacentHTML('beforeend', button('newSlot', '保留进度，另开一局', 'link extraSlot'));
    if (screenId === 'me') macStudio.settings();
    if (screenId === 'result') macStudio.result();
  }
  function replayChoice() {
    const d = data.designs[id];
    return (
      topbar('再拼一次', "go('gallery')") +
      `<div class="choose"><figure class="print">${img(id)}</figure><div><h1>${names[id]}</h1><p>${n} × ${d.rows} · ${n * d.rows} 片</p>${button('newSlot', '用这个构图新开一局', 'cta wide')}${photo(d.source) ? button('crop:' + d.source, '重新裁剪原图', 'secondary') : ''}</div></div>`
    );
  }
  async function backup() {
    await desktopStorage.flushed();
    const dates = await invoke('backups', { action: 'list' });
    dialog(
      head('备份与恢复') +
        '<p>包含原始照片、作品、日记和所有进度。手动备份会更新上次的副本。</p>' +
        button('snapshot', '立即备份', 'cta') +
        ['手动备份', '每日自动备份', '上次恢复前']
          .map((v, i) =>
            dates[i]
              ? button(
                  'restore:' + ['manual', 'auto', 'before'][i],
                  '恢复 · ' + v + ' ' + new Date(dates[i] * 1000).toLocaleString('zh-CN'),
                  'secondary',
                )
              : '',
          )
          .join('') +
        button('reveal', '在访达中显示备份文件', 'secondary'),
    );
  }

  function layout(r, target) {
    // Each quadrant contains an equal number of pieces, even on portrait boards.
    let best = Infinity,
      result;
    for (let x = 2; x <= 18; x += 2)
      for (let y = 2; y <= 18; y += 2) {
        const total = x * y;
        if (total < 12 || total > 100) continue;
        const score = Math.abs(Math.log(x / y / r)) * 1.25 + Math.abs(Math.log(total / target));
        if (score < best) {
          best = score;
          result = [x, y];
        }
      }
    return result;
  }
  function cropRect() {
    const { pic, r, z } = edit;
    const w = Math.min(pic.width, pic.height * r) / z,
      h = w / r;
    edit.x = Math.max(w / 2, Math.min(pic.width - w / 2, edit.x));
    edit.y = Math.max(h / 2, Math.min(pic.height - h / 2, edit.y));
    return [edit.x - w / 2, edit.y - h / 2, w, h];
  }
  function paintCrop() {
    const { pic, r, z, xn, yn, h, v } = edit,
      c = $('cropView');
    c.width = Math.round(1180 * Math.min(1, r));
    c.height = Math.round(c.width / r);
    const brush = c.getContext('2d');
    brush.drawImage(pic, ...cropRect(), 0, 0, c.width, c.height);
    if ($('gridPreview').checked) {
      brush.scale(c.width / 1000, (c.height * xn) / (yn * 1000));
      brush.lineWidth = 1.9;
      brush.strokeStyle = '#ffffffbd';
      brush.shadowColor = '#263929';
      brush.shadowBlur = 3;
      for (let i = 0; i < xn * yn; i++) brush.stroke(new Path2D(shape(i, h, v, xn)));
    }
    $('cropZoom').value = z;
    $('cropPercent').textContent = Math.round(z * 100) + '%';
    $('cropSize').textContent = xn + ' 列 × ' + yn + ' 行 · ' + xn * yn + ' 片';
  }
  function grid() {
    const { r } = edit;
    const seen = new Set();
    $('cropLevels').innerHTML = [16, 36, 64, 100]
      .map((target) => {
        const [x, y] = layout(r, target),
          key = x + '-' + y;
        if (seen.has(key)) return '';
        seen.add(key);
        return button('level:' + key, x * y + ' 片');
      })
      .join('');
    const [x, y] = layout(r, edit.target);
    setGrid(x, y);
  }
  function setGrid(x, y) {
    edit.xn = x;
    edit.yn = y;
    edit.h = Array.from({ length: x * y }, () => (Math.random() > 0.5 ? 1 : -1));
    edit.v = Array.from({ length: x * y }, () => (Math.random() > 0.5 ? 1 : -1));
    for (const b of $('cropLevels').children)
      b.setAttribute('aria-pressed', b.dataset.click === 'level:' + x + '-' + y);
    paintCrop();
  }
  function resetCrop() {
    edit.z = 1;
    edit.x = edit.pic.width / 2;
    edit.y = edit.pic.height / 2;
    paintCrop();
  }
  function zoomCrop(value, fx = 0.5, fy = 0.5) {
    const [, , w, h] = cropRect(),
      z = Math.max(1, Math.min(5, value));
    edit.x += (fx - 0.5) * w * (1 - edit.z / z);
    edit.y += (fy - 0.5) * h * (1 - edit.z / z);
    edit.z = z;
    paintCrop();
  }
  async function crop(k) {
    const p = photo(k),
      pic = await full(k);
    if (!p || modal.open) return;
    edit = {
      pic,
      p,
      z: 1,
      x: pic.width / 2,
      y: pic.height / 2,
      r: pic.width / pic.height,
      target: 36,
      free: true,
    };
    dialog(
      head('制作我的拼图') +
        `<div class="editor"><section><div class="cropStage"><canvas id="cropView" aria-label="拖动构图，滚轮缩放"></canvas></div>
      <div class="zoomRow">${ic('minus')}<input id="cropZoom" aria-label="缩放" type="range" min="1" max="5" step=".01">${ic('plus')}<output id="cropPercent"></output>${button('reset', '复位')}</div></section>
      <section class="cropForm"><label>拼图名称<input maxlength="36" id="cropTitle"></label>
      <b>构图比例</b><div class="segments" id="cropRatios">${['原图', '1:1', '4:3', '3:4', '16:9'].map((t, i) => button('ratio:' + i, t)).join('')}</div>
      <b>拼图块数</b><div class="segments" id="cropLevels"></div>
      <div class="row"><small id="cropSize"></small><label><input type="checkbox" id="gridPreview" checked> 拼缝</label></div>
      <b>玩法</b><div class="segments" id="cropModes">${button('mode:free', '自由拼图')}${button('mode:easy', '轻松拼图')}</div>
      <small>拖动调整画面，滚轮缩放。保留照片原件。</small>
      ${button('make', '开始拼图 ' + ic('arrow'), 'cta')} </section></div>`,
    );
    modal.className = 'cropDialog';
    $('cropTitle').value = p.name;
    $('cropRatios').firstElementChild.setAttribute('aria-pressed', 'true');
    $('cropModes').firstElementChild.setAttribute('aria-pressed', 'true');
    grid();
    const c = $('cropView');
    let pointer;
    $('cropZoom').oninput = (e) => zoomCrop(+e.target.value);
    $('gridPreview').onchange = paintCrop;
    c.onwheel = (e) => {
      e.preventDefault();
      zoomCrop(
        edit.z * Math.exp(-e.deltaY * 0.002),
        e.offsetX / c.clientWidth,
        e.offsetY / c.clientHeight,
      );
    };
    c.onpointerdown = (e) => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      pointer = [e.clientX, e.clientY, edit.x, edit.y];
    };
    c.onpointermove = (e) => {
      if (!pointer) return;
      const [, , w, h] = cropRect();
      edit.x = pointer[2] - ((e.clientX - pointer[0]) * w) / c.clientWidth;
      edit.y = pointer[3] - ((e.clientY - pointer[1]) * h) / c.clientHeight;
      paintCrop();
    };
    c.onlostpointercapture = c.onpointerup = () => {
      pointer = null;
    };
    modal.addEventListener(
      'close',
      () => {
        if (!modal.open) edit = null;
      },
      { once: true },
    );
  }
  async function make(_, b) {
    if (saving || !edit) return;
    const a = edit,
      [x, y, w, h] = cropRect(),
      s = Math.min(1, 2400 / Math.max(w, h)),
      c = canvas(Math.max(1, w * s), Math.max(1, h * s));
    const title = $('cropTitle').value.trim() || a.p.name;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fffefa';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(a.pic, x, y, w, h, 0, 0, c.width, c.height);
    const d = { key: uid(), source: a.p.key, name: title, rows: a.yn, ratio: a.r, h: a.h, v: a.v };
    b.disabled = true;
    saving = true;
    try {
      await invoke('import_photo', {
        key: d.key,
        mime: 'image/jpeg',
        original: c.toDataURL('image/jpeg', 0.94).split(',')[1],
        thumb: thumbnailOf(c),
      });
      if (edit !== a || !modal.open) {
        await persist([d.key]);
        return;
      }
      const i = data.serial++;
      data.designs[i] = d;
      register(i, d);
      id = i;
      n = a.xn;
      free = a.free;
      origin = 'albums';
      album.active = null;
      album.title = title;
      edit = null;
      play(true);
    } finally {
      b.disabled = false;
      saving = false;
    }
  }
  const actions = {
    import: () => $('file').click(),
    library: () => go('library'),
    saves: () => go('saves'),
    folder: (k) => {
      selectedAlbum = k;
      phase = 'all';
      render();
    },
    folderNew: () =>
      promptName('新建相册', '', (name) => {
        selectedAlbum = uid();
        data.folders.push({ name, key: selectedAlbum });
        phase = 'all';
        save();
        render();
      }),
    folderName: () =>
      promptName('重命名相册', folder(selectedAlbum).name, (name) => {
        folder(selectedAlbum).name = name;
        save();
        render();
      }),
    folderDelete: () =>
      confirmAction('删除相册？', '其中的照片仍保存在「全部照片」中。', '删除相册', () => {
        data.folders = data.folders.filter((f) => f.key !== selectedAlbum);
        for (const p of data.photos) if (p.folder === selectedAlbum) p.folder = '';
        selectedAlbum = 'all';
        save();
        render();
      }),
    like: (k) => {
      photo(k).like = !photo(k).like;
      save();
      render();
    },
    sort: () => {
      order = order === 'recent' ? 'old' : 'recent';
      render();
    },
    manage,
    renamePhoto: (k) =>
      promptName('重命名照片', photo(k).name, (name) => {
        photo(k).name = name;
        save();
        render();
      }),
    finishPhoto: (k) => {
      photo(k).folder = $('movePhoto').value;
      save();
      modal.close();
      render();
    },
    deletePhoto: (k) =>
      confirmAction(
        '移除这张照片？',
        '只移除相册里的原件副本。现有拼图、作品、备份和访达里的文件都会保留。',
        '移除',
        async () => {
          const before = data.photos,
            linked = Object.values(data.designs).filter((d) => d.source === k);
          for (const d of linked) delete d.source;
          data.photos = before.filter((p) => p.key !== k);
          try {
            await persist([k]);
            render();
          } catch (e) {
            data.photos = before;
            for (const d of linked) d.source = k;
            throw e;
          }
        },
      ),
    resume: (k) => resume(k),
    slot,
    newSlot: another,
    slotName: (k) =>
      promptName('重命名存档', data.jobs[k].title, (name) => {
        data.jobs[k].title = name;
        save();
        render();
      }),
    another: (k) => {
      const j = data.jobs[k];
      id = j.id;
      n = j.n;
      free = !!j.free;
      another();
    },
    again: (k) =>
      confirmAction('重新开始？', '仅重置这一局的碎片位置和进度。', '重新开始', () =>
        resume(k, true),
      ),
    remove: (k) =>
      confirmAction(
        '删除这局进度？',
        '同一幅图的其他存档和完成作品将保留。',
        '删除存档',
        async () => {
          const j = data.jobs[k],
            d = data.designs[j.id];
          delete data.jobs[k];
          const remove =
            d &&
            ![...Object.values(data.jobs), ...Object.values(data.collection)].some(
              (o) => o.id === j.id,
            );
          if (remove) delete data.designs[j.id];
          try {
            await persist(remove ? [d.key] : []);
            render();
          } catch (e) {
            data.jobs[k] = j;
            if (remove) data.designs[j.id] = d;
            throw e;
          }
        },
      ),
    backup,
    snapshot: async () => {
      if (saving) return toast('请等待照片导入完成');
      await persist();
      await invoke('backups', { action: 'save' });
      await backup();
    },
    restore: (which) =>
      confirmAction(
        '恢复本地备份？',
        '恢复将替换当前的相册、进度、画廊及偏好设置，随后重新载入。',
        '恢复备份',
        async () => {
          if (saving) return toast('请等待照片导入完成');
          app.inert = nav.inert = $('mast').inert = true;
          try {
            await desktopStorage.flushed();
            await invoke('backups', { action: which });
            location.reload();
          } catch (e) {
            app.inert = nav.inert = $('mast').inert = false;
            throw e;
          }
        },
      ),
    reveal: () => invoke('backups', { action: 'reveal' }),
    crop,
    reset: resetCrop,
    make,
    ratio: (i, b) => {
      edit.r = [edit.pic.width / edit.pic.height, 1, 4 / 3, 3 / 4, 16 / 9][+i];
      for (const item of b.parentElement.children) item.setAttribute('aria-pressed', b === item);
      grid();
      resetCrop();
    },
    level: (k) => {
      const [x, y] = k.split('-').map(Number);
      edit.target = x * y;
      setGrid(x, y);
    },
    mode: (mode, b) => {
      edit.free = mode === 'free';
      for (const item of b.parentElement.children) item.setAttribute('aria-pressed', b === item);
    },
  };
  return {
    actions,
    escape,
    asset,
    key,
    keyOf,
    rawName,
    rows,
    ratio,
    init,
    page,
    saves,
    decorate,
    replayChoice,
    invoke,
    button,
    promptName,
    full,
    canvas,
    image,
    layout,
  };
})();
