// Included inside sound's closure in the desktop bundle. A track owns a
// recording and a synthesized fallback, both downstream of one volume knob.
const tracks = new Map(),
  recent = new Map(),
  pendingClips = new Map();
let suspendTimer,
  lastSlide = 0;
async function decode(index) {
  const response = await fetch(recordings[index]);
  if (!response.ok) throw Error('Missing recording');
  const clip = await ctx.decodeAudioData(await response.arrayBuffer());
  const rate = clip.sampleRate;
  const count = Math.floor(rate * Math.min(1.6, clip.duration / 8));
  const end = clip.length - Math.floor(rate * 0.08);
  for (let channel = 0; channel < clip.numberOfChannels; channel++) {
    const samples = clip.getChannelData(channel);
    for (let i = 0; i < count; i++) {
      const angle = ((i / count) * Math.PI) / 2,
        k = end - count + i;
      samples[k] = samples[k] * Math.cos(angle) + samples[i] * Math.sin(angle);
    }
  }
  return { clip, start: count / rate, end: end / rate };
}
async function bringInRecording(l, index, bus) {
  if (!recordings[index] || location.protocol === 'file:') return;
  try {
    if (!recent.has(index) && !pendingClips.has(index))
      pendingClips.set(
        index,
        decode(index).finally(() => pendingClips.delete(index)),
      );
    const sample = recent.get(index) || (await pendingClips.get(index));
    if (tracks.get(index)?.source !== l) return;
    recent.delete(index);
    recent.set(index, sample);
    if (recent.size > 2) recent.delete(recent.keys().next().value);
    const source = ctx.createBufferSource();
    source.buffer = sample.clip;
    source.loop = true;
    source.loopStart = sample.start;
    source.loopEnd = sample.end;
    const recording = gain(bus, 0);
    source.connect(recording);
    l.run(source);
    fade(l.output.gain, index === 4 ? 0.035 : 0.09, 0.52);
    fade(recording.gain, 1, 0.52);
  } catch {
    /* Keep the generated layer if the codec is unavailable. */
  }
}
function sync() {
  const audible = active && !data.mute && !document.hidden;
  if (audible) init();
  if (!ctx) return;
  clearTimeout(suspendTimer);
  if (audible && ctx.state !== 'running') ctx.resume().catch(() => {});
  const q = data.quiet;
  const levels = mixer.levels();
  const scale = Math.max(
    1,
    levels.reduce((sum, v) => sum + v / 100, 0),
  );
  fade(out.gain, audible ? 1 : 0, 0.035);
  for (const k of Object.keys(buses)) fade(buses[k].gain, q[k] / 100);
  levels.forEach((value, index) => {
    let track = tracks.get(index);
    if (!audible || !q.ambience || !value) {
      if (track) {
        tracks.delete(index);
        fade(track.bus.gain, 0, 0.075);
        track.source.stop();
        setTimeout(() => track.bus.disconnect(), 450);
      }
      return;
    }
    if (!track) {
      const bus = gain(buses.ambience, 0);
      track = { bus, source: landscape(index, bus) };
      tracks.set(index, track);
    }
    fade(track.bus.gain, value / 100 / scale, 0.085);
  });
  if (score && (!audible || !q.music || score.key !== q.instrument)) {
    score.stop();
    score = null;
  }
  if (audible && q.music && !score) score = music();
  if (!audible)
    suspendTimer = setTimeout(() => {
      ctx.suspend().catch(() => {});
      if (!active) recent.clear();
    }, 510);
}
function paper(kind) {
  if (!active || data.mute || !data.quiet.effects || document.hidden) return;
  if (kind === 'slide') {
    if (performance.now() - lastSlide < 260) return;
    lastSlide = performance.now();
  }
  if (!ctx || ctx.state !== 'running') sync();
  if (!ctx) return;
  const l = {
    output: buses.effects,
    run(src, t, end) {
      src.start(t);
      src.stop(end);
    },
  };
  const t = ctx.currentTime + 0.003;
  const pitch = 0.87 + 0.26 * Math.random();
  if (kind === 'slide') rustle(l, t, 650 * pitch, 0.18, 0.055);
  else if (kind === 'lift') rustle(l, t, 2400 * pitch, 0.12, 0.19);
  else {
    rustle(l, t, 1170 * pitch, 0.1, 0.25);
    note(l, t, 205 * pitch, 119, 0.09, 0.085, 0.004);
  }
}
