const windowLight = (() => {
  const stocks = [
    { side: '#a58059', depth: 0.034, strength: 0.095 },
    { side: '#b8a488', depth: 0.023, strength: 0.15 },
    { side: '#754722', depth: 0.058, strength: 0.145 },
    { side: '#bcb5a2', depth: 0.006, strength: 0 },
  ];
  const textures = new Map();
  const stock = () => stocks[data.calm.stock] || stocks[0];
  let axis = 1;
  const direction = () => axis;
  const tileStyle = () => data.calm.stock * 2 + direction();
  // Seamless material in bitmap space. Generate once per stock, never sample the artwork.
  function texture(index) {
    if (textures.has(index)) return textures.get(index);
    const c = album.canvas(256, 256),
      b = c.getContext('2d');
    let seed = 1729;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const image = b.createImageData(256, 256);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const offset = 4 * (256 * y + x);
        const grain = random() - 0.5;
        const wave = Math.sin(
          ((y * 23 + 1.1 * Math.sin((x * Math.PI) / 128) + 0.4 * Math.sin((y * Math.PI) / 64)) *
            Math.PI) /
            128,
        );
        const v = index === 2 ? grain * 0.6 + wave * 0.35 : grain;
        image.data[offset] = v > 0 ? 255 : 48;
        image.data[offset + 1] = v > 0 ? 249 : 34;
        image.data[offset + 2] = v > 0 ? 222 : 17;
        image.data[offset + 3] = Math.abs(v) * 380;
      }
    b.putImageData(image, 0, 0);
    for (let i = 0; i < 2200; i++) {
      const x = random() * 256,
        y = random() * 256,
        theta = random() * Math.PI;
      b.beginPath();
      b.moveTo(x, y);
      b.lineTo(
        x + (index === 2 ? 25 : Math.cos(theta) * 6),
        y + (index === 2 ? 0.25 : Math.sin(theta) * 6),
      );
      b.strokeStyle = i % 2 ? '#fffae979' : '#3b290c55';
      b.lineWidth = index === 1 ? 1.6 : 0.8;
      b.stroke();
    }
    textures.set(index, c);
    return c;
  }
  function grain(c, box, px) {
    if (!stock().strength) return;
    c.save();
    c.globalAlpha = stock().strength;
    c.scale(1 / px, 1 / px);
    c.fillStyle = c.createPattern(texture(data.calm.stock), 'repeat');
    c.fillRect((box.l - 0.3) * px, (box.t - 0.3) * px, (box.w + 0.6) * px, (box.h + 0.6) * px);
    c.restore();
  }
  function pin(panel) {
    if (!panel || panel.querySelector('.stayBtn') || !free) return;
    const b = document.createElement('button');
    b.className = 'stayBtn';
    b.innerHTML = ic('lock');
    b.title = '固定显示，拖动拼图时不淡出';
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => b.setAttribute('aria-pressed', panel.classList.toggle('stay'));
    panel.firstElementChild.append(b);
  }
  function caption() {
    if ($('sunlight')?.hidden) return '静谧时光';
    return (
      ['清晨窗台', '雨天书房', '森林午后', '冬日暖炉', '深夜独处', '雪夜', '海边黄昏'][
        Number($('sunlight')?.dataset.light)
      ] || '静谧时光'
    );
  }
  function phase(ms) {
    const t = Math.max(0, Math.min(1, ms / 2700000));
    return { index: t < 0.34 ? 2 : t < 0.7 ? 6 : 4, t };
  }
  function render(node) {
    axis = [2, 5, 6].includes(Number(node.dataset.light)) ? -1 : 1;
    const settings = data.calm,
      p = phase(job.elapsed || 0);
    node.dataset.quality = settings.quality;
    node.classList.toggle('flow', settings.light === -4);
    node.style.setProperty('--dusk', Math.max(0, 1 - Math.abs(p.t - 0.53) * 3.3) * 0.32);
    node.style.setProperty('--evening', Math.max(0, p.t - 0.54) * 0.82);
    app.classList.toggle('dimRoom', node.dataset.light === '4' && !node.hidden);
  }
  function drawCuts(c, j, x, y, w, h) {
    c.save();
    c.translate(x, y);
    c.scale(w / 1000, ((h / 1000) * j.n * j.n) / j.h.length);
    c.lineWidth = 1.45;
    c.strokeStyle = '#fff9db99';
    c.shadowColor = '#3c291792';
    c.shadowBlur = 2;
    for (let i = 0; i < j.h.length; i++) c.stroke(new Path2D(shape(i, j.h, j.v, j.n)));
    c.restore();
  }
  function seams() {
    const frame = $('framed'),
      j = data.collection[entryKey];
    frame.querySelector('.cuts')?.remove();
    if (!j.cuts) return;
    const c = album.canvas(1480, Math.round(1480 / album.ratio()));
    c.className = 'cuts';
    drawCuts(c.getContext('2d'), j, 0, 0, c.width, c.height);
    frame.append(c);
  }
  async function exportFrame(j, b) {
    b.disabled = true;
    try {
      const pic = data.designs[id]
        ? await album.full(data.designs[id].key)
        : await album.image(images[id]);
      if (!b.isConnected) return;
      const rim = j.frame === 5 ? 0 : 106,
        ratio = pic.naturalWidth / pic.naturalHeight;
      const w = Math.round(Math.min(3200, 3200 * ratio)),
        h = Math.round(w / ratio);
      const out = album.canvas(w + 2 * rim, h + 2 * rim),
        c = out.getContext('2d');
      if (rim) {
        c.fillStyle = ['#f8f5ec', '#dbb483', '#71462d', '#214c42', '#272727'][j.frame];
        c.fillRect(0, 0, out.width, out.height);
        if ([1, 2].includes(j.frame)) {
          c.globalAlpha = 0.65;
          c.fillStyle = c.createPattern(texture(2), 'repeat');
          c.fillRect(0, 0, out.width, out.height);
          c.globalAlpha = 1;
        }
        c.strokeStyle = '#170a0455';
        c.lineWidth = 6;
        c.strokeRect(rim - 2, rim - 2, w + 4, h + 4);
      }
      c.drawImage(pic, rim, rim, w, h);
      if (j.cuts) drawCuts(c, j, rim, rim, w, h);
      await album.invoke('export_png', {
        kind: 'frame',
        encoded: out.toDataURL('image/png').split(',')[1],
      });
      toast('已保存到「图片 / 拾光拼图」');
    } catch {
      toast('导出失败，请检查图片目录权限');
    } finally {
      b.disabled = false;
    }
  }
  function gallery(j) {
    const samples = app.querySelector('.samples');
    samples.insertAdjacentHTML(
      'afterend',
      `<div class="frameActions"><button id="cuts" aria-pressed="${!!j.cuts}">${ic('grid')}拼缝</button><button id="exportFrame">${ic('image')}导出相框画</button></div>`,
    );
    $('cuts').onclick = (e) => {
      j.cuts = !j.cuts;
      e.currentTarget.setAttribute('aria-pressed', j.cuts);
      seams();
      save();
    };
    $('exportFrame').onclick = (e) => exportFrame(j, e.currentTarget);
    seams();
  }
  return { grain, stock, tileStyle, direction, pin, render, phase, caption, seams, gallery };
})();
