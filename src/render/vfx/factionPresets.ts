/** 31 組卡牌特效編排：由 6 大 GPU 原型（刀光／裂環／力場尖刺／法陣黑洞／光束齊射／光環藤鏈鐘）組合出差異化演出。 */
import * as THREE from 'three';
import type { VfxPresetId } from '../../data/cards/types';
import { projectileGeometry, spiritGeometry, type FxWorld } from './fxWorld';

export interface FxCtx {
  fx: FxWorld;
  /** 武器前端 / 自身中心 / 目標中心（世界座標） */
  src: THREE.Vector3; self: THREE.Vector3; tgt: THREE.Vector3;
  dir: 1 | -1;
  c: number; c2: number;
  ult: boolean;
  /** 觸發鏡頭震動等打擊感（0~1） */
  punch: (k: number) => void;
  /** 在施法者位置產生殘影 */
  ghost: (at: THREE.Vector3, delay: number, life: number) => void;
}
export interface FxTiming { impact: number; tail: number }
type Preset = (x: FxCtx) => FxTiming;

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const feet = (p: THREE.Vector3): THREE.Vector3 => V(p.x, 0, p.z);
const rnd = (a: number): number => (Math.random() - 0.5) * 2 * a;
const near = (p: THREE.Vector3, r: number): THREE.Vector3 => V(p.x + rnd(r), p.y + rnd(r), p.z + rnd(r));
const RED = 0xff2412;

const sparks = (x: FxCtx, at: THREE.Vector3, n: number, c = x.c, c2 = x.c2): void => x.fx.particles.emit({ at, n, color: c, color2: c2, speed: [2.5, 9], dir: V(x.dir * 0.8, 0.35, 0), spread: 0.9, gravity: 7, size: [0.05, 0.13], life: [0.25, 0.7] });

const impact = (x: FxCtx, k = 1, at = x.tgt): void => {
  x.fx.flare(at, 2.2 * k, x.c);
  x.fx.flashLight(at, x.c, 32 * k, 0.35);
  sparks(x, at, Math.round(26 * k));
  x.punch(0.35 * k);
};

function slashes(x: FxCtx, n: number, r: number, gap: number, c = x.c, c2 = x.c2): FxTiming {
  for (let i = 0; i < n; i++) {
    const at = near(x.tgt, 0.16);
    const tilt = (i % 2 ? 1 : -1) * (0.5 + Math.random() * 0.7) + (x.dir < 0 ? Math.PI : 0);
    x.fx.slash({ at, radius: r * (0.9 + Math.random() * 0.25), tilt, yaw: rnd(0.4), color: c, color2: c2, flip: i % 2 === 1, delay: i * gap });
    x.fx.after(i * gap + 0.07, () => { sparks(x, at, 18, c, c2); x.fx.flashLight(at, c, 24, 0.22); x.punch(0.3); });
  }
  return { impact: 0.07, tail: n * gap + 0.3 };
}

export const PRESETS: Record<VfxPresetId, Preset> = {
  // ── 1. 立體弧形刀光 ──
  SLASH: (x) => slashes(x, x.ult ? 3 : 1, 1.45, 0.1),
  CROSS_SLASH: (x) => {
    if (!x.ult) return slashes(x, 3, 1.4, 0.09, RED, 0xffb27a);
    // 血色連斬劍氣：八段交錯刀光 → 十字劍氣 → 巨大收刀斬
    const t = slashes(x, 8, 1.75, 0.075, RED, 0xffa06a);
    x.fx.after(0.66, () => {
      for (const s of [1, -1]) x.fx.slash({ at: x.tgt, radius: 3.3, tilt: s * 0.78, color: RED, color2: 0xfff0d8, arc: 3.9, life: 0.62 });
      x.fx.flare(x.tgt, 5.5, RED); x.fx.shock(feet(x.tgt), 3.6, RED, 0xffa06a); x.punch(1);
      x.fx.particles.emit({ at: x.tgt, n: 110, color: RED, color2: 0xff8a50, speed: [3, 12], gravity: 6, life: [0.4, 1.1], size: [0.06, 0.18] });
    });
    return { impact: t.impact, tail: 1.3 };
  },
  CHARGE: (x) => {
    const n = x.ult ? 7 : 1;
    const g = spiritGeometry('horse');
    for (let i = 0; i < n; i++) {
      const z = n === 1 ? 0 : (i - 3) * 0.62;
      const from = V(x.self.x - x.dir * (1.6 + (i % 3) * 1.1), 0, x.self.z + z), to = V(x.tgt.x + x.dir * 3.4, 0, x.tgt.z + z);
      x.fx.spirit(g, from, to, x.ult ? 1.1 : 0.95, x.c, x.c2, x.ult ? 0.95 : 0.55, i * 0.055, 0.14);
    }
    const hits = x.ult ? 5 : 1;
    for (let i = 0; i < hits; i++) x.fx.after(0.26 + i * 0.13, () => { impact(x, x.ult ? 0.9 : 1, near(x.tgt, 0.25)); x.fx.shock(feet(x.tgt), 2.4, x.c, x.c2); x.fx.rockBurst(feet(x.tgt), 7, x.c); });
    return { impact: 0.28, tail: x.ult ? 1.3 : 0.6 };
  },
  WOLF: (x) => {
    const n = x.ult ? 6 : 1;
    const g = spiritGeometry('wolf');
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const from = x.ult ? V(x.tgt.x + Math.cos(a) * 5, 0, x.tgt.z + Math.sin(a) * 3.4) : V(x.self.x + x.dir * 0.4, 0, x.self.z);
      const to = x.ult ? V(x.tgt.x - Math.cos(a) * 3, 0, x.tgt.z - Math.sin(a) * 2.4) : V(x.tgt.x + x.dir * 1.6, 0, x.tgt.z);
      x.fx.spirit(g, from, to, 1.05, x.c, x.c2, 0.6, i * 0.11, 0.55);
      x.fx.after(i * 0.11 + 0.3, () => { x.fx.slash({ at: near(x.tgt, 0.2), radius: 1.2, tilt: a, color: x.c, color2: x.c2, arc: 2.6 }); impact(x, 0.7); });
    }
    if (x.ult) x.fx.circle('hunt', feet(x.tgt), 2.6, x.c, x.c2, 1.3);
    return { impact: 0.32, tail: n * 0.11 + 0.5 };
  },
  // ── 2. 熔岩裂波與隕落 ──
  LAVA_RING: (x) => {
    const r = x.ult ? 4.6 : 2.3;
    x.fx.ground('lava', feet(x.tgt), r, 0xff3a08, 0xffc24a, x.ult ? 2.2 : 1.2, { blend: 'normal' });
    x.fx.shock(feet(x.tgt), r, 0xff5a1c, 0xffd070);
    x.fx.rockBurst(feet(x.tgt), x.ult ? 26 : 9, 0xff4a10);
    impact(x, x.ult ? 1.7 : 1);
    if (x.ult) for (let i = 0; i < 9; i++) { const a = i * 0.7, at = V(x.tgt.x + Math.cos(a) * (0.6 + i * 0.28), 0, x.tgt.z + Math.sin(a) * (0.5 + i * 0.2)); x.fx.pillar(at, 0.34, 3.6, 0xff4310, 0xffc860, 0.75, 0.12 + i * 0.07); x.fx.after(0.14 + i * 0.07, () => { x.punch(0.4); x.fx.particles.emit({ at, n: 20, color: 0xff4a10, color2: 0xffd060, dir: V(0, 2, 0), speed: [3, 8], gravity: 6, life: [0.4, 1], size: [0.08, 0.2] }); }); }
    return { impact: 0.04, tail: x.ult ? 1.3 : 0.6 };
  },
  METEOR: (x) => {
    const fall = x.ult ? 0.62 : 0.34;
    x.fx.ground('circle', feet(x.tgt), x.ult ? 3 : 1.6, x.c, x.c2, fall + 0.25);
    x.fx.meteor(x.tgt, 0xff7a24, 0xffd890, fall, x.ult ? 0.95 : 0.46, true, () => {
      x.fx.ground('lava', feet(x.tgt), x.ult ? 4.2 : 2, 0xff5a14, 0xffcf66, x.ult ? 1.8 : 1, { blend: 'normal' });
      for (let i = 0; i < (x.ult ? 3 : 1); i++) x.fx.shock(feet(x.tgt), 3 + i * 1.5, 0xffa040, 0xffffff, i * 0.08);
      x.fx.rockBurst(feet(x.tgt), x.ult ? 28 : 11, 0xff7a24); impact(x, x.ult ? 2 : 1.1);
    });
    return { impact: fall, tail: x.ult ? 1.1 : 0.55 };
  },
  QUAKE: (x) => {
    const n = x.ult ? 6 : 3;
    for (let i = 0; i < n; i++) { const at = V(x.self.x + (x.tgt.x - x.self.x) * ((i + 1.6) / (n + 0.6)), 0, x.tgt.z + rnd(0.2)); x.fx.after(i * 0.055, () => { x.fx.spikes(at, x.ult ? 7 : 4, 0.55, x.c, 0x6e675c, x.ult ? 1.9 : 0.95, 0.9); x.punch(0.22); }); }
    const t = n * 0.055;
    x.fx.after(t, () => { impact(x, x.ult ? 1.8 : 1); x.fx.shock(feet(x.tgt), x.ult ? 5 : 2.4, x.c, x.c2); x.fx.rockBurst(feet(x.tgt), x.ult ? 26 : 8, x.c); if (x.ult) x.fx.ground('lava', feet(x.tgt), 4.4, x.c, x.c2, 1.6, { blend: 'normal' }); });
    return { impact: t, tail: x.ult ? 1.1 : 0.55 };
  },
  FLAME: (x) => {
    const r = x.ult ? 5 : 1;
    for (let i = 0; i < (x.ult ? 14 : 5); i++) x.fx.after(i * 0.045, () => x.fx.particles.emit({ at: x.src, n: 10, color: 0xff3a0c, color2: 0xffc850, dir: V(x.dir * 2.2, 0.15, 0), spread: 0.45, speed: [6, 11], drag: 1.2, gravity: -2, life: [0.35, 0.75], size: [0.12, 0.36] }));
    x.fx.after(0.2, () => { impact(x, 1, x.tgt); x.fx.ground('lava', feet(x.tgt), 1.5 + r * 0.6, 0xff4310, 0xffc24a, 1.3, { blend: 'normal' }); });
    if (x.ult) for (let i = 0; i < 10; i++) { const at = V(x.self.x + (x.tgt.x - x.self.x) * (0.25 + i * 0.1), 0, rnd(1.3)); x.fx.pillar(at, 0.42, 4, 0xff3a0c, 0xffb040, 0.85, 0.12 + i * 0.07); x.fx.after(0.12 + i * 0.07, () => { x.punch(0.35); x.fx.particles.emit({ at, n: 16, color: 0xff3a0c, color2: 0xffc850, dir: V(0, 2, 0), speed: [2, 6], gravity: -3, life: [0.5, 1.1], size: [0.12, 0.3] }); }); }
    return { impact: 0.22, tail: x.ult ? 1.35 : 0.5 };
  },
  FIST: (x) => {
    const n = x.ult ? 7 : 1;
    for (let i = 0; i < n; i++) x.fx.after(i * 0.085, () => { const at = near(x.tgt, 0.3); x.fx.billboard('ring', at, 2.6, 0xffc040, 0xffffff, 0.35); impact(x, 0.8, at); });
    if (x.ult) x.fx.circle('orbit', feet(x.tgt), 2.6, 0xffb030, 0xffffff, 1);
    return { impact: 0.03, tail: n * 0.085 + 0.35 };
  },
  // ── 3. 六角力場與尖刺 ──
  HEX_SHIELD: (x) => {
    x.fx.hexShield(x.self, x.ult ? 1.9 : 1.32, x.c, x.c2, 1.1);
    x.fx.shock(feet(x.self), 1.8, x.c, x.c2);
    x.fx.particles.emit({ at: x.self, n: 20, color: x.c, color2: x.c2, shape: 'shard', area: [1.8, 1.8, 1.8], speed: [0.2, 0.9], attract: x.self, life: [0.35, 0.6] });
    x.fx.flashLight(x.self, x.c, 16, 0.5);
    return { impact: 0.12, tail: 0.5 };
  },
  SPIKES: (x) => {
    x.fx.spikes(feet(x.tgt), x.ult ? 44 : 14, x.ult ? 2.5 : 1.1, x.c, 0x8b8f98, x.ult ? 2.3 : 1.35, x.ult ? 1.7 : 1.1);
    x.fx.shock(feet(x.tgt), x.ult ? 4 : 2, x.c, x.c2); impact(x, x.ult ? 1.6 : 1);
    if (x.ult) { x.fx.hexShield(x.tgt, 2.1, x.c, x.c2, 1.5); x.fx.volley({ n: 26, from: (i) => V(x.tgt.x + Math.cos(i) * 2.6, 3.4 + (i % 4) * 0.35, x.tgt.z + Math.sin(i) * 2), to: () => near(x.tgt, 0.35), geo: projectileGeometry('arrow'), c: x.c, c2: x.c2, flight: 0.16, stagger: 0.022, hang: 0.3, scale: 1.1, onHit: (at, i) => { if (i % 4 === 0) impact(x, 0.5, at); } }); }
    return { impact: 0.08, tail: x.ult ? 1.35 : 0.65 };
  },
  ROCK_THROW: (x) => {
    const t = x.fx.volley({ n: 1, from: () => x.src, to: () => x.tgt, geo: projectileGeometry('rock'), c: 0x8a8070, c2: x.c, flight: 0.3, stagger: 0, arc: 1.1, scale: 1.7, spin: 9, onHit: (at) => { impact(x, 1.1, at); x.fx.rockBurst(feet(at), 9, x.c); } });
    return { impact: t, tail: 0.5 };
  },
  // ── 4. 法陣與黑洞 ──
  BAGUA: (x) => {
    x.fx.circle('bagua', feet(x.ult ? x.tgt : x.self), x.ult ? 3.3 : 1.7, x.c, x.c2, x.ult ? 2 : 1.1);
    if (!x.ult) return { impact: 0.2, tail: 0.5 };
    // 封天八卦陣：八方光柱升起，符紙環繞後同時封鎖
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; x.fx.pillar(V(x.tgt.x + Math.cos(a) * 2.7, 0, x.tgt.z + Math.sin(a) * 2.7), 0.2, 5, x.c, x.c2, 1.6, 0.12 + i * 0.05); }
    x.fx.ground('circle', x.tgt, 2.6, x.c2, x.c, 1.7, { y: 3.3, spin: -1, delay: 0.3 });
    x.fx.volley({ n: 32, from: (i) => { const a = i * 0.785; return V(x.tgt.x + Math.cos(a) * 2.5, 0.5 + (i >> 3) * 0.7, x.tgt.z + Math.sin(a) * 2.5); }, to: () => near(x.tgt, 0.3), geo: projectileGeometry('paper'), c: 0xffe27a, c2: 0xf3d678, flight: 0.24, stagger: 0.006, hang: 0.55, spin: 2, stick: 0.3 });
    x.fx.after(0.85, () => { impact(x, 1.8); x.fx.shock(feet(x.tgt), 4.5, x.c, x.c2); });
    return { impact: 0.86, tail: 0.9 };
  },
  BLACKHOLE: (x) => {
    const at = V(x.tgt.x, x.ult ? 2.0 : 1.25, x.tgt.z);
    x.fx.blackHole(at, x.ult ? 0.85 : 0.36, x.c, x.c2, x.ult ? 1.7 : 0.75);
    if (x.ult) { x.fx.circle('rune', feet(x.tgt), 3.2, x.c2, x.c, 1.7); x.fx.after(1.5, () => { x.fx.flare(at, 7, x.c); x.fx.shock(feet(x.tgt), 5.5, x.c, x.c2); impact(x, 2); }); return { impact: 1.5, tail: 0.6 }; }
    x.fx.after(0.42, () => impact(x, 0.9));
    return { impact: 0.42, tail: 0.45 };
  },
  INK: (x) => {
    const n = x.ult ? 5 : 1;
    for (let i = 0; i < n; i++) { const at = i ? near(x.tgt, 1) : x.tgt; x.fx.billboard('ink', at, x.ult ? 3.4 : 2.1, x.c, x.c2, 0.95, { blend: 'normal', delay: i * 0.12 }); x.fx.after(i * 0.12 + 0.08, () => { x.punch(0.4); x.fx.particles.emit({ at, n: 18, color: 0x061018, color2: x.c, shape: 'drop', speed: [2, 6], gravity: 8, life: [0.4, 0.8], size: [0.07, 0.17] }); }); }
    if (x.ult) { x.fx.circle('rune', feet(x.tgt), 3.4, x.c, x.c2, 1.9); ['天', '書', '改', '命'].forEach((ch, i) => x.fx.glyph(ch, V(x.tgt.x + (i - 1.5) * 1.15, 2.6 + (i % 2) * 0.35, x.tgt.z + 0.4), 1.3, x.c, 0xffffff, 1.3, i * 0.1)); }
    return { impact: 0.1, tail: x.ult ? 1.3 : 0.5 };
  },
  TALISMAN: (x) => {
    const n = x.ult ? 14 : 5;
    const t = x.fx.volley({ n, from: (i) => V(x.src.x, x.src.y + (i - n / 2) * 0.14, x.src.z + rnd(0.3)), to: () => near(x.tgt, 0.22), geo: projectileGeometry('paper'), c: 0xffe27a, c2: 0xf0d070, flight: 0.24, stagger: 0.03, arc: 0.3, spin: 5, stick: 0.25, trail: true, onHit: (at, i) => { if (i === 0) impact(x, 0.9, at); } });
    x.fx.after(t, () => x.fx.circle('bagua', feet(x.tgt), 1.3, x.c, x.c2, 0.8));
    return { impact: t, tail: 0.5 };
  },
  WAVE: (x) => {
    x.fx.wave(V(x.self.x, 0, x.self.z), V(x.tgt.x, 0, x.tgt.z), 0x2fd0e8, 0x1450b8, x.ult ? 3.5 : 1.7, x.ult ? 1.15 : 0.65);
    const t = x.ult ? 0.6 : 0.36;
    x.fx.after(t, () => { impact(x, x.ult ? 1.7 : 0.9); x.fx.particles.emit({ at: x.tgt, n: x.ult ? 120 : 36, color: 0xffffff, color2: 0x2fd0e8, shape: 'drop', speed: [2, 8], dir: V(x.dir, 1.2, 0), gravity: 9, life: [0.5, 1.1], size: [0.06, 0.16] }); x.fx.shock(feet(x.tgt), x.ult ? 4.5 : 2, 0x2fd0e8, 0xffffff); });
    return { impact: t, tail: x.ult ? 1.0 : 0.5 };
  },
  // ── 5. 光束、齊射、殘影 ──
  BEAM: (x) => {
    const to = x.tgt.clone().add(V(x.dir * (x.ult ? 6 : 2), 0, 0));
    if (x.ult) { for (let i = 0; i < 5; i++) x.fx.after(i * 0.07, () => x.fx.beam(V(x.src.x, x.src.y + (i - 2) * 0.55, (i % 2 ? 0.7 : -0.7)), to.clone().add(V(0, (i - 2) * 0.1, 0)), 0.11, x.c, x.c2, 0.5)); x.fx.after(0.42, () => { x.fx.beam(x.src, to, 0.42, 0x6dff5a, x.c2, 0.8); impact(x, 2); x.fx.particles.emit({ at: x.tgt, n: 90, color: 0x6dff5a, color2: x.c2, shape: 'petal', speed: [2, 9], dir: V(x.dir * 1.5, 0.4, 0), gravity: 2, life: [0.6, 1.3], size: [0.08, 0.17] }); }); return { impact: 0.44, tail: 0.95 }; }
    x.fx.beam(x.src, to, 0.13, x.c, x.c2, 0.42); x.fx.after(0.08, () => impact(x, 0.9));
    return { impact: 0.08, tail: 0.45 };
  },
  FEATHERS: (x) => {
    const n = x.ult ? 34 : 6;
    const t = x.fx.volley({ n, from: (i) => (x.ult ? V(x.self.x - x.dir * (0.6 + (i % 5) * 0.3), 1.6 + (i % 7) * 0.38, x.self.z + ((i % 9) - 4) * 0.42) : near(x.src, 0.3)), to: () => near(x.tgt, 0.35), geo: projectileGeometry('feather'), c: x.c, c2: x.c2, flight: x.ult ? 0.3 : 0.2, stagger: x.ult ? 0.02 : 0.045, hang: x.ult ? 0.4 : 0, arc: 0.35, trail: true, scale: x.ult ? 1.35 : 1.1, onHit: (at, i) => { sparks(x, at, 5); if (i % 4 === 0) impact(x, 0.6, at); } });
    if (x.ult) for (let i = 0; i < 9; i++) { const s = Math.abs(i - 4); x.fx.spirit(spiritGeometry('goose'), V(x.self.x - x.dir * (3 + s * 0.5), 2.7 + s * 0.12, (i - 4) * 0.6), V(x.tgt.x + x.dir * 4, 2.2, (i - 4) * 0.6), 1.5, x.c, x.c2, 1.25, 0.1, 0.16); }
    return { impact: t, tail: x.ult ? 0.95 : 0.5 };
  },
  SPEAR_RAIN: (x) => {
    const n = x.ult ? 40 : 3;
    const t = x.fx.volley({ n, from: (i) => (x.ult ? V(x.tgt.x - x.dir * (2.2 + (i % 8) * 0.42), 3.7 + Math.floor(i / 8) * 0.42, ((i % 8) - 3.5) * 0.46) : V(x.src.x, x.src.y + (i - 1) * 0.35, (i - 1) * 0.3)), to: () => (x.ult ? V(x.tgt.x + rnd(1.1), 0.25, x.tgt.z + rnd(1)) : near(x.tgt, 0.2)), geo: projectileGeometry('spear'), c: x.c, c2: x.c2, flight: x.ult ? 0.17 : 0.18, stagger: x.ult ? 0.018 : 0.06, hang: x.ult ? 0.6 : 0, stick: x.ult ? 0.6 : 0.15, onHit: (at, i) => { if (i % 5 === 0) { impact(x, 0.7, at); x.fx.shock(feet(at), 1.5, x.c, x.c2); } } });
    if (x.ult) x.fx.ground('circle', feet(x.tgt), 2.4, x.c, x.c2, 1.6);
    return { impact: t, tail: x.ult ? 1.1 : 0.45 };
  },
  AFTERIMAGE: (x) => {
    const n = x.ult ? 7 : 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const at = x.ult ? V(x.tgt.x - Math.cos(a) * 1.5, 0, x.tgt.z + Math.sin(a) * 1.3) : V(x.self.x + (x.tgt.x - x.self.x) * (0.3 + i * 0.3), 0, x.self.z);
      x.ghost(at, i * 0.075, 0.5);
      x.fx.slash({ at: near(x.tgt, 0.15), radius: 1.3, tilt: a, yaw: rnd(0.6), color: x.c, color2: x.c2, arc: 2.8, delay: 0.05 + i * 0.075, life: 0.32 });
      x.fx.after(0.09 + i * 0.075, () => { sparks(x, x.tgt, 14); x.punch(0.3); });
    }
    if (x.ult) x.fx.after(0.68, () => { x.fx.slash({ at: x.tgt, radius: 3, tilt: 0.2, color: x.c, color2: 0xffffff, arc: 4.4, life: 0.5 }); impact(x, 1.7); });
    return { impact: 0.1, tail: x.ult ? 1.1 : 0.4 };
  },
  BALLISTA: (x) => {
    if (x.ult) { x.fx.circle('ice', V(x.src.x, 0, x.src.z), 2, x.c, x.c2, 1); x.fx.particles.emit({ at: x.src, n: 90, color: x.c, color2: 0xffffff, area: [4, 3, 3], speed: [0.1, 0.5], attract: x.src, life: [0.25, 0.42] }); }
    const wind = x.ult ? 0.42 : 0.05;
    const to = x.tgt.clone().add(V(x.dir * 7, 0, 0));
    x.fx.after(wind, () => {
      x.fx.volley({ n: 1, from: () => x.src, to: () => to, geo: projectileGeometry('bolt'), c: 0xffffff, c2: x.c, flight: 0.26, stagger: 0, scale: x.ult ? 1.7 : 0.8, spin: 20, trail: true });
      x.fx.beam(x.src, to, x.ult ? 0.26 : 0.14, x.c, 0xffffff, x.ult ? 0.9 : 0.45); impact(x, x.ult ? 2.2 : 1.1); x.fx.shock(feet(x.tgt), x.ult ? 5 : 2, x.c, 0xffffff);
      if (x.ult) x.fx.particles.emit({ at: x.tgt, n: 110, color: 0xffffff, color2: x.c, shape: 'shard', speed: [3, 12], dir: V(x.dir * 1.6, 0.3, 0), gravity: 5, life: [0.5, 1.2], size: [0.07, 0.2] });
    });
    return { impact: wind + 0.05, tail: x.ult ? 1.1 : 0.5 };
  },
  // ── 6. 光環、藤鏈、巨鐘 ──
  HALO: (x) => {
    x.fx.halo(x.ult ? x.tgt : x.src, x.ult ? 1.7 : 0.6, x.c, x.c2, x.ult ? 1.6 : 0.65);
    if (!x.ult) { x.fx.after(0.16, () => { x.fx.beam(x.src, x.tgt, 0.09, x.c, x.c2, 0.35); impact(x, 0.8); }); return { impact: 0.2, tail: 0.45 }; }
    // 永劫靜滯儀：時輪停轉，陰林紫與曦光金交替爆閃
    x.fx.circle('orbit', feet(x.tgt), 3.2, 0xb060ff, 0xffd27a, 1.8);
    for (let i = 0; i < 4; i++) x.fx.after(0.2 + i * 0.22, () => { const g = i % 2 ? 0xffd27a : 0xb060ff; x.fx.flare(x.tgt, 3.4, g); x.fx.flashLight(x.tgt, g, 30, 0.25); x.fx.shock(feet(x.tgt), 2.4 + i * 0.7, g, 0xffffff); x.punch(0.45); });
    return { impact: 0.86, tail: 0.95 };
  },
  SUNFALL: (x) => {
    x.fx.pillar(feet(x.tgt), x.ult ? 1.5 : 0.5, 9, 0xffb040, 0xfff2c0, x.ult ? 1.5 : 0.7);
    x.fx.after(0.12, () => { impact(x, x.ult ? 2 : 0.9); x.fx.shock(feet(x.tgt), x.ult ? 4.6 : 1.8, 0xffc860, 0xffffff); });
    if (x.ult) { x.fx.ground('circle', x.tgt, 3.4, 0xffb040, 0xfff2c0, 1.7, { y: 4.4, spin: 0.7 }); x.fx.circle('sun', feet(x.tgt), 3, 0xffb040, 0xffe6a0, 1.7); x.fx.particles.emit({ at: V(x.tgt.x, 3, x.tgt.z), n: 120, color: 0xffc040, color2: 0xffffff, area: [2.6, 5, 2.6], speed: [0.4, 1.6], dir: V(0, -2, 0), life: [0.6, 1.4], delay: 0.5, size: [0.05, 0.13] }); }
    return { impact: 0.14, tail: x.ult ? 1.35 : 0.5 };
  },
  VINES: (x) => {
    x.fx.vines(feet(x.tgt), x.ult ? 9 : 4, 0x7a3cc8, 0xd68cff, x.ult ? 2 : 1.05);
    if (x.ult) x.fx.circle('rune', feet(x.tgt), 2.7, 0xa050ff, 0xff8ad0, 1.9);
    const t = x.ult ? 0.5 : 0.24;
    x.fx.after(t, () => impact(x, x.ult ? 1.5 : 0.8));
    return { impact: t, tail: x.ult ? 1.35 : 0.6 };
  },
  SOUL_CHAIN: (x) => {
    x.fx.chains(x.src, x.tgt, x.ult ? 7 : 2, 0x4aa8ff, x.c, x.ult ? 1.7 : 0.8);
    const t = x.ult ? 0.42 : 0.2;
    x.fx.after(t, () => { impact(x, x.ult ? 1.5 : 0.8); for (let i = 0; i < (x.ult ? 5 : 1); i++) x.fx.after(i * 0.14, () => x.fx.particles.emit({ at: x.tgt, n: 22, color: 0x4aa8ff, color2: 0xc0e8ff, area: [0.7, 1.5, 0.7], speed: [0.1, 0.8], attract: x.self, life: [0.5, 0.85], size: [0.07, 0.17] })); });
    return { impact: t, tail: x.ult ? 1.2 : 0.55 };
  },
  BELL: (x) => {
    if (x.ult) { x.fx.bell(x.tgt, x.c, x.c2, 2, () => { impact(x, 1.2); x.fx.shock(feet(x.tgt), 5, x.c, x.c2); }); return { impact: 0.62, tail: 1.3 }; }
    for (let i = 0; i < 3; i++) x.fx.billboard('ring', x.src, 1.6 + i * 1.7, x.c, x.c2, 0.5, { delay: i * 0.07 });
    x.fx.after(0.16, () => impact(x, 0.9));
    return { impact: 0.16, tail: 0.5 };
  },
  NET: (x) => {
    x.fx.net(x.tgt, x.c, x.c2, x.ult ? 1.9 : 1);
    x.fx.after(0.24, () => impact(x, 0.8));
    if (x.ult) { x.fx.circle('hunt', feet(x.tgt), 3, x.c, x.c2, 1.9); x.fx.volley({ n: 18, from: (i) => { const a = (i / 18) * Math.PI * 2; return V(x.tgt.x + Math.cos(a) * 4, 2.4, x.tgt.z + Math.sin(a) * 3); }, to: () => near(x.tgt, 0.3), geo: projectileGeometry('arrow'), c: x.c, c2: x.c2, flight: 0.2, stagger: 0.03, hang: 0.4, trail: true, scale: 1.3, onHit: (at, i) => { if (i % 3 === 0) impact(x, 0.7, at); } }); return { impact: 0.6, tail: 1.05 }; }
    return { impact: 0.26, tail: 0.55 };
  },
  // ── 共用輔助 ──
  FROST: (x) => {
    const off = x.tgt;
    x.fx.spikes(feet(off), x.ult ? 22 : 9, 0.95, x.c, 0xdcebff, 1.15, 1);
    x.fx.particles.emit({ at: off, n: 34, color: 0xffffff, color2: x.c, shape: 'shard', speed: [1, 4.5], dir: V(0, 1, 0), gravity: 3, life: [0.5, 1.1], size: [0.05, 0.14] });
    x.fx.ground('circle', feet(off), 1.6, x.c, 0xffffff, 1); impact(x, 0.8);
    return { impact: 0.08, tail: 0.5 };
  },
  HEAL: (x) => {
    x.fx.pillar(feet(x.self), 0.7, 3.4, x.c, 0xffe9c0, 1); x.fx.ground('circle', feet(x.self), 1.4, x.c, 0xffe9c0, 1.1);
    x.fx.particles.emit({ at: x.self, n: 40, color: x.c, color2: 0xffe9c0, shape: 'petal', area: [1.4, 1.6, 1.4], speed: [0.4, 1.5], dir: V(0, 2, 0), swirl: 2, gravity: -0.6, life: [0.7, 1.3], size: [0.07, 0.14] });
    return { impact: 0.15, tail: 0.5 };
  },
  BUFF: (x) => {
    x.fx.shock(feet(x.self), 1.9, x.c, x.c2); x.fx.pillar(feet(x.self), 0.55, 2.8, x.c, x.c2, 0.7); x.fx.flashLight(x.self, x.c, 20, 0.5);
    x.fx.particles.emit({ at: feet(x.self), n: 46, color: x.c, color2: x.c2, area: [1.2, 0.2, 1.2], speed: [2, 5], dir: V(0, 3, 0), spread: 0.4, swirl: 3.5, life: [0.5, 0.95], size: [0.05, 0.12] });
    return { impact: 0.12, tail: 0.45 };
  },
};
/** 以施法者自身為中心的特效 */
export const TARGETS_SELF: ReadonlySet<VfxPresetId> = new Set(['HEX_SHIELD', 'HEAL', 'BUFF']);
