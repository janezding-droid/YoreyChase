/** Mulberry32 seeded PRNG。狀態是一個 uint32，存在遊戲狀態內，確保跨端重播一致。 */
export interface RngHolder { rng: number }

export function nextFloat(h: RngHolder): number {
  h.rng = (h.rng + 0x6d2b79f5) >>> 0;
  let t = h.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const nextInt = (h: RngHolder, n: number): number => Math.floor(nextFloat(h) * n);
export const pick = <T>(h: RngHolder, a: readonly T[]): T => a[nextInt(h, a.length)]!;

export function shuffle<T>(h: RngHolder, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = nextInt(h, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export const sample = <T>(h: RngHolder, a: readonly T[], n: number): T[] => shuffle(h, [...a]).slice(0, n);

/** 由字串／數字衍生子種子（FNV-1a） */
export function deriveSeed(...parts: (string | number)[]): number {
  let x = 0x811c9dc5;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193);
  return x >>> 0;
}

/** 物件介面版本，給工具與測試使用 */
export class SeededRng implements RngHolder {
  constructor(public rng: number) { this.rng = rng >>> 0; }
  float(): number { return nextFloat(this); }
  int(n: number): number { return nextInt(this, n); }
  pick<T>(a: readonly T[]): T { return pick(this, a); }
}
