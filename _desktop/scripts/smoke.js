// Included in the isolated test build only. Start the same binary twice.
(() => {
  const errors = [];
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const check = (condition, message) => {
    if (!condition) throw Error(message);
  };
  addEventListener('error', (e) => errors.push(e.message + ' ' + e.filename + ':' + e.lineno));
  addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const wait = async (fn, message) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      if (errors.length) throw Error(errors.join('; '));
      await sleep(60);
    }
    throw Error(message);
  };
  const report = (passed, report) =>
    window.__TAURI__.core.invoke('test_result', { passed, report });
  addEventListener('load', async () => {
    try {
      await wait(
        () => window.gameAction && document.querySelector('.poster'),
        'Home: ' + document.body.innerText.slice(0, 100),
      );
      data.calm.intro = false;
      check(location.protocol === 'tauri:', 'Expected embedded assets');
      if (data.jobs['0-6-free']) {
        check(
          data.quiet.layers?.[1] === 40 && data.calm.light === 2,
          'Mixer and lighting preferences lost',
        );
        check(data.photos.length === 1, 'Album metadata missing');
        const stored = await album.image(album.asset(data.photos[0].key, true));
        check(stored.naturalWidth === 440, 'Thumbnail missing');
        const restored = await album.full(data.photos[0].key);
        check(restored.naturalWidth === 800, 'Original missing');
        document.querySelector('.poster').click();
        await wait(() => desk?.ready(), 'Resume');
        check(!modal.open, 'Intro on resume');
        check(
          spaces.current().cat && data.spaces?.[0]?.name === '静静坐一会儿',
          'Corner settings did not persist',
        );
        check(job.reference?.z === 1.5, 'Reference zoom lost');
        check(data.calm.stock === 2 && data.calm.pickup, 'Paper or click settings lost');
        check(
          job.n === 6 && job.zone?.index === 3 && job.groups.length === 35,
          'Free desk not restored',
        );
        check(app.classList.contains('pure'), 'Restore pure mode');
        studio.leave();
        setRegion(-1);
        go('home');
        id = 5;
        free = false;
        n = 4;
        play(true);
        await wait(() => document.querySelector('.piece'), 'Guided board');
        for (const i of job.order) place(i, i);
        await wait(() => document.querySelector('.admiring'), 'Completion');
        document.querySelector('#framed').click();
        $('cuts').click();
        check($('framed').querySelector('.cuts'), 'Missing seam overlay');
        $('exportFrame').click();
        await wait(() => !$('exportFrame').disabled, 'Frame export');
        document.querySelector('#writeNote').click();
        document.querySelector('#noteText').value = '初见拾光';
        document.querySelector('#saveNote').click();
        await desktopStorage.flushed();
        const [state] = await window.__TAURI__.core.invoke('load_records');
        check(JSON.parse(state).collection['5-4'].note === '初见拾光', 'Journal write failed');
        check(!errors.length, errors.join('; '));
        return report(
          true,
          'Restored private photo, thumbnail, region, 35 groups, guided completion and saved journal',
        );
      }
      window.gameAction('library');
      const thumbs = [...document.querySelectorAll('.shelf img')];
      check(thumbs.length === 16, 'Thumbnail count');
      await Promise.all(
        thumbs.map((i) => {
          i.loading = 'eager';
          return i.decode();
        }),
      );
      for (const src of images.filter(Boolean)) {
        const pic = new Image();
        pic.src = src;
        await pic.decode();
        check(pic.naturalWidth === 1254, 'Failed image ' + src);
      }
      const ctx = new AudioContext();
      for (const src of recordings) {
        const response = await fetch(src);
        check(response.ok, 'Failed audio ' + src);
        const clip = await ctx.decodeAudioData(await response.arrayBuffer());
        check(clip.duration > 1, src);
      }
      await ctx.close();
      data.mute = true;
      window.gameAction('albums');
      const input = $('file'),
        original = album.canvas(800, 600);
      original.getContext('2d').fillRect(0, 0, 800, 600);
      const files = new DataTransfer();
      files.items.add(
        new File(
          [await new Promise((resolve) => original.toBlob(resolve, 'image/jpeg'))],
          '样片.jpg',
          { type: 'image/jpeg' },
        ),
      );
      input.files = files.files;
      input.dispatchEvent(new Event('change'));
      await wait(() => document.querySelector('.photoCover'), 'Album import');
      document.querySelector('.photoCover').click();
      await wait(() => $('cropView'), 'Album editor');
      await album.actions.ratio(3, $('cropRatios').children[3]);
      document.querySelector('[data-click="make"]').click();
      await wait(() => desk?.ready(), 'Portrait game');
      check(job.h.length > n * n, 'Portrait geometry');
      await workspace.prepareColor(desk.photo);
      $('seekPieces').click();
      $('seekTabs').children[1].click();
      const edge = $('shapePick').querySelector('select');
      edge.selectedIndex = 2;
      edge.dispatchEvent(new Event('change', { bubbles: true }));
      $('applySeek').click();
      check($('filterStatus').textContent.includes('4 片'), 'Portrait corner filter');
      $('filterStatus').click();
      desk.tidy('color', 0.2);
      check(job.underlay === 0.2 && job.arrangement === 'color', 'Private layout');
      await album.invoke('export_png', {
        kind: 'card',
        encoded: original.toDataURL().split(',')[1],
      });
      await desktopStorage.flushed();
      window.gameAction('home');
      selectArt(0);
      document.querySelector('.levels button:nth-child(2)').click();
      document.querySelector('.mode button:first-child').click();
      document.querySelector('.wide').click();
      await wait(() => desk?.ready(), 'Desk');
      const panel = document.getElementById('rightDock');
      await workspace.prepareColor(desk.photo);
      check(new Set(job.groups.map(workspace.rank('color', desk.photo))).size > 1, 'Builtin color');
      studio.reference();
      document.querySelector('[data-ref="in"]').click();
      check(job.reference.z === 1.5, 'Reference zoom');
      studio.reference();
      check(panel.clientWidth > 160 && $('field').clientHeight > 300, 'Desktop layout');
      await $('miniature').querySelector('img').decode();
      const stable = JSON.stringify(desk.view());
      $('field').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'q', code: 'KeyQ', bubbles: true }),
      );
      check(desk.view().z > JSON.parse(stable).z, 'Temporary close-up');
      $('field').dispatchEvent(
        new KeyboardEvent('keyup', { key: 'q', code: 'KeyQ', bubbles: true }),
      );
      check(JSON.stringify(desk.view()) === stable, 'Release close-up');
      $('foldDock').click();
      await sleep(90);
      check(JSON.stringify(desk.view()) === stable, 'Camera changed on collapse');
      check(!panel.clientWidth, 'Collapse reference');
      $('foldDock').click();
      check(panel.clientWidth && !$('shelfPanel').hidden, 'Restore shelf');
      $('pureMode').click();
      check(app.classList.contains('pure') && !panel.clientWidth, 'Pure mode');
      calm.toggleDock();
      check(panel.clientWidth && !$('shelfPanel').hidden, 'Immersive shelf');
      studio.leave();
      check(!app.classList.contains('pure') && panel.clientWidth, 'Leave pure mode');
      data.calm.pickup = true;
      data.calm.stock = 2;
      data.calm.light = -4;
      calm.light();
      check($('sunlight').classList.contains('flow'), 'Slow light');
      desk.restyle();
      data.calm.light = 2;
      calm.light();
      check($('sunlight').dataset.light === '2', 'Lighting');
      openQuiet();
      const slider = modal.querySelector('[data-level="1"]');
      slider.value = 40;
      slider.dispatchEvent(new Event('input'));
      slider.dispatchEvent(new Event('change'));
      check(mixer.levels()[0] === 100 && mixer.levels()[1] === 40, 'Independent mix');
      modal.close();
      desk.suggest(2);
      const group = job.groups.find((g) => g.ids.length === 2);
      const pos = [group.x, group.y];
      desk.tidy();
      check(group.x === pos[0] && group.y === pos[1], 'Tidy moved an assembly');
      desk.undo();
      check(job.groups.length === 35, 'Join before undo');
      window.gameAction('undo');
      check(job.groups.length === 36, 'Mac Edit menu undo');
      $('spacesGame').click();
      check(!document.querySelector('.stageProps') && !$('petCat'), 'Decorations should start off');
      $('decor').click();
      $('petCat').click();
      $('spaceName').value = '静静坐一会儿';
      $('saveSpace').click();
      $('applySpace').click();
      check(document.querySelector('.stageProps .cat svg'), 'Cat missing');
      $('spacesGame').click();
      $('enjoy').click();
      check(!!spaces.listening, 'Ambience missing');
      $('backFromRest').click();
      await wait(() => !spaces.listening, 'Leave rest mode');
      document.querySelector('#zoneButton').click();
      document.querySelector('[data-area="3"]').click();
      document.querySelector('#tool-bulb').click();
      document.querySelector('[data-help="2"]').click();
      check(job.groups.length === 35 && job.zone.index === 3, 'Free join');
      $('pureMode').click();
      save();
      await desktopStorage.flushed();
      check(!errors.length, errors.join('; '));
      return report(
        true,
        'Loaded 16 thumbs, 16 original pictures and decoded 5 tracks offline. Made portrait, exported PNG, saved first join.',
      );
    } catch (e) {
      return report(false, String(e) + ' ' + e.stack + ' ' + errors.join('; '));
    }
  });
})();
