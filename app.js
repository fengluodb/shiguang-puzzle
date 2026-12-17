'use strict';
const $ = (id) => document.getElementById(id),
  app = $('app'),
  nav = document.querySelector('nav'),
  modal = $('modal'),
  ghost = $('ghost');
function url(b64) {
  return URL.createObjectURL(
    new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], { type: 'image/jpeg' }),
  );
}
const images = ['bay.jpg', 'cat.jpg', 'train.jpg', 'bakery.jpg'];
const names = ['夏日海湾', '窗边午睡', '花田列车', '月光面包房', '我的照片'],
  themes = ['去看海吧', '猫咪的一天', '远方来信', '人间烟火', '私人画册'],
  lines = [
    '海风吹过，帆船缓缓靠岸。',
    '留一扇窗，给午后的阳光。',
    '下一站，开满花的山坡。',
    '街灯亮了，面包刚好出炉。',
    '把这一刻，拼成一幅画。',
  ];
const I = {
  grip: 'M8 6h.1M8 12h.1M8 18h.1M14 6h.1M14 12h.1M14 18h.1',
  opacity: 'M12 2C8 7 5 10 5 14a7 7 0 0 0 14 0c0-4-3-7-7-12ZM12 9v9q6-2 0-9',
  texture: 'M3 7l9-4 9 4-9 4-9-4ZM3 12l9 4 9-4M3 17l9 4 9-4',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  shrink: 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
  resize: 'M5 20 20 5M13 20l7-7',
  box: 'M3 9h18l-1 10q0 2-2 2H6q-2 0-2-2ZM3 9l3-6h12l3 6M9 13h6',

  puzzle: 'M4 5h5a3 3 0 1 1 6 0h5v5a3 3 0 1 0 0 6v5h-5a3 3 0 1 0-6 0H4v-5a3 3 0 1 0 0-6Z',
  undo: 'M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12h-3',
  minus: 'M4 12h16',
  home: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM10 21v-7h4v7',
  grid: 'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM15 3h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1ZM15 14h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1Z',
  frame:
    'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM8 5l4-4 4 4M4 17l5-5 5 5 3-3 4 4M15.9 10h.1',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  etc: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  more: 'M4 6h4m4 0h8M4 12h10m4 0h2M4 18h2m4 0h10M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM10 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  plus: 'M12 4v16M4 12h16',
  zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6M7 10h6m-3-3v6',
  fit: 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
  check: 'M4 12l5 5L20 6',
  pause: 'M9 6v12m6-12v12',
  heart: 'M12 21S2 15 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 7-10 13-10 13Z',

  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14m0 3h.01',
  image:
    'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M17 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  down: 'M6 9l6 6 6-6',
  clock: 'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v5l3 2M10 1h4m-2 0v3',
  shuffle: 'M3 6h2q3 0 5 4m4 4q2 4 5 4h2m-3-3 3 3-3 3M3 18h2c6 0 8-12 14-12h2m-3-3 3 3-3 3',
  eye: 'M2 12Q12-4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bulb: 'M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8ZM10 21h4',
  restart: 'M3 4v6h6M3.5 10a9 9 0 1 1 1 7',
  hand: 'M8 12V4a1.6 1.6 0 0 1 3.2 0v6-2a1.6 1.6 0 0 1 3.2 0v2a1.6 1.6 0 0 1 3.2 0v1a1.6 1.6 0 0 1 3.2 0v4q0 7-7 7h-1Q9 22 7 19l-4-6q-1-3 2-2l3 3v-2',
  close: 'M6 6l12 12M6 18 18 6',
  on: 'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
  off: 'M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5',
};
function ic(t) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[t] + '"/></svg>';
}
function round(k, fn, title) {
  return (
    '<button class="round" aria-label="' + title + '" onclick="' + fn + '">' + ic(k) + '</button>'
  );
}
function logo() {
  return '<div class="brand"><svg viewBox="0 0 42 42" aria-hidden="true"><g transform="rotate(-12 21 21)"><path fill="#39735b" stroke="none" d="M5 13Q5 9 9 9H16C14 1 26 1 24 9H31Q35 9 35 13V20C27 17 27 30 35 27V34Q35 38 31 38H24C27 30 14 30 16 38H9Q5 38 5 34V27C-2 30 -2 17 5 20Z"/><path stroke="#fff" stroke-width="2.5" d="M13 21v1m10-1v1m-8 4q3 3 6 0"/></g><path fill="#ffb52c" stroke="none" d="M35 0Q36 6 42 7Q36 8 35 14Q34 8 28 7Q34 6 35 0"/></svg>拾光拼图</div>';
}
function img(i) {
  return '<img alt="' + names[i] + '" src="' + images[i] + '">';
}
const photoKey = 'shiguang-photo-v1';
let storeKey = 'shiguang-puzzle-v1',
  data = { jobs: {}, collection: {}, last: null, mute: false, guide: true },
  storage = true,
  tid;
try {
  Object.assign(data, JSON.parse(localStorage.getItem(storeKey) || '{}'));
  const photo = localStorage.getItem(photoKey);
  if (photo) images[4] = url(photo);
} catch {
  storage = false;
}
function save() {
  try {
    const value = transientPhoto
      ? JSON.stringify(data, (k, v) => (v?.id === 4 ? undefined : v))
      : JSON.stringify(data);
    localStorage.setItem(storeKey, value);
    storage = true;
  } catch {
    if (storage || job?.done?.length === 1) toast('存储不可用，进度仅在本次打开时保留');
    storage = false;
  }
}
function toast(msg) {
  clearTimeout(tid);
  $('toast').hidden = false;
  $('toast').textContent = msg;
  tid = setTimeout(() => ($('toast').hidden = true), 2050);
}
let transientPhoto = false;
let screenId = 'home',
  origin = 'home',
  id = 0,
  n = 6,
  filter = 0,
  free = true,
  desk = null;
function dialog(str) {
  modal.className = '';
  modal.innerHTML = str;
  if (!modal.open) modal.showModal();
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const b = modal.getBoundingClientRect();
    if (
      e.pageX < b.left + scrollX ||
      e.pageX > b.right + scrollX ||
      e.pageY < b.top + scrollY ||
      e.pageY > b.bottom + scrollY
    )
      modal.close();
  }
};
function head(t) {
  return '<div class="row"><h2>' + t + '</h2>' + round('close', 'modal.close()', '关闭') + '</div>';
}
function toggleAudio() {
  data.mute = !data.mute;
  save();
  document
    .querySelectorAll('.audio')
    .forEach((el) => (el.innerHTML = ic(data.mute ? 'off' : 'on')));
  if (!data.mute) chime([610]);
  if (screenId === 'me') render();
  toast(data.mute ? '已关闭音效' : '已开启音效');
}
function audioButton() {
  return (
    '<button class="audio round" aria-label="切换音效" onclick="toggleAudio()">' +
    ic(data.mute ? 'off' : 'on') +
    '</button>'
  );
}
function topbar(t, action, right = '') {
  return (
    '<div class="top">' +
    round('left', action, '返回') +
    '<b>' +
    t +
    '</b>' +
    (right || '<span class="placeholder"></span>') +
    '</div>'
  );
}
function go(where) {
  studio?.dispose();
  studio = null;
  clearTimeout(tid);
  $('toast').hidden = true;
  modal.close();
  stopDrag();
  if (desk) {
    desk.dispose();
    desk = null;
  }
  screenId = where;
  filter = 0;
  window.scrollTo(0, 0);
  render();
}
function render() {
  document.body.dataset.page = screenId;
  const tabs = ['home', 'library', 'gallery', 'me'],
    focus = !tabs.includes(screenId);

  const mast = $('mast');
  mast.hidden = focus;
  if (!focus)
    mast.innerHTML =
      '<button aria-label="回到首页" onclick="go(\'home\')">' +
      logo() +
      '</button><div class="flex">' +
      audioButton() +
      round('help', 'help()', '玩法说明') +
      '</div>';
  nav.hidden = focus;
  app.className = screenId === 'game' ? 'game' : focus ? 'focus' : '';
  nav.innerHTML = tabs
    .map(
      (t, i) =>
        '<button class="' +
        (t === screenId ? 'current' : '') +
        '" onclick="go(\'' +
        t +
        '\')">' +
        ic(['home', 'grid', 'frame', 'user'][i]) +
        ['首页', '图库', '画廊', '我的'][i] +
        '</button>',
    )
    .join('');

  if (screenId === 'game') {
    if (free) desk = mountDesk();
    else mount();
    studio = mountStudio();
    return;
  }
  app.innerHTML = { home, library, gallery, me, choose, result }[screenId]();
}
function key(i = id, size = n) {
  return i + '-' + size + (free ? '-free' : '');
}
function pending(i) {
  return Object.values(data.jobs)
    .filter((j) => j.id === i)
    .sort((a, b) => b.ts - a.ts)[0];
}

function count(j) {
  return j.free
    ? '自由 · ' + (j.n * j.n - j.groups.length) + ' / ' + (j.n * j.n - 1) + ' 次拼合'
    : '轻松 · ' + j.done.length + ' / ' + j.n ** 2 + ' 片';
}
function selectArt(i) {
  origin = screenId;
  id = i;
  let j = pending(i);
  n = j?.n || (innerWidth >= 700 && innerHeight > 550 ? 8 : 6);
  free = j ? !!j.free : data.lastMode !== 'easy';
  go('choose');
}
function openArt(i) {
  const j = pending(i);
  if (!j) return selectArt(i);
  origin = screenId;
  id = i;
  n = j.n;
  free = !!j.free;
  play();
}
function card(i, kind = 'item', extra = '', fn = 'selectArt(' + i + ')') {
  const j = pending(i);
  return (
    '<button class="' +
    kind +
    '" onclick="' +
    fn +
    '">' +
    img(i) +
    '<div><h3>' +
    names[i] +
    '</h3><small>' +
    (extra || (j ? '继续 · ' + count(j) : themes[i])) +
    '</small></div><span class="go">' +
    (kind === 'book' ? ic('right') : '') +
    '</span></button>'
  );
}
function home() {
  const j = Object.values(data.jobs).sort((a, b) => b.ts - a.ts)[0],
    a = j?.id ?? 0;
  const title =
    '<div class="top mobileHead">' +
    logo() +
    '<div class="flex">' +
    audioButton() +
    round('help', 'help()', '玩法说明') +
    '</div></div>';
  return title + poster(a, j);
}
function poster(a, j) {
  return (
    '<div class="home"><button class="poster" onclick="openArt(' +
    a +
    ')"><div class="cover">' +
    img(a) +
    '<span class="pill">' +
    ic(j ? 'heart' : 'sun') +
    (j ? '上次拼到这里' : '今日推荐') +
    '</span></div><div class="row caption"><div><h2>' +
    names[a] +
    '</h2><small>' +
    (j
      ? count(j)
      : themes[a] + ' · ' + (innerWidth >= 700 && innerHeight > 550 ? '64' : '36') + ' 片') +
    '</small></div><span class="cta">' +
    (j ? '继续拼图' : '开始拼图') +
    ic('arrow') +
    '</span></div></button><div><div class="titlebar"><h2>主题画册</h2><button class="link" onclick="go(\'library\')">全部图库' +
    ic('right') +
    '</button></div><div class="books">' +
    [1, 2, 3, 0]
      .filter((i) => i !== a)
      .slice(0, 3)
      .map((i) => card(i, 'book'))
      .join('') +
    '</div><button class="photoAction" onclick="upload()">' +
    ic('image') +
    '用自己的照片拼图' +
    ic('plus') +
    '</button></div></div>'
  );
}
function filters(arr) {
  return (
    '<div class="filters">' +
    arr
      .map(
        (t, i) =>
          '<button class="' +
          (i === filter ? 'on' : '') +
          '" onclick="filter=' +
          i +
          ';render()">' +
          t +
          '</button>',
      )
      .join('') +
    '</div>'
  );
}
function library() {
  const ids = images
    .map((_, i) => i)
    .filter((i) => !filter || (filter === 1 ? [0, 2] : filter === 2 ? [1, 3] : [4]).includes(i));
  return (
    '<div class="top"><h1>拼图图库</h1><button class="secondary" onclick="upload()">' +
    ic('plus') +
    '我的照片</button></div>' +
    filters(['全部', '自然风景', '生活日常', '我的照片']) +
    (ids.length
      ? '<div class="shelf">' + ids.map((i) => card(i)).join('') + '</div>'
      : empty('把照片变成拼图', '照片会居中裁成正方形，保存在本机。', '选择照片', 'upload()'))
  );
}
function empty(t, txt, label, fn) {
  return (
    '<div class="empty">' +
    ic('frame') +
    '<h2>' +
    t +
    '</h2><p>' +
    txt +
    '</p><button class="cta" onclick="' +
    fn +
    '">' +
    label +
    '</button></div>'
  );
}
function gallery() {
  const all = Object.values(filter ? data.jobs : data.collection).sort((a, b) => b.ts - a.ts);
  return (
    '<div class="top"><h1>我的画廊</h1><small>已收藏 ' +
    Object.keys(data.collection).length +
    ' 件</small></div>' +
    filters(['已完成', '拼图中']) +
    (all.length
      ? '<div class="shelf">' +
        all
          .map((j) =>
            card(
              j.id,
              'item',
              filter
                ? count(j)
                : (j.free ? '自由' : '轻松') +
                    ' · ' +
                    j.n ** 2 +
                    ' 片 · ' +
                    new Date(j.ts).toLocaleDateString('zh-CN'),
              'review(' + j.id + ',' + j.n + ',' + filter + ',' + !!j.free + ')',
            ),
          )
          .join('') +
        '</div>'
      : empty(
          filter ? '慢慢来，随时都能继续' : '第一幅画，留给你',
          '拼好的作品会自动收进画廊。',
          '去选一幅画',
          "go('library')",
        ))
  );
}
function review(i, s, inProgress, mode) {
  free = mode;
  id = i;
  n = s;
  origin = 'gallery';
  if (inProgress) play();
  else go('result');
}
function me() {
  return (
    '<div class="profile"><div class="top"><h1>我的</h1></div><div class="list"><button onclick="toggleAudio()">' +
    ic(data.mute ? 'off' : 'on') +
    '拼接音效<span>' +
    (data.mute ? '已关' : '已开') +
    '</span></button><button onclick="data.guide=!data.guide;save();render()">' +
    ic('eye') +
    '轻松模式显示底图<span>' +
    (data.guide ? '已开' : '已关') +
    '</span></button><button onclick="help()">' +
    ic('help') +
    '玩法说明<span>' +
    ic('right') +
    '</span></button></div><div class="list"><button onclick="go(\'gallery\')">' +
    ic('frame') +
    '我的画廊<span>' +
    Object.keys(data.collection).length +
    ' 件 ' +
    ic('right') +
    '</span></button></div><p class="sub">' +
    (storage ? '拼图进度自动保存在当前浏览器。' : '存储不可用，进度仅在本次打开时保留。') +
    '</p></div>'
  );
}
function upload() {
  if (images[4])
    dialog(
      head('更换我的照片？') +
        '<p>本机可保存一张自选照片。成功更换后，旧照片和它的拼图记录会一起移除。</p><button class="cta" onclick="modal.close();$(\'file\').click()">选择新照片</button>',
    );
  else $('file').click();
}
$('file').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  const temp = new Image();
  temp.src = URL.createObjectURL(file);
  try {
    await temp.decode();
    const len = Math.min(temp.width, temp.height),
      c = document.createElement('canvas');
    c.width = c.height = Math.min(len, 1280);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(
      temp,
      (temp.width - len) / 2,
      (temp.height - len) / 2,
      len,
      len,
      0,
      0,
      c.width,
      c.height,
    );
    const encoded = c.toDataURL('image/jpeg', 0.88).split(',')[1];
    let photoStored = false;
    try {
      localStorage.setItem(photoKey, encoded);
      photoStored = true;
    } catch {
      toast('照片仅在本次打开期间可用');
    }
    if (!photoStored && images[4]) {
      toast('存储已满，已保留原照片');
      return;
    }
    if (images[4]) URL.revokeObjectURL(images[4]);
    images[4] = url(encoded);
    if (!photoStored) transientPhoto = true;

    for (let obj of [data.jobs, data.collection])
      for (let k in obj) if (obj[k].id === 4) delete obj[k];
    save();
    selectArt(4);
  } catch {
    toast('无法读取这张照片，请重新选择');
  } finally {
    URL.revokeObjectURL(temp.src);
  }
};

function help() {
  const freeText =
    '拖动一块碎片，让它正确的一边靠近相邻碎片。两块出现绿色描边时松手，就会吸在一起。抓住组内任意一片，就能移动整组。<br><br>手机上拖动时，拼块会浮到手指上方。按拼块的位置对齐，出现绿边再松手。36 片开局采用大块视图，滑动空白处找其他碎片，点「全览」查看整桌，再点「大块」返回。<br><br>拖动空白处平移，滚轮或双指缩放。点「提示」找一对相邻碎片，金色圆点标出要拼的两条边。点「整理」可摊开重叠的碎片，已拼好的组合会保留。<br><br>点「原图」打开参考窗，拖动标题栏移位，拉右下角调整大小。点「分类」筛选边缘或收纳散片，已拼好的部分会整组移动。将碎片拖到「分类」也能收纳。';
  const easyText =
    '将碎片拖向拼板的正确位置，也可以点选碎片再点拼板。左右滑动托盘翻页，长按放大碎片。点「分类」可收纳托盘里的散片。';
  const global = screenId !== 'game' && screenId !== 'choose';
  dialog(
    head(global ? '怎么玩？' : free ? '自由拼图' : '轻松拼图') +
      '<p>' +
      (global
        ? '<b>自由拼图</b><br>' + freeText + '<br><br><b>轻松拼图</b><br>' + easyText
        : free
          ? freeText
          : easyText) +
      (screenId === 'game'
        ? '<br><br>顶部可切换桌面材质和沉浸模式。再点原位的「退出」恢复界面。沉浸时点右上角「···」调出工具。再次点「原图」可关闭参考窗。'
        : '') +
      '</p><div class="keys">电脑快捷键　F 沉浸，空格查看原图，H 提示，Z 撤回，0 全览，+ / − 缩放。</div><button class="cta" onclick="modal.close()">知道了</button>',
  );
}
function choose() {
  const j = data.jobs[key()];
  return (
    topbar('选择玩法', 'go(origin)', round('help', 'help()', '玩法说明')) +
    '<div class="choose"><figure class="print">' +
    img(id) +
    '</figure><div><h1>' +
    names[id] +
    '</h1><div class="mode">' +
    ['自由拼图', '轻松拼图']
      .map(
        (s, i) =>
          '<button aria-pressed="' +
          (free === !i) +
          '" onclick="free=' +
          !i +
          ';render()">' +
          ic(i ? 'grid' : 'puzzle') +
          s +
          '</button>',
      )
      .join('') +
    '</div><p>' +
    (free ? '在桌面上自由拼接，拼好的部分可以一起移动。' : '对照拼板放置碎片，放对位置自动吸附。') +
    '</p>' +
    '<div class="titlebar"><b>拼图块数</b><small>' +
    (j ? count(j) : '不限时') +
    '</small></div><div class="levels">' +
    [4, 6, 8, 10]
      .map(
        (s, i) =>
          '<button class="' +
          (s === n ? 'active' : '') +
          '" onclick="n=' +
          s +
          ';render()"><strong>' +
          s * s +
          ' 片</strong>' +
          ['初遇', '悠闲', '静心', '沉浸'][i] +
          '</button>',
      )
      .join('') +
    '</div><div class="details">' +
    (free
      ? ''
      : '<div class="row"><span class="flex">' +
        ic('eye') +
        '显示底图</span><button class="toggle ' +
        ((j?.guide ?? data.guide) ? 'yes' : '') +
        '" role="switch" aria-checked="' +
        (j?.guide ?? data.guide) +
        '" aria-label="显示底图" onclick="guideSetting()"></button></div>') +
    '<button class="cta wide" onclick="play()">' +
    (j ? '继续拼图' : '开始拼图') +
    ic('arrow') +
    '</button></div></div></div>'
  );
}
function guideSetting() {
  let o = data.jobs[key()] || data;
  o.guide = !o.guide;
  save();
  render();
}
function result() {
  return (
    topbar('我的收藏', "go('gallery')", round('eye', 'preview()', '看大图')) +
    '<div class="result"><figure class="print">' +
    img(id) +
    '</figure><div><div class="medal flex">' +
    ic('check') +
    n * n +
    ' 片 · 已收入画廊</div><h1>' +
    names[id] +
    '</h1><p>' +
    lines[id] +
    '</p><button class="cta wide" onclick="go(\'gallery\')">查看画廊' +
    ic('arrow') +
    '</button><button class="link" onclick="origin=\'gallery\';go(\'choose\')">再拼一次</button></div></div>'
  );
}
function preview() {
  dialog(img(id) + round('close', 'modal.close()', '关闭'));
  modal.className = 'photo';
}
let audioCtx;
function chime(notes) {
  if (data.mute || !window.AudioContext) return;
  try {
    audioCtx ??= new AudioContext();
    audioCtx.resume();
    notes.forEach((f, i) => {
      const t = audioCtx.currentTime + i * 0.1,
        o = audioCtx.createOscillator(),
        g = audioCtx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.065, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.connect(g).connect(audioCtx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  } catch {}
}
let job,
  art,
  paths,
  selected = -1,
  hint = -1,
  hover = -1,
  edgeOnly = false,
  page = 0,
  scale = 1,
  tx = 0,
  ty = 0,
  drag = null,
  finished = false,
  session = 0,
  cap = 8;
function shuffled(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function play(fresh = false) {
  session++;
  if (desk) {
    desk.dispose();
    desk = null;
  }
  data.lastMode = free ? 'free' : 'easy';
  const signs = () => Array.from({ length: n * n }, () => (Math.random() < 0.5 ? 1 : -1));
  job = (!fresh && data.jobs[key()]) || {
    id,
    n,
    h: signs(),
    v: signs(),
    order: shuffled(Array.from({ length: n * n }, (_, i) => i)),
    done: [],
    guide: data.guide,
    ts: Date.now(),
  };
  if (fresh) delete data.jobs[key()];
  selected = hint = hover = -1;
  page = 0;
  edgeOnly = false;
  finished = false;
  scale = 1;
  tx = ty = 0;
  paths = job.order.map((_, i) => new Path2D(shape(i, job.h, job.v, n)));
  job.ts = Date.now();
  if (free) job.free = true;
  save();
  go('game');
}
function gameMenu() {
  if (free) {
    dialog(
      head('自由拼图') +
        '<button class="secondary" onclick="toggleAudio();gameMenu()">' +
        ic(data.mute ? 'off' : 'on') +
        (data.mute ? '开启' : '关闭') +
        '音效</button><button class="secondary" onclick="help()">' +
        ic('help') +
        '玩法说明</button><button class="secondary" onclick="restart()">' +
        ic('restart') +
        '重新开始</button><button class="secondary" onclick="go(\'choose\')">' +
        ic('grid') +
        '切换玩法或难度</button><button class="cta" onclick="go(\'home\')">返回首页</button>',
    );
    return;
  }
  dialog(
    head('拼图选项') +
      '<button class="secondary" onclick="job.guide=!job.guide;save();draw();modal.close()">' +
      ic('eye') +
      (job.guide ? '隐藏' : '显示') +
      '底图</button><button class="secondary" onclick="toggleAudio();gameMenu()">' +
      ic(data.mute ? 'off' : 'on') +
      (data.mute ? '开启' : '关闭') +
      '音效</button><button class="secondary" onclick="help()">' +
      ic('help') +
      '玩法说明</button><button class="secondary" onclick="restart()">' +
      ic('restart') +
      '重新开始</button><button class="secondary" onclick="go(\'choose\')">' +
      ic('grid') +
      '切换玩法或难度</button><button class="cta" onclick="go(\'home\')">返回首页</button>',
  );
}
function restart() {
  dialog(
    head('重新开始？') +
      '<p>将打散本局的所有碎片，并清除本局进度。</p><button class="cta" onclick="play(true);save()">确认重来</button><button class="secondary" onclick="modal.close()">继续当前拼图</button>',
  );
}
let peeking = false;
function endPeek() {
  if (peeking) {
    peeking = false;
    modal.close();
  }
}
modal.addEventListener('close', () => {
  peeking = false;
});
window.addEventListener('blur', endPeek);
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') endPeek();
});
window.addEventListener('keydown', (e) => {
  if (
    screenId !== 'game' ||
    finished ||
    drag ||
    desk?.busy() ||
    modal.open ||
    e.altKey ||
    e.isComposing
  )
    return;
  if (e.ctrlKey || e.metaKey) {
    if (desk && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      desk.undo();
    }
    return;
  }
  if (
    e.code === 'Space' &&
    !e.repeat &&
    !(e.target.matches('button') && e.target.matches(':focus-visible'))
  ) {
    e.preventDefault();
    peeking = true;
    preview();
    return;
  }
  if (e.key.toLowerCase() === 'f' && !e.repeat) {
    e.preventDefault();
    studio.immerse();
    return;
  }
  if (e.key === 'Escape') {
    if (app.classList.contains('immersed')) {
      studio.leave();
      return;
    }
    gameMenu();
    return;
  }
  if (!desk || e.repeat) return;
  const actions = {
    h: desk.suggest,
    z: desk.undo,
    0: desk.fit,
    '+': desk.zoom,
    '=': desk.zoom,
    '-': () => desk.zoom(1 / 1.42),
  };
  const fn = actions[e.key.toLowerCase()];
  if (fn) {
    e.preventDefault();
    fn();
  }
});

bindGuidedEvents();
render();
