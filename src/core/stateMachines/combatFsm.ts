/** 戰鬥狀態機：COMBAT_INIT → TURN_START → PLAYER_MAIN ↔ PUSH_STACK ↔ COUNTER_WINDOW ↔ RESOLVE_TOP → TURN_END → COMBAT_END */
import { BALANCE } from '../../data/balance';
import { getCard } from '../../data/cards';
import { advanceStack, isCounterable, legalCounters, pushItem, resolveAll } from '../../rules/counterStack';
import { effectiveCost } from '../../rules/cardRules';
import { addStatus, drawCards, fireHook, healHp, isOver, lockCards, loseHp, stat, type Cx } from '../../rules/effects';
import { fatigueDamageFor, fatigueStage } from '../../rules/fatigueRules';
import { emptyOrbs, getManaStrategy } from '../../rules/manaStrategy';
import { shuffle } from '../rng';
import { other, type CardInstance, type CombatAction, type CombatEvent, type CombatPhase, type CombatState, type Combatant, type ManaStrategyId, type Seat } from '../types';

export const COMBAT_TRANSITIONS: Record<CombatPhase, CombatPhase[]> = {
  COMBAT_INIT: ['TURN_START'],
  TURN_START: ['PLAYER_MAIN', 'COMBAT_END'],
  PLAYER_MAIN: ['PUSH_STACK', 'TURN_END'],
  PUSH_STACK: ['COUNTER_WINDOW', 'RESOLVE_TOP'],
  COUNTER_WINDOW: ['PUSH_STACK', 'RESOLVE_TOP'],
  RESOLVE_TOP: ['PLAYER_MAIN', 'COMBAT_END'],
  TURN_END: ['TURN_START', 'COMBAT_END'],
  COMBAT_END: [],
};
function go(s: CombatState, to: CombatPhase): void {
  if (!COMBAT_TRANSITIONS[s.phase].includes(to)) throw new Error(`非法戰鬥轉移 ${s.phase} → ${to}`);
  s.phase = to;
}

export interface CombatantSetup {
  name: string; charId: string; deputies: string[]; bonds: Combatant['bonds']; relics: string[];
  maxHp: number; orbCap: number; handSize: number; startShield: number;
  deck: Omit<CardInstance, 'costMod'>[];
}
export interface CombatSetup { id: string; seed: number; first: Seat; mana?: ManaStrategyId; players: [CombatantSetup, CombatantSetup] }

function makeCombatant(p: CombatantSetup): Combatant {
  return {
    name: p.name, charId: p.charId, deputies: [...p.deputies], bonds: [...p.bonds], relics: [...p.relics],
    hp: p.maxHp, maxHp: p.maxHp, shield: p.startShield, energy: 0, maxEnergy: BALANCE.baseEnergy,
    orbs: emptyOrbs(), orbCap: p.orbCap, handSize: p.handSize, status: {},
    stance: p.charId === 'yuhuai' || p.deputies.includes('yuhuai') ? 'SHADE' : 'NONE',
    draw: p.deck.map((c) => ({ ...c, costMod: 0 })), hand: [], discard: [], exhaust: [], traps: [],
    locked: [], combo: 0, convertsLeft: 0, autoPass: false, hookCount: {}, hookFired: {},
  };
}

export function createCombat(o: CombatSetup): { state: CombatState; events: CombatEvent[] } {
  const s: CombatState = {
    id: o.id, rng: o.seed >>> 0, mana: o.mana ?? 'RESONANCE_ORB', phase: 'COMBAT_INIT', turn: 1, active: o.first, first: o.first,
    fatigueOffset: 0, players: [makeCombatant(o.players[0]), makeCombatant(o.players[1])], stack: [], window: null, nextId: 1, winner: null, maxDepthSeen: 0,
  };
  const cx: Cx = { s, ev: [{ e: 'COMBAT_START', first: o.first }] };
  for (const p of [0, 1] as Seat[]) {
    const c = s.players[p];
    shuffle(s, c.draw);
    if (c.shield > 0) cx.ev.push({ e: 'SHIELD', p, n: c.shield, shield: c.shield });
    for (const b of c.bonds) {
      cx.ev.push({ e: 'BOND', p, bond: b });
      if (b === 'TWIN_CLIFF') addStatus(cx, p, 'thorns', 4);
    }
    fireHook(cx, p, 'COMBAT_START');
  }
  const second = other(o.first);
  s.players[second].shield += BALANCE.secondPlayerShield;
  cx.ev.push({ e: 'SHIELD', p: second, n: BALANCE.secondPlayerShield, shield: s.players[second].shield });
  drawCards(cx, second, BALANCE.secondPlayerCards);
  startTurn(cx, true);
  return { state: s, events: cx.ev };
}

function finishIfOver(cx: Cx): boolean {
  const { s } = cx;
  if (!isOver(s)) return false;
  // 同歸於盡時由非行動方獲勝（行動方是主動引發的一方）
  s.winner = s.players[s.active].hp <= 0 ? other(s.active) : s.active;
  s.stack = [];
  s.window = null;
  s.phase = 'COMBAT_END';
  cx.ev.push({ e: 'COMBAT_END', winner: s.winner });
  return true;
}

function startTurn(cx: Cx, opening = false): void {
  const { s } = cx;
  go(s, 'TURN_START');
  const p = s.active;
  const c = s.players[p];
  cx.ev.push({ e: 'TURN_START', p, turn: s.turn });
  // 開場第一回合保留先攻方的戰鬥開始護盾
  if (!opening && c.shield > 0) { c.shield = 0; cx.ev.push({ e: 'SHIELD', p, n: 0, shield: 0 }); }

  const burn = stat(c, 'burn');
  if (burn) { loseHp(cx, p, burn, 'burn', false); setTick(c, 'burn', Math.floor((burn * 2) / 3)); }
  const poison = stat(c, 'poison');
  if (poison) { loseHp(cx, p, poison, 'poison', true); setTick(c, 'poison', poison - 1); }
  const heat = stat(c, 'heat');
  if (heat > 1) loseHp(cx, p, Math.min(Math.floor(heat / 2), c.hp - 1), 'heat', true);
  const stage = fatigueStage(s);
  if (stage > 0) {
    cx.ev.push({ e: 'FATIGUE', stage });
    loseHp(cx, p, fatigueDamageFor(c, stage), 'fatigue', true);
  }
  if (finishIfOver(cx)) return;
  const regen = stat(c, 'regen');
  if (regen) { healHp(cx, p, regen); setTick(c, 'regen', regen - 1); }
  setTick(c, 'thorns', Math.floor(stat(c, 'thorns') / 2));
  setTick(c, 'vuln', stat(c, 'vuln') - 1);

  c.combo = 0;
  c.autoPass = false;
  getManaStrategy(s.mana).onTurnStart(c);
  if (stat(c, 'chill')) { c.energy = Math.max(0, c.energy - 1); setTick(c, 'chill', stat(c, 'chill') - 1); }
  if (opening) c.energy = Math.min(c.energy, BALANCE.firstPlayerOpeningEnergy);
  drawCards(cx, p, c.handSize);
  const lock = stat(c, 'lock');
  if (lock) { lockCards(cx, p, lock); setTick(c, 'lock', 0); }
  fireHook(cx, p, 'TURN_START');
  if (finishIfOver(cx)) return;
  go(s, 'PLAYER_MAIN');
}
function setTick(c: Combatant, k: keyof Combatant['status'], n: number): void {
  if (n <= 0) delete c.status[k]; else c.status[k] = n;
}

function endTurn(cx: Cx): void {
  const { s } = cx;
  go(s, 'TURN_END');
  const c = s.players[s.active];
  fireHook(cx, s.active, 'TURN_END');
  if (finishIfOver(cx)) return;
  setTick(c, 'weak', stat(c, 'weak') - 1);
  c.locked = [];
  // 瞬發反制牌可保留到對手回合，其餘棄置
  const keep: CardInstance[] = [];
  for (const h of c.hand) {
    if (getCard(h.cardId).type === 'COUNTER' && keep.length < BALANCE.retainedCounters) keep.push(h);
    else { h.costMod = Math.min(0, h.costMod); c.discard.push(h); }
  }
  c.hand = keep;
  if (s.active !== s.first) s.turn += 1;
  if (s.turn > BALANCE.hardTurnCap) {
    const [a, b] = s.players;
    s.players[a.hp * b.maxHp >= b.hp * a.maxHp ? 1 : 0].hp = 0;
    finishIfOver(cx);
    return;
  }
  s.active = other(s.active);
  startTurn(cx);
}

/** 堆疊推進後的收尾 */
function settle(cx: Cx, waiting: boolean): void {
  const { s } = cx;
  if (waiting) { go(s, 'COUNTER_WINDOW'); return; }
  go(s, 'RESOLVE_TOP');
  if (finishIfOver(cx)) return;
  go(s, 'PLAYER_MAIN');
}

export type Legality = { ok: true } | { ok: false; reason: string };
const no = (reason: string): Legality => ({ ok: false, reason });

export function checkCombatAction(s: CombatState, a: CombatAction): Legality {
  if (s.phase === 'COMBAT_END') return no('戰鬥已結束');
  const c = s.players[a.p];
  if (a.t === 'SET_AUTOPASS') return { ok: true };
  if (a.t === 'PASS_COUNTER' || a.t === 'PLAY_COUNTER') {
    if (s.phase !== 'COUNTER_WINDOW' || s.window?.responder !== a.p) return no('目前沒有你的反制窗');
    if (a.t === 'PLAY_COUNTER' && !legalCounters(s, a.p).some((h) => h.uid === a.uid)) return no('這張牌現在不能反制');
    return { ok: true };
  }
  if (s.phase !== 'PLAYER_MAIN') return no('目前無法行動');
  if (s.active !== a.p) return no('不是你的回合');
  if (a.t === 'END_TURN') return { ok: true };
  const mana = getManaStrategy(s.mana);
  if (a.t === 'CONVERT_ORB') return mana.canConvert(c, a.from, a.to) ? { ok: true } : no('無法轉色');
  const h = c.hand.find((x) => x.uid === a.uid);
  if (!h) return no('手牌中沒有這張牌');
  if (c.combo >= BALANCE.maxCardsPerTurn) return no('本回合出牌已達上限');
  const d = getCard(h.cardId);
  if (d.type === 'COUNTER') return no('瞬發反制牌只能在對手出牌時使用');
  if (c.locked.includes(h.uid)) return no('這張牌被封鎖了');
  if (d.type === 'TRAP' && c.traps.length >= BALANCE.maxTraps) return no('蓋牌區已滿');
  const cost = effectiveCost(h, c);
  if (!mana.canPay(c, cost)) return no(c.energy < cost.energy ? '能量不足' : '共鳴球不足');
  return { ok: true };
}

/** 直接修改傳入的草稿 */
export function stepCombat(s: CombatState, a: CombatAction): CombatEvent[] {
  const legal = checkCombatAction(s, a);
  if (!legal.ok) throw new Error(legal.reason);
  const cx: Cx = { s, ev: [] };
  const c = s.players[a.p];
  switch (a.t) {
    case 'SET_AUTOPASS':
      c.autoPass = a.on;
      if (a.on && s.phase === 'COUNTER_WINDOW' && s.window?.responder === a.p) { s.window = null; resolveAll(cx); settle(cx, false); }
      break;
    case 'END_TURN': endTurn(cx); break;
    case 'CONVERT_ORB':
      getManaStrategy(s.mana).convert(c, a.from, a.to);
      cx.ev.push({ e: 'ORB', p: a.p, f: a.to, total: c.orbs[a.to] });
      break;
    case 'PASS_COUNTER': s.window = null; resolveAll(cx); settle(cx, false); break;
    case 'PLAY_COUNTER': {
      const targetId = s.window!.targetId;
      const h = takeAndPay(cx, a.p, a.uid);
      s.window = null;
      go(s, 'PUSH_STACK');
      pushItem(cx, a.p, h, 'COUNTER', targetId);
      settle(cx, advanceStack(cx));
      break;
    }
    case 'PLAY_CARD': {
      const h = takeAndPay(cx, a.p, a.uid);
      c.combo += 1;
      if (getCard(h.cardId).type === 'TRAP') {
        h.costMod = 0;
        c.traps.push(h);
        cx.ev.push({ e: 'TRAP_SET', p: a.p, count: c.traps.length });
        fireHook(cx, a.p, 'ON_CARD');
        if (isOver(s)) { go(s, 'PUSH_STACK'); settle(cx, false); }
        break;
      }
      go(s, 'PUSH_STACK');
      pushItem(cx, a.p, h, 'CARD');
      settle(cx, advanceStack(cx));
      break;
    }
  }
  return cx.ev;
}

function takeAndPay(cx: Cx, p: Seat, uid: string): CardInstance {
  const c = cx.s.players[p];
  const i = c.hand.findIndex((x) => x.uid === uid);
  const h = c.hand[i]!;
  const d = getCard(h.cardId);
  const mana = getManaStrategy(cx.s.mana);
  mana.pay(c, effectiveCost(h, c));
  c.hand.splice(i, 1);
  const f = mana.onCardPaid(c, d);
  if (f) cx.ev.push({ e: 'ORB', p, f, total: c.orbs[f] });
  return h;
}

export { isCounterable, legalCounters };
