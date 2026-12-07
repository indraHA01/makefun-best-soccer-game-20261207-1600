// Ember Coast Cup — every sound is synthesized with WebAudio; no audio files.
// One clear job: whistle, kick, crowd and horn, with a mute toggle.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Call from any user gesture; browsers only let audio start after one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.cheerGain = this.ctx.createGain();
      this.cheerGain.gain.value = 0;
      this.cheerGain.connect(this.ctx.destination);
      // A bed of crowd noise that fades in and out under the match.
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      src.connect(filter);
      filter.connect(this.cheerGain);
      src.start();
      this.cheerGain.gain.setTargetAtTime(0.035, this.ctx.currentTime, 1.5);
    } catch {
      this.ctx = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.cheerGain && this.ctx) {
      this.cheerGain.gain.setTargetAtTime(muted ? 0 : 0.035, this.ctx.currentTime, 0.2);
    }
  }

  tone(freq, seconds, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  noise(seconds, volume, freq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
  }

  kick(power) {
    this.tone(150, 0.09, 'sine', 0.25 + power * 0.3, 55);
    this.noise(0.05, 0.12, 1200);
  }

  pass() {
    this.tone(220, 0.06, 'triangle', 0.12, 140);
  }

  whistle(blasts) {
    for (let i = 0; i < blasts; i += 1) {
      setTimeout(() => this.tone(2350, 0.28, 'square', 0.06), i * 340);
    }
  }

  cheer(big) {
    this.noise(big ? 2.2 : 1.1, big ? 0.5 : 0.28, 1100);
    if (big) this.horn();
  }

  horn() {
    this.tone(196, 0.9, 'sawtooth', 0.1, 196);
    this.tone(262, 0.9, 'sawtooth', 0.08, 262);
    this.tone(330, 0.9, 'sawtooth', 0.06, 330);
  }

  click() {
    this.tone(660, 0.05, 'square', 0.05);
  }
}
