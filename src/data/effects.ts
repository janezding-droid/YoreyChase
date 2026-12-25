/** 卡牌／被動／遺物共用的資料化效果描述。這裡只有型別與純建構子，解譯在 src/rules/effects.ts */
import type { FactionId } from './factions';

export type StatusId =
  | 'burn' | 'poison' | 'weak' | 'vuln' | 'mark' | 'power' | 'guard' | 'thorns' | 'evade'
  | 'heat' | 'charge' | 'chill' | 'regen' | 'echo' | 'lock' | 'dawn';

export type StanceId = 'NONE' | 'SHADE' | 'DAWN';

export type ScaleBy =
  | 'selfShield' | 'enemyBurn' | 'enemyPoison' | 'enemyMark' | 'combo' | 'heat' | 'handSize'
  | 'discardCount' | 'exhaustCount' | 'fatigue' | 'missingHp' | 'trapCount';

export type Cond =
  | { k: 'combo'; n: number }
  | { k: 'enemyHas'; s: StatusId; n?: number }
  | { k: 'selfHas'; s: StatusId; n?: number }
  | { k: 'stance'; v: StanceId }
  | { k: 'enemyShield' }
  | { k: 'enemyNoShield' }
  | { k: 'selfShield' }
  | { k: 'enemyHpBelow'; pct: number }
  | { k: 'resonance' };

interface Base { when?: Cond }
export type EffectOp =
  | (Base & { op: 'damage'; n: number; hits?: number; pierce?: boolean; scale?: { by: ScaleBy; k: number }; lifesteal?: number })
  | (Base & { op: 'shield'; n: number; scale?: { by: ScaleBy; k: number } })
  | (Base & { op: 'heal'; n: number; overflow?: number })
  | (Base & { op: 'status'; to: 'self' | 'enemy'; s: StatusId; n: number })
  | (Base & { op: 'multiplyStatus'; to: 'self' | 'enemy'; s: StatusId; k: number })
  | (Base & { op: 'detonate'; s: StatusId; k: number })
  | (Base & { op: 'draw'; n: number })
  | (Base & { op: 'discard'; n: number })
  | (Base & { op: 'energy'; n: number })
  | (Base & { op: 'orb'; f: FactionId; n: number })
  | (Base & { op: 'convertOrbs'; f: FactionId })
  | (Base & { op: 'selfDamage'; n: number })
  | (Base & { op: 'breakShield'; pct: number })
  | (Base & { op: 'recover'; n: number })
  | (Base & { op: 'reduceCost'; n: number })
  | (Base & { op: 'cleanse' })
  | (Base & { op: 'stance' })
  | (Base & { op: 'fatigue'; n: number })
  | (Base & { op: 'counter' })
  | (Base & { op: 'dampen'; pct: number })
  | (Base & { op: 'stealEnergy'; n: number });

type X = Partial<{ hits: number; pierce: boolean; scale: { by: ScaleBy; k: number }; lifesteal: number; when: Cond }>;
export const dmg = (n: number, hits = 1, x: X = {}): EffectOp => ({ op: 'damage', n, hits, ...x });
export const sh = (n: number, x: { scale?: { by: ScaleBy; k: number }; when?: Cond } = {}): EffectOp => ({ op: 'shield', n, ...x });
export const heal = (n: number, overflow = 0, when?: Cond): EffectOp => ({ op: 'heal', n, overflow, when });
export const foe = (s: StatusId, n: number, when?: Cond): EffectOp => ({ op: 'status', to: 'enemy', s, n, when });
export const me = (s: StatusId, n: number, when?: Cond): EffectOp => ({ op: 'status', to: 'self', s, n, when });
export const draw = (n: number, when?: Cond): EffectOp => ({ op: 'draw', n, when });
export const en = (n: number, when?: Cond): EffectOp => ({ op: 'energy', n, when });
export const orb = (f: FactionId, n: number): EffectOp => ({ op: 'orb', f, n });
export const hurt = (n: number): EffectOp => ({ op: 'selfDamage', n });
export const counter: EffectOp = { op: 'counter' };
