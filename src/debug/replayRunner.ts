/** 以種子＋動作日誌重播並驗證終局雜湊 */
import { reduce } from '../core/reducer';
import { stateHash, type ReplayLog } from '../core/serializer';
import { createTournament } from '../core/stateMachines/tournamentFsm';
import type { TournamentState } from '../core/types';
import type { TalentLevels } from '../data/metaTalents';

export interface ReplayResult { ok: boolean; hash: string; expected: string; steps: number; ms: number; state: TournamentState | null; error?: string }
export function runReplay(log: ReplayLog, talents?: Partial<TalentLevels>): ReplayResult {
  const t0 = performance.now();
  try {
    let s = createTournament(log.setup.mode, log.setup.seed, log.setup.players.map((p) => ({ ...p, talents: p.isBot ? undefined : talents })));
    for (const a of log.actions) s = reduce(s, a).state;
    const hash = stateHash(s);
    return { ok: hash === log.finalHash, hash, expected: log.finalHash, steps: log.actions.length, ms: performance.now() - t0, state: s };
  } catch (e) { return { ok: false, hash: '', expected: log.finalHash, steps: 0, ms: performance.now() - t0, state: null, error: (e as Error).message }; }
}
