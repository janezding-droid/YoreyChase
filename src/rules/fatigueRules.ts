/** 超時疲勞加速死鬥 */
import { BALANCE } from '../data/balance';
import type { CombatState, Combatant } from '../core/types';

/** 0 = 尚未進入疲勞 */
export const fatigueStage = (s: Pick<CombatState, 'turn' | 'fatigueOffset'>): number =>
  Math.max(0, s.turn + s.fatigueOffset - BALANCE.fatigueStartTurn + 1);

export const fatigueDamage = (stage: number): number => (stage <= 0 ? 0 : BALANCE.fatigueBase + BALANCE.fatigueStep * (stage - 1));
export const fatigueMultiplier = (stage: number): number => 1 + BALANCE.fatigueMultPerTurn * Math.max(0, stage);

export function fatigueDamageFor(c: Pick<Combatant, 'bonds'>, stage: number): number {
  const d = fatigueDamage(stage);
  return c.bonds.includes('TWIN_FINALE') ? Math.floor(d / 2) : d;
}
