// A visit lasts until the player leaves the board. Time stays off the board.
let visit = null;
function clockTick() {
  if (!visit) return;
  const now = performance.now();
  if (visit.running) job.elapsed += Math.max(0, Math.min(now, visit.activeUntil) - visit.last);
  visit.last = now;
  visit.running = !document.hidden && !modal.open;
}
function noteActivity() {
  if (!visit) return;
  clockTick();
  visit.activeUntil = visit.last + 60000;
}
function saveVisit() {
  if (!visit) return;
  clockTick();
  if (!desk?.busy() && !drag) save();
}
function beginVisit() {
  job.elapsed ??= 0;
  job.visits = (job.visits || 0) + 1;
  job.finish = material();
  visit = { running: false, timer: setInterval(saveVisit, 15000) };
  noteActivity();
  save();
}
function stopVisit() {
  if (!visit) return;
  clearInterval(visit.timer);
  saveVisit();
  visit = null;
}
for (const type of ['pointerdown', 'pointerup', 'keydown', 'wheel'])
  window.addEventListener(type, noteActivity, { capture: true, passive: true });
document.addEventListener('visibilitychange', () =>
  document.hidden ? saveVisit() : noteActivity(),
);
window.addEventListener('pagehide', saveVisit);
window.addEventListener('pageshow', noteActivity);

let entryKey,
  galleryKeys = [];
function collect(k) {
  const prior = data.collection[k];
  if (prior) data.collection[k + '@' + prior.ts] = prior;
  entryKey = k;
  data.collection[k] = {
    id,
    n,
    free,
    ts: Date.now(),
    frame: prior?.frame ?? 0,
    elapsed: Math.round(job.elapsed),
    visits: job.visits,
    finish: material(),
    scene: sceneIndex(),
    muted: data.mute || !data.quiet.ambience,
    h: job.h,
    v: job.v,
    film: free ? job.film : { order: job.done.slice() },
  };
}
function dateLabel(j) {
  return new Date(j.ts).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}
function durationLabel(ms) {
  const m = Math.floor(ms / 60000);
  return m === 0
    ? '不到 1 分钟'
    : m < 60
      ? m + ' 分钟'
      : Math.floor(m / 60) + ' 小时 ' + (m % 60 ? (m % 60) + ' 分钟' : '');
}
function entryDetails(j) {
  const date = dateLabel(j);
  if (!j.visits) return date + ' · 早期作品';
  const texture = textures.find(([k]) => k === j.finish)?.[1];
  return (
    date +
    ' · ' +
    durationLabel(j.elapsed) +
    ' · 分 ' +
    j.visits +
    ' 次拼完\n' +
    (soundscapes[j.scene][0] + (j.muted ? '（静音）' : '')) +
    ' · ' +
    texture +
    ' · ' +
    frameNames[j.frame] +
    '相框'
  );
}
function memoryLinks(j) {
  return `<div class="memory-links">${j.film ? `<button id="playFilm" onclick="openFilm()">${ic('movie')}拼图回放</button>` : ''}
 <button id="writeNote" onclick="journal()">${ic('pen')}拼图日记</button></div>`;
}
function journal() {
  const j = data.collection[entryKey];
  dialog(
    head('拼图日记') +
      `<div class="page-art">${img(j.id, false, true)}<div><h3>${names[j.id]}</h3><small>${j.free ? '自由' : '轻松'}拼图 · ${j.n ** 2} 片</small></div></div>
 <p>${entryDetails(j)}</p>
 <label for="noteText">此刻的心情</label>
 <textarea id="noteText" rows="4" maxlength="180" placeholder="今天拼到哪一片时，想起了什么？"></textarea>
 <div class="row"><small>仅保存在当前浏览器</small><small id="letters"></small></div>
 <button class="cta" id="saveNote">保存日记</button>`,
  );
  modal.className = 'journal';
  const input = $('noteText');
  input.value = j.note || '';
  input.oninput = () => {
    $('letters').textContent = input.value.length + ' / 180';
  };
  input.oninput();
  $('saveNote').onclick = () => {
    j.note = input.value.trim();
    if ($('inscription')) $('inscription').textContent = j.note || lines[j.id];
    save();
    modal.close();
    if (storage && !(transientPhoto && j.id === 4)) toast('日记已保存');
    else toast('日记仅在本次打开时保留');
  };
}
function gallery() {
  const entries = filter === 1 ? data.jobs : data.collection;
  galleryKeys = Object.keys(entries).sort((a, b) => entries[b].ts - entries[a].ts);
  const journalView = filter === 2;
  const cards = galleryKeys
    .map((k, index) => {
      const j = entries[k],
        click = 'review(' + index + ')';
      if (filter === 1) return card(j.id, 'item', count(j), click);
      if (journalView) {
        return `<button class="diary-row" onclick="${click}">${img(j.id, true)}<div><small>${dateLabel(j)}</small><h3>${names[j.id]}</h3><span class="excerpt" data-note="${index}"></span></div>${ic('right')}</button>`;
      }
      return `<button class="item collected" onclick="${click}"><div class="mini-frame" data-frame="${j.frame || 0}">${img(j.id, true)}</div>
 <h3>${names[j.id]}${j.note ? ic('pen') : ''}</h3><small>${j.free ? '自由' : '轻松'} · ${j.n ** 2} 片 · ${new Date(j.ts).toLocaleDateString('zh-CN')}</small></button>`;
    })
    .join('');
  return `<div class="top"><h1>我的画廊</h1><small>已收藏 ${Object.keys(data.collection).length} 件</small></div>
 ${filters(['已完成', '拼图中', '拼图日记'])}
 ${
   cards
     ? '<div class="' + (journalView ? 'diary-list' : 'shelf') + '">' + cards + '</div>'
     : empty(
         filter === 1 ? '慢慢来，随时都能继续' : '第一幅画，留给你',
         filter === 1 ? '正在拼的画会保存在这里。' : '拼好的作品会自动收进画廊。',
         '去选一幅画',
         "go('library')",
       )
 }`;
}
function fillExcerpts() {
  app.querySelectorAll('[data-note]').forEach((el) => {
    const j = data.collection[galleryKeys[+el.dataset.note]];
    el.textContent = j.note || '写下此刻的心情…';
  });
}
function review(index) {
  entryKey = galleryKeys[index];
  const j = (filter === 1 ? data.jobs : data.collection)[entryKey];
  free = !!j.free;
  id = j.id;
  n = j.n;
  origin = 'gallery';
  if (filter === 1) return play();
  const editing = filter === 2;
  go('result');
  if (editing) journal();
}
