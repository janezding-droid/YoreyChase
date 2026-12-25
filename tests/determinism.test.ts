import { describe, expect, it } from 'vitest';
import { nextFloat } from '../src/core/rng';
import { reduce } from '../src/core/reducer';
import { canonical, restoreSnapshot, stateHash, takeSnapshot } from '../src/core/serializer';
import { createTournament } from '../src/core/stateMachines/tournamentFsm';
import type { GameMode, TournamentAction, TournamentState } from '../src/core/types';
import { nextBotMove } from '../src/rules/ai/botDriver';

function run(mode: GameMode, seed: number): { final: TournamentState; log: TournamentAction[]; hashes: string[] } {
  let t = createTournament(mode, seed, []);
  const log: TournamentAction[] = [];
  const hashes: string[] = [];
  const apply = (a: TournamentAction): void => { log.push(a); t = reduce(t, a).state; if (log.length % 50 === 0) hashes.push(stateHash(t)); };
  apply({ t: 'START' });
  while (t.phase !== 'MATCH_FINISHED') apply(nextBotMove(t)?.action ?? { t: 'READY', p: t.players[0]!.id });
  return { final: t, log, hashes };
}

describe('確定性', () => {
  it('Mulberry32 對照值固定', () => {
    const h = { rng: 42 };
    expect([nextFloat(h), nextFloat(h), nextFloat(h)].map((x) => x.toFixed(10))).toEqual(['0.6011037519', '0.4482905590', '0.8524657935']);
  });
  it.each(['SOLO_PRACTICE', 'PVP_4P', 'PVP_8P'] as GameMode[])('%s：同種子產出相同 stateHash 序列', (m) => {
    const a = run(m, 1234);
    const b = run(m, 1234);
    expect(a.hashes).toEqual(b.hashes);
    expect(stateHash(a.final)).toBe(stateHash(b.final));
    expect(stateHash(run(m, 1235).final)).not.toBe(stateHash(a.final));
  });
  it('重播動作日誌得到相同終局', () => {
    const a = run('PVP_4P', 77);
    let t = createTournament('PVP_4P', 77, []);
    for (const x of a.log) t = reduce(t, x).state;
    expect(stateHash(t)).toBe(stateHash(a.final));
  });
  it('reduce 不會改動輸入狀態', () => {
    const t = createTournament('PVP_4P', 5, []);
    const h = stateHash(t);
    reduce(t, { t: 'START' });
    expect(stateHash(t)).toBe(h);
  });
  it('快照往返一致；RTDB 丟棄空容器後雜湊不變；竄改會被抓到', () => {
    const { final } = run('PVP_4P', 8);
    const s = takeSnapshot(final, 9);
    expect(stateHash(restoreSnapshot(s))).toBe(s.hash);
    expect(canonical({ a: [], b: {}, c: 1 })).toBe(canonical({ c: 1 }));
    expect(() => restoreSnapshot({ ...s, json: s.json.replace(/"gold":\d+/, '"gold":9999') })).toThrow('雜湊');
  });
});
