// Loaded in the desktop build only. Read both records before the game's first render.
const desktopStorage = (() => {
  const { invoke } = window.__TAURI__.core;
  const cache = new Map();
  const names = ['shiguang-puzzle-v1', 'shiguang-photo-v1'];
  let pending = Promise.resolve();
  let error = null;
  let queued;

  async function start() {
    try {
      const records = await invoke('load_records');
      names.forEach((key, i) => cache.set(key, records[i]));
      if (records[0]) JSON.parse(records[0]);
      const script = document.createElement('script');
      script.src = 'app.js';
      script.onload = () => {
        window.gameAction = (action) => {
          if (
            action === 'undo' &&
            document.activeElement.matches('input,textarea,[contenteditable]')
          ) {
            document.execCommand('undo');
            return;
          }
          if (modal.open || drag || desk?.busy() || app.inert || app.classList.contains('admiring'))
            return;
          if (action === 'undo' && screenId === 'game') desk?.undo();
          else if (action === 'help') help();
          else if (action === 'focus' && screenId === 'game') openFocus();
          else if (action === 'sound' && ['game', 'result'].includes(screenId)) openQuiet();
          else if (['home', 'library', 'gallery', 'me', 'albums', 'saves'].includes(action))
            go(action);
        };
      };
      document.body.append(script);
    } catch (e) {
      document.getElementById('app').textContent =
        '无法读取本机存档。请确认磁盘和文件权限后重新打开拾光拼图。原文件已保留。';
      console.error(e);
    }
  }
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input,textarea')) e.preventDefault();
  });
  start();
  return {
    getItem: (key) => cache.get(key) ?? null,
    setItem(key, value, discard = []) {
      const index = names.indexOf(key);
      if (index < 0) throw Error('未知的存档类型');
      cache.set(key, value);
      // Merge only writes still waiting in the queue. Media deletion remains ordered.
      if (queued && queued.index === index && !discard.length && !queued.discard.length) {
        queued.value = value;
        return;
      }
      const request = { index, value, discard };
      queued = request;
      pending = pending
        .then(() => {
          if (queued === request) queued = null;
          return invoke('write_record', request);
        })
        .then(() => {
          error = null;
        })
        .catch((e) => {
          error = e;
          storage = false;
          toast('存档写入失败，请检查磁盘剩余空间');
        });
    },
    async flushed() {
      await pending;
      if (error) throw error;
    },
  };
})();
