// Tiny synthesised sounds: no audio files, just the Web Audio oscillator and a
// filtered noise burst for water. Created lazily on the first user gesture so
// browsers allow it; muted with M.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.12, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch { /* sound is decoration; never break the game */ }
  }
  function noise(dur, vol) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1200;
      const gain = c.createGain();
      gain.gain.value = vol || 0.15;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start();
    } catch { /* decoration only */ }
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    plant() { tone(420, 0.12, 'triangle', 0.14, 620); },
    water() { noise(0.35, 0.16); },
    harvest() { tone(660, 0.1, 'sine', 0.14); setTimeout(() => tone(880, 0.14, 'sine', 0.14), 70); },
    coin() { tone(990, 0.08, 'square', 0.07); setTimeout(() => tone(1320, 0.12, 'square', 0.07), 60); },
    hoe() { tone(180, 0.1, 'sawtooth', 0.08, 120); },
    error() { tone(160, 0.18, 'square', 0.08, 110); },
    pest() { tone(300, 0.09, 'triangle', 0.1, 520); },
    day() { tone(523, 0.12, 'sine', 0.1); setTimeout(() => tone(659, 0.12, 'sine', 0.1), 90); setTimeout(() => tone(784, 0.2, 'sine', 0.1), 180); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sine', 0.12), i * 110)); },
  };
}
