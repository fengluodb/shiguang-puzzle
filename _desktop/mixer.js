const mixer = (() => {
  const labels = ['潮汐', '窗雨', '林风与鸟鸣', '柴火', '咖啡馆', '风雪'];
  function levels() {
    const { layers } = data.quiet;
    return labels.map((_, i) => (layers ? layers[i] || 0 : i === sceneIndex() ? 100 : 0));
  }
  function open() {
    const q = data.quiet;
    const row = (key, label, value) =>
      `<label><span>${label}</span><input type="range" min="0" max="100" data-level="${key}" aria-label="${label}" value="${value}"><output>${value}</output></label>`;
    dialog(
      head('声音与氛围') +
        `<div class="soundTop"><button id="silence"></button><button id="autoScene">跟随画作</button><button id="saveMix">保存混音</button></div>
   <div class="mix">${row('ambience', '环境总音量', q.ambience)}
   <div class="stems">${levels()
     .map((v, i) => row(i, labels[i], v))
     .join('')}</div>
   <div class="score">${['轻钢琴', '木吉他', '长音', '柔噪声'].map((name, i) => `<button data-score="${i}">${name}</button>`).join('')}</div>
   ${row('music', '背景音乐', q.music)}${row('effects', '拼图音效', q.effects)}</div>
   <div class="row preference">夜间暖光<button id="pref-night" aria-label="夜间暖光" class="toggle" role="switch"></button></div>
   <div class="row preference">极静模式<button id="hush" aria-label="极静模式" class="toggle" role="switch"></button></div>
   <div id="mixBank"></div>`,
    );
    modal.className = 'quiet mixMac';
    const night = $('pref-night');
    function refresh() {
      $('silence').innerHTML = ic(data.mute ? 'off' : 'on') + (data.mute ? '恢复声音' : '全部静音');
      $('silence').setAttribute('aria-pressed', data.mute);
      $('autoScene').setAttribute('aria-pressed', !q.layers && q.scene < 0);
      modal.classList.toggle('silent', data.mute || data.calm.hush);
      $('hush').classList.toggle('yes', data.calm.hush);
      $('hush').setAttribute('aria-checked', data.calm.hush);
      night.classList.toggle('yes', q.night);
      night.setAttribute('aria-checked', q.night);
      modal
        .querySelectorAll('[data-score]')
        .forEach((b, i) => b.setAttribute('aria-pressed', i === q.instrument));
    }
    const apply = () => {
      sound.sync();
      save();
      refresh();
    };
    modal.querySelectorAll('[data-level]').forEach((input) => {
      const k = input.dataset.level;
      input.oninput = () => {
        const v = Number(input.value);
        if (Number.isInteger(+k)) {
          const next = levels();
          next[k] = v;
          q.layers = next;
          q.scene = next.indexOf(Math.max(...next));
        } else q[k] = v;
        input.nextElementSibling.value = v;
        sound.sync();
        refresh();
      };
      input.onchange = () => {
        save();
        if (k === 'effects') sound.feedback(false, false);
      };
    });
    $('hush').onclick = () => {
      data.calm.hush = !data.calm.hush;
      workspace.hush();
      refresh();
    };
    $('silence').onclick = () => {
      toggleAudio();
      refresh();
    };
    $('autoScene').onclick = () => {
      q.layers = null;
      q.scene = -1;
      apply();
      open();
    };
    night.onclick = () => {
      q.night = !q.night;
      document.body.classList.toggle('night', q.night);
      apply();
    };
    modal.querySelectorAll('[data-score]').forEach(
      (b, i) =>
        (b.onclick = () => {
          q.instrument = i;
          if (!q.music) {
            q.music = 18;
            const input = modal.querySelector('[data-level="music"]');
            input.value = input.nextElementSibling.value = q.music;
          }
          apply();
        }),
    );
    const bank = data.calm.mixes;
    $('saveMix').onclick = () =>
      album.promptName('保存混音', '我的雨天', (name) => {
        const { ambience, music, effects, scene, instrument } = q;
        bank.push({
          name,
          settings: { ambience, music, effects, scene, instrument, layers: levels() },
        });
        save();
        open();
      });
    bank.forEach(({ name, settings }, i) => {
      const group = document.createElement('span'),
        load = document.createElement('button'),
        del = document.createElement('button');
      load.textContent = name;
      load.onclick = () => {
        Object.assign(q, settings);
        apply();
        open();
      };
      del.textContent = '×';
      del.title = '删除混音 ' + name;
      del.onclick = () => {
        bank.splice(i, 1);
        save();
        open();
      };
      group.append(load, del);
      $('mixBank').append(group);
    });
    refresh();
  }
  return { levels, open };
})();
