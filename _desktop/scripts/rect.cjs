// The shared game indexes cells by column count. Desktop layouts may have
// more or fewer rows. Keep paths in column units and scale the viewport only.
const assert = require('node:assert/strict');
module.exports = (name, source) => {
  const patch = (from, to) => {
    assert.ok(source.includes(from), name + ' missing rectangular hook ' + from);
    source = source.replaceAll(from, to);
  };
  if (name === 'geometry.js') {
    patch('y < n - 1 ? v[i]', 'i + n < v.length ? v[i]');
    patch('i < size * (size - 1)', 'i + size < job.h.length');
  }
  if (['app.js', 'desk.js', 'focus.js', 'guided.js', 'quiet.js'].includes(name))
    patch('n * n', 'n * album.rows()');
  if (['app.js', 'memories.js', 'replay.js'].includes(name)) patch('j.n ** 2', 'j.h.length');
  if (name === 'app.js') patch('j.n * j.n', 'j.h.length');
  if (name === 'desk.js') {
    patch('size = n,', 'size = n, rows = album.rows(), stretch = n / rows / album.ratio(),');
    patch('size, size);', 'size, rows);');
    patch('height = field.clientHeight;', 'height = field.clientHeight / stretch;');
    patch('height !== field.clientHeight', 'height !== field.clientHeight / stretch');
    patch('y: e.clientY - r.top', 'y: (e.clientY - r.top)/stretch');
    patch('snapRadius(cam.z, action?.speed)', 'snapRadius(cam.z, action?.speed)*data.mac.snap');
    patch('brush.shadowBlur = px * 0.045', 'brush.shadowBlur = px * 0.045 * data.mac.shadow');
    patch(
      'ctx.shadowBlur = (3 + 11 * lift) * dpr',
      'ctx.shadowBlur = (3 + 11 * lift) * dpr * data.mac.shadow',
    );
    patch(
      'brush.globalAlpha = Math.max(0.14, 1 / Math.sqrt(g.ids.length));',
      'brush.globalAlpha = Math.min(1,data.mac.edge * Math.max(0.14, 1 / Math.sqrt(g.ids.length)));',
    );
    patch('width: size * cam.z,', 'width: size * cam.z,height: rows * cam.z * stretch,');
    patch(
      'r.top + height / 2 + (g.y - cam.y) * cam.z',
      'r.top + (height / 2 + (g.y - cam.y) * cam.z)*stretch',
    );
  }
  if (name === 'focus.js') {
    patch('function regionOf(i, size)', 'function regionOf(i, size, total=job.h.length)');
    patch('i >= (size * size) / 2', 'i >= total / 2');
    patch(
      'function inRegion(g, index, size)',
      'function inRegion(g, index, size, total=job.h.length)',
    );
    patch('regionOf(i, size) === index', 'regionOf(i, size, total) === index');
    patch('r?.index >= 2 ? edge : 0', "r?.index >= 2 ? $('mat').clientHeight*(1-scale) : 0");
  }
  if (name === 'guided.js') {
    patch('n * (n - 1)', 'job.h.length - n');
    patch(
      'ctx.setTransform(1.6, 0, 0, 1.6, 0, 0);',
      'ctx.setTransform(1.6, 0, 0, 1.6*n/album.rows(), 0, 0);',
    );
    patch('0, 0, 1000, 1000', '0, 0, 1000, 1000*album.rows()/n');
    patch('Math.max(y, lim)', "Math.max(y, $('mat').clientHeight * (1-scale))");
    patch('transform(mid, mid)', "transform(mid,$('mat').clientHeight*(1-scale)/2)");
    patch('Math.floor(i / n) + 0.5) * cell', 'Math.floor(i / n) + 0.5) * r.height / album.rows()');
    patch('r.height) / n', 'r.height) / album.rows()');
    patch(
      'Math.floor(d.i / n) + 0.5) * cell',
      'Math.floor(d.i / n) + 0.5) * r.height / album.rows()',
    );
    patch(
      'Math.floor(drag.i / n) + 0.5) * cell',
      'Math.floor(drag.i / n) + 0.5) * r.height / album.rows()',
    );
  }
  if (name === 'studio.js')
    patch(
      'c.drawImage(src, 0, 0, 1000, 1000)',
      'c.drawImage(src, 0, 0, 1000, 1000*album.rows()/n)',
    );
  if (name === 'quiet.js') {
    patch('from.y + from.width / 2', 'from.y + (from.height||from.width) / 2');
    patch('c.scale(1.2, 1.2)', 'c.scale(1.2, 1.2*n/album.rows())');
  }
  if (name === 'replay.js') {
    patch('size = j.n,', 'size = j.n, rows=j.h.length/j.n,');
    patch(
      'atlas.width = atlas.height = cell * size;',
      'atlas.width=cell*size;atlas.height=cell*rows;',
    );
    patch('length: size ** 2', 'length: j.h.length');
    patch('0, 0, 1000, 1000', '0, 0, 1000, 1000*rows/size');
    patch(
      'Math.min(canvas.width, canvas.height) * 0.93',
      'Math.min(canvas.width,canvas.height*size/rows)*.93',
    );
    patch('top = (canvas.height - side) / 2', 'top = (canvas.height - side*rows/size) / 2');
    patch('top, side, side)', 'top, side, side*rows/size)');
    patch('inRegion(g, j.zone.index, j.n)', 'inRegion(g, j.zone.index, j.n,j.h.length)');
    patch('j.n * (j.n - 1)', 'j.h.length-j.n');
    patch(
      'const side = j.free ? (1000 * j.n) / (j.n + 0.65) : 930;',
      'const side = Math.min(1, album.ratio(j.id))*930, high=side/album.ratio(j.id);',
    );
    patch('(1000 - side) / 2, side, side);', '(1000-high)/2,side,high);');
  }
  return source;
};
