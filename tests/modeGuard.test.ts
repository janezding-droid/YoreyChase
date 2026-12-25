import { describe, expect, it } from 'vitest';
import { combatantFromPlayer, createTournament, stepTournament } from '../src/core/stateMachines/tournamentFsm';
import type { GameMode } from '../src/core/types';
import { assertCompetitiveClean, sanitizeTalents } from '../src/rules/modeGuard';

const MAXED = { VITALITY: 3, POCKET: 3, HEADSTART: 2, APPRENTICE: 2 };
const setup = (mode: GameMode, talents = MAXED) => {
  const t = createTournament(mode, 3, [{ id: 'me', name: '我', talents }]);
  stepTournament(t, { t: 'START' });
  stepTournament(t, { t: 'DRAFT_STARTER', p: 'me', charId: 'yourui' });
  return t;
};
describe('modeGuard', () => {
  it('SOLO 生效', () => {
    const t = setup('SOLO_PRACTICE');
    const p = t.players[0]!;
    expect(p.gold).toBe(120);
    expect(p.deck.filter((c) => c.up)).toHaveLength(2);
    t.round = 1;
    expect(combatantFromPlayer(t, p)).toMatchObject({ maxHp: 84, startShield: 8 });
  });
  it.each(['PVP_4P', 'PVP_8P'] as GameMode[])('%s 強制歸零', (m) => {
    const t = setup(m);
    const p = t.players[0]!;
    expect(Object.values(p.talents)).toEqual([0, 0, 0, 0]);
    expect(p.gold).toBe(60);
    t.round = 1;
    // 即使執行期狀態被竄改，組裝戰鬥時仍會再次歸零
    p.talents = { ...MAXED };
    expect(combatantFromPlayer(t, p)).toMatchObject({ maxHp: 72, startShield: 0 });
    expect(() => assertCompetitiveClean(m, t.players)).toThrow('modeGuard');
  });
  it('超額與惡意數值會被夾回範圍', () => {
    expect(sanitizeTalents('SOLO_PRACTICE', { VITALITY: 999, POCKET: -5, HEADSTART: Number.NaN })).toEqual({ VITALITY: 3, POCKET: 0, HEADSTART: 0, APPRENTICE: 0 });
  });
});
