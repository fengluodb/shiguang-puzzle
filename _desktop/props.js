// Original tabletop illustrations. Each object owns its fills and articulated parts.
const cornerArt = (() => {
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const circle = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const plant = () =>
    circle(82, 86, 49, '#925731') +
    circle(82, 82, 49, '#dfa776') +
    circle(82, 82, 42, '#594532') +
    '<g class="sway">' +
    repeat(
      16,
      (i) => `<g transform="translate(82 82) rotate(${137.5 * i}) scale(${1.07 - i * 0.041})">
 <path d="M0 0Q-39 -38 0 -77Q34 -44 0 0" fill="${['#315640', '#618150', '#9eab63', '#4c7550'][i % 4]}"/>
 <path d="M0 0Q-39 -38 0 -77Q-5 -48 0 0" fill="#091e252b"/>
 <path d="M0 -2L-1 -64M0 -27L13 -43M-1 -37L-13 -51" fill="none" stroke="#f0f3ba77" stroke-width="1.7"/></g>`,
    ) +
    '</g>';
  const cup = (tea = false) =>
    circle(74, 90, 66, '#b69873') +
    circle(74, 86, 66, 'url(#china)') +
    circle(74, 86, 56, '#b2956c') +
    circle(74, 86, 54.5, '#eae3c9') +
    `<g transform="rotate(24 74 82)"><path d="M108 66C154 50 154 115 109 98" fill="none" stroke="#aca38a" stroke-width="14"/><path d="M108 64C154 48 154 113 109 96" fill="none" stroke="#faf0da" stroke-width="11"/>${circle(72, 84, 49, '#37241738')}${circle(70, 79, 48, 'url(#china)')}${circle(70, 79, 42, tea ? '#8c4c17' : '#75442a')}${circle(70, 80, 39, tea ? '#be7524' : '#502716')}
 <path d="M38 82Q39 55 59 51" stroke="#fbf5d486" stroke-linecap="round" stroke-width="6" fill="none"/>
 ${tea ? '<path d="M92 52Q60 63 78 86Q98 69 92 52" fill="#88a14d"/><path d="M66 48L64 16L81 9" stroke="#f9eecb" fill="none"/><rect x="73" y="6" width="22" height="20" rx="3" fill="#41765b"/>' : repeat(4, (i) => `<path transform="translate(${i * 4} ${i * 8}) scale(${1 - i * 0.06})" d="M65 72Q36 47 49 74Q59 85 65 89Q95 62 82 61Q72 60 65 72" fill="#f6dfae" opacity=".87"/>`)}
 </g>${repeat(3, (i) => `<path class="steam" style="animation-delay:-${2 * i}s" d="M${53 + i * 18} 65q-17 -14 0 -31t-4 -27" stroke="#fffdec" stroke-linecap="round" stroke-width="5" fill="none"/>`)}`;
  const book =
    () => `<g transform="rotate(-13 80 80)"><rect x="17" y="10" width="123" height="146" rx="5" fill="#3d3e2d"/><rect x="20" y="8" width="119" height="143" rx="4" fill="url(#china)"/><rect x="16" y="5" width="125" height="140" rx="5" fill="#3e6159"/><path d="M29 6V145" stroke="#182f2966" stroke-width="4"/><rect x="39" y="17" width="92" height="116" rx="2" fill="none" stroke="#eacd96" stroke-width="1.4"/><path d="M105 143v17l-6 -6 -6 6v-17" fill="#b7472c"/>
 <g transform="translate(85 76)" fill="#e2c283">${repeat(10, (i) => `<ellipse rx="3" ry="11" cy="-18" transform="rotate(${i * 36})"/>`)}${circle(0, 0, 5, '#ffeba5')}</g><path d="M61 116h47M72 27h25" stroke="#ffe6a6"/></g>`;
  const candle = () =>
    circle(77, 84, 60, '#785132') +
    circle(77, 80, 59, '#ce9950') +
    circle(77, 80, 55, '#ffefce') +
    circle(77, 80, 48, '#eab273') +
    circle(77, 80, 36, '#ffc359') +
    `<g class="flame"><path d="M78 83Q51 66 82 32Q81 51 91 60Q96 80 78 83" fill="#fffcbd"/><path d="M78 84Q70 76 79 59Q94 75 78 84" fill="#ff8a26"/></g>`;
  const shell = () =>
    `<g transform="rotate(27 80 80)">${repeat(12, (i) => `<path transform="rotate(${i * 11 - 60} 81 128)" d="M81 128L69 36Q80 12 94 36Z" stroke="#b87559" stroke-width="1" fill="url(#pearl)"/>`)}<path d="M55 129L74 106H87L109 129Q91 122 81 135Q71 124 55 129" fill="#e6ae84"/></g>`;
  const cone = () =>
    `<g transform="rotate(33 80 80)">${repeat(7, (k) => repeat(5, (i) => `<path transform="translate(${80 + (i - 2) * (14 - Math.abs(k - 3) * 1.9)} ${128 - k * 16}) scale(${1.2 - Math.abs(k - 3) * 0.15})" d="M0 15Q-19 2 -11 -12L0 -18L11 -12Q20 5 0 15" stroke="#65402c" stroke-width="2" fill="url(#nut)"/>`))}</g>`;
  const lamp = () =>
    circle(80, 85, 56, '#584937') +
    circle(80, 80, 52, '#b8863b') +
    circle(80, 80, 49, '#495a4d') +
    circle(80, 80, 44, '#406459') +
    `<path d="M46 65Q65 30 102 50" stroke="#9abb99" stroke-width="8" fill="none" stroke-linecap="round"/>${circle(82, 78, 15, '#31453b')}${circle(82, 75, 12, '#c7974c')}${circle(79, 72, 6, '#ffdda7')}`;
  const cat = () => `<g transform="translate(0,5)" stroke-linecap="round">
 <g class="belly"><path d="M21 97Q1 58 42 26Q78 -2 125 29C166 55 164 118 125 139Q46 164 21 97" fill="url(#ginger)"/>
 <path d="M58 18Q48 37 59 51Q63 32 80 14M104 19Q92 26 93 49Q103 34 123 28M141 46Q124 45 117 61L151 64M155 78Q136 72 128 86L152 97" fill="#b85828"/>
 <ellipse cx="97" cy="94" rx="43" ry="40" fill="#fff2d3"/></g>
 <g class="catHead"><path class="ear" d="M19 76Q10 68 14 40L43 58" fill="#df813a"/><path d="M23 69L19 49L38 61" fill="#efaf8f"/>
 <path d="M67 59L90 37Q98 56 88 79" fill="#df813a"/><path d="M75 58L88 46L86 66" fill="#efaf8f"/>
 <path d="M12 83C14 44 88 39 95 81Q103 111 55 116Q6 113 12 83" fill="#ed9e51"/>
 <path d="M16 97Q32 97 51 74Q72 98 94 96Q87 117 53 117Q24 115 16 97" fill="#fff3d9"/>
 <path d="M35 56L45 70L42 54M48 52L54 67L60 52M67 54L62 69L73 55" fill="#b45726"/>
 <path class="eyes" d="M26 83q7 7 14 0M65 83q7 7 14 0M46 99q4 4 7 -1q4 5 8 1" stroke="#53311e" stroke-width="2.7" fill="none"/>
 <path d="M48 92Q53 89 58 92L53 98Z" fill="#ae5d50"/>
 <path d="M27 93L3 89M28 98L5 104M80 94L105 90M78 99L105 104" stroke="#fff4d6" stroke-width="1.8"/></g>
 <path d="M138 106Q123 153 50 128" fill="none" stroke="#d57332" stroke-width="25"/>
 <path d="M126 123l10 13M107 131l4 13M83 132l-1 12" stroke="#ab5023" stroke-width="7"/>
 <path d="M65 132l-17 -5" stroke="#fff0ca" stroke-width="24"/></g>`;
  const parts = {
    plant,
    tea: () => cup(true),
    coffee: () => cup(),
    book,
    candle,
    shell,
    cone,
    lamp,
    cat,
  };
  const names = {
    plant: '绿植',
    tea: '热茶',
    coffee: '咖啡',
    book: '笔记本',
    candle: '蜡烛',
    shell: '贝壳',
    cone: '松果',
    lamp: '台灯',
    cat: '团子',
  };
  let serial = 0;
  function svg(k) {
    const prefix = 'art' + serial++ + '-';
    const grad = (id, a, b) =>
      `<linearGradient id="${prefix + id}" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    return `<svg class="drawn" viewBox="0 0 160 170" aria-hidden="true"><defs>${grad('china', '#fff9e8', '#d7c5a1') + grad('ginger', '#ffbd73', '#d26c2d') + grad('pearl', '#fff5da', '#d1846a') + grad('nut', '#e0ad71', '#75452d')}</defs>${parts[k]().replaceAll('url(#', 'url(#' + prefix)}</svg>`;
  }
  return { names, svg };
})();
