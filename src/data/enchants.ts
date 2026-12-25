import { draw, foe, orb, sh, type EffectOp } from './effects';
import type { CardFaction, CardType } from './cards/types';

export const ENCHANT_IDS = ['EMBER', 'WARD', 'SWIFT', 'JADE_ECHO', 'RESONATE'] as const;
export type EnchantId = (typeof ENCHANT_IDS)[number];
export interface EnchantDef {
  id: EnchantId; nameZh: string; glyph: string; costDelta: number;
  types: CardType[];
  ops: (f: CardFaction) => EffectOp[];
}
export const ENCHANTS: Record<EnchantId, EnchantDef> = {
  EMBER: { id: 'EMBER', nameZh: '燼印', glyph: '燼', costDelta: 0, types: ['ATTACK'], ops: () => [foe('burn', 2)] },
  WARD: { id: 'WARD', nameZh: '玉護', glyph: '護', costDelta: 0, types: ['ATTACK', 'SKILL', 'TRAP', 'COUNTER', 'POWER'], ops: () => [sh(3)] },
  SWIFT: { id: 'SWIFT', nameZh: '輕靈', glyph: '輕', costDelta: -1, types: ['ATTACK', 'SKILL', 'TRAP', 'COUNTER', 'POWER'], ops: () => [] },
  JADE_ECHO: { id: 'JADE_ECHO', nameZh: '玉響', glyph: '響', costDelta: 0, types: ['ATTACK', 'SKILL'], ops: () => [draw(1)] },
  RESONATE: { id: 'RESONATE', nameZh: '共振', glyph: '振', costDelta: 0, types: ['ATTACK', 'SKILL'], ops: (f) => (f === 'NEUTRAL' ? [sh(2)] : [orb(f, 1)]) },
};
