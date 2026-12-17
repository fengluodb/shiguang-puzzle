// Default room assignments are stored in the art catalog.
const rooms = [
  ['海边小屋', 'oak', '海浪', 'shore'],
  ['雨天书房', 'walnut', '细雨', 'study'],
  ['森林午后', 'felt', '鸟鸣', 'forest'],
  ['冬日壁炉', 'linen', '炉火', 'hearth'],
  ['深夜咖啡馆', 'night', '杯盏', 'coffee'],
  ['雪夜小屋', 'night', '风雪与炉火', 'snow'],
];
function roomIndex() {
  // Keep materials explicitly chosen in earlier versions.
  if (data.room === undefined && data.finish) return -2;
  return data.room >= 0 ? data.room : data.room === -2 ? -2 : artRoom();
}
function material() {
  return rooms[roomIndex()]?.[1] || data.finish || 'paper';
}
function applyRoom() {
  if (job && screenId === 'game') job.finish = material();
  app.dataset.finish = material();
  app.dataset.room = rooms[roomIndex()]?.[3] || 'plain';
  atmosphere($('table') || $('mat'), climates[app.dataset.room]);
  app.classList.toggle('still-light', !!data.stillLight || reducedMotion.matches);
}
function roomControls() {
  return (
    '<div class="room-list">' +
    rooms
      .map(
        ([name, finish, label, key], i) =>
          '<button data-room-pick="' +
          i +
          '" aria-pressed="' +
          (data.room === i) +
          '"><span data-finish="' +
          finish +
          '" data-room="' +
          key +
          '">' +
          ic(['surf', 'rain', 'breeze', 'fire', 'cup', 'snow'][i]) +
          '</span><b>' +
          name +
          '</b><small>' +
          label +
          '</small></button>',
      )
      .join('') +
    '<button data-room-pick="-1" aria-pressed="' +
    (roomIndex() >= 0 && !(data.room >= 0)) +
    '"><span class="auto-art">' +
    img(id) +
    '</span><b>跟随画作</b><small>' +
    rooms[artRoom()][0] +
    '</small></button></div>'
  );
}
function openTextures() {
  dialog(
    head('场景与桌面') +
      '<div class="room-tabs"><button aria-pressed="true">主题场景</button><button aria-pressed="false">桌面材质</button></div>' +
      roomControls() +
      '<div class="textures" hidden>' +
      textures
        .map(
          ([key, label]) =>
            '<button data-finish="' +
            key +
            '" aria-pressed="' +
            (material() === key) +
            '"><span class="swatch">' +
            ic('check') +
            '</span>' +
            label +
            '</button>',
        )
        .join('') +
      '</div><div class="row preference"><span>光影与天气</span><button class="toggle" role="switch" id="dynamicLight" aria-label="动态光影"></button></div>' +
      '<small class="room-note"></small>',
  );
  modal.className = 'rooms';
  const tabs = modal.querySelectorAll('.room-tabs button'),
    light = $('dynamicLight');
  function tab(custom) {
    modal.querySelector('.room-list').hidden = custom;
    modal.querySelector('.textures').hidden = !custom;
    tabs.forEach((t, i) => t.setAttribute('aria-pressed', custom === !!i));
    modal.querySelector('.room-note').textContent = reducedMotion.matches
      ? '系统已开启减少动态效果，光影保持静止。'
      : custom
        ? '仅更换材质，保留当前音景。'
        : '场景会搭配材质与音景。关闭动态效果也会暂停静赏动画。';
    light.parentElement.hidden = custom;
  }
  tabs.forEach((t, i) => (t.onclick = () => tab(!!i)));
  tab(false);
  function syncLight() {
    const enabled = !data.stillLight && !reducedMotion.matches;
    light.setAttribute('aria-checked', enabled);
    light.classList.toggle('yes', enabled);
    light.disabled = reducedMotion.matches;
  }
  syncLight();
  light.onclick = () => {
    data.stillLight = !data.stillLight;
    syncLight();
    applyRoom();
    save();
  };
  modal.querySelectorAll('[data-room-pick]').forEach(
    (b) =>
      (b.onclick = () => {
        data.room = Number(b.dataset.roomPick);
        data.quiet.scene = data.room;
        applyRoom();
        sound.sync();
        save();
        modal.close();
      }),
  );
  modal.querySelectorAll('.textures [data-finish]').forEach(
    (b) =>
      (b.onclick = () => {
        data.room = -2;
        data.finish = b.dataset.finish;
        applyRoom();
        save();
        modal.close();
      }),
  );
}
