import { describe, expect, it } from 'vitest';
import { createTournament, findPlayer, stepTournament } from '../src/core/stateMachines/tournamentFsm';
import type { TournamentState } from '../src/core/types';
import { nextBotMove } from '../src/rules/ai/botDriver';
import { fatigueDamageFor, fatigueMultiplier, fatigueStage } from '../src/rules/fatigueRules';
import { activeBonds, canRecruit } from '../src/rules/recruitRules';
import { stepCombat } from '../src/core/stateMachines/combatFsm';
import { rig } from './helpers';

const drain = (t: TournamentState): void => { let m; while ((m = nextBotMove(t))) stepTournament(t, m.action); };

describe('招募與雙生', () => {
  it('最多 2 副手、不可重複', () => {
    expect(canRecruit({ charId: 'yourui', deputies: ['yanxu'] }, 'yanxu').ok).toBe(false);
    expect(canRecruit({ charId: 'yourui', deputies: ['yanxu', 'weiting'] }, 'junqin').ok).toBe(false);
    expect(canRecruit({ charId: 'yourui', deputies: [] }, 'zhipu').ok).toBe(false);
  });
  it('主戰＋副手或兩副手都能成立羈絆', () => {
    expect(activeBonds('junqin', ['jinghua'])).toEqual(['TWIN_CLIFF']);
    expect(activeBonds('yourui', ['yinhao', 'yingxiang'])).toEqual(['TWIN_FINALE']);
    expect(activeBonds('yourui', ['yinhao'])).toEqual([]);
  });
});
describe('疲勞', () => {
  it('第 10 回合起遞增傷害、倍率 +25%，終焉羈絆減半', () => {
    const at = (turn: number) => fatigueStage({ turn, fatigueOffset: 0 });
    expect([at(9), at(10), at(12)]).toEqual([0, 1, 3]);
    expect(fatigueMultiplier(2)).toBe(1.5);
    expect(fatigueDamageFor({ bonds: [] }, 3)).toBe(6);
    expect(fatigueDamageFor({ bonds: ['TWIN_FINALE'] }, 3)).toBe(3);
  });
  it('陰嚎可提前推進', () => {
    const s = rig(['sig_yinhao_2'], []);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.fatigueOffset).toBe(1);
  });
});
describe('賽制', () => {
  it('無獎勵的街區選項不產生事件，但仍推進站點（UI 不可只依事件刷新）', () => {
    const t = createTournament('SOLO_PRACTICE', 42, [{ id: 'me', name: '我' }]);
    stepTournament(t, { t: 'START' });
    stepTournament(t, { t: 'DRAFT_STARTER', p: 'me', charId: 'yourui' });
    drain(t);
    const me = findPlayer(t, 'me');
    stepTournament(t, { t: 'STREET_CHOOSE', p: 'me', stop: 0, optionId: 'leave' });
    const i = me.street.idx;
    expect(me.street.stops[i]!.kind).toBe('RECRUIT');
    expect(stepTournament(t, { t: 'STREET_CHOOSE', p: 'me', stop: i, optionId: 'leave' })).toEqual([]);
    expect(findPlayer(t, 'me').street.idx).toBe(i + 1);
  });
  it('逾時安全預設可推進；真人一局能走完', () => {
    const t = createTournament('SOLO_PRACTICE', 11, [{ id: 'me', name: '我' }]);
    stepTournament(t, { t: 'START' });
    let guard = 0;
    while (t.phase !== 'MATCH_FINISHED' && guard++ < 200) {
      drain(t);
      if (t.phase === 'DRAFT_STARTER' || t.phase === 'STREET_SCROLL' || t.phase === 'ROUND_RESULT') stepTournament(t, { t: 'FORCE_DEFAULTS' });
      else if (t.phase === 'COMBAT') { stepTournament(t, { t: 'SET_CONTROL', p: 'me', ai: true }); drain(t); }
    }
    expect(t.phase).toBe('MATCH_FINISHED');
    expect(t.players.map((p) => p.placement).sort()).toEqual([1, 2, 3, 4]);
  });
  it('奇數存活時派鏡像，鏡像本尊不受影響', () => {
    const t = createTournament('PVP_4P', 21, []);
    stepTournament(t, { t: 'START' });
    while (t.phase === 'DRAFT_STARTER') stepTournament(t, nextBotMove(t)!.action);
    const dead = t.players[3]!;
    dead.alive = false; dead.hearts = 0; dead.placement = 4; dead.street = { stops: [], idx: 0 };
    while (t.phase === 'STREET_SCROLL') stepTournament(t, nextBotMove(t)!.action);
    const g = t.pairings.find((x) => x.ghost)!;
    expect(g).toBeTruthy();
    const hearts = findPlayer(t, g.b).hearts;
    const inOther = t.pairings.some((x) => !x.ghost && (x.a === g.b || x.b === g.b));
    drain(t);
    if (!inOther) expect(findPlayer(t, g.b).hearts).toBe(hearts);
    expect(t.phase).toBe('ROUND_RESULT');
  });
});
