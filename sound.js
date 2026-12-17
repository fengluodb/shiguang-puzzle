// A quiet synthesized bed starts immediately, including on file:// previews.
// Crossfade into the bundled field recording once it has decoded.
const recordings = [
  'audio/sea.mp3',
  'audio/rain.mp3',
  'audio/woods.mp3',
  'audio/fire.mp3',
  'audio/cafe.mp3',
];
const soundscapes = [
  ['海岸', '潮汐与远处的海鸥'],
  ['窗边', '细雨与猫咪的呼噜声'],
  ['花田', '风声、鸟鸣与远行的列车'],
  ['炉边', '柴火与夜里的虫鸣'],
  ['咖啡', '低声交谈与杯盏轻响'],
  ['雪夜', '窗外的风声与壁炉轻响'],
];
const quietDefaults = {
  ambience: 32,
  music: 0,
  effects: 55,
  scene: -1,
  haptic: false,
  night: false,
};
const sceneIndex = () => (data.quiet.scene < 0 ? artRoom() : data.quiet.scene);

const sound = (() => {
  let ctx,
    out,
    buses,
    noise,
    scene,
    score,
    active = false;
  function gain(to, level) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(to);
    return g;
  }
  function fade(param, level, seconds = 0.045) {
    param.setTargetAtTime(level, ctx.currentTime, seconds);
  }
  function init() {
    if (ctx) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      ctx = new Audio();
    } catch {
      return;
    }
    out = gain(ctx.destination, 0);
    buses = { ambience: gain(out, 0), music: gain(out, 0), effects: gain(out, 0) };
    const length = 4 * ctx.sampleRate;
    noise = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const channelData = noise.getChannelData(channel);
      for (let i = 0; i < length; i++) channelData[i] = 2 * Math.random() - 1;
    }
  }
  // A layer owns all of its sources, including scheduled notes. Fade the old
  // layer away before disconnecting it when changing scenes or leaving play.
  function layer(bus, key) {
    const output = gain(bus, 0),
      nodes = new Set();
    fade(output.gain, 1, 0.45);
    const timers = new Set();
    function run(node, time = ctx.currentTime, end) {
      nodes.add(node);
      node.onended = () => nodes.delete(node);
      node.start(time);
      if (end) node.stop(end);
    }
    function modulate(param, hz, depth) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain(param, depth));
      run(osc);
    }
    function bed(freq, q, level) {
      const source = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        g = gain(output, level);
      source.buffer = noise;
      source.loop = true;
      source.playbackRate.value = 0.86 + Math.random() * 0.28;
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      source.connect(filter).connect(g);
      run(source);
      return { volume: g.gain, frequency: filter.frequency };
    }
    function repeat(fn) {
      let timer;
      function tick() {
        timers.delete(timer);
        const delay = fn(ctx.currentTime + 0.1);
        timer = setTimeout(tick, delay * 1000);
        timers.add(timer);
      }
      tick();
    }
    return {
      key,
      output,
      bed,
      modulate,
      repeat,
      run,
      stop() {
        timers.forEach(clearTimeout);
        fade(output.gain, 0, 0.08);
        for (const source of nodes) source.stop(ctx.currentTime + 0.4);
        setTimeout(() => output.disconnect(), 450);
      },
    };
  }
  function envelope(to, t, duration, peak, attack) {
    const g = gain(to, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    return g;
  }
  function note(l, t, freq, end, duration, peak, attack = 0.01) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.72);
    osc.connect(envelope(l.output, t, duration, peak, attack));
    l.run(osc, t, t + duration);
  }
  function rustle(l, t, freq, duration, level) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    source.connect(filter).connect(envelope(l.output, t, duration, level, 0.002));
    l.run(source, t, t + duration);
  }
  async function bringInRecording(layer, index) {
    const url = recordings[index];
    if (!url) return;
    if (location.protocol === 'file:' && !url.startsWith('data:')) return;
    const controller = new AbortController();
    const stop = layer.stop;
    layer.stop = () => {
      controller.abort();
      stop();
    };
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return;
      const bytes = await response.arrayBuffer();
      if (controller.signal.aborted) return;
      const clip = await ctx.decodeAudioData(bytes);
      if (controller.signal.aborted || layer !== scene) return;
      // The last portion blends into the opening. Skip that opening on repeat.
      const count = Math.floor(clip.sampleRate * Math.min(1.6, clip.duration / 8));
      const end = clip.length - Math.floor(clip.sampleRate * 0.08);
      for (let channel = 0; channel < clip.numberOfChannels; channel++) {
        const samples = clip.getChannelData(channel);
        for (let i = 0; i < count; i++) {
          const a = ((i / count) * Math.PI) / 2,
            k = end - count + i;
          samples[k] = samples[k] * Math.cos(a) + samples[i] * Math.sin(a);
        }
      }
      const source = ctx.createBufferSource();
      source.buffer = clip;
      source.loop = true;
      source.loopStart = count / clip.sampleRate;
      source.loopEnd = end / clip.sampleRate;
      const recording = gain(buses.ambience, 0);
      source.connect(recording);
      layer.run(source);
      fade(layer.output.gain, index === 4 ? 0.035 : 0.09, 0.52);
      fade(recording.gain, 1, 0.52);
      layer.stop = () => {
        fade(recording.gain, 0, 0.07);
        stop();
        setTimeout(() => recording.disconnect(), 450);
      };
    } catch {
      /* Slow connections or unsupported codecs keep the local soundscape. */
    }
  }
  function landscape(index) {
    const l = layer(buses.ambience, index);
    const { bed, modulate, repeat } = l;
    if (index === 0) {
      const surf = bed(510, 0.63, 0.45),
        foam = bed(1800, 1, 0.14);
      modulate(surf.volume, 0.102, 0.29);
      modulate(surf.volume, 0.067, 0.1);
      modulate(surf.frequency, 0.102, 260);
      modulate(foam.volume, 0.102, 0.11);
      modulate(foam.volume, 0.15, 0.026);
      repeat((t) => {
        for (let i = 0; i < 2; i++) {
          const f = 1050 + Math.random() * 160;
          note(l, t + 6 + i * 0.63, f, 690, 0.6, 0.024, 0.14);
          note(l, t + 6 + i * 0.63, f * 2, 1380, 0.5, 0.005, 0.12);
        }
        return 19 + Math.random() * 17;
      });
    } else if (index === 1) {
      const rain = bed(1350, 0.6, 0.19),
        purr = bed(86, 1.9, 0.56);
      bed(4300, 1.5, 0.044);
      modulate(rain.volume, 0.08, 0.028);
      modulate(purr.volume, 24, 0.38);
      modulate(purr.volume, 0.34, 0.16);
      modulate(purr.frequency, 0.34, 9);
      // A quiet page turn in the gaps between showers.
      repeat((t) => {
        rustle(l, t + 8, 1700, 0.33, 0.08);
        rustle(l, t + 8.13, 2600, 0.21, 0.06);
        return 24 + Math.random() * 20;
      });
      repeat((t) => {
        for (let i = 0; i < 17; i++) {
          const at = t + Math.random() * 2,
            f = 440 + Math.random() * 1200;
          rustle(l, at, f * 2, 0.075, 0.1);
          note(l, at, f, f * 0.75, 0.07, 0.012, 0.003);
        }
        return 2;
      });
    } else if (index === 2) {
      const breeze = bed(420, 0.6, 0.29);
      modulate(breeze.frequency, 0.083, 175);
      modulate(breeze.volume, 0.12, 0.12);
      repeat((t) => {
        const f = 1970 + Math.random() * 690;
        note(l, t + 2, f, f * 1.3, 0.21, 0.024, 0.045);
        note(l, t + 2.26, f * 1.2, f * 0.85, 0.31, 0.018, 0.05);
        return 5 + Math.random() * 9;
      });
      // Passing wheels and a distant two-note whistle.
      const train = bed(149, 1.2, 0);
      repeat((now) => {
        const t = now + 12;
        train.volume.setValueAtTime(0, t);
        train.volume.linearRampToValueAtTime(0.39, t + 4);
        train.volume.linearRampToValueAtTime(0, t + 10);
        for (let i = 0; i < 18; i++) {
          const a = 0.11 * Math.sin((Math.PI * i) / 18);
          rustle(l, t + i * 0.51, 450, 0.2, a);
          rustle(l, t + i * 0.51 + 0.12, 380, 0.16, a * 0.75);
        }
        for (const f of [370, 466]) note(l, t + 3, f, f * 0.96, 2.9, 0.014, 0.58);
        return 54;
      });
    } else if (index === 5) {
      const wind = bed(290, 0.95, 0.32);
      modulate(wind.volume, 0.053, 0.095);
      modulate(wind.frequency, 0.037, 87);
      const fire = bed(146, 0.73, 0.28);
      modulate(fire.volume, 1.12, 0.05);
      repeat((t) => {
        for (let i = 0; i < 5; i++)
          rustle(
            l,
            t + Math.random() * 4,
            580 + Math.random() * 1200,
            0.05 + Math.random() * 0.09,
            0.08 + Math.random() * 0.09,
          );
        return 4;
      });
    } else if (index === 4) {
      bed(330, 0.75, 0.18);
      repeat((t) => {
        const f = 1250 + Math.random() * 260;
        note(l, t + 3, f, f, 0.29, 0.012, 0.003);
        note(l, t + 3.14, f * 1.38, f * 1.38, 0.22, 0.009, 0.003);
        return 14 + Math.random() * 12;
      });
    } else {
      const fire = bed(183, 0.5, 0.48);
      modulate(fire.volume, 1.82, 0.075);
      modulate(fire.volume, 0.31, 0.14);
      bed(1200, 0.9, 0.08);
      repeat((t) => {
        for (let i = 0; i < 11; i++)
          rustle(
            l,
            t + Math.random() * 4,
            800 + Math.random() * 2200,
            0.045 + Math.random() * 0.12,
            0.09 + Math.random() * 0.24,
          );
        if (Math.random() < 0.52)
          for (let i = 0; i < 5; i++) note(l, t + i * 0.115, 3190, 3265, 0.085, 0.009, 0.018);
        return 4;
      });
    }
    bringInRecording(l, index);
    return l;
  }
  function music() {
    const l = layer(buses.music, 'music');
    // Original slow arpeggios. Schedule each phrase on the audio clock.
    const chords = [
      [48, 55, 64, 71, 74],
      [43, 55, 62, 69, 71],
      [45, 52, 60, 67, 72],
      [41, 53, 60, 64, 69],
      [40, 52, 59, 67, 74],
      [45, 57, 64, 67, 72],
      [41, 53, 60, 67, 69],
      [43, 55, 62, 69, 74],
    ];
    let bar = 0,
      next = ctx.currentTime + 0.08;
    l.repeat((now) => {
      next = Math.max(now, next);
      const chord = chords[bar % chords.length];
      const pattern = bar++ % 2 ? [0, 2, 3, 1, 4] : [0, 1, 2, 4, 3];
      pattern.forEach((degree, i) => {
        const f = 440 * 2 ** ((chord[degree] - 69) / 12),
          t = next + [0, 0.71, 1.49, 2.98, 3.76][i];
        note(l, t, f, f, 5.8, i === 0 ? 0.135 : 0.098, 0.065);
        note(l, t, f * 2.002, f * 2.002, 2.8, 0.017, 0.012);
        note(l, t + 0.27, f, f, 4, 0.016, 0.095);
      });
      next += 6;
      return next - ctx.currentTime - 0.5;
    });
    return l;
  }
  function sync() {
    const audible = active && !data.mute && !document.hidden;
    if (audible) init();
    if (!ctx) return;
    const q = data.quiet;
    if (audible && ctx.state !== 'running') ctx.resume().catch(() => {});
    fade(out.gain, audible ? 1 : 0, 0.015);
    for (const key of Object.keys(buses)) fade(buses[key].gain, q[key] / 100);
    const index = sceneIndex();
    if (scene && (!audible || !q.ambience || scene.key !== index)) {
      scene.stop();
      scene = null;
    }
    if (score && (!audible || !q.music)) {
      score.stop();
      score = null;
    }
    if (audible && q.ambience && !scene) scene = landscape(index);
    if (audible && q.music && !score) score = music();
  }
  function feedback(win = false, tactile = true) {
    if (tactile && data.quiet.haptic && navigator.vibrate) navigator.vibrate(win ? [9, 45, 12] : 8);
    if (data.mute || !data.quiet.effects || document.hidden) return;
    if (!ctx || ctx.state !== 'running') sync();
    if (!ctx) return;
    const l = {
      output: buses.effects,
      run: (src, t, end) => {
        src.start(t);
        src.stop(end);
      },
    };
    const t = ctx.currentTime + 0.003,
      base = 390 + Math.random() * 40;
    rustle(l, t, 2100, 0.055, 0.55);
    note(l, t, base, base * 0.6, 0.115, 0.23, 0.002);
    note(l, t + 0.012, base * 2, base * 1.6, 0.105, 0.067, 0.002);
    if (win)
      [392, 523.25, 659.25, 783.99].forEach((f, i) =>
        note(l, t + 0.23 + i * 0.24, f, f, 2.65, 0.11, 0.045),
      );
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => {
    if (ctx) ctx.suspend().catch(() => {});
  });
  window.addEventListener('pageshow', () => {
    if (active) sync();
  });
  return {
    sync,
    feedback,
    enter(value) {
      active = value;
      sync();
    },
  };
})();
