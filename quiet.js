function openQuiet() {
  const q = data.quiet;
  const mix = [
    ['ambience', '环境音'],
    ['music', '轻音乐'],
    ['effects', '拼接声'],
  ];
  const option = (key, text) =>
    '<div class="row preference"><span>' +
    text +
    '</span><button class="toggle" role="switch" aria-label="' +
    text +
    '" id="pref-' +
    key +
    '"></button></div>';
  dialog(
    head('声音与氛围') +
      '<div class="sound-grid">' +
      soundscapes
        .map(
          ([name], i) =>
            '<button data-sound="' +
            i +
            '">' +
            ic(['surf', 'rain', 'breeze', 'fire', 'cup'][i]) +
            name +
            '</button>',
        )
        .join('') +
      '</div>' +
      '<div class="row landscape"><span id="sceneLabel"></span><button id="autoScene">跟随画作</button></div>' +
      '<div class="mix">' +
      mix
        .map(
          ([key, name]) =>
            '<label><span>' +
            name +
            '</span><input type="range" min="0" max="100" data-level="' +
            key +
            '" aria-label="' +
            name +
            '" value="' +
            q[key] +
            '"><output>' +
            q[key] +
            '</output></label>',
        )
        .join('') +
      '</div>' +
      '<button id="silence"></button>' +
      option('night', '夜间暖光') +
      (navigator.vibrate ? option('haptic', '拼合轻震') : ''),
  );
  modal.className = 'quiet';
  function refresh() {
    const current = sceneIndex();
    $('sceneLabel').textContent = soundscapes[current][1];
    $('autoScene').setAttribute('aria-pressed', q.scene < 0);
    modal
      .querySelectorAll('[data-sound]')
      .forEach((b, i) => b.setAttribute('aria-pressed', current === i));
    $('silence').innerHTML = ic(data.mute ? 'off' : 'on') + (data.mute ? '恢复声音' : '全部静音');
    $('silence').setAttribute('aria-pressed', data.mute);
    for (const k of ['night', 'haptic']) {
      const b = $('pref-' + k);
      b?.classList.toggle('yes', q[k]);
      b?.setAttribute('aria-checked', q[k]);
    }
    modal.classList.toggle('silent', data.mute);
  }
  function choose(i) {
    q.scene = i;
    refresh();
    sound.sync();
    save();
  }
  modal.querySelectorAll('[data-sound]').forEach((b, i) => (b.onclick = () => choose(i)));
  $('autoScene').onclick = () => choose(q.scene < 0 ? sceneIndex() : -1);
  $('silence').onclick = () => {
    toggleAudio();
    refresh();
  };
  modal.querySelectorAll('[data-level]').forEach((input) => {
    input.oninput = () => {
      q[input.dataset.level] = Number(input.value);
      input.nextElementSibling.value = input.value;
      sound.sync();
    };
    input.onchange = () => {
      save();
      if (input.dataset.level === 'effects') sound.feedback(false, false);
    };
  });
  for (const k of ['night', 'haptic']) {
    const b = $('pref-' + k);
    if (!b) continue;
    b.onclick = () => {
      q[k] = !q[k];
      if (k === 'night') document.body.classList.toggle('night', q.night);
      else if (q.haptic) navigator.vibrate(8);
      refresh();
      save();
    };
  }
  refresh();
}

const frameNames = ['白纸', '原木', '胡桃', '墨绿'];
function selectFrame(index) {
  const entry = data.collection[entryKey];
  if (!entry) return;
  entry.frame = index;
  $('framed').dataset.frame = index;
  app
    .querySelectorAll('[data-sample]')
    .forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  save();
}
function result() {
  const frame = data.collection[entryKey]?.frame ?? 0;
  return (
    topbar(
      '我的收藏',
      "go('gallery')",
      '<div class="flex">' +
        round('waves', 'openQuiet()', '声音与氛围') +
        round('eye', 'preview()', '看大图') +
        '</div>',
    ) +
    '<div class="keepsake"><button id="framed" aria-label="欣赏完整画作" onclick="preview()" data-frame="' +
    frame +
    '">' +
    img(id) +
    '</button>' +
    '<div class="dedication"><div class="signed">' +
    ic('check') +
    n * n +
    ' 片 · 已收入画廊</div><h1>' +
    names[id] +
    '</h1><p id="inscription">' +
    lines[id] +
    '</p>' +
    '<div class="samples" role="group" aria-label="选择相框">' +
    frameNames
      .map(
        (label, i) =>
          '<button data-sample="' +
          i +
          '" aria-label="' +
          label +
          '相框" title="' +
          label +
          '" aria-pressed="' +
          (frame === i) +
          '" onclick="selectFrame(' +
          i +
          ')"><i></i></button>',
      )
      .join('') +
    '</div>' +
    memoryLinks(data.collection[entryKey]) +
    '<div class="finish-actions"><button class="secondary" onclick="origin=\'gallery\';go(\'choose\')">再拼一次</button><button class="cta" onclick="go(\'gallery\')">查看画廊' +
    ic('arrow') +
    '</button></div></div></div>'
  );
}

// Commit progress before animating. A gallery revisit just opens the framed image.
function completePuzzle(from) {
  stopVisit();
  finished = true;
  const k = key();
  delete data.jobs[k];
  collect(k);
  save();
  sound.feedback(true);
  // Let pointerup and its synthetic click finish on the board. Replacing
  // the target synchronously can tap through to the newly mounted artwork.
  app.inert = true;
  const sid = session;
  setTimeout(() => {
    if (session === sid && screenId === 'game') showArtwork(from);
  }, 220);
}
// Use the same joins for the last frame on the desk and the first one on the wall.
function traceSeams(c) {
  if (reducedMotion.matches) return;
  c.save();
  c.lineWidth = 1.6;
  c.strokeStyle = '#fff8';
  for (const path of paths) c.stroke(path);
  c.restore();
}
function showArtwork(from) {
  go('result');
  const frame = $('framed');
  if (reducedMotion.matches || !frame.animate) return;
  const image = frame.querySelector('img');
  const r = image.getBoundingClientRect();
  if (!r.width) return;
  const seams = document.createElement('canvas');
  seams.width = seams.height = 1200;
  seams.setAttribute('aria-hidden', 'true');
  const c = seams.getContext('2d');
  c.scale(1.2, 1.2);
  traceSeams(c);
  frame.append(seams);
  const x = from.x + from.width / 2 - r.left - r.width / 2,
    y = from.y + from.width / 2 - r.top - r.height / 2;
  const start = 'translate(' + x + 'px,' + y + 'px) scale(' + from.width / r.width + ')';
  frame.animate([{ transform: start }, { transform: 'none' }], {
    duration: 1050,
    easing: 'cubic-bezier(.2,.75,.25,1)',
  });
  const dissolve = seams.animate([{ opacity: 0.94 }, { opacity: 0 }], {
    delay: 420,
    duration: 1000,
    fill: 'both',
  });
  dissolve.onfinish = () => seams.remove();
  app.querySelectorAll('.dedication > *').forEach((el, i) => {
    el.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'none' },
      ],
      { delay: 740 + i * 115, duration: 650, fill: 'backwards', easing: 'ease-out' },
    );
  });
}
