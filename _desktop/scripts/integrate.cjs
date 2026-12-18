// Desktop-only routes and per-game identity. Fail if an upstream hook moves.
module.exports = (name, change, after) => {
  if (name === 'app.js') {
    change('bindGuidedEvents();', 'album.init();\nbindGuidedEvents();');
    change(
      'focus = !tabs.includes(screenId);',
      "focus = !tabs.includes(screenId) && !['albums','saves'].includes(screenId);",
    );
    after('desktopUI.decorate();', '  album.decorate();');
    change(
      '{ home, library, gallery, me, choose, result }',
      '{ home, library, gallery, me, choose, result, albums:album.page,saves:album.saves }',
    );
    change('if (free) desk = mountDesk();', 'macStudio.prepare(); if (free) desk = mountDesk();');
    after('desktopUI.mount();', '    macStudio.mount();');

    change('h: signs(),', 'h: data.designs[id]?.h || signs(),');
    change('v: signs(),', 'v: data.designs[id]?.v || signs(),');

    after('function openArt(i) {', '  album.active=album.keyOf(pending(i));');
    change("return i + '-' + size + (free ? '-free' : '');", 'return album.key(i,size,free);');
    change(
      'if (fresh) delete data.jobs[key()];',
      'if(fresh)delete data.jobs[key()]; job.title ??= album.title || album.rawName(id);album.title=null;',
    );
    change(
      'id = i;\n  let j = pending(i);',
      'id = i;\n  let j = pending(i); album.active=album.keyOf(j);',
    );
    change(
      'const src = thumb &&',
      'const src = thumb && data.designs?.[i] ? album.asset(data.designs[i].key,true) : thumb &&',
    );
    change('names[a] +', '(j?album.escape(j.title):names[a]) +');
    change(
      'function choose() {',
      'function choose() {\n  if(data.designs[id])return album.replayChoice();',
    );
  }
  if (name === 'desk.js') {
    after(
      'selected: () => choice,',
      '   restyle(){for(const g of groups)cache.delete(g);schedule()},',
    );
  }
  if (name === 'guided.js') {
    after(
      'bindBoard();\n    if (job.zone) guideRegion();',
      "    if(job.camera){scale=job.camera.scale;transform(job.camera.x*$('mat').clientWidth,job.camera.y*$('mat').clientHeight);}",
    );
    after(
      'ty = Math.min(0, Math.max(y, lim));',
      "  job.camera={scale,x:tx/$('mat').clientWidth,y:ty/$('mat').clientHeight};",
    );
  }
  if (name === 'memories.js') {
    after('entryKey = k;', '  const title = job.title;');
    after('data.collection[k] = {', '    title,');
    after('entryKey = galleryKeys[index];', '  album.active=entryKey;');
  }
  if (name === 'catalog.js') {
    change('return catalog[id][4];', 'return catalog[id]?.[4] ?? 0;');
    after(
      'function pickShelf(category, value) {',
      "  if(category==='series'&&value===5)return go('albums');",
    );
  }
  if (name === 'desk.js' || name === 'guided.js')
    change('topbar(names[id],', 'topbar(album.escape(job.title),');
};
