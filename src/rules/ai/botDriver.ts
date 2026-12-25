/** 找出下一個應由 AI 執行的賽制動作；房主、無頭模擬、重播共用同一份邏輯。 */
import { alivePlayers, isAiControlled, seatIsAi } from '../../core/stateMachines/tournamentFsm';
import type { CombatState, Seat, TournamentAction, TournamentState } from '../../core/types';
import { chooseCombatAction } from './botCombatPolicy';
import { botPickStarter, botStreetAction } from './botDraftPolicy';

export const actingSeat = (c: CombatState): Seat | null =>
  c.phase === 'COUNTER_WINDOW' ? c.window!.responder : c.phase === 'PLAYER_MAIN' ? c.active : null;

export interface BotMove { action: TournamentAction; /** 有真人在看這場戰鬥，需要節奏延遲 */ watched: boolean; combatId?: string }

export function nextBotMove(t: TournamentState, skipCombats?: ReadonlySet<string>): BotMove | null {
  if (t.phase === 'DRAFT_STARTER') {
    const p = t.players.find((x) => !x.charId && isAiControlled(x));
    return p ? { action: { t: 'DRAFT_STARTER', p: p.id, charId: botPickStarter(t, p) }, watched: false } : null;
  }
  if (t.phase === 'STREET_SCROLL') {
    const p = alivePlayers(t).find((x) => isAiControlled(x) && !x.street.combatId && x.street.idx < x.street.stops.length);
    if (p) return { action: botStreetAction(t, p), watched: false };
  }
  if (t.phase === 'STREET_SCROLL' || t.phase === 'COMBAT') {
    for (const pr of t.pairings) {
      const c = t.combats[pr.combatId];
      if (!c || skipCombats?.has(pr.combatId)) continue;
      const seat = actingSeat(c);
      if (seat === null || !seatIsAi(t, pr.combatId, seat)) continue;
      const otherSeat: Seat = seat === 0 ? 1 : 0;
      return { action: { t: 'COMBAT', combatId: pr.combatId, a: chooseCombatAction(c, seat) }, watched: !seatIsAi(t, pr.combatId, otherSeat), combatId: pr.combatId };
    }
  }
  return null;
}
