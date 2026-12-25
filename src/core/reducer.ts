/** 單一入口的確定性 reducer：同一份 state + action，在 Node 與瀏覽器得到相同 state 與事件。 */
import { clone } from './serializer';
import { stepTournament, checkTournamentAction } from './stateMachines/tournamentFsm';
import type { TournamentAction, TournamentEvent, TournamentState } from './types';

export interface ReduceResult { state: TournamentState; events: TournamentEvent[] }

export function reduce(state: TournamentState, action: TournamentAction): ReduceResult {
  const draft = clone(state);
  const events = stepTournament(draft, action);
  return { state: draft, events };
}
export { checkTournamentAction };
