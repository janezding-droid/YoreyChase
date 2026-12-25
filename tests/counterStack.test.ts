import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/data/balance';
import { stepCombat } from '../src/core/stateMachines/combatFsm';
import { counterWindowFor, pushItem } from '../src/rules/counterStack';
import { rig } from './helpers';

describe('反制堆疊', () => {
  it('對手無合法瞬發牌時零等待直接結算', () => {
    const s = rig(['n_brick'], ['n_wall']);
    const ev = stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.phase).toBe('PLAYER_MAIN');
    expect(ev.some((e) => e.e === 'COUNTER_WINDOW')).toBe(false);
    expect(s.players[1].hp).toBe(71);
  });
  it('有合法高稀有瞬發牌才開窗，時長落在 3～5 秒', () => {
    const s = rig(['n_brick'], ['aeg_7']);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.phase).toBe('COUNTER_WINDOW');
    expect(s.window!.responder).toBe(1);
    expect(s.window!.durationMs).toBeGreaterThanOrEqual(3000);
    expect(s.window!.durationMs).toBeLessThanOrEqual(5000);
  });
  it.each([['能量不足', (s: ReturnType<typeof rig>) => { s.players[1].energy = 0; }], ['自動跳過', (s: ReturnType<typeof rig>) => { s.players[1].autoPass = true; }]])('%s 時不開窗', (_n, f) => {
    const s = rig(['n_brick'], ['aeg_7']);
    f(s);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.phase).toBe('PLAYER_MAIN');
  });
  it('基礎牌不可反制', () => {
    const s = rig(['van_strike'], ['aeg_7']);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.phase).toBe('PLAYER_MAIN');
  });
  it('反制成功：目標牌無效並進棄牌堆', () => {
    const s = rig(['n_brick'], ['aeg_7']);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    const ev = stepCombat(s, { t: 'PLAY_COUNTER', p: 1, uid: 'h1_0' });
    expect(ev.some((e) => e.e === 'NEGATED')).toBe(true);
    expect(s.players[1].hp).toBe(80);
    expect(s.stack).toHaveLength(0);
    expect(s.players[0].discard.map((c) => c.uid)).toContain('h0_0');
  });
  it('LIFO：反制再被反制，原本的牌照常生效', () => {
    const s = rig(['n_brick', 'cip_6'], ['aeg_7']);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    stepCombat(s, { t: 'PLAY_COUNTER', p: 1, uid: 'h1_0' });
    expect(s.window!.responder).toBe(0);
    const ev = stepCombat(s, { t: 'PLAY_COUNTER', p: 0, uid: 'h0_1' });
    expect(ev.filter((e) => e.e === 'RESOLVE').map((e) => (e.e === 'RESOLVE' ? e.cardId : ''))).toEqual(['cip_6', 'n_brick']);
    expect(s.players[1].hp).toBe(71);
  });
  it('蓋牌自動觸發，先於反制窗', () => {
    const s = rig(['n_brick'], ['aeg_7'], { traps: ['aeg_5'] });
    const ev = stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(ev.some((e) => e.e === 'TRAP_TRIGGERED')).toBe(true);
    expect(s.phase).toBe('PLAYER_MAIN');
    expect(s.players[1].traps).toHaveLength(0);
    expect(s.players[0].hp).toBeLessThan(80);
  });
  it('蓋牌條件不符時不觸發', () => {
    const s = rig(['n_wall'], [], { traps: ['aeg_5'] });
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.players[1].traps).toHaveLength(1);
  });
  it('蓋牌區上限 3', () => {
    const s = rig(['aeg_5', 'aeg_5', 'aeg_5', 'aeg_5'], []);
    for (let i = 0; i < 3; i++) stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: `h0_${i}` });
    expect(() => stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_3' })).toThrow('蓋牌區已滿');
  });
  it('雙方滿手反制牌時深度不超過上限，且必定結算完畢', () => {
    const many = (n: number) => Array.from({ length: n }, () => 'cip_6');
    const s = rig(['n_brick', ...many(9)], many(9), { energy: [99, 99] });
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    let guard = 0;
    while (s.phase === 'COUNTER_WINDOW' && guard++ < 50) {
      const p = s.window!.responder;
      stepCombat(s, { t: 'PLAY_COUNTER', p, uid: s.players[p].hand.find((h) => h.cardId === 'cip_6')!.uid });
    }
    expect(s.phase).toBe('PLAYER_MAIN');
    expect(s.maxDepthSeen).toBe(BALANCE.maxStackDepth);
  });
  it('達上限後不可再推入、也不開窗', () => {
    const s = rig(['n_brick'], ['aeg_7']);
    const cx = { s, ev: [] };
    for (let i = 0; i < BALANCE.maxStackDepth; i++) pushItem(cx, 0, { uid: `q${i}`, cardId: 'n_brick', up: false, costMod: 0 }, 'CARD');
    expect(counterWindowFor(s)).toBeNull();
    expect(() => pushItem(cx, 0, { uid: 'over', cardId: 'n_brick', up: false, costMod: 0 }, 'CARD')).toThrow('深度上限');
  });
  it('單回合出牌數有硬上限（防無限循環）', () => {
    const s = rig(['n_wall'], []);
    s.players[0].combo = BALANCE.maxCardsPerTurn;
    expect(() => stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' })).toThrow('上限');
  });
});
