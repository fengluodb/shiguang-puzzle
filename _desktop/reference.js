// Image offsets are fractions of the crop so resizing preserves the inspected area.
function createReference() {
  const state = (job.reference ??= {
    x: 32,
    y: 90,
    w: 250,
    z: 1,
    u: 0,
    v: 0,
    opacity: 1,
    open: true,
  });
  const panel = document.createElement('aside');
  panel.id = 'reference';
  panel.setAttribute('aria-label', '原图参考');
  const tool = (icon, text, k) =>
    `<button data-ref="${k}" title="${text}" aria-label="${text}">${ic(icon)}</button>`;
  panel.innerHTML = `<div class="ref-head"><div class="handle">${ic('grip')}原图</div>${tool('image', '查看完整原图', 'full')}${tool('minus', '收起原图', 'fold')}</div>
 <div class="ref-crop">${img(id)}<i hidden></i></div><div class="ref-controls">
 ${tool('focus', '框选放大', 'area')}${tool('minus', '缩小原图', 'out')}${tool('plus', '放大原图', 'in')}${tool('opacity', '切换透明度', 'fade')}${tool('resize', '调整大小', 'resize')}</div>`;
  app.append(panel);
  windowLight.pin(panel);
  const control = (k) => panel.querySelector('[data-ref="' + k + '"]'),
    crop = panel.querySelector('.ref-crop'),
    box = crop.lastElementChild;
  let area = false,
    grab;
  function render() {
    const max = (state.z - 1) / 2,
      limit = (v) => Math.min(max, Math.max(-max, v));
    state.u = limit(state.u);
    state.v = limit(state.v);
    crop.firstChild.style.transform = `translate(${100 * state.u}%,${100 * state.v}%) scale(${state.z})`;
    panel.style.setProperty('--alpha', state.opacity);
    control('in').disabled = state.z >= 8;
    control('out').disabled = state.z <= 1;
    control('area').classList.toggle('selected', area);
    control('area').setAttribute('aria-pressed', area);
    crop.style.cursor = area ? 'crosshair' : state.z === 1 ? 'default' : 'grab';
    panel.classList.toggle('folded', !!state.fold);
    panel.hidden = !state.open;
    control('fold').innerHTML = ic(state.fold ? 'plus' : 'minus');
    control('fold').title = state.fold ? '展开原图' : '收起原图';
    control('fold').setAttribute('aria-label', control('fold').title);
    $('tool-eye').classList.toggle('selected', state.open && !state.fold);
  }
  function zoom(value, x = 0, y = 0, center = false) {
    const z = Math.min(8, Math.max(1, value));
    state.u = (center ? 0 : x) - ((x - state.u) * z) / state.z;
    state.v = (center ? 0 : y) - ((y - state.v) * z) / state.z;
    state.z = z;
    render();
    workspace.persistSoon();
  }
  const clamp = workspace.floating(
    panel,
    panel.firstElementChild,
    state,
    control('resize'),
    render,
  );
  control('area').onclick = () => {
    area = !area;
    render();
  };
  control('full').onclick = preview;
  control('in').onclick = () => zoom(state.z * 1.5);
  control('out').onclick = () => zoom(state.z / 1.5);
  control('fold').onclick = () => {
    state.fold = !state.fold;
    render();
    clamp();
    save();
  };
  control('fade').onclick = () => {
    state.opacity = state.opacity === 1 ? 0.72 : state.opacity === 0.72 ? 0.44 : 1;
    render();
    save();
  };
  crop.ondblclick = () => {
    area = false;
    zoom(1);
  };
  const local = (e) => {
    const r = crop.getBoundingClientRect(),
      unit = (v) => Math.max(0, Math.min(1, v));
    return { x: unit((e.clientX - r.left) / r.width), y: unit((e.clientY - r.top) / r.height) };
  };
  crop.onwheel = (e) => {
    e.preventDefault();
    const p = local(e);
    zoom(state.z * Math.exp(-e.deltaY * 0.002), p.x - 0.5, p.y - 0.5);
  };
  crop.onpointerdown = (e) => {
    if (e.button) return;
    e.preventDefault();
    crop.setPointerCapture(e.pointerId);
    grab = { ...local(e), u: state.u, v: state.v, select: area || e.shiftKey };
  };
  crop.onpointermove = (e) => {
    if (!grab) return;
    const p = local(e);
    if (grab.select) {
      box.hidden = false;
      Object.assign(box.style, {
        left: Math.min(p.x, grab.x) * 100 + '%',
        top: Math.min(p.y, grab.y) * 100 + '%',
        width: Math.abs(p.x - grab.x) * 100 + '%',
        height: Math.abs(p.y - grab.y) * 100 + '%',
      });
    } else {
      state.u = grab.u + p.x - grab.x;
      state.v = grab.v + p.y - grab.y;
      render();
    }
  };
  crop.onpointerup = (e) => {
    if (!grab) return;
    const p = local(e),
      ratio = Math.max(Math.abs(p.x - grab.x), Math.abs(p.y - grab.y));
    if (grab.select && ratio > 0.045) {
      area = false;
      zoom(state.z / ratio, (p.x + grab.x - 1) / 2, (p.y + grab.y - 1) / 2, true);
    }
    grab = null;
    box.hidden = true;
    save();
  };
  crop.onpointercancel = () => {
    grab = null;
    box.hidden = true;
  };
  save();
  return {
    clamp,
    remove: () => panel.remove(),
    toggle() {
      const resting = panel.classList.contains('restingRef');
      panel.classList.remove('restingRef');
      if (state.fold || resting) state.fold = false;
      else state.open = !state.open;
      render();
      if (state.open) clamp();
      save();
    },
  };
}
