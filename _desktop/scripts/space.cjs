// Last staging step. Fail explicitly if upstream interaction hooks change.
const fs = require('node:fs'),
  path = require('node:path');
module.exports = (name, source) => {
  const patch = (a, b) => {
    if (source.split(a).length !== 2) throw Error(name + ' missing or ambiguous: ' + a);
    source = source.replace(a, () => b);
  };
  const after = (a, b) => patch(a, a + '\n' + b);
  if (name === 'app.js') after('album.init(); calm.init();', 'spaces.init();');
  if (name === 'desk.js') {
    const start = 'const bench=createBench(), touchDesk=createTouchDesk();';
    patch(
      start,
      fs.readFileSync(path.join(__dirname, 'tabletop.js'), 'utf8') +
        '\n' +
        start +
        '\nconst tableTop=createTabletop();',
    );
    patch('bench,spread:touchDesk.spread', 'tableTop,bench,spread:touchDesk.spread');
    after('function dispose() {', 'tableTop.dispose();');
    after('bench.spotlight();', 'trays.refresh();');
    patch(
      'if(job.underlay&&!job.zone){l=-size/2;t=-rows/2;r=size/2;b=rows/2}',
      'const pad=tableTop.bounds();if(pad){l=pad.x-pad.w/2;t=pad.y-pad.h/2;r=l+pad.w;b=t+pad.h}',
    );
    patch('floor&&!job.zone?{x:0,y:0,w:size,h:rows}:null', 'tableTop.bounds()');
    after(
      'spread(groups, size, width / height, phone);',
      'if(tableTop.bounds())arrangeLoose(groups,size,width/height,"ring",undefined,tableTop.bounds());',
    );
    patch('base * 0.46', 'base * 0.2');
    after('history.push({', 'trays:structuredClone(job.trays||[]),');
    patch(
      'if(restoreBin){job.bin=last.bin;workspace.showBox()}',
      'if(restoreBin){job.trays=last.trays;job.bin=last.bin;workspace.showBox()}',
    );
    const shelf = 'if (overShelf(e)) {\n        stash(a.g, a.before);';
    patch(shelf, 'const k=trays.at(e);if(k){tableTop.put([a.g],k,a.before);return;}\n' + shelf);
    after('function move(p, force=false) {', 'if(action.g)sound.position(p.x/width);');
  }
  if (name === 'studio.js') {
    patch('function thumbnail(g, src) {', 'function thumbnail(g, src, pixels=136) {');
    patch('canvas.width = canvas.height = 136;', 'canvas.width = canvas.height = pixels;');
    patch('s = 136 / (Math.max(box.w, box.h)', 's = pixels / (Math.max(box.w, box.h)');
    patch('c.translate(68, 68);', 'c.translate(pixels/2,pixels/2);');
  }
  if (name === 'sound.js') {
    patch(
      'const type=data.quiet.instrument;',
      'const type=(spaces.listening?.quiet||data.quiet).instrument;',
    );
    after(
      'buses = { ambience: gain(out, 0), music: gain(out, 0), effects: gain(out, 0) };',
      'effectPan=ctx.createStereoPanner?.();effectPan?.connect(buses.effects);',
    );
    patch('feedback,paper,', 'feedback,paper,position,');
    source = source.replaceAll('output: buses.effects,', 'output: effectPan||buses.effects,');
  }
  return source;
};
