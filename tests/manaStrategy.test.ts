import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/data/balance';
import { stepCombat } from '../src/core/stateMachines/combatFsm';
import { effectiveCost } from '../src/rules/cardRules';
import { getManaStrategy } from '../src/rules/manaStrategy';
import { rig } from './helpers';

describe('共鳴球策略', () => {
  const mana = getManaStrategy('RESONANCE_ORB');
  it('打派系牌產球，跨回合保留，有上限', () => {
    const s = rig(['van_strike', 'van_strike'], []);
    s.players[0].orbs.VANGUARD = 5;
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.players[0].orbs.VANGUARD).toBe(6);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_1' });
    expect(s.players[0].orbs.VANGUARD).toBe(BALANCE.orbCap);
    stepCombat(s, { t: 'END_TURN', p: 0 });
    expect(s.players[0].orbs.VANGUARD).toBe(BALANCE.orbCap);
  });
  it('大招支付共鳴球，不足時不可打', () => {
    const s = rig(['sig_yourui_4', 'sig_yourui_4'], []);
    stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_0' });
    expect(s.players[0].orbs.VANGUARD).toBe(3);
    s.players[0].orbs.VANGUARD = 2;
    expect(() => stepCombat(s, { t: 'PLAY_CARD', p: 0, uid: 'h0_1' })).toThrow('共鳴球不足');
  });
  it('每回合轉色次數有限', () => {
    const s = rig([], []);
    s.players[0].orbs.GALE = 0;
    s.players[0].convertsLeft = 1;
    stepCombat(s, { t: 'CONVERT_ORB', p: 0, from: 'VANGUARD', to: 'GALE' });
    expect(s.players[0].orbs).toMatchObject({ VANGUARD: 5, GALE: 1 });
    expect(() => stepCombat(s, { t: 'CONVERT_ORB', p: 0, from: 'VANGUARD', to: 'GALE' })).toThrow('無法轉色');
  });
  it('雙生・矛墨同書：共鳴球需求 -1', () => {
    expect(effectiveCost({ cardId: 'sig_xinfu_4', up: false }, { bonds: ['TWIN_SPEAR_INK'] }).orbs).toBe(2);
  });
  it('介面可抽換：TEAM_QUOTA 每回合配給、BURN_CONVERT 燃血轉色', () => {
    const c = rig([], []).players[0];
    c.orbs.VANGUARD = 0;
    getManaStrategy('TEAM_QUOTA').onTurnStart(c);
    expect(c.orbs.VANGUARD).toBe(1);
    c.orbs.AEON = 0;
    const hp = c.hp;
    getManaStrategy('BURN_CONVERT').convert(c, 'VANGUARD', 'AEON');
    expect([c.hp, c.orbs.VANGUARD, c.orbs.AEON]).toEqual([hp - 2, 0, 1]);
  });
  it('不能透支', () => {
    const c = rig([], [], { energy: [0, 0] }).players[0];
    expect(() => mana.pay(c, { energy: 1, orbs: 0, faction: 'NEUTRAL' })).toThrow('資源不足');
  });
});
