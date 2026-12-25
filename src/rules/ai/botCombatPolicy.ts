/** 戰鬥 AI：對每張可打的牌做啟發式估值，貪婪選擇；反制窗以威脅值決定。完全確定性。 */
import { BALANCE } from '../../data/balance';
import { getCard } from '../../data/cards';
import { FACTION_IDS } from '../../data/factions';
import type { EffectOp, StatusId } from '../../data/effects';
import { checkCombatAction } from '../../core/stateMachines/combatFsm';
import { other, type CardInstance, type CombatAction, type CombatState, type Seat } from '../../core/types';
import { effectiveCost, effectiveOps } from '../cardRules';
import { legalCounters } from '../counterStack';
import { condHolds, hitValue, scaleValue, stat } from '../effects';
import { getManaStrategy } from '../manaStrategy';

export interface CardEstimate { damage: number; value: number }

const STATUS_VALUE: Record<StatusId, number> = {
  burn: 1.7, poison: 2, weak: 3.5, vuln: 3, mark: 2.4, power: 5.5, guard: 3.5, thorns: 0.9, evade: 7,
  heat: 2, charge: 2.6, chill: 5, regen: 1.8, echo: 4, lock: 3.5, dawn: 1.2,
};

export function estimateCard(s: CombatState, p: Seat, c: CardInstance): CardEstimate {
  const def = getCard(c.cardId);
  const me = s.players[p];
  const foe = s.players[other(p)];
  let shieldLeft = foe.shield;
  let evade = stat(foe, 'evade');
  let damage = 0;
  let value = 0;
  let charge = def.type === 'ATTACK' ? stat(me, 'charge') : 0;
  let extraShield = 0;
  const missing = me.maxHp - me.hp;
  for (const o of effectiveOps(c)) {
    if (!condHolds(s, p, o.when, def.faction)) continue;
    switch (o.op) {
      case 'damage': {
        let base = o.n;
        if (o.scale) base += Math.floor((scaleValue(s, p, o.scale.by) + (o.scale.by === 'selfShield' ? extraShield : 0)) * o.scale.k);
        for (let i = 0; i < (o.hits ?? 1); i++) {
          if (evade > 0) { evade--; value += 2; continue; }
          const v = hitValue(s, p, base, charge, 1) + (stat(foe, 'mark') > i ? BALANCE.markDamage : 0);
          charge = 0;
          const b = o.pierce ? 0 : Math.min(shieldLeft, v);
          shieldLeft -= b;
          damage += v - b;
          value += b * 0.35;
        }
        break;
      }
      case 'shield': { const v = o.n + stat(me, 'guard') + (o.scale ? scaleValue(s, p, o.scale.by) * o.scale.k : 0); extraShield += v; value += v * 0.85; break; }
      case 'heal': value += Math.min(missing, o.n) * 0.9 + (o.overflow ? Math.max(0, o.n - missing) * o.overflow * 0.9 : 0); break;
      case 'status': value += STATUS_VALUE[o.s] * o.n; break;
      case 'multiplyStatus': value += stat(foe, o.s) * (o.k - 1) * 1.6; break;
      case 'detonate': damage += Math.max(0, stat(foe, o.s) * o.k - shieldLeft); value -= stat(foe, o.s) * 1.2; break;
      case 'draw': value += 3 * o.n; break;
      case 'discard': value -= 1.2 * o.n; break;
      case 'energy': value += 4 * o.n; break;
      case 'orb': value += 1.5 * o.n; break;
      case 'convertOrbs': value += 2; break;
      case 'selfDamage': value -= o.n * (me.hp < 20 ? 2 : 1); break;
      case 'breakShield': { const cut = Math.ceil((shieldLeft * o.pct) / 100); shieldLeft -= cut; value += cut * 0.4; break; }
      case 'recover': value += 3.5 * Math.min(o.n, me.discard.length); break;
      case 'reduceCost': value += 3 * o.n; break;
      case 'cleanse': value += stat(me, 'burn') + stat(me, 'poison') * 2 + stat(me, 'weak') * 3; break;
      case 'stance': value += 2; break;
      case 'fatigue': value += me.hp > foe.hp ? 5 : 1; break;
      case 'counter': value += 10; break;
      case 'dampen': value += o.pct / 9; break;
      case 'stealEnergy': value += 5 * o.n; break;
    }
  }
  value += damage;
  if (damage >= foe.hp) value += 1000;
  return { damage, value };
}

/** 對手堆疊頂端那張牌的威脅 */
function threatOf(s: CombatState, p: Seat): number {
  const target = s.stack.find((x) => x.id === s.window?.targetId);
  return target ? estimateCard(s, other(p), target.card).value : 0;
}

export function chooseCombatAction(s: CombatState, p: Seat): CombatAction {
  const me = s.players[p];
  if (s.phase === 'COUNTER_WINDOW') {
    const threat = threatOf(s, p);
    const opts = legalCounters(s, p)
      .map((c) => ({ c, negates: effectiveOps(c).some((o: EffectOp) => o.op === 'counter' || (o.op === 'status' && o.s === 'evade')), cost: effectiveCost(c, me), v: estimateCard(s, p, c).value }))
      .sort((a, b) => Number(b.negates) - Number(a.negates) || a.cost.energy - b.cost.energy || (a.c.uid < b.c.uid ? -1 : 1));
    const best = opts[0];
    if (best && (threat >= BALANCE.aiCounterThreshold || best.v >= 1000)) return { t: 'PLAY_COUNTER', p, uid: best.c.uid };
    return { t: 'PASS_COUNTER', p };
  }

  // 手上有能負擔的反制牌時，預留其費用（除非可以直接擊殺）
  const counters = me.hand.filter((h) => getCard(h.cardId).type === 'COUNTER' && !me.locked.includes(h.uid)).map((h) => effectiveCost(h, me)).filter((c) => c.orbs === 0 || (c.faction !== 'NEUTRAL' && me.orbs[c.faction] >= c.orbs));
  const reserve = counters.length ? Math.min(...counters.map((c) => c.energy)) : 0;

  let best: { a: CombatAction; score: number } | null = null;
  for (const c of me.hand) {
    const a: CombatAction = { t: 'PLAY_CARD', p, uid: c.uid };
    if (!checkCombatAction(s, a).ok) continue;
    const cost = effectiveCost(c, me).energy;
    const est = estimateCard(s, p, c);
    if (est.value <= 0) continue;
    const spareAfter = me.energy - cost;
    let score = est.value / (cost + 0.6);
    // 大招與高費牌：有資源就優先，避免被小牌吃光能量
    if (getCard(c.cardId).orbCost > 0) score *= 1.6;
    if (reserve > 0 && reserve <= 2 && spareAfter < reserve && est.value < 1000) score *= 0.45;
    if (score < 2.2 && cost > 0) continue;
    if (!best || score > best.score) best = { a, score };
  }
  if (best) return best.a;

  // 沒牌可打時，若轉色能湊出大招就轉
  const mana = getManaStrategy(s.mana);
  for (const c of me.hand) {
    const cost = effectiveCost(c, me);
    if (!cost.orbs || cost.faction === 'NEUTRAL' || me.energy < cost.energy || me.locked.includes(c.uid)) continue;
    if (me.orbs[cost.faction] !== cost.orbs - 1) continue;
    const from = FACTION_IDS.find((f) => mana.canConvert(me, f, cost.faction as (typeof FACTION_IDS)[number]));
    if (from) return { t: 'CONVERT_ORB', p, from, to: cost.faction };
  }
  return { t: 'END_TURN', p };
}
