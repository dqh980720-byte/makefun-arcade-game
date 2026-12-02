// Starlight Salvage — all sound, synthesised with WebAudio. One clear job:
// every zap, boom, blip and the bass-pulse music loop, no audio files.
export class SoundEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.noiseBuffer = null;
  }

  // AudioContext must start from a user gesture; call on first input.
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.context = new AC();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.musicGain = this.context.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    const length = this.context.sampleRate * 0.5;
    this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  // Short oscillator blip with a pitch slide.
  blip({ type = 'square', from = 440, to = 220, dur = 0.08, vol = 0.2, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Filtered noise burst (explosions, dash whoosh).
  noise({ dur = 0.3, vol = 0.3, freq = 1200, when = 0 }) {
    if (!this.context || this.muted) return;
    const t0 = this.context.currentTime + when;
    const src = this.context.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(80, t0 + dur);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot() {
    this.blip({ type: 'square', from: 880, to: 320, dur: 0.07, vol: 0.12 });
  }

  enemyShoot() {
    this.blip({ type: 'sawtooth', from: 220, to: 140, dur: 0.12, vol: 0.08 });
  }

  explode(big) {
    this.noise({ dur: big ? 0.6 : 0.3, vol: big ? 0.5 : 0.3, freq: big ? 900 : 1600 });
    this.blip({ type: 'sine', from: 160, to: 40, dur: big ? 0.5 : 0.25, vol: 0.35 });
  }

  // Pickup pitch climbs with the combo, so a hot streak sounds hot.
  pickup(comboStep) {
    const base = 520 + Math.min(comboStep, 24) * 28;
    this.blip({ type: 'sine', from: base, to: base * 1.5, dur: 0.09, vol: 0.18 });
  }

  graze() {
    this.blip({ type: 'triangle', from: 1400, to: 1800, dur: 0.05, vol: 0.1 });
  }

  dash() {
    this.noise({ dur: 0.18, vol: 0.2, freq: 3200 });
  }

  hit() {
    this.noise({ dur: 0.25, vol: 0.4, freq: 700 });
    this.blip({ type: 'sawtooth', from: 200, to: 50, dur: 0.3, vol: 0.3 });
  }

  powerup() {
    this.blip({ type: 'sine', from: 660, to: 660, dur: 0.08, vol: 0.18 });
    this.blip({ type: 'sine', from: 880, to: 880, dur: 0.08, vol: 0.18, when: 0.08 });
    this.blip({ type: 'sine', from: 1320, to: 1320, dur: 0.14, vol: 0.18, when: 0.16 });
  }

  waveHorn() {
    this.blip({ type: 'triangle', from: 392, to: 392, dur: 0.16, vol: 0.22 });
    this.blip({ type: 'triangle', from: 523, to: 523, dur: 0.24, vol: 0.22, when: 0.16 });
  }

  gameOver() {
    const notes = [392, 311, 262, 196];
    notes.forEach((freq, i) => {
      this.blip({ type: 'triangle', from: freq, to: freq, dur: 0.3, vol: 0.22, when: i * 0.22 });
    });
  }

  // A quiet 8-step bass pulse loop; the tempo rises slightly each wave.
  startMusic(wave) {
    if (!this.context || this.musicTimer) return;
    const roots = [55, 55, 65.41, 49];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.context) return;
      const root = roots[this.musicStep % roots.length];
      const t0 = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(root, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + 0.36);
      if (this.musicStep % 2 === 0) {
        const hat = this.context.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.context.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6000;
        const hg = this.context.createGain();
        hg.gain.setValueAtTime(0.08, t0);
        hg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.05);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicGain);
        hat.start(t0);
        hat.stop(t0 + 0.06);
      }
      this.musicStep++;
    }, Math.max(170, 240 - (wave || 1) * 6));
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
