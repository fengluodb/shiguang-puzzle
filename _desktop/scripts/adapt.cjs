// Patches apply only to staged copies. A changed web hook must fail the build.
const assert = require('node:assert/strict');
module.exports = function adapt(name, source) {
  function change(anchor, replacement) {
    assert.equal(source.split(anchor).length, 2, name + ' review desktop hook: ' + anchor);
    source = source.replace(anchor, replacement);
  }
  function after(anchor, extra) {
    change(anchor, anchor + '\n' + extra);
  }
  if (name === 'app.js') {
    after('function go(where) {', '  desktopUI.dispose();');
    after('studio = mountStudio();', '    desktopUI.mount();');
    after(
      'app.innerHTML = { home, library, gallery, me, choose, result }[screenId]();',
      '  desktopUI.decorate();',
    );
  }
  if (name === 'focus.js')
    after("if ($('tool-shelf')) $('tool-shelf').disabled = !!active;", '  desktopUI.sync();');
  if (name === 'guided.js') {
    change('if (drag || finished) return;', 'if (drag || finished || e.button > 1) return;');
    change('if (pan && Math.hypot', 'if (pan && e.button === 0 && Math.hypot');
  }
  if (name === 'desk.js') {
    change('pressed || e.button !== 0', 'pressed || e.button > 1');
    change('const g = hit(p, touch),', 'const g = e.button === 1 ? null : hit(p, touch),');
    change(
      'if (job.zone) return;\n    if (action || touches.size || finished || !ready) return;',
      'if (action || touches.size || finished || !ready) return;',
    );
    change(
      'shelf.hidden = !shelf.hidden;',
      "desktopUI.toggle();\n    shelf.hidden = !!job.zone || app.classList.contains('folded');",
    );
    change(
      'if (job.zone && !shelf.hidden) {',
      "if (!job.zone && !app.classList.contains('folded')) shelf.hidden = false;\n    if (job.zone && !shelf.hidden) {",
    );
    after('function paint(now) {', '    desktopUI.zoom(cam.z / base);');
    after(
      'selected: () => choice,',
      `
    view: () => ({ ...cam }),
    selectAt(e) {
      if (!ready || finished || action || touches.size || pressed) return null;
      choice = hit(point(e));
      suggestion = null;
      update();
      schedule();
      return choice;
    },
    inspect() {
      if (!choice || action || finished) return;
      const { l, t, w, h } = union(choice).box;
      cam.x = choice.x + l + w/2;
      cam.y = choice.y + t + h/2;
      const size = Math.min(width/(w + .7), height/(h + .7));
      zoomAround({x:width/2,y:height/2}, Math.min(size, Math.max(base*1.85,cam.z)));
      persist();
    },`,
    );
  }
  require('./integrate.cjs')(name, change, after);
  return require('./rect.cjs')(name, source);
};
