// Image IDs are part of saved game keys. Keep the personal photo in slot 4.
const series = ['全部', '远行', '四季', '日常', '猫咪', '照片'];
const moods = ['不限', '明快', '安静', '温暖', '梦幻'];
const catalog = [
  // file, title, series, moods, room, caption
  ['bay.jpg', '夏日海湾', 1, [1, 2], 0, '海风吹过，帆船缓缓靠岸。'],
  ['cat.jpg', '窗边午睡', 4, [2, 3], 1, '留一扇窗，给午后的阳光。'],
  ['train.jpg', '花田列车', 1, [1, 4], 2, '下一站，开满花的山坡。'],
  ['bakery.jpg', '月光面包房', 3, [3, 4], 3, '街灯亮了，面包刚好出炉。'],
  [null, '我的照片', 5, [], 0, '把这一刻，拼成一幅画。'],
  ['sakura.jpg', '樱花小桥', 2, [1, 4], 2, '花瓣落在水上，锦鲤游过桥下。'],
  ['snow.jpg', '雪夜归途', 2, [2, 3], 3, '沿着雪上的灯影，慢慢走回家。'],
  ['maple.jpg', '枫叶水车', 2, [2, 3], 2, '水车转了一圈，秋天就到了。'],
  ['garden.jpg', '花园来信', 2, [1, 3], 2, '推开小门，夏天在花丛里等你。'],
  ['books.jpg', '雨巷书店', 3, [2, 3], 1, '雨还没停，正好再翻一页。'],
  ['tea.jpg', '草莓茶会', 3, [1, 3], 4, '一壶茶，两把小勺，留一块蛋糕给你。'],
  ['balcony.jpg', '落日阳台', 3, [2, 1], 2, '给花浇完水，坐下看看晚霞。'],
  ['camp.jpg', '湖畔星火', 1, [2, 4], 3, '在湖边支起帐篷，等第一颗星。'],
  ['florist.jpg', '花店小掌柜', 4, [1, 3], 4, '今天的花，是小掌柜替你挑的。'],
  ['kotatsu.jpg', '暖桌与橘猫', 4, [2, 3], 3, '窗外落雪，桌边睡着一团橘色。'],
  ['coast.jpg', '柠檬海岸', 1, [1, 2], 0, '顺着石阶往下走，风里有柠檬香。'],
  ['whale.jpg', '云海鲸游', 1, [4, 2], 0, '风车转动，鲸鱼游过云的背面。'],
];
const images = catalog.map((a) => a[0]),
  names = catalog.map((a) => a[1]),
  lines = catalog.map((a) => a[5]);
const themes = catalog.map(
  (a) => ['', '远方来信', '四季手札', '人间烟火', '猫咪的一天', '私人画册'][a[2]],
);
function artRoom() {
  return catalog[id][4];
}

let selectedSeries = 0,
  selectedMood = 0;
function pickShelf(category, value) {
  if (category === 'series') {
    selectedSeries = value;
    if (value === 5) selectedMood = 0;
  } else selectedMood = value;
  render();
  app
    .querySelector('[data-list="' + category + '"] [aria-pressed=true]')
    ?.focus({ preventScroll: true });
}
function library() {
  const ids = catalog
    .map((_, i) => i)
    .filter(
      (i) =>
        images[i] &&
        (!selectedSeries || catalog[i][2] === selectedSeries) &&
        (!selectedMood || catalog[i][3].includes(selectedMood)),
    );
  function choices(label, category, list, current) {
    return `<div class="pick" role="group" aria-label="${label}" data-list="${category}"><small>${label}</small>${list.map((s, i) => `<button aria-pressed="${current === i}" onclick="pickShelf('${category}',${i})">${s}</button>`).join('')}</div>`;
  }
  return `<div class="top"><h1>拼图图库</h1><button class="secondary" onclick="upload()">${ic('plus')}我的照片</button></div>
    <div class="refine">${choices('系列', 'series', series, selectedSeries)}
    ${selectedSeries === 5 ? '' : choices('心情', 'mood', moods, selectedMood)}</div>
    ${
      ids.length
        ? `<div class="shelf">${ids.map((i) => card(i, 'item', pending(i) ? '' : themes[i] + (catalog[i][3].length ? ' · ' + moods[catalog[i][3][0]] : ''))).join('')}</div>`
        : selectedSeries === 5
          ? empty('把照片变成拼图', '照片会居中裁成正方形，保存在本机。', '选择照片', 'upload()')
          : empty(
              '这个系列暂时没有匹配的画',
              '换一种心情看看吧。',
              '查看全部心情',
              "pickShelf('mood',0)",
            )
    }`;
}
