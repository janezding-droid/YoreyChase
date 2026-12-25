/** 效果解譯器：把資料化 EffectOp 套用到戰鬥狀態，並輸出演出事件。純函式風格（直接改傳入的草稿）。 */
import { BALANCE } from '../data/balance';
import { FACTION_IDS, FACTIONS } from '../data/factions';
import type { Cond, EffectOp, ScaleBy, StatusId } from '../data/effects';
import { getCard } from '../data/cards';
import { getCharacter } from '../data/roster';
import type { HookId, PassiveDef } from '../data/roster/types';
import { getRelic } from '../data/relics';
import { nextInt, shuffle } from '../core/rng';
import { other, type CombatEvent, type CombatState, type Combatant, type DamageKind, type Seat, type StackItem } from '../core/types';
import { effectiveCost } from './cardRules';
import { fatigueMultiplier, fatigueStage } from './fatigueRules';
import { gainOrb } from './manaStrategy';

export interface Cx { s: CombatState; ev: CombatEvent[] }
interface Source { p: Seat; item?: StackItem; isAttack: boolean; isTrap: boolean; passive?: boolean }

const NEGATIVE: StatusId[] = ['burn', 'poison', 'weak', 'vuln', 'mark', 'chill', 'lock'];
export const stat = (c: Combatant, s: StatusId): number => c.status[s] ?? 0;
const setStat = (c: Combatant, s: StatusId, n: number): void => {
  if (n <= 0) delete c.status[s]; else c.status[s] = Math.min(99, Math.floor(n));
};
export const isOver = (s: CombatState): boolean => s.players[0].hp <= 0 || s.players[1].hp <= 0;

export function addStatus(cx: Cx, p: Seat, s: StatusId, n: number): void {
  const c = cx.s.players[p];
  setStat(c, s, stat(c, s) + n);
  cx.ev.push({ e: 'STATUS', p, s, n, total: stat(c, s) });
  if (s === 'dawn' && stat(c, 'dawn') >= BALANCE.dawnThreshold) {
    setStat(c, 'dawn', 0);
    toggleStance(cx, p);
  }
}
function toggleStance(cx: Cx, p: Seat): void {
  const c = cx.s.players[p];
  c.stance = c.stance === 'DAWN' ? 'SHADE' : 'DAWN';
  cx.ev.push({ e: 'STANCE', p, v: c.stance });
}

export function loseHp(cx: Cx, to: Seat, amount: number, kind: DamageKind, pierce: boolean): number {
  const c = cx.s.players[to];
  if (amount <= 0 || c.hp <= 0) return 0;
  const blocked = pierce ? 0 : Math.min(c.shield, amount);
  c.shield -= blocked;
  const real = Math.min(c.hp, amount - blocked);
  c.hp -= real;
  cx.ev.push({ e: 'DAMAGE', to, amount: amount - blocked, blocked, kind, hp: c.hp, shield: c.shield });
  return real;
}

export function gainShield(cx: Cx, p: Seat, n: number, fromCard: boolean): void {
  const c = cx.s.players[p];
  const v = Math.floor(n) + (fromCard ? stat(c, 'guard') : 0);
  if (v <= 0) return;
  c.shield = Math.min(999, c.shield + v);
  cx.ev.push({ e: 'SHIELD', p, n: v, shield: c.shield });
}

export function healHp(cx: Cx, p: Seat, n: number): number {
  const c = cx.s.players[p];
  if (n <= 0 || c.hp <= 0) return 0;
  const v = Math.floor(stat(c, 'poison') > 0 ? n / 2 : n);
  const real = Math.min(c.maxHp - c.hp, v);
  c.hp += real;
  if (real > 0) cx.ev.push({ e: 'HEAL', p, n: real, hp: c.hp });
  return v - real;
}

export function drawCards(cx: Cx, p: Seat, n: number): void {
  const c = cx.s.players[p];
  let got = 0;
  for (let i = 0; i < n && c.hand.length < BALANCE.maxHand; i++) {
    if (!c.draw.length) {
      if (!c.discard.length) break;
      c.draw = shuffle(cx.s, c.discard);
      c.discard = [];
    }
    c.hand.push(c.draw.pop()!);
    got++;
  }
  if (got) cx.ev.push({ e: 'DRAW', p, n: got });
}

export function lockCards(cx: Cx, p: Seat, n: number): void {
  const c = cx.s.players[p];
  const order = c.hand
    .map((h, i) => ({ h, i, cost: effectiveCost(h, c).energy }))
    .sort((a, b) => b.cost - a.cost || a.i - b.i);
  c.locked = order.slice(0, n).map((x) => x.h.uid);
  if (c.locked.length) cx.ev.push({ e: 'LOCK', p, n: c.locked.length });
}

export function scaleValue(s: CombatState, p: Seat, by: ScaleBy): number {
  const a = s.players[p];
  const b = s.players[other(p)];
  switch (by) {
    case 'selfShield': return a.shield;
    case 'enemyBurn': return stat(b, 'burn');
    case 'enemyPoison': return stat(b, 'poison');
    case 'enemyMark': return stat(b, 'mark');
    case 'combo': return a.combo;
    case 'heat': return stat(a, 'heat');
    case 'handSize': return a.hand.length;
    case 'discardCount': return Math.min(15, a.discard.length);
    case 'exhaustCount': return Math.min(8, a.exhaust.length);
    case 'fatigue': return Math.min(6, fatigueStage(s));
    case 'missingHp': return a.maxHp - a.hp;
    case 'trapCount': return a.traps.length;
  }
}

export function condHolds(s: CombatState, p: Seat, c: Cond | undefined, orbFaction?: string): boolean {
  if (!c) return true;
  const a = s.players[p];
  const b = s.players[other(p)];
  switch (c.k) {
    case 'combo': return a.combo >= c.n;
    case 'enemyHas': return stat(b, c.s) >= (c.n ?? 1);
    case 'selfHas': return stat(a, c.s) >= (c.n ?? 1);
    case 'stance': return a.stance === c.v;
    case 'enemyShield': return b.shield > 0;
    case 'enemyNoShield': return b.shield <= 0;
    case 'selfShield': return a.shield > 0;
    case 'enemyHpBelow': return b.hp * 100 < b.maxHp * c.pct;
    case 'resonance': {
      const f = FACTION_IDS.find((x) => x === orbFaction);
      return !!f && a.orbs[f] >= FACTIONS[f].resonanceThreshold;
    }
  }
}

/** 單段卡牌傷害（不含閃避與標記），AI 預估也共用 */
export function hitValue(s: CombatState, p: Seat, base: number, charge: number, mult: number): number {
  const a = s.players[p];
  const b = s.players[other(p)];
  let v = base + stat(a, 'power') + stat(a, 'heat') + charge * BALANCE.chargeDamage;
  if (stat(a, 'weak') > 0) v *= BALANCE.weakMult;
  if (stat(b, 'vuln') > 0) v *= BALANCE.vulnMult;
  v *= fatigueMultiplier(fatigueStage(s)) * mult;
  return Math.max(0, Math.floor(v + 1e-6));
}

function dealCardDamage(cx: Cx, src: Source, o: Extract<EffectOp, { op: 'damage' }>, mult: number, charge: number): void {
  const { s } = cx;
  const foeSeat = other(src.p);
  const hits = o.hits ?? 1;
  const base = o.n + (o.scale ? Math.floor(scaleValue(s, src.p, o.scale.by) * o.scale.k) : 0);
  const trapMult = src.isTrap && s.players[src.p].bonds.includes('TWIN_FINALE') ? 1.5 : 1;
  for (let i = 0; i < hits && !isOver(s); i++) {
    const foe = s.players[foeSeat];
    if (stat(foe, 'evade') > 0) {
      setStat(foe, 'evade', stat(foe, 'evade') - 1);
      cx.ev.push({ e: 'EVADE', p: foeSeat });
      continue;
    }
    let v = hitValue(s, src.p, base, i === 0 ? charge : 0, mult * trapMult);
    if (stat(foe, 'mark') > 0) {
      v += BALANCE.markDamage;
      setStat(foe, 'mark', stat(foe, 'mark') - 1);
    }
    const real = loseHp(cx, foeSeat, v, 'card', o.pierce ?? false);
    if (o.lifesteal && real > 0) healHp(cx, src.p, Math.floor(real * o.lifesteal));
    const th = stat(foe, 'thorns');
    // 反傷每張牌只在首段觸發，避免多段牌自殺
    if (th > 0 && i === 0 && src.isAttack && !isOver(s)) {
      loseHp(cx, src.p, foe.bonds.includes('TWIN_CLIFF') ? Math.floor(th * 1.5) : th, 'thorns', false);
    }
  }
}

export function runOps(cx: Cx, ops: readonly EffectOp[], src: Source): void {
  const { s } = cx;
  const me = s.players[src.p];
  const foeSeat = other(src.p);
  const mult = src.item ? 1 - src.item.dampen : 1;
  const faction = src.item ? getCard(src.item.card.cardId).faction : undefined;
  const resonant = condHolds(s, src.p, { k: 'resonance' }, faction);
  let charge = 0;
  if (src.isAttack && ops.some((o) => o.op === 'damage')) {
    charge = stat(me, 'charge');
    if (charge) setStat(me, 'charge', 0);
  }
  const echo = src.isAttack && stat(me, 'echo') > 0;
  if (echo) setStat(me, 'echo', stat(me, 'echo') - 1);

  for (const o of ops) {
    if (isOver(s)) return;
    if (o.when && (o.when.k === 'resonance' ? !resonant : !condHolds(s, src.p, o.when, faction))) continue;
    const foe = s.players[foeSeat];
    switch (o.op) {
      case 'damage':
        if (src.passive) { for (let i = 0; i < (o.hits ?? 1); i++) loseHp(cx, foeSeat, o.n, 'passive', false); }
        else { dealCardDamage(cx, src, o, mult, charge); charge = 0; }
        break;
      case 'shield':
        gainShield(cx, src.p, o.n + (o.scale ? scaleValue(s, src.p, o.scale.by) * o.scale.k : 0), !src.passive);
        break;
      case 'heal': {
        const over = healHp(cx, src.p, o.n);
        if (o.overflow && over > 0) loseHp(cx, foeSeat, Math.floor(over * o.overflow), 'passive', false);
        break;
      }
      case 'status': addStatus(cx, o.to === 'self' ? src.p : foeSeat, o.s, o.n); break;
      case 'multiplyStatus': {
        const t = o.to === 'self' ? me : foe;
        const add = Math.floor(stat(t, o.s) * (o.k - 1));
        if (add > 0) addStatus(cx, o.to === 'self' ? src.p : foeSeat, o.s, add);
        break;
      }
      case 'detonate': {
        const n = stat(foe, o.s);
        if (n > 0) {
          setStat(foe, o.s, 0);
          loseHp(cx, foeSeat, Math.floor(n * o.k * mult), o.s === 'burn' ? 'burn' : 'poison', false);
        }
        break;
      }
      case 'draw': drawCards(cx, src.p, o.n); break;
      case 'discard':
        for (let i = 0; i < o.n && me.hand.length; i++) me.discard.push(...me.hand.splice(nextInt(s, me.hand.length), 1));
        break;
      case 'energy': me.energy += o.n; cx.ev.push({ e: 'ENERGY', p: src.p, n: o.n }); break;
      case 'orb': gainOrb(me, o.f, o.n); cx.ev.push({ e: 'ORB', p: src.p, f: o.f, total: me.orbs[o.f] }); break;
      case 'convertOrbs': {
        let sum = 0;
        for (const f of FACTION_IDS) if (f !== o.f) { sum += me.orbs[f]; me.orbs[f] = 0; }
        gainOrb(me, o.f, sum);
        cx.ev.push({ e: 'ORB', p: src.p, f: o.f, total: me.orbs[o.f] });
        break;
      }
      case 'selfDamage': loseHp(cx, src.p, Math.min(o.n, me.hp - 1), 'self', true); break;
      case 'breakShield': {
        const cut = Math.ceil((foe.shield * o.pct) / 100);
        if (cut > 0) { foe.shield -= cut; cx.ev.push({ e: 'SHIELD_BREAK', p: foeSeat, shield: foe.shield }); }
        break;
      }
      case 'recover':
        for (let i = 0; i < o.n && me.hand.length < BALANCE.maxHand; i++) {
          const pile = me.discard.length ? me.discard : me.exhaust.filter((c) => getCard(c.cardId).type !== 'POWER').length ? me.exhaust : null;
          if (!pile) break;
          const pool = pile.filter((c) => getCard(c.cardId).type !== 'POWER' && !getCard(c.cardId).isUlt);
          if (!pool.length) break;
          const got = pool[nextInt(s, pool.length)]!;
          pile.splice(pile.indexOf(got), 1);
          me.hand.push(got);
        }
        break;
      case 'reduceCost': {
        const pool = shuffle(s, me.hand.filter((c) => effectiveCost(c, me).energy > 0));
        for (const c of pool.slice(0, o.n)) c.costMod -= 1;
        break;
      }
      case 'cleanse': for (const k of NEGATIVE) setStat(me, k, 0); cx.ev.push({ e: 'STATUS', p: src.p, s: 'regen', n: 0, total: stat(me, 'regen') }); break;
      case 'stance': toggleStance(cx, src.p); break;
      case 'fatigue': s.fatigueOffset += o.n; cx.ev.push({ e: 'FATIGUE', stage: fatigueStage(s) }); break;
      case 'counter':
      case 'dampen': {
        const target = s.stack.find((x) => x.id === src.item?.targetId);
        if (!target) break;
        if (o.op === 'counter') { target.negated = true; cx.ev.push({ e: 'NEGATED', p: target.owner, itemId: target.id, cardId: target.card.cardId }); }
        else target.dampen = Math.min(0.9, 1 - (1 - target.dampen) * (1 - o.pct / 100));
        break;
      }
      case 'stealEnergy': addStatus(cx, foeSeat, 'chill', o.n); break;
    }
  }
  if (echo && !isOver(s)) {
    for (const o of ops) {
      if (o.op === 'damage' && condHolds(s, src.p, o.when, faction)) dealCardDamage(cx, src, o, mult * BALANCE.echoMult, 0);
    }
  }
}

/** 主戰被動與遺物共用的 hook 觸發。hook 內的效果不會再次觸發 hook。 */
export function fireHook(cx: Cx, p: Seat, hook: HookId): void {
  const c = cx.s.players[p];
  const list: [string, PassiveDef][] = [[`c:${c.charId}`, getCharacter(c.charId).passive]];
  for (const id of c.relics) { const r = getRelic(id); if (r.passive) list.push([`r:${id}`, r.passive]); }
  for (const [key, d] of list) {
    if (d.hook !== hook || isOver(cx.s)) continue;
    const n = (c.hookCount[key] ?? 0) + 1;
    c.hookCount[key] = n;
    if (n % (d.every ?? 1) !== 0) continue;
    const usable = d.ops.filter((o) => condHolds(cx.s, p, o.when));
    if (!usable.length) continue;
    const fired = c.hookFired[key] ?? 0;
    if (d.limit !== undefined && fired >= d.limit) continue;
    c.hookFired[key] = fired + 1;
    cx.ev.push({ e: 'PASSIVE', p, name: d.nameZh });
    runOps(cx, usable, { p, isAttack: false, isTrap: false, passive: true });
  }
}
