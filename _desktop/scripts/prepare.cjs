// Stage only the files the game uses. No builds or source edits in the Pages root.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const desktop = path.resolve(__dirname, '..');
const stage = path.join(desktop, 'web');
function read(file) {
  console.log('cargo:rerun-if-changed=../' + file);
  return fs.readFileSync(path.join(desktop, '..', file));
}
function write(file, bytes) {
  const target = path.join(stage, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
}
fs.rmSync(stage, { recursive: true, force: true });
const html = read('index.html').toString();
const scripts = [...html.matchAll(/<script src="([\w.-]+\.js)(?:\?[^"]*)?"><\/script>/g)].map(
  (m) => m[1],
);
assert.equal(scripts.at(-1), 'app.js');
for (const name of scripts) {
  let js = read(name).toString();
  if (name === 'catalog.js') {
    const pictures = [...js.matchAll(/'([a-z]+\.jpg)'/g)];
    assert.equal(pictures.length, 16);
    for (const [, file] of pictures) {
      write(file, read(file));
      write('thumbs/' + file, read('thumbs/' + file));
    }
  }
  if (name === 'sound.js') {
    const tracks = [...js.matchAll(/'(audio\/[a-z]+\.mp3)'/g)];
    assert.equal(tracks.length, 5);
    for (const [, file] of tracks) write(file, read(file));
  }
  if (name === 'app.js') {
    const upload = js.indexOf('function upload() {');
    const help = js.indexOf('function help() {');
    assert.ok(upload >= 0 && help > upload);
    js = js.slice(0, upload) + "function upload(){go('albums')}\n" + js.slice(help);
    assert.equal(js.match(/localStorage\./g)?.length, 3, 'Review the desktop save adapter');
    js = js
      .replaceAll('localStorage.', 'desktopStorage.')
      .replace('拼图进度自动保存在当前浏览器。', '进度自动保存在这台 Mac 上。')
      .replace('存储不可用，进度仅在本次打开时保留。', '本次进度暂时无法写入磁盘。');
  }
  if (name === 'memories.js') js = js.replace('仅保存在当前浏览器', '仅保存在这台 Mac 上');
  write(
    name,
    require('./space.cjs')(
      name,
      require('./workspace.cjs')(
        name,
        require('./calm.cjs')(name, require('./adapt.cjs')(name, js)),
      ),
    ),
  );
}
write('style.css', read('style.css'));
for (const file of [
  'bridge.js',
  'desktop.css',
  'desktop.js',
  'album.js',
  'album.css',
  'studio-mac.js',
  'calm.js',
  'calm.css',
  'workspace.css',
  'workspace.js',
  'reference.js',
  'spaces.js',
  'spaces.css',
  'props.js',
  'trays.js',
  'windowlight.js',
  'windowlight.css',
  'finder.js',
  'arrange.js',
  'mixer.js',
])
  write(file, fs.readFileSync(path.join(desktop, file)));
const policy =
  "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: shiguang:; media-src 'self' blob: data:; connect-src 'self' ipc: http://ipc.localhost; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
write(
  'index.html',
  html
    .replace(
      '<head>',
      '<head>\n    <meta http-equiv="Content-Security-Policy" content="' + policy + '">',
    )
    .replace(/\?v=\d+/g, '')
    .replace(
      '<script src="app.js">',
      '<script src="album.js"></script><script src="studio-mac.js"></script><script src="desktop.js"></script><script src="arrange.js"></script><script src="mixer.js"></script><script src="props.js"></script><script src="spaces.js"></script><script src="trays.js"></script><script src="windowlight.js"></script><script src="finder.js"></script><script src="calm.js"></script><script src="reference.js"></script><script src="workspace.js"></script><script src="bridge.js">',
    )
    .replace(
      '</head>',
      '<link rel="stylesheet" href="desktop.css"><link rel="stylesheet" href="album.css"><link rel="stylesheet" href="calm.css"><link rel="stylesheet" href="workspace.css"><link rel="stylesheet" href="windowlight.css"><link rel="stylesheet" href="spaces.css"></head>',
    )
    .replace('慢慢拼，慢慢生活', '我的生活角落'),
);
