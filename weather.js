// The desk layer always sits behind the cutouts. Only the completed picture
// receives a foreground layer, and the actual image stays still.
const climates = {
  shore: 'dawn',
  study: 'rain',
  forest: 'leaves',
  hearth: 'embers',
  coffee: 'lamps',
  snow: 'snow',
};
const artworkAir = [
  'dawn',
  'leaves',
  'dawn',
  'lamps',
  null,
  'petals',
  'snow',
  'leaves',
  'petals',
  'rain',
  'dawn',
  'leaves',
  'stars',
  'petals',
  'snow',
  'dawn',
  'stars',
];
function atmosphere(host, kind, foreground = false) {
  host.querySelector('.air')?.remove();
  if (!kind || data.stillLight || reducedMotion.matches) return;
  const air = document.createElement('div');
  air.className = 'air ' + kind;
  air.setAttribute('aria-hidden', 'true');
  const count = {
    rain: 28,
    snow: 34,
    petals: 10,
    stars: 18,
    lamps: 9,
    leaves: 5,
    embers: 12,
    dawn: 4,
  }[kind];
  for (let i = 0; i < count; i++) {
    const mote = document.createElement('i');
    const speed =
      kind === 'rain'
        ? 1.8
        : kind === 'snow'
          ? 9
          : kind === 'petals'
            ? 12
            : kind === 'dawn'
              ? 18
              : 5;
    const x = Math.random() * 100;
    const y =
      kind === 'stars'
        ? i < 10
          ? Math.random() * 32
          : 68 + Math.random() * 24
        : Math.random() * 100;
    mote.style.cssText = `left:${x}%;top:${y}%;--drift:${Math.random() * 48 - 24}px;--scale:${0.52 + 0.75 * Math.random()};animation-duration:${speed * (1 + Math.random())}s;animation-delay:-${Math.random() * speed * 2}s`;
    air.append(mote);
  }
  if (foreground) host.append(air);
  else host.prepend(air);
}
function admire() {
  const frame = $('framed');
  app.classList.add('admiring');
  frame.setAttribute('aria-label', '轻触画面查看收藏');
  frame.focus({ preventScroll: true });
  atmosphere(frame, artworkAir[id], true);
}
function leaveArtwork() {
  if (!app.classList.contains('admiring')) return;
  const frame = $('framed');
  frame.getAnimations().forEach((a) => a.cancel());
  frame.querySelectorAll('canvas,.air').forEach((el) => el.remove());
  frame.setAttribute('aria-label', '欣赏完整画作');
  app.classList.remove('admiring');
  if (!reducedMotion.matches)
    app.querySelector('.dedication').animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 430, easing: 'ease-out' },
    );
}
document.addEventListener('click', (e) => {
  if (app.classList.contains('admiring') && !e.target.closest('button')) leaveArtwork();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && app.classList.contains('admiring')) leaveArtwork();
});
reducedMotion.addEventListener?.('change', () => {
  if (app.classList.contains('admiring')) atmosphere($('framed'), artworkAir[id], true);
});
