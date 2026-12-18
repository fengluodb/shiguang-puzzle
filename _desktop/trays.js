// Floating stations are views of job.stash. Only piece IDs travel in gestures.
const trays = (() => {
  const panels = () => app.querySelectorAll('.physical');
  const colors = ['#d7b48a', '#98bbac', '#a1b8d4', '#daa294', '#baa8c7'];
  function at(e) {
    if (job.zone) return 0;
    for (const p of document.elementsFromPoint(e.clientX, e.clientY)) {
      const node = p.closest('.physical');
      if (node) return Number(node.dataset.bin);
    }
    return 0;
  }
  function open(k) {
    job.trays ??= [];
    let p = job.trays.find((s) => s.k === k);
    if (!p) {
      const i = job.trays.length;
      p = {
        k,
        w: 246,
        h: 232,
        x: innerWidth - 300 - 258 * (i % 3),
        y: 90 + 240 * (Math.floor(i / 3) % 2),
        color: i % 5,
      };
      job.trays.push(p);
    }
    p.fold = false;
    app.classList.remove('noFloats');
    mount();
    save();
  }
  function removeIndex(k) {
    job.trays = (job.trays || []).filter((p) => p.k !== k);
    for (const p of job.trays) if (p.k > k) p.k--;
    mount();
  }
  function mount() {
    panels().forEach((el) => el.remove());
    job.trays ??= job.bin ? [job.bin] : [];
    delete job.bin;
    job.trays.forEach((p, i) => {
      const el = document.createElement('aside');
      if (!i) el.id = 'floatBin';
      el.className = 'physical';
      el.dataset.bin = p.k;
      el.innerHTML = `<div class="boxGrip">${ic('grip')}<b></b><button title="分类管理">${ic('box')}</button><button title="收起或展开">${ic('minus')}</button><button title="关闭">${ic('close')}</button></div><div class="trayGrid" ${i ? '' : 'id="binItems"'}></div><div class="trayTools"><button title="切换盘色">换色</button><button>打散</button><button>铺回桌面</button></div><button class="corner" title="调整大小">${ic('resize')}</button>`;
      app.append(el);
      const [manage, fold, close, color, shuffle, scatter] = el.querySelectorAll('button');
      manage.onclick = () => openBoxes(null, p.k);
      close.onclick = () => {
        job.trays = job.trays.filter((x) => x !== p);
        mount();
        save();
      };
      fold.onclick = () => {
        p.fold = !p.fold;
        el.classList.toggle('short', p.fold);
        el.reposition();
        save();
      };
      color.onclick = () => {
        p.color = ((p.color || 0) + 1) % colors.length;
        refresh();
        save();
      };
      shuffle.onclick = () => {
        p.order = shuffled(
          units()
            .filter((g) => inBox(g) === p.k)
            .map((g) => g.ids[0]),
        );
        refresh();
        save();
      };
      scatter.onclick = () => desk.tableTop.empty(p.k);
      el.classList.toggle('short', !!p.fold);
      el.onpointerdown = () => panels().forEach((n) => n.classList.toggle('front', el === n));
      el.reposition = workspace.floating(el, el.firstElementChild, p, el.lastElementChild);
    });
    refresh();
  }
  function card(g) {
    const b = document.createElement('button'),
      pic = thumbnail(g, desk.photo),
      id = g.ids[0];
    b.title = '拖到桌面或其他盘中 · 点击取回';
    b.append(pic);
    let start, ghost;
    b.onpointerdown = (e) => {
      if (e.button || desk.busy()) return;
      start = e;
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove = (e) => {
      if (
        !start ||
        (!ghost && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < 4)
      )
        return;
      if (!ghost) {
        ghost = pic.cloneNode();
        ghost.getContext('2d').drawImage(pic, 0, 0);
        ghost.id = 'inHand';
        app.append(ghost);
      }
      ghost.style.transform = `translate(${e.clientX - 42}px,${e.clientY - 42}px)`;
    };
    function reset() {
      ghost?.remove();
      start = ghost = null;
    }
    b.onpointerup = (e) => {
      if (!start) return;
      const drop = ghost ? e : null;
      reset();
      desk.tableTop.pull(id, drop);
    };
    b.onclick = (e) => {
      if (!e.detail) desk.tableTop.pull(id);
    };
    b.onlostpointercapture = b.onpointercancel = reset;
    return b;
  }
  function refresh() {
    if (screenId !== 'game' || !free || !desk?.ready()) return;
    panels().forEach((el, i) => {
      const p = job.trays[i];
      if (!p) return;
      const k = p.k;
      el.hidden = !!job.zone || !job.boxes?.[k - 1];
      if (el.hidden) return;
      const items = units().filter((g) => inBox(g) === k);
      el.style.setProperty('--rim', colors[p.color || 0]);
      el.querySelector('b').textContent =
        job.boxes[k - 1] + ' · ' + items.reduce((s, g) => s + g.ids.length, 0);
      if (p.order) items.sort((a, b) => p.order.indexOf(a.ids[0]) - p.order.indexOf(b.ids[0]));
      const key = items.map((g) => g.ids.join('.')).join('/');
      if (el.dataset.key === key) return;
      el.dataset.key = key;
      const grid = el.querySelector('.trayGrid');
      grid.replaceChildren(...items.map(card));
      if (!items.length) grid.textContent = '拖入碎片或拼好的组合';
    });
  }
  return {
    at,
    open,
    removeIndex,
    mount,
    refresh,
    resize: () => panels().forEach((p) => p.reposition()),
  };
})();
