// Synthesised sound for SKY DUEL: no audio files, everything is WebAudio.
// Engine drone follows throttle, wind follows speed, guns and explosions are noise bursts.
export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, windSrc = null, master = null;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420;
      engineOsc.connect(lp); lp.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
      // Looping white noise for wind.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buf; windSrc.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      windSrc.connect(bp); bp.connect(windGain); windGain.connect(master);
      windSrc.start();
      started = true;
      return true;
    } catch { return false; }
  }

  function noiseBurst(dur, freq, gainVal, type = 'lowpass') {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = gainVal;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setEngine(throttle, speedNorm, running) {
      if (!ctx || !started) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + throttle * 70 + speedNorm * 25, t, 0.08);
      engineGain.gain.setTargetAtTime(running ? 0.05 + throttle * 0.06 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(speedNorm * speedNorm * 0.10, t, 0.15);
    },
    gun() { noiseBurst(0.09, 1800, 0.35, 'bandpass'); },
    hit() { noiseBurst(0.06, 2600, 0.22, 'highpass'); },
    enemyGun() { noiseBurst(0.07, 1200, 0.10, 'bandpass'); },
    explosion() { noiseBurst(0.9, 300, 0.7); noiseBurst(0.4, 900, 0.3, 'bandpass'); },
    chime() {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.15, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.6);
    },
  };
}
