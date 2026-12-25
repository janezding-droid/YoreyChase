/** Web Audio 程序化音效：全部即時合成，沒有任何音檔。 */
import { SoundThrottle } from './soundThrottle';

type Osc = OscillatorType;
const KEY = 'youi.mute';
export class SynthEngine {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private readonly throttle = new SoundThrottle();
  muted: boolean;
  constructor() { let m = false; try { m = localStorage.getItem(KEY) === '1'; } catch { /* 無法讀取時預設開聲 */ } this.muted = m; }
  /** 必須由使用者手勢觸發 */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext();
      const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      this.out = this.ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.5;
      this.out.connect(comp).connect(this.ctx.destination);
      const b = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = b;
    } catch { this.ctx = null; }
  }
  setMuted(m: boolean): void {
    this.muted = m;
    try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* 靜音只在本次有效 */ }
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }
  private tone(f0: number, f1: number, dur: number, type: Osc = 'sine', vol = 0.3, at = 0, attack = 0.004): void {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out!); o.start(t); o.stop(t + dur + 0.02);
  }
  private noise(dur: number, f0: number, f1: number, q = 1, vol = 0.3, at = 0, type: BiquadFilterType = 'bandpass'): void {
    const c = this.ctx!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out!); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  play(name: string, x = 0): void {
    if (!this.ctx || this.muted || !this.throttle.allow(name, performance.now())) return;
    switch (name) {
      case 'card': this.noise(0.12, 2600, 900, 1.4, 0.22); this.tone(520, 780, 0.09, 'triangle', 0.12); break;
      case 'draw': for (let i = 0; i < 4; i++) this.noise(0.05, 3400 - i * 200, 2200, 2, 0.12, i * 0.045); break;
      case 'select': this.tone(660, 880, 0.05, 'square', 0.05); break;
      case 'click': this.tone(320, 240, 0.05, 'square', 0.07); break;
      case 'deny': this.tone(180, 140, 0.12, 'square', 0.09); break;
      case 'trapset': this.tone(240, 120, 0.16, 'triangle', 0.2); this.noise(0.1, 900, 300, 1, 0.15); break;
      case 'trap': this.tone(880, 220, 0.24, 'sawtooth', 0.13); this.noise(0.2, 4000, 500, 1, 0.24); break;
      case 'alarm': for (let i = 0; i < 2; i++) { this.tone(988, 988, 0.09, 'square', 0.1, i * 0.14); this.tone(1318, 1318, 0.09, 'square', 0.08, i * 0.14 + 0.05); } break;
      case 'counter': this.noise(0.3, 600, 5000, 0.8, 0.2); this.tone(220, 880, 0.26, 'sawtooth', 0.1); break;
      case 'negate': this.noise(0.4, 6000, 400, 0.6, 0.34); this.tone(1400, 90, 0.36, 'square', 0.1); break;
      case 'slash': this.noise(0.18, 5200, 900, 1.6, 0.34); this.tone(1800, 300, 0.12, 'sawtooth', 0.05); break;
      case 'heavy': this.noise(0.3, 700, 120, 0.8, 0.4, 0, 'lowpass'); this.tone(120, 42, 0.36, 'sine', 0.5); break;
      case 'cast': this.tone(440, 880, 0.24, 'triangle', 0.13); this.tone(660, 1320, 0.24, 'sine', 0.09, 0.05); break;
      // 連擊逐段升調
      case 'hit': { const k = 1 + Math.min(12, x) * 0.06; this.noise(0.09, 1800 * k, 500, 1, 0.3); this.tone(210 * k, 80 * k, 0.1, 'triangle', 0.3); break; }
      case 'hitbig': this.noise(0.26, 1400, 120, 0.7, 0.45); this.tone(150, 38, 0.4, 'sine', 0.55); break;
      case 'block': this.tone(1150, 900, 0.12, 'triangle', 0.15); this.tone(1720, 1500, 0.09, 'sine', 0.09); break;
      case 'shield': this.tone(520, 780, 0.2, 'sine', 0.13); this.tone(780, 1170, 0.2, 'sine', 0.08, 0.04); break;
      case 'break': for (let i = 0; i < 4; i++) this.tone(2400 - i * 380, 900, 0.1, 'triangle', 0.09, i * 0.025); this.noise(0.22, 5000, 1400, 1, 0.24); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.22, 'sine', 0.11, i * 0.06)); break;
      case 'dot': this.noise(0.16, 700, 260, 2, 0.24); break;
      case 'evade': this.noise(0.16, 1200, 5200, 1.2, 0.18); break;
      case 'charge': this.tone(70, 420, 0.85, 'sawtooth', 0.13, 0, 0.4); this.noise(0.85, 200, 3600, 1.2, 0.16); break;
      case 'ult': this.tone(95, 28, 0.9, 'sine', 0.7); this.noise(0.7, 3000, 80, 0.5, 0.5, 0, 'lowpass'); this.tone(523, 1046, 0.3, 'sawtooth', 0.08); break;
      case 'ko': this.tone(180, 30, 1.1, 'sine', 0.6); this.noise(0.8, 1600, 60, 0.6, 0.4, 0, 'lowpass'); break;
      case 'fatigue': this.tone(58, 52, 0.8, 'sine', 0.55); this.tone(233, 220, 0.8, 'triangle', 0.1); break;
      case 'bond': [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, 0.32, 'triangle', 0.12, i * 0.07)); break;
      case 'start': this.tone(196, 392, 0.3, 'sawtooth', 0.1); this.noise(0.4, 400, 4000, 1, 0.18); break;
      case 'turn': this.tone(x ? 330 : 494, x ? 262 : 659, 0.14, 'triangle', 0.13); break;
      case 'coin': this.tone(1318, 1318, 0.06, 'square', 0.06); this.tone(1760, 1760, 0.14, 'square', 0.06, 0.06); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.4, 'triangle', 0.16, i * 0.11)); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, f * 0.97, 0.45, 'triangle', 0.16, i * 0.16)); break;
      default: break;
    }
  }
}
