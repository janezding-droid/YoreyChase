import { createCombat, type CombatantSetup } from '../src/core/stateMachines/combatFsm';
import type { CardInstance, CombatState, Seat } from '../src/core/types';

export const fighter = (charId = 'yourui', x: Partial<CombatantSetup> = {}): CombatantSetup => ({
  name: charId, charId, deputies: [], bonds: [], relics: [], maxHp: 80, orbCap: 6, handSize: 5, startShield: 0,
  deck: Array.from({ length: 12 }, (_, i) => ({ uid: `${charId}${i}`, cardId: 'n_brick', up: false })), ...x,
});
/** 建立一場可精準控制手牌的戰鬥，seat 0 先攻 */
export function rig(a: string[], b: string[], x: { traps?: string[]; energy?: [number, number]; chars?: [string, string] } = {}): CombatState {
  const [ca, cb] = x.chars ?? ['yourui', 'xinkai'];
  const { state: s } = createCombat({ id: 't', seed: 1, first: 0, players: [fighter(ca), fighter(cb)] });
  const inst = (seat: Seat, ids: string[], tag = 'h'): CardInstance[] => ids.map((cardId, i) => ({ uid: `${tag}${seat}_${i}`, cardId, up: false, costMod: 0 }));
  s.players[0].hand = inst(0, a);
  s.players[1].hand = inst(1, b);
  s.players[1].traps = inst(1, x.traps ?? [], 'tr');
  s.players[0].energy = x.energy?.[0] ?? 9;
  s.players[1].energy = x.energy?.[1] ?? 9;
  for (const p of s.players) { p.shield = 0; p.status = {}; for (const f of Object.keys(p.orbs) as (keyof typeof p.orbs)[]) p.orbs[f] = 6; }
  return s;
}
