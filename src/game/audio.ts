// Tiny WebAudio synth: all sound is generated, nothing is loaded.

export type SfxName =
  | 'blip'
  | 'select'
  | 'confirm'
  | 'deny'
  | 'throw'
  | 'pop'
  | 'hitP'
  | 'hitK'
  | 'block'
  | 'parry'
  | 'snap'
  | 'ko'
  | 'special'
  | 'jump'
  | 'land'
  | 'win'
  | 'lose'
  | 'count'
  | 'go'
  | 'stun';

export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private step = 0;
  private nextTime = 0;
  private track: 'menu' | 'fight' | null = null;
  muted = false;

  // Must be called from a user gesture.
  ensure(): void {
    if (this.ctx !== null) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    // Safari only exposes the constructor under the webkit name, which the DOM lib does not type.
    const w = window as unknown as { webkitAudioContext?: typeof AudioContext };
    const Ctor = window.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.42;
    this.musicGain.connect(this.master);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.01);
    return this.muted;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number, dest?: AudioNode): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(dest ?? this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, when = 0, hp = 400): void {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  sfx(name: SfxName): void {
    if (!this.ctx) return;
    switch (name) {
      case 'blip':
        this.tone(660, 0.05, 'square', 0.12);
        break;
      case 'select':
        this.tone(520, 0.06, 'square', 0.14);
        this.tone(780, 0.08, 'square', 0.12, 0.05);
        break;
      case 'confirm':
        this.tone(523, 0.07, 'square', 0.16);
        this.tone(659, 0.07, 'square', 0.16, 0.07);
        this.tone(784, 0.12, 'square', 0.16, 0.14);
        break;
      case 'deny':
        this.tone(200, 0.12, 'sawtooth', 0.14, 0, 120);
        break;
      case 'throw':
        this.noise(0.12, 0.10, 0, 900);
        this.tone(300, 0.1, 'triangle', 0.1, 0, 520);
        break;
      case 'pop':
        this.tone(880, 0.05, 'square', 0.12, 0, 440);
        this.noise(0.05, 0.08, 0, 1200);
        break;
      case 'hitP':
        this.tone(220, 0.08, 'square', 0.2, 0, 90);
        this.noise(0.06, 0.16, 0, 500);
        break;
      case 'hitK':
        this.tone(160, 0.14, 'square', 0.24, 0, 55);
        this.noise(0.1, 0.2, 0, 300);
        break;
      case 'block':
        this.tone(1200, 0.03, 'square', 0.1);
        this.noise(0.04, 0.1, 0, 2000);
        break;
      case 'parry':
        this.tone(700, 0.05, 'square', 0.16);
        this.tone(1050, 0.05, 'square', 0.16, 0.05);
        this.tone(1400, 0.09, 'square', 0.16, 0.1);
        break;
      case 'snap':
        this.noise(0.35, 0.3, 0, 200);
        this.tone(300, 0.3, 'sawtooth', 0.22, 0, 60);
        this.tone(150, 0.4, 'square', 0.18, 0.05, 40);
        break;
      case 'ko':
        this.tone(400, 0.5, 'sawtooth', 0.22, 0, 50);
        this.noise(0.4, 0.25, 0.05, 250);
        this.tone(100, 0.5, 'square', 0.2, 0.1, 30);
        break;
      case 'special':
        this.tone(400, 0.08, 'square', 0.16);
        this.tone(600, 0.08, 'square', 0.16, 0.07);
        this.tone(900, 0.08, 'square', 0.16, 0.14);
        this.tone(1200, 0.16, 'square', 0.18, 0.21);
        break;
      case 'jump':
        this.tone(280, 0.12, 'square', 0.1, 0, 560);
        break;
      case 'land':
        this.noise(0.05, 0.08, 0, 300);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', 0.16, i * 0.13));
        this.tone(1047, 0.5, 'triangle', 0.14, 0.55);
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.16, i * 0.18));
        break;
      case 'count':
        this.tone(880, 0.07, 'square', 0.14);
        break;
      case 'go':
        this.tone(880, 0.25, 'square', 0.18);
        this.tone(1320, 0.3, 'square', 0.14, 0.02);
        break;
      case 'stun':
        this.tone(900, 0.3, 'sine', 0.12, 0, 300);
        this.tone(1200, 0.3, 'sine', 0.1, 0.08, 400);
        break;
    }
  }

  // --- music: a tiny step sequencer ---

  startMusic(track: 'menu' | 'fight'): void {
    if (!this.ctx) return;
    if (this.track === track && this.musicTimer !== null) return;
    this.stopMusic();
    this.track = track;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.musicTimer = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.track = null;
  }

  private schedule(): void {
    if (!this.ctx || !this.musicGain || this.track === null) return;
    const spb = this.track === 'fight' ? 60 / 138 / 4 : 60 / 96 / 4; // 16th notes
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      this.playStep(this.step, this.nextTime, spb);
      this.step = (this.step + 1) % 32;
      this.nextTime += spb;
    }
  }

  private playStep(step: number, when: number, spb: number): void {
    if (!this.ctx || !this.musicGain) return;
    const w = when - this.ctx.currentTime;
    const fight = this.track === 'fight';
    // bass
    const bassSeq = fight ? [55, 55, 82.4, 55, 65.4, 65.4, 98, 73.4] : [65.4, 0, 98, 0, 82.4, 0, 98, 0];
    const b = bassSeq[step % 8]!;
    if (b > 0) this.tone(b, spb * 1.8, 'triangle', fight ? 0.3 : 0.22, w, undefined, this.musicGain);
    // lead arpeggio
    const leadSeq = fight
      ? [220, 0, 261.6, 329.6, 0, 261.6, 220, 0, 196, 0, 261.6, 329.6, 392, 0, 329.6, 261.6]
      : [523.3, 0, 659.3, 0, 784, 0, 659.3, 0, 440, 0, 523.3, 0, 659.3, 0, 587.3, 0];
    const l = leadSeq[step % 16]!;
    if (l > 0 && (fight || step % 2 === 0)) this.tone(l, spb * 1.2, 'square', fight ? 0.055 : 0.04, w, undefined, this.musicGain);
    // hat
    if (fight && step % 2 === 1) this.noise(0.03, 0.05, w, 6000);
    if (!fight && step % 8 === 4) this.noise(0.05, 0.04, w, 4000);
  }
}