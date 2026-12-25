/** 卡面用的純函式：配色、簡化數值標籤、依特效類型的向量圖樣 */
import { getCard } from '../data/cards';
import type { CardFaction, VfxPresetId } from '../data/cards/types';
import type { EffectOp } from '../data/effects';
import type { EnchantId } from '../data/enchants';
import { FACTIONS, NEUTRAL_COLORS } from '../data/factions';
import { effectiveOps, STATUS_ZH } from '../rules/cardRules';

export const colorsOf = (f: CardFaction): { primary: string; secondary: string; deep: string } => (f === 'NEUTRAL' ? NEUTRAL_COLORS : FACTIONS[f]);
export const cssVars = (f: CardFaction): Record<string, string> => { const c = colorsOf(f); return { '--c0': c.deep, '--c1': c.primary, '--c2': c.secondary, '--fc': c.primary }; };
export const TYPE_ZH = { ATTACK: '攻擊', SKILL: '技能', POWER: '持續', TRAP: '蓋牌', COUNTER: '反制' } as const;
export const RARITY_ZH = { BASIC: '基礎', COMMON: '普通', RARE: '稀有', EPIC: '史詩', SIGNATURE: '簽名' } as const;

export interface Badge { label: string; value: string }
/** 直屏極簡角標：最多三個 */
export function badges(c: { cardId: string; up: boolean; ench?: EnchantId }): Badge[] {
  const out: Badge[] = [];
  const one = (o: EffectOp): Badge | null => {
    switch (o.op) {
      case 'damage': return { label: '傷', value: `${o.n}${o.scale ? '+' : ''}${(o.hits ?? 1) > 1 ? `×${o.hits}` : ''}` };
      case 'shield': return { label: '盾', value: `${o.n}${o.scale ? '+' : ''}` };
      case 'heal': return { label: '療', value: String(o.n) };
      case 'status': return { label: STATUS_ZH[o.s].glyph, value: String(o.n) };
      case 'draw': return { label: '抽', value: String(o.n) };
      case 'energy': return { label: '能', value: `+${o.n}` };
      case 'counter': return { label: '反制', value: '' };
      case 'dampen': return { label: '減傷', value: `${o.pct}%` };
      case 'detonate': return { label: '引爆', value: '' };
      case 'recover': return { label: '回收', value: String(o.n) };
      case 'reduceCost': return { label: '減費', value: String(o.n) };
      case 'breakShield': return { label: '破盾', value: '' };
      case 'fatigue': return { label: '疲勞', value: `+${o.n}` };
      case 'stance': return { label: '轉姿', value: '' };
      case 'stealEnergy': return { label: '奪能', value: String(o.n) };
      case 'cleanse': return { label: '淨化', value: '' };
      default: return null;
    }
  };
  for (const o of effectiveOps(c)) { const b = one(o); if (b && !out.some((x) => x.label === b.label)) out.push(b); if (out.length >= 3) break; }
  return out;
}

const cache = new Map<VfxPresetId, string>();
/** 100×80 視窗的向量背景，回傳 path d */
export function artPath(v: VfxPresetId): string {
  const hit = cache.get(v);
  if (hit) return hit;
  const P: string[] = [];
  const poly = (pts: [number, number][]): void => { P.push(`M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`); };
  const circle = (x: number, y: number, r: number, w: number): void => { P.push(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0ZM${x - r + w} ${y}a${r - w} ${r - w} 0 1 1 ${2 * (r - w)} 0a${r - w} ${r - w} 0 1 1 ${-2 * (r - w)} 0Z`); };
  const burst = (n: number, a: number, b: number): void => { for (let i = 0; i < n; i++) { const t = (i / n) * 6.283, d = 0.05; poly([[50 + Math.cos(t - d) * a, 40 + Math.sin(t - d) * a], [50 + Math.cos(t) * b, 40 + Math.sin(t) * b], [50 + Math.cos(t + d) * a, 40 + Math.sin(t + d) * a]]); } };
  switch (v) {
    case 'SLASH': case 'CROSS_SLASH': case 'AFTERIMAGE': case 'FIST': for (let i = 0; i < (v === 'SLASH' ? 2 : 5); i++) poly([[-5, 70 - i * 17], [105, -4 + i * 15], [105, 3 + i * 15]]); break;
    case 'HEX_SHIELD': case 'NET': for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) { const cx = x * 20 + (y % 2) * 10, cy = y * 18; const h: [number, number][] = [0, 1, 2, 3, 4, 5].map((i) => [cx + 9 * Math.cos(i * 1.047 + 0.52), cy + 9 * Math.sin(i * 1.047 + 0.52)]); if ((x + y) % 2) poly(h); } break;
    case 'BAGUA': case 'TALISMAN': case 'BELL': case 'HALO': case 'BLACKHOLE': case 'INK': circle(50, 40, 38, 3); circle(50, 40, 30, 6); circle(50, 40, 60, 2); break;
    case 'WAVE': case 'FLAME': case 'VINES': case 'SOUL_CHAIN': for (let i = 0; i < 4; i++) P.push(`M-5 ${24 + i * 18}Q20 ${i * 18 - 6} 45 ${22 + i * 18}T105 ${16 + i * 18}V${23 + i * 18}Q75 ${40 + i * 18} 45 ${29 + i * 18}T-5 ${31 + i * 18}Z`); break;
    case 'QUAKE': case 'SPIKES': case 'LAVA_RING': case 'FROST': case 'ROCK_THROW': for (let i = 0; i < 9; i++) poly([[i * 13 - 8, 84], [i * 13 + (i % 2 ? 5 : -3), 18 + ((i * 7) % 5) * 9], [i * 13 + 6, 84]]); break;
    case 'BEAM': case 'FEATHERS': case 'SPEAR_RAIN': case 'BALLISTA': case 'CHARGE': case 'WOLF': for (let i = 0; i < 7; i++) poly([[-4, 6 + i * 12], [78 + ((i * 13) % 30), 9 + i * 12 - i], [-4, 11 + i * 12]]); break;
    default: burst(18, 22, 74);
  }
  const d = P.join('');
  cache.set(v, d);
  return d;
}
export const artOf = (cardId: string): string => artPath(getCard(cardId).vfxPresetId);
