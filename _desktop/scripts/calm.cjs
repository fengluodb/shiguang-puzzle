// Desktop entry points. Fail at staging if the shared code moves.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
module.exports = (name, source) => {
  function patch(a, b) {
    assert.equal(source.split(a).length, 2, name + ' immersion hook: ' + a);
    source = source.replace(a, () => b);
  }
  function section(start, end, value) {
    const a = source.indexOf(start),
      b = source.indexOf(end, a + start.length);
    assert.ok(a >= 0 && b > a, name + ' missing ' + start);
    patch(source.slice(a, b), value + '\n');
  }
  if (name === 'app.js') {
    patch('album.init();', 'album.init(); calm.init();');
    patch('desktopUI.dispose();', 'calm.dispose();desktopUI.dispose();');
    patch('beginVisit();', 'beginVisit();calm.mount();');
    patch('job = (!fresh', 'calm.fresh = fresh || !data.jobs[key()];job = (!fresh');
    patch(
      "head(free ? '自由拼图' : '拼图选项') +",
      `head(free ? '自由拼图' : '拼图选项') +
    '<button class="secondary" onclick="calm.pure()">纯净模式 · ⇧F</button><button class="secondary" onclick="calm.pause()">休息一下 · P</button>' +`,
    );
  }
  if (name === 'studio.js') {
    section(
      '  async function immerse()',
      '  wake.addEventListener',
      `  function immerse(){
      if(app.classList.contains('immersed'))return leave();
      modal.close(); setImmersed(true);
    }`,
    );
    patch('    if (active) startIdle();', '    calm.onMode(active); if (active) startIdle();');
    section('  function reveal()', '  function leave()', `  function reveal(){calm.reveal();}`);
    section('    if (native &&', '  function immerse()', '  }');
    patch('      palette.append(toggle);', "      palette.insertBefore(toggle,$('pureMode'));");
    patch('    native = false,', '');
    patch('  let timer,', '  let');
    patch('    clearTimeout(timer);\n    clearTimeout(idle);', '    clearTimeout(idle);');
  }
  if (name === 'rooms.js') {
    patch("atmosphere($('table') || $('mat'), climates[app.dataset.room]);", 'calm.light();');
    patch(
      'data.quiet.scene = data.room;',
      'data.quiet.scene = data.room; data.quiet.layers=null; data.calm.light=-1;',
    );
  }
  if (name === 'weather.js') {
    patch('!kind || data.stillLight', '!kind || data.calm.eco || data.stillLight');
    patch(
      "app.classList.remove('admiring');",
      "calm.endFinale();app.classList.remove('admiring');",
    );
  }
  if (name === 'geometry.js')
    patch(
      'if (g && g !== active)',
      'if (g && g !== active && !(g.locked && active.locked && (g.x!==active.x || g.y!==active.y)))',
    );
  if (name === 'desk.js') {
    patch(
      'for (const g of groups) delete g.locked;\n    if (lock) choice.locked = true;',
      'if(lock)choice.locked=true;else delete choice.locked;',
    );
    patch("(groups.some((g) => g.locked) ? '改锁这组' : '锁定这组')", "'锁定这组'");
    patch(
      'spread(activeGroups(), size, width / height);',
      'arrangeLoose(activeGroups(),size,width/height);',
    );
    patch(
      'spread(activeGroups(), size, width / height, phone);',
      'shifts=arrangeLoose(activeGroups(),size,width/height);shiftTime=performance.now();',
    );
    patch(
      'function tidy() {',
      `function tidy() {
      if(!activeGroups().some(g=>g.ids.length===1&&!g.locked))return toast('桌面没有需要整理的散片');`,
    );
    patch('const motion = !reducedMotion.matches;', 'const motion = calm.motion();');
    patch('if (bright) schedule();', 'if (bright && motion) schedule();');
    patch(
      'stamp = performance.now();',
      'stamp = performance.now(); if(!calm.motion())setTimeout(schedule,430);',
    );
    patch(
      '    selected: () => choice,',
      `    selected: () => choice,
    // Render only the inspected group, at source resolution, without repainting the desk.
    detail(e,lens){
      if(!ready||action)return false;
      const p=point(e),g=hit(p);
      if(!g)return false;
      const {tile,px,box}=raster(g),w=world(p);
      const brush=lens.getContext('2d'),zoom=4*cam.z;
      brush.setTransform(1,0,0,1,0,0);
      brush.clearRect(0,0,lens.width,lens.height);
      brush.setTransform(zoom,0,0,zoom*stretch,lens.width/2,lens.height/2);
      brush.drawImage(tile,g.x+box.l-.34-w.x,g.y+box.t-.34-w.y,tile.width/px,tile.height/px);
      return true;
    },
    peekShelf(open){shelf.hidden=!!job.zone||(!open&&app.classList.contains('folded'));refreshShelf()},
    hasLocks:()=>groups.some(g=>g.locked),
    unlockAll(){
      if(!ready||finished||action||touches.size)return;
      remember(snapshot());
      for(const g of groups)delete g.locked;
      update('组合已全部解锁');schedule();persist();
    },
    scatter(){
      if(!ready||!calm.motion())return;
      shifts=activeGroups().map(g=>({g,dx:g.x+size/2,dy:g.y+rows/2}));
      shiftTime=performance.now();schedule();
    },`,
    );
    patch('if (!action.moving && g) {', 'if (!action.moving && g) { sound.paper("lift");');
    patch('    action.p = p;', '    if(g)sound.paper("slide");action.p = p;');
    patch('release = joined ?', 'if(!joined)sound.paper("place");release = joined ?');

    patch(
      'if (!conn)\n      return update(',
      "if (!conn && shown.some(g=>g.locked)) return toast('试试解锁组合，或取出更多散片');\n    if (!conn)\n      return update(",
    );
  }
  if (name === 'guided.js') {
    patch('  drag = {', '  if(b)sound.paper("lift");drag = {');
    patch('      carrying(e);', '      sound.paper("slide");carrying(e);');
    patch('    if (dest >= 0) toast(', '    sound.paper("place");if (dest >= 0) toast(');
  }
  if (name === 'quiet.js') {
    section('function openQuiet()', 'const frameNames', 'function openQuiet(){mixer.open()}');
    patch('  admire();', '  admire();calm.finale();');
    patch('if (reducedMotion.matches || !frame.animate)', 'if (!calm.motion() || !frame.animate)');
  }
  if (name === 'sound.js') {
    patch('    scene,', '');
    section(
      '  async function bringInRecording',
      '    const { bed, modulate',
      fs.readFileSync(path.join(__dirname, 'soundtrack.js'), 'utf8') +
        '\n function landscape(index,bus){ const l=layer(bus,index);',
    );
    patch('bringInRecording(l, index);', 'bringInRecording(l,index,bus);');
    patch(
      "const l = layer(buses.music, 'music');",
      `const type=data.quiet.instrument;
      const l=layer(buses.music,type);
      if(type===3){l.bed(480,.48,.25);l.bed(190,.8,.22);return l;}`,
    );
    patch(
      'note(l, t, f, f, 5.8,',
      `if(type===1){
      note(l,t,f,f,3.1,.14,.006);
      note(l,t,2*f,2*f,1.5,.046,.007);
      note(l,t,3*f,3*f,.8,.018,.007);
      rustle(l,t,2100,.09,.043);
      return;
    }
    if(type===2){
      for(const detune of [.997,1.003])note(l,next+i*.23,f*detune,f*detune,10,.041,2.6);
      return;
    }
    note(l, t, f, f, 5.8,`,
    );
    section('  function sync() {', '  function feedback(', '');
    patch('    feedback,', '    feedback,paper,');
  }
  return source;
};
