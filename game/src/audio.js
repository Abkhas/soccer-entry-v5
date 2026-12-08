// audio.js — original sounds only, synthesised with WebAudio: whistle,
// kick thump, crowd swell, waves. No samples, no commercial music, and
// audio never blocks loading — it starts on the first user gesture.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur, type, gain, slideTo) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  noise(dur, gain, filterFreq) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.value = gain || 0.2;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start();
  }
  whistle(long) { this.tone(2100, long ? 0.9 : 0.35, 'square', 0.08); }
  kick() { this.tone(120, 0.12, 'sine', 0.35, 45); this.noise(0.06, 0.12, 800); }
  crowdSwell() { this.noise(1.4, 0.3, 900); }
  wave() { this.noise(2.2, 0.05, 400); }
}
