// Bundle the same static game as one file that can be opened without a server.
const fs = require('node:fs');
const path = require('node:path');
function read(file) {
  return fs.readFileSync(path.join(__dirname, file), 'utf8');
}
function embed(source) {
  return source
    .replace(
      /'(audio\/[a-z]+\.mp3)'/g,
      (_, name) =>
        "'data:audio/mpeg;base64," +
        fs.readFileSync(path.join(__dirname, name)).toString('base64') +
        "'",
    )
    .replace(/(["'])([a-z]+)\.jpg\1/g, (_, quote, name) => {
      const file = fs.readFileSync(path.join(__dirname, name + '.jpg'));
      return quote + 'data:image/jpeg;base64,' + file.toString('base64') + quote;
    });
}
const game = read('index.html')
  .replace(
    /<link rel="stylesheet" href="style\.css(?:\?v=\d+)?"\s*\/?>/,
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace(
    /<script src="([\w.-]+)(?:\?v=\d+)?"><\/script>/g,
    (_, file) => '<script>' + embed(read(file)) + '</script>',
  );
if (
  (game.match(/data:audio\/mpeg;base64,/g) || []).length !== 5 ||
  (game.match(/data:image\/jpeg;base64,/g) || []).length !== 16 ||
  game.includes('<script src=')
)
  throw Error('Incomplete bundle');
fs.writeFileSync(process.argv[2] || 'shiguang-offline.html', game);
