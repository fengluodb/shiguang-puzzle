// Desktop-only hooks after the layout, lighting and workspace adapters.
const fs = require('node:fs'),
  path = require('node:path');
module.exports = (name, source) => {
  const patch = (a, b) => {
    if (source.split(a).length !== 2) throw Error(name + ' missing or ambiguous: ' + a);
    source = source.replace(a, () => b);
  };
  const after = (a, b) => patch(a, a + '\n' + b);
  const section = (a, b, value) => {
    const start = source.indexOf(a),
      end = source.indexOf(b, start);
    if (start < 0 || end <= start) throw Error(name + ' cannot replace ' + a);
    patch(source.slice(start, end), value + '\n');
  };
  if (name === 'geometry.js') {
    patch(
      'function joinGroups(groups, active, size, reach, visible = () => true) {\n  let hit = connections(groups.filter(visible), active, size)[0];',
      `function joinGroups(groups, active, size, reach, visible = () => true, preferred) {
   const candidates=connections(groups.filter(visible),active,size);
   let hit=(preferred&&candidates.find(p=>p.g===preferred&&p.d<=reach))||candidates[0];`,
    );
  }
  if (name === 'desk.js') {
    section(
      '  function resize() {',
      '  function persist() {',
      fs.readFileSync(path.join(__dirname, 'steady.js'), 'utf8') +
        '\n  function resize(){steady.resize()}',
    );
    after('const tableTop=createTabletop();', 'const steady=createSteady();');
    after('tableTop.dispose();', 'steady.dispose();');
    patch('let wasImmersed = false;', '');
    section('  function target(g) {', '  function ring(path, color, weight)', '');

    patch('let changingShelf = false;', '');
    patch('changingShelf = true;', '');
    patch(
      'job.view = { x: cam.x, y: cam.y, r: width / height, zoom: cam.z / extent().z, overview };',
      'const view=steady.view();job.view={...view,r:width/height,zoom:view.z/extent().z,overview};',
    );
    patch('return snapRadius(cam.z, action?.speed)*data.mac.snap;', 'return steady.radius();');
    section(
      '    if (held && action.p && !action.overBin',
      '    // Ease the preview',
      '    steady.slide(now,held);',
    );
    patch(
      'held && !action.overBin && connections(activeGroups(), held, size)[0]',
      'held && !action.overBin && !action.onTray && steady.candidate(held,reach())',
    );
    patch(
      'candidate && !reducedMotion.matches',
      'candidate && calm.motion() && (action.speed||0)<.9',
    );
    patch(
      'const x = box.l + box.w / 2,\n          y = box.t + box.h / 2;',
      'const x=g===held?action.offset.x:box.l+box.w/2,y=g===held?action.offset.y:box.t+box.h/2;',
    );
    patch('age < 420', 'age < 140');
    patch('age / 420', 'age / 140');
    patch('setTimeout(schedule,430)', 'setTimeout(schedule,150)');
    patch(
      '0.033 * k * Math.sin(blend * Math.PI * 3) * Math.exp(-blend * 4)',
      '0.012 * k * Math.sin(blend * Math.PI)',
    );
    patch('ctx.shadowBlur = motion ? 9 * dpr : 0;', 'ctx.shadowBlur = motion ? 3 * dpr : 0;');
    patch("ring(border, '#ffffef', 4.5);", "ring(border, '#ffffef', 2.7);");
    patch("ring(border, '#379864', 2.3);", "ring(border, '#468667', 1.5);");
    patch('ctx.shadowBlur = motion ? 10 * dpr : 0;', 'ctx.shadowBlur = motion ? 4 * dpr : 0;');
    patch("ring(border, '#fff4c7', motion ? 3 + blend * 2 : 3);", "ring(border, '#fff4c7', 2);");
    patch(
      'if (g === held && now - action.started < 105) schedule();',
      'if (motion && g === held && now - action.started < 105) schedule();',
    );
    section(
      '    if (largeMode()) {\n      previousView = null;\n      overview = false;\n      const all = extent();',
      "    update('已撤回上一次操作');",
      '    shifts=[];release=null;previousView=null;overview=false;base=extent().z;schedule();persist();',
    );
    section(
      'if(action.g)sound.position(p.x/width);',
      '    const dx = p.x - action.start.x,',
      '    const now=performance.now();steady.sample(p,now);',
    );
    patch('action.touch ? 7 : 4', 'action.touch ? 7 : 5');
    patch(
      'if (!action.moving && g) { sound.paper("lift");',
      'if (!action.moving && g) { app.classList.add("movingPieces");sound.paper("lift",g.ids.length);',
    );
    patch(
      'if(g)sound.paper("slide");',
      'if(g&&action.speed>.055)sound.paper("slide",g.ids.length);',
    );
    patch('if(!joined)sound.paper("place");', 'if(!joined)sound.paper("place",g.ids.length);');
    after('action.overBin = setReceiving(e);', 'action.onTray=job.trays?.length&&!!trays.at(e);');
    after(
      'const a = action,\n      radius = reach();',
      'const preferred=a.moving&&a.g&&!a.g.locked?steady.candidate(a.g,radius)?.g:null;',
    );
    patch(
      'drop(a.g, radius);\n        return;',
      'drop(a.g,radius,null,preferred);\n        return;',
    );
    patch('drop(a.g, radius);', 'drop(a.g,radius,null,preferred);');
    patch(
      'function drop(g, radius, assistedTarget)',
      'function drop(g,radius,assistedTarget,preferred)',
    );
    after(
      'assistedTarget ? (other) => other === assistedTarget || other === g : onTable,',
      'preferred,',
    );
    after('function cancel() {', 'if(action?.camera)cam=action.camera;steady.restore();');
    after('function undo() {', 'steady.restore();');
    after('fromShelf: true,', 'camera:{...cam},');
    after('} else if (touches.size === 2) {', 'steady.reset();');
    patch(
      'touchDesk.busy() || !!touches.size',
      'steady.reading() || touchDesk.busy() || !!touches.size',
    );
    patch(
      "if(e.pointerType==='mouse'&&ready)",
      "if(e.pointerType==='mouse'&&ready&&!steady.reading())",
    );
    patch('desktopUI.zoom(cam.z / base);', 'desktopUI.zoom(steady.view().z/base);');
  }
  if (name === 'sound.js') {
    patch('return 5 + Math.random() * 9;', 'return 17 + Math.random() * 17;');
    patch('effects: gain(out, 0)', 'effects: gain(effectOutput(out), 0)');
    patch(
      'const wood=data.calm.stock===2;rustle(l,t,wood?1320:2030,.05,.38);',
      'const wood=data.calm.stock===2;rustle(l,t,(wood?1320:2030)*(.94+.12*Math.random()),.05,.29);',
    );
  }
  if (name === 'studio.js') {
    patch(
      'calm.onMode(active); if (active) startIdle();',
      'calm.onMode(active); if (active) startIdle(); if(!ctrl.signal.aborted)workspace.persistSoon();',
    );
  }
  if (name === 'guided.js') {
    patch(
      'else transform(tx, ty);',
      "else if(job.camera)transform(job.camera.x*$('mat').clientWidth,job.camera.y*$('mat').clientHeight);else transform(tx,ty);",
    );
    patch('else studio.reveal();', 'else if(!app.classList.contains("pure"))studio.reveal();');
    after('if(b)sound.paper("lift");', 'if(b)app.classList.add("movingPieces");');
    after('function stopDrag() {', 'app.classList.remove("movingPieces");');
  }
  return source;
};
