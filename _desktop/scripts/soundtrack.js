// Included inside sound's closure in the desktop bundle. A track owns a
// recording and a synthesized fallback, both downstream of one volume knob.
const tracks = new Map(),
  recent = new Map(),
  pendingClips = new Map();
// Limit short, overlapping joins independently from music and ambience.
function effectOutput(output) {
  const limiter = ctx.createDynamicsCompressor?.();
  if (!limiter) return output;
  limiter.threshold.value = -18;
  limiter.knee.value = 10;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.004;
  limiter.release.value = 0.19;
  limiter.connect(gain(output, 0.62));
  return limiter;
}
let driftTimer, effectPan, lastPan;
function position(x) {
  if (!effectPan) return;
  const v = Math.round(Math.min(1, Math.max(-1, 2 * x - 1)) * spaces.strength() * 30) / 30;
  if (v !== lastPan) {
    fade(effectPan.pan, v, 0.032);
    lastPan = v;
  }
}
// A single low frequency timer varies the envelope of each live ambience bus.
function breathe() {
  clearTimeout(driftTimer);
  if (!tracks.size || !data.calm.natural || data.calm.eco || document.hidden) return;
  driftTimer = setTimeout(
    () => {
      const rain = 0.5 + 0.5 * Math.sin(ctx.currentTime / 48);
      if (calm.motion() && !data.stillLight && !app.classList.contains('onBreak'))
        $('sunlight')?.style.setProperty('--rain', 0.44 + 0.48 * rain);
      for (const [index, track] of tracks) {
        const depth = index === 1 ? 0.65 + 0.33 * rain : 0.8 + 0.2 * Math.random();
        fade(track.bus.gain, track.level * depth, 3.8);
        if (Math.random() > 0.55 || app.classList.contains('onBreak')) continue;
        const t = ctx.currentTime + 0.15,
          l = track.source;
        if (index === 1) {
          note(l, t, 880, 630, 0.24, 0.042, 0.005);
          note(l, t + 0.36, 720, 490, 0.28, 0.026, 0.007);
        } else if (index === 0 || index === 2 || index === 5)
          rustle(l, t, 280 + Math.random() * 180, 2.8, 0.08);
        else if (index === 3) rustle(l, t, 1520, 0.065, 0.11);
      }
      breathe();
    },
    13000 + Math.random() * 17000,
  );
}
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
      const angle = ((i / Math.max(1, count - 1)) * Math.PI) / 2,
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
  const audible = active && !(spaces.listening?.silent ?? data.mute) && !document.hidden;
  if (audible) init();
  if (!ctx) return;
  clearTimeout(suspendTimer);
  if (audible && ctx.state !== 'running') ctx.resume().catch(() => {});
  position(0.5);
  const q =
    !spaces.listening && data.calm.hush
      ? { ...data.quiet, music: 0, ambience: 0, effects: Math.min(21, data.quiet.effects) }
      : spaces.listening?.quiet || data.quiet;
  const levels = spaces.listening?.quiet.layers || mixer.levels();
  const scale = Math.max(
    1,
    levels.reduce((sum, v) => sum + v / 100, 0),
  );
  const ending = app.classList.contains('afterglow');
  fade(out.gain, audible ? (ending ? 0.55 : 1) : 0, audible ? 0.38 : 0.035);
  for (const k of Object.keys(buses)) fade(buses[k].gain, q[k] / 100);
  levels.forEach((value, index) => {
    let track = tracks.get(index);
    if (!audible || !q.ambience || !value) {
      if (track) {
        tracks.delete(index);
        fade(track.bus.gain, 0, audible ? 0.26 : 0.075);
        if (!audible) track.source.stop();
        else setTimeout(() => track.source.stop(), 720);
        setTimeout(
          () => {
            track.bus.disconnect();
            track.pan?.disconnect();
          },
          audible ? 1250 : 450,
        );
      }
      return;
    }
    if (!track) {
      const pan = ctx.createStereoPanner?.();
      pan?.connect(buses.ambience);
      const bus = gain(pan || buses.ambience, 0);
      track = { pan, bus, source: landscape(index, bus) };
      tracks.set(index, track);
    }
    if (track.pan)
      fade(track.pan.pan, [-0.42, -0.68, 0.58, 0.62, -0.26, 0.38][index] * spaces.strength(), 0.42);
    track.level = value / 100 / scale;
    fade(track.bus.gain, track.level, 0.26);
  });
  breathe();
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
function paper(kind, count = 1) {
  if (!data.calm.moveAudio || !active || data.mute || !data.quiet.effects || document.hidden)
    return;
  if (kind === 'lift') lastSlide = performance.now() - 150;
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
  const pitch =
    ((data.calm.stock === 2 ? 0.72 : data.calm.stock === 1 ? 1.15 : 1) *
      (0.9 + 0.2 * Math.random())) /
    (1 + Math.min(0.42, Math.log2(count) * 0.075));
  if (kind === 'slide') rustle(l, t, 650 * pitch, 0.16, 0.039);
  else if (kind === 'lift') rustle(l, t, 2200 * pitch, 0.12, 0.16);
  else {
    rustle(l, t, 1170 * pitch, 0.1, 0.25);
    note(l, t, 205 * pitch, 119, 0.09, 0.085, 0.004);
  }
}
