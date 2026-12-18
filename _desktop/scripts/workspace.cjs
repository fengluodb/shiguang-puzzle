// Bind only to staged desktop copies. Guard each dependency on a shared implementation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
module.exports = (name, source) => {
  function patch(a, b) {
    assert.equal(source.split(a).length, 2, name + ' workspace hook: ' + a);
    source = source.replace(a, () => b);
  }
  const after = (a, b) => patch(a, a + '\n' + b);
  if (name === 'desk.js') {
    const observer = '  const observer = new ResizeObserver';
    patch(
      observer,
      fs.readFileSync(path.join(__dirname, 'bench.js'), 'utf8') +
        '\n const bench=createBench();\n' +
        observer,
    );
    patch(
      'busy: () => !!touches.size || !!pressed,',
      'bench,busy: () => !!touches.size || !!pressed || bench.busy(),',
    );
    after('function dispose() {', 'bench.dispose();');
    after('    ready = true;', 'bench.spotlight();');
    patch(
      "if (e.pointerType === 'mouse' && ready) field.style.cursor = hit(point(e)) ? 'grab' : 'move';",
      `if(e.pointerType==='mouse'&&ready){
     const g=hit(point(e));bench.hover(g);field.style.cursor=g?(g.locked?'default':'grab'):'move';
   }`,
    );
    patch(
      'const position = g === held ? projected : g;',
      `const delta=bench.offset(g);
     const position = delta ? {x:g.x+delta.x,y:g.y+delta.y} : g === held ? projected : g;`,
    );
    patch('      if (g.locked) {', '      bench.outline(g,border);if (g.locked) {');
    patch(
      'const age = Math.max(0, now - stamp);',
      'bench.floor();const age = Math.max(0, now - stamp);',
    );
    patch(
      'if (!ready || finished || action) return;\n    zoomAround(point(e)',
      'if (!ready || finished || action || bench.busy()) return;\n    zoomAround(point(e)',
    );
    after('function update(msg) {', 'workspace.updateBoxes();');
    patch(
      'const last = history.pop();',
      'bench.clear();const last = history.pop();const restoreBin=(job.boxes?.length||0)!==(last.boxes?.length||0);job.boxes=last.boxes;job.lastJoin=last.lastJoin;job.underlay=last.underlay;job.arrangement=last.arrangement;',
    );
    after(
      'history.push({',
      'bin:job.bin&&{...job.bin},boxes:job.boxes?.slice(),lastJoin:job.lastJoin,underlay:job.underlay,arrangement:job.arrangement,',
    );
    after(
      '    job.stash = last.stash;\n    job.edges = last.edges;\n    job.groups = groups;',
      'if(restoreBin){job.bin=last.bin;workspace.showBox()}',
    );
    after('function manage(change, message) {', 'bench.clear();');
    patch(
      'function tidy() {',
      `function tidy(mode=job.arrangement||'ring',floor=job.underlay||0) {
     if(bench.busy())return;
     bench.clear();`,
    );
    patch(
      'if(!activeGroups().some(g=>g.ids.length===1&&!g.locked))',
      'if(floor===(job.underlay||0)&&!activeGroups().some(g=>g.ids.length===1&&!g.locked&&!g.bundle))',
    );
    patch(
      'shifts=arrangeLoose(activeGroups(),size,width/height);',
      `job.arrangement=mode;job.underlay=floor;
     shifts=arrangeLoose(activeGroups(),size,width/height,mode,workspace.rank(mode,photo),floor&&!job.zone?{x:0,y:0,w:size,h:rows}:null);`,
    );
    patch(
      'for (const g of displayed.length ? displayed : groups) {',
      `if(job.underlay&&!job.zone){l=-size/2;t=-rows/2;r=size/2;b=rows/2}
     for (const g of displayed.length ? displayed : groups) {`,
    );
    patch(
      'if (!ready && job.view && Math.abs(job.view.r - width / height) < 0.05)',
      'if (!ready && job.view)',
    );
    patch('const z = base * saved.zoom;', 'const z = base * (saved.zoom||1);');
    after('if (joined) {', 'delete g.bundle;job.lastJoin=g.ids[0];');
    patch('sound.feedback();', 'sound.feedback(false,true,g.ids.length);');
    patch('Math.max(0.14, 1 / Math.sqrt(g.ids.length))', 'Math.max(.07, 1 / (g.ids.length**.72))');
    patch(
      '0.048 * Math.min(1, Math.max(0, (now - action.started) / 100))',
      '0.036 * Math.min(1, Math.max(0, (now - action.started) / 100)) / Math.sqrt(g.ids.length)',
    );
    patch(
      'ctx.shadowBlur = (3 + 11 * lift)',
      'ctx.shadowBlur = (3 + (11 + Math.min(5,g.ids.length*.6)) * lift)',
    );
    patch(
      'const dx = speed(action.p.x, width),',
      'const dt=Math.min(2,Math.max(.25,(now-(action.panAt||now-16.67))/16.67));action.panAt=now;\n const dx = dt*speed(action.p.x, width),',
    );
    patch('dy = action.lift\n          ? speed', 'dy = action.lift\n          ? dt*speed');
    patch(': speed(action.p.y, height);', ': dt*speed(action.p.y, height);');
    patch(
      "const brush=lens.getContext('2d'),zoom=4*cam.z;",
      "const brush=lens.getContext('2d'),zoom=2*data.calm.lensScale*cam.z;",
    );
    patch(
      'brush.drawImage(tile,g.x+box.l-.34-w.x,g.y+box.t-.34-w.y,tile.width/px,tile.height/px);',
      `brush.save();brush.translate(g.x-w.x,g.y-w.y);brush.clip(union(g).border);
     brush.drawImage(photo,0,0,size,rows);brush.restore();`,
    );
    patch('const {tile,px,box}=raster(g),w=world(p);', 'const w=world(p);');
    after('function suggest(level = 1) {', 'bench.clear();');
    patch(
      'if (!a.g) studio.reveal();',
      "if (!a.g&&!app.classList.contains('pure')) studio.reveal();",
    );
  }
  if (name === 'geometry.js')
    patch('p.g.ids.length === 1);', 'p.g.ids.length === 1 && !p.g.bundle);');
  if (name === 'studio.js') {
    patch(
      "  $('byColor').onclick = () => {",
      "  $('byColor').onclick = async(e) => {const button=e.currentTarget;",
    );
    patch(
      'brush.drawImage(free ? desk.photo : art, 0, 0, c.width, c.height);',
      `
      try {
        button.disabled=true;
        const design=data.designs[id];
        const local=design?await album.full(design.key):free?desk.photo:art;
        if(!button.isConnected||!modal.open)return;
        brush.drawImage(local,0,0,c.width,c.height);
      } catch {if(button.isConnected)$('selection').textContent='暂时无法读取图片，请手动分盒';return}
      finally {button.disabled=false}
    `,
    );
    const a = source.indexOf('function createReference() {'),
      b = source.indexOf('function overBin(e) {');
    assert.ok(a > 0 && b > a);
    patch(source.slice(a, b), '');
    after(
      "window.addEventListener('resize', () => ref?.clamp(), opts);",
      'if(job.reference?.open)reference();',
    );
    patch(
      'let chosen = new Set(picked ? [picked] : []),',
      'let chosen = new Set(Array.isArray(focus)?focus:picked ? [picked] : []),',
    );
    patch(
      'initialBox ?? (picked ? inBox(picked)',
      'initialBox ?? (Array.isArray(focus)?0:picked ? inBox(picked)',
    );
    after('function storeIn(g, box) {', 'delete g.bundle;');
    patch('    c.width = c.height = n * 8;', '    c.width=n*8;c.height=album.rows()*8;');
    patch(
      '!inBox(g) && g.ids.length === 1',
      '!inBox(g) && !g.bundle && !g.locked && g.ids.length === 1',
    );
    patch('    job.boxes.push(name);', '    const index=job.boxes.length+1;');
    patch(
      'if (chosen.size) moveTo(job.boxes.length);',
      `if(chosen.size){
       if([...chosen].some(g=>g.locked))return toast('请先解锁组合再收纳');
       modal.close();changeBins(()=>{job.boxes.push(name);chosen.forEach(g=>storeIn(g,index))},'已移入「'+name+'」');
     }`,
    );
    patch(
      "source = job.boxes.length;\n      changeBins(() => {}, '已新建分类盒');",
      "source=index;changeBins(()=>job.boxes.push(name),'已新建分类盒');",
    );
    after('function drawBox() {', 'workspace.boxActions(source);');
  }
  if (name === 'app.js') {
    after('function save() {', 'workspace.capture();');
    after('  if (free) job.free = true;\n  else data.jobs[key()] = job;', 'workspace.restore();');
    after('calm.dispose();', 'workspace.dispose();');
    after('beginVisit();calm.mount();', 'workspace.mount();');
  }
  if (name === 'guided.js') after('job.done.push(i);', 'job.lastJoin=i;');
  if (name === 'sound.js') {
    patch(
      'function feedback(win = false, tactile = true)',
      'function feedback(win = false, tactile = true, count = 1)',
    );
    patch(
      'base = 390 + Math.random() * 40;',
      'base = 390 + Math.random()*40-Math.min(102,Math.log2(count)*19);',
    );
    patch('next += 6;', 'next += 6 + (data.calm.natural && bar%4===0 ? 1+Math.random()*3 : 0);');
  }
  if (name === 'replay.js') {
    after('const states = layouts(j);', 'workspace.chapters(j,states.length,seek);');
  }
  if (name === 'memories.js')
    patch(
      'muted: data.mute || !data.quiet.ambience,',
      'muted:data.mute||data.calm.hush||!data.quiet.ambience||!mixer.levels().some(Boolean),',
    );
  return source;
};
