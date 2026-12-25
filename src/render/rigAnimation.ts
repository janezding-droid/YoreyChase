/** 程序化骨架的姿勢關鍵影格。旋轉單位為弧度；手臂／腿 x 為負＝向前抬。 */
import type { MotionStyle } from '../data/roster/types';
import type { ClipName } from './modelTypes';

export const BONES = ['hips', 'spine', 'chest', 'head', 'armR', 'foreR', 'handR', 'armL', 'foreL', 'handL', 'legR', 'shinR', 'footR', 'legL', 'shinL', 'footL', 'cape1', 'cape2', 'cape3'] as const;
export type BoneName = (typeof BONES)[number];
export type V3 = readonly [number, number, number];
/** pos：整體位移（z 為前方） */
export type Pose = Partial<Record<BoneName, V3>> & { pos?: V3 };
export interface Key { t: number; pose: Pose; ease?: 'in' | 'out' | 'io' | 'lin' }
export interface Clip { dur: number; keys: Key[]; loop: boolean; hit: number }

const twoHand: Pose = { hips: [0.05, 0.35, 0], chest: [0.08, -0.15, 0], armR: [-0.55, 0, -0.18], foreR: [-1.05, 0, 0], handR: [0.25, 0, 0.5], armL: [-0.85, 0.45, 0.1], foreL: [-1.0, 0.35, 0], legR: [0.25, 0, -0.12], shinR: [0.3, 0, 0], legL: [-0.42, 0, 0.12], shinL: [0.45, 0, 0], pos: [0, -0.05, 0] };
const BASE: Record<MotionStyle, Pose> = {
  SWING: { hips: [0.02, 0.3, 0], chest: [0.05, -0.15, 0], armR: [-0.4, 0, -0.35], foreR: [-1.0, 0, 0], handR: [0.45, 0, -0.1], armL: [0.1, 0, 0.45], foreL: [-0.7, 0, 0], legR: [0.25, 0, -0.14], shinR: [0.25, 0, 0], legL: [-0.35, 0, 0.12], shinL: [0.35, 0, 0], pos: [0, -0.04, 0] },
  HEAVY: twoHand,
  THRUST: { ...twoHand, armR: [0.1, 0, -0.35], foreR: [-1.25, 0, 0], handR: [1.15, 0, 0], armL: [-0.95, 0.35, 0.05], foreL: [-0.55, 0.2, 0] },
  THROW: { hips: [0.05, 0.3, 0], chest: [0.1, -0.1, 0], armR: [-0.7, 0, -0.35], foreR: [-1.3, 0, 0], handR: [0.4, 0, 0], armL: [-0.5, 0, 0.35], foreL: [-1.1, 0, 0], handL: [0.4, 0, 0], legR: [0.2, 0, -0.12], shinR: [0.3, 0, 0], legL: [-0.4, 0, 0.12], shinL: [0.45, 0, 0], pos: [0, -0.06, 0] },
  CAST: { hips: [0, 0.15, 0], chest: [0, 0, 0], armR: [-0.35, 0, -0.3], foreR: [-1.15, 0, 0], handR: [0.1, 0, 0], armL: [-0.75, 0.2, 0.25], foreL: [-1.1, 0, 0], legR: [0.08, 0, -0.08], legL: [-0.15, 0, 0.08], shinL: [0.15, 0, 0] },
  DUAL: { hips: [0.12, 0.35, 0], chest: [0.2, -0.2, 0], head: [-0.15, 0, 0], armR: [0.35, 0, -0.55], foreR: [-0.9, 0, 0], handR: [0.8, 0, 0], armL: [-0.75, 0, 0.35], foreL: [-1.35, 0, 0], handL: [0.7, 0, 0], legR: [0.45, 0, -0.15], shinR: [0.45, 0, 0], legL: [-0.65, 0, 0.15], shinL: [0.75, 0, 0], pos: [0, -0.14, 0] },
  SHOOT: { hips: [0, 0.9, 0], chest: [0, 0.2, 0], head: [0, -1.0, 0], armR: [-0.7, 0, -0.2], foreR: [-1.3, 0, 0], armL: [-1.1, -0.9, 0.2], foreL: [-0.35, 0, 0], legR: [0.2, 0, -0.18], shinR: [0.2, 0, 0], legL: [-0.2, 0, 0.18], shinL: [0.2, 0, 0], pos: [0, -0.03, 0] },
  FIST: { hips: [0.08, 0.4, 0], chest: [0.12, -0.2, 0], armR: [-0.55, 0, -0.25], foreR: [-1.9, 0, 0], armL: [-1.0, 0, 0.2], foreL: [-1.35, 0, 0], legR: [0.4, 0, -0.18], shinR: [0.45, 0, 0], legL: [-0.6, 0, 0.18], shinL: [0.7, 0, 0], pos: [0, -0.12, 0] },
};

type AtkSpec = { wind: Pose; hit: Pose; follow: Pose; dur: number; hitAt: number };
const lunge = (z: number, y = -0.12): Pose => ({ pos: [0, y, z], legR: [0.75, 0, -0.1], shinR: [0.25, 0, 0], legL: [-0.95, 0, 0.1], shinL: [0.85, 0, 0] });
const ATTACK: Record<MotionStyle, AtkSpec> = {
  SWING: { dur: 0.72, hitAt: 0.42,
    wind: { hips: [0, -0.5, 0], chest: [-0.12, -0.75, 0], armR: [-2.5, 0, -0.7], foreR: [-1.0, 0, 0], handR: [-0.3, 0, 0], armL: [-0.7, 0, 0.5], pos: [0, 0, -0.15] },
    hit: { ...lunge(0.75), hips: [0.15, 0.5, 0], chest: [0.35, 0.65, 0], armR: [-1.15, 0.4, 0.35], foreR: [-0.12, 0, 0], handR: [0.75, 0, 0], armL: [0.7, 0, 0.6] },
    follow: { ...lunge(0.85), hips: [0.2, 0.7, 0], chest: [0.4, 0.9, 0], armR: [-0.3, 0.6, 0.7], foreR: [-0.3, 0, 0], handR: [1.0, 0, 0], armL: [0.8, 0, 0.7] } },
  HEAVY: { dur: 0.95, hitAt: 0.5,
    wind: { hips: [-0.1, -0.35, 0], chest: [-0.35, -0.55, 0], armR: [-2.75, 0, -0.2], foreR: [-0.8, 0, 0], handR: [-0.5, 0, 0], armL: [-2.6, 0.4, 0.1], foreL: [-0.9, 0.3, 0], pos: [0, 0.12, -0.2] },
    hit: { ...lunge(0.75, -0.24), hips: [0.35, 0.3, 0], chest: [0.65, 0.35, 0], armR: [-1.0, 0, 0.05], foreR: [-0.15, 0, 0], handR: [0.95, 0, 0], armL: [-1.05, 0.35, 0], foreL: [-0.3, 0.2, 0] },
    follow: { ...lunge(0.75, -0.26), hips: [0.38, 0.35, 0], chest: [0.72, 0.4, 0], armR: [-0.8, 0, 0.05], foreR: [-0.15, 0, 0], handR: [1.0, 0, 0], armL: [-0.9, 0.35, 0], foreL: [-0.3, 0.2, 0] } },
  THRUST: { dur: 0.68, hitAt: 0.4,
    wind: { hips: [0, -0.6, 0], chest: [0, -0.5, 0], armR: [0.85, 0, -0.3], foreR: [-1.7, 0, 0], handR: [0.9, 0, 0], armL: [-1.2, 0.2, 0], foreL: [-0.4, 0, 0], pos: [0, -0.1, -0.3] },
    hit: { ...lunge(1.05, -0.2), hips: [0.2, 0.45, 0], chest: [0.3, 0.45, 0], armR: [-1.25, 0, 0], foreR: [-0.1, 0, 0], handR: [1.4, 0, 0], armL: [-0.9, 0.5, 0], foreL: [-0.6, 0, 0] },
    follow: { ...lunge(1.1, -0.2), hips: [0.2, 0.5, 0], chest: [0.32, 0.5, 0], armR: [-1.2, 0, 0], foreR: [-0.15, 0, 0], handR: [1.35, 0, 0], armL: [-0.8, 0.5, 0] } },
  THROW: { dur: 0.7, hitAt: 0.42,
    wind: { hips: [0, -0.55, 0], chest: [-0.2, -0.6, 0], armR: [-2.4, 0, -0.75], foreR: [-1.5, 0, 0], armL: [-1.4, 0, 0.2], foreL: [-0.3, 0, 0] },
    hit: { hips: [0.15, 0.5, 0], chest: [0.35, 0.55, 0], armR: [-1.45, 0, 0.2], foreR: [-0.1, 0, 0], handR: [0.6, 0, 0], armL: [0.4, 0, 0.6], pos: [0, -0.1, 0.3], legL: [-0.7, 0, 0.1], shinL: [0.6, 0, 0], legR: [0.5, 0, -0.1] },
    follow: { hips: [0.2, 0.6, 0], chest: [0.45, 0.7, 0], armR: [-0.8, 0, 0.45], foreR: [-0.2, 0, 0], armL: [0.5, 0, 0.7], pos: [0, -0.1, 0.32], legL: [-0.7, 0, 0.1], shinL: [0.6, 0, 0], legR: [0.5, 0, -0.1] } },
  CAST: { dur: 0.85, hitAt: 0.48,
    wind: { hips: [0, -0.2, 0], chest: [-0.2, -0.2, 0], head: [-0.15, 0, 0], armR: [-2.6, 0, -0.45], foreR: [-0.5, 0, 0], armL: [-1.9, 0, 0.7], foreL: [-0.8, 0, 0], pos: [0, 0.08, 0] },
    hit: { hips: [0.1, 0.25, 0], chest: [0.28, 0.2, 0], armR: [-1.55, 0, 0.1], foreR: [-0.15, 0, 0], armL: [-1.5, 0, -0.1], foreL: [-0.15, 0, 0], pos: [0, -0.04, 0.2], legL: [-0.45, 0, 0.1], shinL: [0.4, 0, 0], legR: [0.35, 0, -0.1] },
    follow: { hips: [0.1, 0.25, 0], chest: [0.24, 0.2, 0], armR: [-1.5, 0, 0.05], foreR: [-0.2, 0, 0], armL: [-1.45, 0, -0.05], foreL: [-0.2, 0, 0], pos: [0, -0.04, 0.2], legL: [-0.45, 0, 0.1], shinL: [0.4, 0, 0] } },
  DUAL: { dur: 0.6, hitAt: 0.38,
    wind: { hips: [0, -0.4, 0], chest: [-0.1, -0.5, 0], armR: [-1.9, 0, -1.0], foreR: [-1.0, 0, 0], armL: [-1.9, 0, 1.0], foreL: [-1.0, 0, 0], pos: [0, 0.02, -0.15] },
    hit: { ...lunge(1.0, -0.2), hips: [0.25, 0.3, 0], chest: [0.45, 0.4, 0], armR: [-1.1, 0.6, 0.5], foreR: [-0.2, 0, 0], handR: [0.7, 0, 0], armL: [-1.1, -0.6, -0.5], foreL: [-0.2, 0, 0], handL: [0.7, 0, 0] },
    follow: { ...lunge(1.1, -0.2), hips: [0.3, 0.4, 0], chest: [0.5, 0.5, 0], armR: [0.4, 0, -0.9], foreR: [-0.2, 0, 0], armL: [0.4, 0, 0.9], foreL: [-0.2, 0, 0] } },
  SHOOT: { dur: 0.85, hitAt: 0.52,
    wind: { hips: [0, 1.2, 0], chest: [0, 0.2, 0], head: [0, -1.3, 0], armL: [-1.55, -1.25, 0.1], foreL: [0, 0, 0], armR: [-1.5, 0.6, -0.4], foreR: [-2.1, 0, 0] },
    hit: { hips: [0, 1.25, 0], chest: [0, 0.2, 0], head: [0, -1.35, 0], armL: [-1.55, -1.3, 0.1], foreL: [0, 0, 0], armR: [-1.3, 1.0, -0.9], foreR: [-1.7, 0, 0], pos: [0, 0, -0.08] },
    follow: { hips: [0, 1.2, 0], chest: [0, 0.2, 0], head: [0, -1.3, 0], armL: [-1.5, -1.2, 0.1], foreL: [-0.1, 0, 0], armR: [-0.9, 0.9, -1.0], foreR: [-1.0, 0, 0], pos: [0, 0, -0.1] } },
  FIST: { dur: 0.5, hitAt: 0.38,
    wind: { hips: [0, -0.5, 0], chest: [0, -0.6, 0], armR: [0.7, 0, -0.3], foreR: [-2.1, 0, 0], armL: [-1.4, 0, 0], foreL: [-0.4, 0, 0], pos: [0, -0.12, -0.1] },
    hit: { ...lunge(1.05, -0.2), hips: [0.1, 0.6, 0], chest: [0.2, 0.7, 0], armR: [-1.55, 0, 0.15], foreR: [0, 0, 0], armL: [0.5, 0, 0.3], foreL: [-1.9, 0, 0] },
    follow: { ...lunge(1.05, -0.2), hips: [0.1, 0.6, 0], chest: [0.2, 0.7, 0], armR: [-1.5, 0, 0.15], foreR: [-0.1, 0, 0], armL: [0.5, 0, 0.3], foreL: [-1.9, 0, 0] } },
};

function idle(m: MotionStyle): Clip {
  const b = BASE[m];
  const up: Pose = { ...b, chest: add(b.chest, [-0.05, 0, 0]), head: add(b.head, [0.03, 0.04, 0]), armR: add(b.armR, [-0.05, 0, -0.03]), armL: add(b.armL, [-0.05, 0, 0.03]), pos: add(b.pos, [0, 0.025, 0]) };
  return { dur: 2.4, loop: true, hit: 0, keys: [{ t: 0, pose: b }, { t: 0.5, pose: up, ease: 'io' }, { t: 1, pose: b, ease: 'io' }] };
}
function add(a: V3 | undefined, d: V3): V3 { return [(a?.[0] ?? 0) + d[0], (a?.[1] ?? 0) + d[1], (a?.[2] ?? 0) + d[2]]; }

const cache = new Map<string, Clip>();
export function getClip(m: MotionStyle, name: ClipName): Clip {
  const key = m + name;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = make(m, name);
  cache.set(key, c);
  return c;
}
function make(m: MotionStyle, name: ClipName): Clip {
  const b = BASE[m];
  const a = ATTACK[m];
  switch (name) {
    case 'Idle': return idle(m);
    case 'Attack': return { dur: a.dur, loop: false, hit: a.hitAt, keys: [{ t: 0, pose: b }, { t: a.hitAt - 0.12, pose: a.wind, ease: 'out' }, { t: a.hitAt, pose: a.hit, ease: 'in' }, { t: Math.min(0.75, a.hitAt + 0.2), pose: a.follow, ease: 'out' }, { t: 1, pose: b, ease: 'io' }] };
    case 'Cast': { const c = ATTACK.CAST; const f: Pose = { ...b, ...c.hit }; return { dur: 0.75, loop: false, hit: 0.45, keys: [{ t: 0, pose: b }, { t: 0.28, pose: { ...b, ...c.wind }, ease: 'out' }, { t: 0.45, pose: f, ease: 'in' }, { t: 0.7, pose: f }, { t: 1, pose: b, ease: 'io' }] }; }
    case 'Ult': return { dur: 1.9, loop: false, hit: 0.62, keys: [
      { t: 0, pose: b },
      { t: 0.16, pose: { ...b, hips: [0.3, 0, 0], chest: [0.45, 0, 0], head: [0.3, 0, 0], legR: [-0.5, 0, -0.15], shinR: [1.1, 0, 0], legL: [-0.75, 0, 0.15], shinL: [1.25, 0, 0], armR: [0.4, 0, -0.5], armL: [0.4, 0, 0.5], pos: [0, -0.32, 0] }, ease: 'out' },
      { t: 0.36, pose: { ...a.wind, pos: [0, 0.38, -0.1], chest: [-0.4, a.wind.chest?.[1] ?? 0, 0], head: [-0.25, a.wind.head?.[1] ?? 0, 0] }, ease: 'out' },
      { t: 0.55, pose: { ...a.wind, pos: [0, 0.45, -0.1], chest: [-0.45, a.wind.chest?.[1] ?? 0, 0] }, ease: 'io' },
      { t: 0.62, pose: a.hit, ease: 'in' }, { t: 0.84, pose: a.follow, ease: 'out' }, { t: 1, pose: b, ease: 'io' }] };
    case 'Hit': return { dur: 0.42, loop: false, hit: 0.2, keys: [{ t: 0, pose: b }, { t: 0.2, pose: { ...b, hips: [-0.25, 0.1, 0], chest: [-0.45, 0.25, 0.1], head: [-0.4, 0, 0.15], armR: [-0.7, 0, -0.9], armL: [-0.7, 0, 0.9], pos: [0, -0.06, -0.38] }, ease: 'out' }, { t: 1, pose: b, ease: 'io' }] };
    case 'Block': return { dur: 0.6, loop: false, hit: 0.2, keys: [{ t: 0, pose: b }, { t: 0.2, pose: { ...b, hips: [0.15, 0, 0], chest: [0.25, 0, 0], armR: [-1.4, 0.7, 0.3], foreR: [-1.3, 0, 0], armL: [-1.4, -0.7, -0.3], foreL: [-1.3, 0, 0], pos: [0, -0.16, -0.1], legL: [-0.6, 0, 0.12], shinL: [0.8, 0, 0], legR: [0.2, 0, -0.12], shinR: [0.5, 0, 0] }, ease: 'out' }, { t: 0.65, pose: { ...b, hips: [0.15, 0, 0], chest: [0.25, 0, 0], armR: [-1.4, 0.7, 0.3], foreR: [-1.3, 0, 0], armL: [-1.4, -0.7, -0.3], foreL: [-1.3, 0, 0], pos: [0, -0.16, -0.1], legL: [-0.6, 0, 0.12], shinL: [0.8, 0, 0], legR: [0.2, 0, -0.12], shinR: [0.5, 0, 0] } }, { t: 1, pose: b, ease: 'io' }] };
    case 'KO': return { dur: 1.3, loop: false, hit: 0.5, keys: [{ t: 0, pose: b }, { t: 0.2, pose: { ...b, chest: [-0.5, 0.2, 0], head: [-0.6, 0, 0.2], armR: [-1.0, 0, -1.1], armL: [-1.0, 0, 1.1], pos: [0, 0.05, -0.3] }, ease: 'out' }, { t: 0.55, pose: { hips: [0.1, 0, 0], chest: [0.5, 0, 0], head: [0.5, 0, 0], legR: [-0.2, 0, -0.1], shinR: [1.9, 0, 0], legL: [-0.35, 0, 0.1], shinL: [2.0, 0, 0], armR: [0.1, 0, -0.3], armL: [0.1, 0, 0.3], pos: [0, -0.5, -0.4] }, ease: 'in' }, { t: 1, pose: { hips: [1.35, 0.2, 0.1], chest: [0.15, 0.1, 0], head: [0.2, 0.5, 0], legR: [0.1, 0, -0.15], shinR: [0.25, 0, 0], legL: [0.0, 0, 0.2], shinL: [0.4, 0, 0], armR: [-2.4, 0, -0.5], armL: [-0.5, 0, 0.8], pos: [0, -0.8, -0.1] }, ease: 'in' }] };
    case 'Run': {
      const s = (k: 1 | -1): Pose => ({ hips: [0.22, 0.18 * k, 0], chest: [0.18, -0.3 * k, 0], head: [-0.25, 0.1 * k, 0], legR: [-1.0 * k + 0.05, 0, 0], shinR: [k > 0 ? 0.7 : 1.35, 0, 0], legL: [1.0 * k - 0.05, 0, 0], shinL: [k > 0 ? 1.35 : 0.7, 0, 0], armR: [0.85 * k, 0, -0.25], foreR: [-1.3, 0, 0], armL: [-0.85 * k, 0, 0.25], foreL: [-1.3, 0, 0], pos: [0, -0.05, 0] });
      const mid: Pose = { hips: [0.2, 0, 0], chest: [0.18, 0, 0], head: [-0.25, 0, 0], legR: [0, 0, 0], shinR: [0.6, 0, 0], legL: [0, 0, 0], shinL: [0.6, 0, 0], armR: [0, 0, -0.25], foreR: [-1.3, 0, 0], armL: [0, 0, 0.25], foreL: [-1.3, 0, 0], pos: [0, 0.06, 0] };
      return { dur: 0.62, loop: true, hit: 0, keys: [{ t: 0, pose: s(1) }, { t: 0.25, pose: mid }, { t: 0.5, pose: s(-1) }, { t: 0.75, pose: mid }, { t: 1, pose: s(1) }] };
    }
  }
}
const EASE = { lin: (x: number) => x, in: (x: number) => x * x * x, out: (x: number) => 1 - (1 - x) ** 3, io: (x: number) => x * x * (3 - 2 * x) };

/** 取樣到 out（每骨 3 個值 + pos），避免逐幀配置 */
export function samplePose(c: Clip, k: number, out: Float32Array): void {
  let i = 0;
  while (i < c.keys.length - 2 && c.keys[i + 1]!.t < k) i++;
  const a = c.keys[i]!;
  const b = c.keys[i + 1] ?? a;
  const u = b.t > a.t ? Math.min(1, Math.max(0, (k - a.t) / (b.t - a.t))) : 1;
  const e = EASE[b.ease ?? 'lin'](u);
  for (let j = 0; j < BONES.length; j++) {
    const p = a.pose[BONES[j]!];
    const q = b.pose[BONES[j]!];
    for (let n = 0; n < 3; n++) { const x = p?.[n] ?? 0; out[j * 3 + n] = x + ((q?.[n] ?? 0) - x) * e; }
  }
  const o = BONES.length * 3;
  for (let n = 0; n < 3; n++) { const x = a.pose.pos?.[n] ?? 0; out[o + n] = x + ((b.pose.pos?.[n] ?? 0) - x) * e; }
}
export const POSE_SIZE = BONES.length * 3 + 3;
