'use strict';
/* Lanternfall — tiny WebAudio sound kit. Every sound is an oscillator
   envelope; there are no audio files to load, so the game stays offline.
   The context is created on the first user gesture, as browsers require. */

window.LF = window.LF || {};

LF.audio = {
  ctx: null,
  master: null,
  muted: false,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  /* A low vault drone under the run: two detuned sines through a filter,
     quiet enough to feel rather than hear. Starts once, on first play. */
  startAmbient() {
    if (!this.ctx || this.ambientOn) return;
    this.ambientOn = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    filter.connect(gain).connect(this.master);
    for (const freq of [98, 147.5, 196.3]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
    }
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
  },

  step() { this.tone(150 + Math.random() * 40, 0.05, 'triangle', 0.025, 90); },
  bump() { this.tone(90, 0.09, 'square', 0.05, 60); },
  gem() { this.tone(1180, 0.14, 'sine', 0.14); this.tone(1770, 0.2, 'sine', 0.1, null, 0.06); },
  key() {
    this.tone(880, 0.16, 'triangle', 0.16);
    this.tone(1174, 0.16, 'triangle', 0.16, null, 0.1);
    this.tone(1568, 0.3, 'triangle', 0.18, null, 0.2);
  },
  unlock() { this.tone(392, 0.25, 'square', 0.07); this.tone(784, 0.4, 'triangle', 0.16, null, 0.12); },
  locked() { this.tone(220, 0.16, 'square', 0.08, 180); this.tone(220, 0.16, 'square', 0.08, 180, 0.18); },
  flare() { this.tone(300, 0.5, 'sawtooth', 0.05, 1400); this.tone(1200, 0.4, 'sine', 0.08, 2400, 0.05); },
  caught() { this.tone(320, 0.45, 'sawtooth', 0.14, 70); this.tone(160, 0.5, 'square', 0.08, 55, 0.05); },
  warn() { this.tone(990, 0.09, 'square', 0.05); },
  click() { this.tone(660, 0.06, 'triangle', 0.09, 520); },
  win() {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((freq, i) => this.tone(freq, 0.34, 'triangle', 0.16, null, i * 0.13));
  },
  levelClear() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => this.tone(freq, 0.3, 'triangle', 0.15, null, i * 0.11));
  },
};
