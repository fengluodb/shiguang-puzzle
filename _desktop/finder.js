// Filters describe piece identities, never board positions or connections.
const finder = (() => {
  function sides(i) {
    const { h, v } = job;
    return [
      i >= n ? -v[i - n] : 0,
      i % n < n - 1 ? h[i] : 0,
      i + n < v.length ? v[i] : 0,
      i % n ? -h[i - 1] : 0,
    ];
  }
  function open(photo, lost, locate, apply) {
    const group = ['颜色', '形状', '区域', '找回'];
    dialog(
      head('寻片') +
        `<div class="segments" id="seekTabs">${group.map((t) => '<button>' + t + '</button>').join('')}</div>
   <div id="sourcePick"><img draggable="false" alt="选择原图中的颜色或区域"><i hidden></i></div>
   <div id="shapePick" hidden></div><div id="lostPick" hidden></div>
   <p id="seekCopy" role="status"></p>
   <div class="seekActions"><button id="seekHint" class="secondary">拼图提示</button>
   <button id="applySeek" class="cta">突出显示</button></div>`,
    );
    modal.className = 'seekDialog';
    const pick = $('sourcePick'),
      box = pick.lastElementChild,
      msg = $('seekCopy'),
      go = $('applySeek'),
      shape = $('shapePick'),
      missing = $('lostPick');
    pick.firstElementChild.src = photo.src;
    pick.style.aspectRatio = album.ratio();
    pick.style.width = 'min(100%,' + 42 * album.ratio() + 'vh)';
    let mode = 0,
      start,
      matches,
      values;
    function mark(ids) {
      matches = new Set(ids);
      const list = job.groups
        .filter(onTable)
        .flatMap((g) => g.ids)
        .filter((i) => matches.has(i));
      msg.textContent = list.length
        ? '桌面匹配 ' + list.length + ' 片 · 其余碎片会淡化'
        : '当前桌面没有匹配的碎片';
      go.disabled = !list.length;
    }
    function tab(i) {
      mode = i;
      start = matches = null;
      box.hidden = true;
      go.disabled = true;
      pick.hidden = i === 1 || i === 3;
      box.style.removeProperty('background');
      box.style.removeProperty('border-radius');
      shape.hidden = i !== 1;
      missing.hidden = i !== 3;
      go.hidden = i === 3;
      msg.textContent = [
        '点选画面中的颜色，寻找色调相近的碎片',
        '选择边缘类型、数量或方向，可组合筛选',
        '拖出范围，寻找这部分画面中的碎片',
        '仅调整视角和显示顺序，碎片位置保持不变',
      ][i];
      $('seekTabs')
        .querySelectorAll('button')
        .forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      if (i === 1) matchShape();
      if (!i && values === false) msg.textContent = '暂时无法取色，请试试形状或区域';
    }
    $('seekTabs')
      .querySelectorAll('button')
      .forEach((b, k) => (b.onclick = () => tab(k)));
    const select = (name, labels) =>
      '<label>' +
      name +
      '<select><option>不限</option>' +
      labels.map((t) => '<option>' + t + '</option>').join('') +
      '</select></label>';
    shape.innerHTML =
      select('边缘', ['边缘片', '角落片', '内部片']) +
      ['凸口', '凹口'].map((k) => select(k, [0, 1, 2, 3, 4])).join('') +
      '<h3>各边形状</h3>' +
      ['上', '右', '下', '左'].map((k) => select(k, ['平边', '凸口', '凹口'])).join('');
    function matchShape() {
      const [edge, outs, ins, ...dirs] = Array.from(
        shape.querySelectorAll('select'),
        (el) => el.selectedIndex,
      );
      mark(
        job.h
          .map((_, i) => i)
          .filter((i) => {
            const s = sides(i),
              count = (k) => s.filter((v) => v === k).length;
            return (
              (!edge || [true, count(0) > 0, count(0) === 2, !count(0)][edge]) &&
              (!outs || count(1) === outs - 1) &&
              (!ins || count(-1) === ins - 1) &&
              dirs.every((v, k) => !v || s[k] === [null, 0, 1, -1][v])
            );
          }),
      );
    }
    shape.onchange = matchShape;
    missing.innerHTML = `<p>视野外 ${lost.outside} 片　·　被遮挡 ${lost.covered} 片</p>`;
    const link = (label, f) => {
      const b = document.createElement('button');
      b.className = 'secondary';
      b.textContent = label;
      b.onclick = () => {
        modal.close();
        f();
      };
      missing.append(b);
    };
    if (lost.found.length) link('定位一组散落的拼图', () => locate(lost.found[0]));
    for (const [k, num] of lost.boxed)
      link((job.boxes?.[k - 1] || '暂存') + ' · ' + num + ' 片', () => openBoxes(null, k));
    if (!lost.found.length && !lost.boxed.size) missing.innerHTML = '<p>拼图都在眼前。</p>';
    const local = (e) => {
      const r = pick.getBoundingClientRect(),
        unit = (x) => Math.max(0, Math.min(0.99999, x));
      return [unit((e.clientX - r.left) / r.width), unit((e.clientY - r.top) / r.height)];
    };
    pick.onpointerdown = (e) => {
      if (e.button) return;
      e.preventDefault();
      pick.setPointerCapture(e.pointerId);
      start = local(e);
      box.hidden = true;
    };
    pick.onpointermove = (e) => {
      if (!start || !mode) return;
      const [x, y] = local(e);
      box.hidden = false;
      Object.assign(box.style, {
        left: 100 * Math.min(x, start[0]) + '%',
        top: 100 * Math.min(y, start[1]) + '%',
        width: 100 * Math.abs(x - start[0]) + '%',
        height: 100 * Math.abs(y - start[1]) + '%',
      });
    };
    pick.onpointercancel = () => {
      start = null;
    };
    pick.onpointerup = (e) => {
      if (!start) return;
      const [x, y] = local(e),
        [a, b] = start,
        rows = album.rows();
      start = null;
      if (!mode) {
        if (!values) {
          msg.textContent = values === false ? '这张照片暂时无法取色' : '正在取色，请稍后再点';
          return;
        }
        const pixels = values.samples,
          w = n * 6,
          origin = 4 * (Math.floor(y * rows * 6) * w + Math.floor(x * w));
        const rgb = Array.from(pixels.slice(origin, origin + 3));
        box.hidden = false;
        Object.assign(box.style, {
          left: 'calc(' + x * 100 + '% - 8px)',
          top: 'calc(' + y * 100 + '% - 8px)',
          width: '16px',
          height: '16px',
          background: 'rgb(' + rgb.join(',') + ')',
          borderRadius: '50%',
        });
        const cells = values.map(() => 0);
        for (let i = 0; i < pixels.length; i += 4) {
          const d = Math.hypot(pixels[i] - rgb[0], pixels[i + 1] - rgb[1], pixels[i + 2] - rgb[2]);
          if (d < 54)
            cells[Math.floor(((i / 4) % (n * 6)) / 6) + n * Math.floor(i / (4 * w * 6))]++;
        }
        const chosen = Math.floor(x * n) + n * Math.floor(y * rows);
        mark(cells.flatMap((hits, i) => (hits >= 5 || i === chosen ? [i] : [])));
      } else {
        mark(
          job.h
            .map((_, i) => i)
            .filter((i) => {
              const cx = i % n,
                cy = Math.floor(i / n);
              return (
                cx >= Math.floor(Math.min(x, a) * n) &&
                cx <= Math.floor(Math.max(x, a) * n) &&
                cy >= Math.floor(Math.min(y, b) * rows) &&
                cy <= Math.floor(Math.max(y, b) * rows)
              );
            }),
        );
      }
    };
    go.onclick = () => {
      modal.close();
      apply(matches);
    };
    $('seekHint').onclick = () => {
      modal.close();
      openHints();
    };
    tab(0);
    workspace
      .prepareColor(photo)
      .then(() => {
        values = workspace.colors.get(photo);
      })
      .catch(() => {
        values = false;
        if (!mode && msg.isConnected) tab(0);
      });
  }
  return { open, sides };
})();
