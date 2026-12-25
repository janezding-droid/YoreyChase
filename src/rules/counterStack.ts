/**
 * LIFO 反制堆疊：
 *  推入 → 掃描對方合法蓋牌（自動觸發）→ 條件式反制窗 → 由上而下結算。
 *  深度達 MAX_STACK_DEPTH 時不再允許推入，直接結算，保證終止。
 */
import { BALANCE } from '../data/balance';
import { getCard } from '../data/cards';
import type { TrapTrigger } from '../data/cards/types';
import { other, type CardInstance, type CombatState, type CounterWindow, type Seat, type StackItem } from '../core/types';
import { effectiveCost, effectiveOps, isHighRarityInstant } from './cardRules';
import { addStatus, fireHook, isOver, runOps, type Cx } from './effects';
import { getManaStrategy } from './manaStrategy';

export function trapMatches(trigger: TrapTrigger, item: StackItem): boolean {
  if (item.kind !== 'CARD') return false;
  const d = getCard(item.card.cardId);
  switch (trigger) {
    case 'ON_ATTACK': return d.type === 'ATTACK';
    case 'ON_SKILL': return d.type === 'SKILL' || d.type === 'POWER';
    case 'ON_ANY': return true;
    case 'ON_EPIC': return d.rarity === 'EPIC' || d.rarity === 'SIGNATURE';
  }
}

/** 基礎牌與自動觸發的蓋牌不可反制，讓節奏不被瑣碎詢問打斷 */
export const isCounterable = (item: StackItem): boolean =>
  item.kind !== 'TRAP' && getCard(item.card.cardId).rarity !== 'BASIC';

export function legalCounters(s: CombatState, p: Seat): CardInstance[] {
  const c = s.players[p];
  const mana = getManaStrategy(s.mana);
  return c.hand.filter((h) => isHighRarityInstant(getCard(h.cardId)) && !c.locked.includes(h.uid) && mana.canPay(c, effectiveCost(h, c)));
}

/** 只有五個條件全部成立才開窗，否則零等待 */
export function counterWindowFor(s: CombatState): CounterWindow | null {
  const top = s.stack[s.stack.length - 1];
  if (!top || s.stack.length >= BALANCE.maxStackDepth || !isCounterable(top)) return null;
  const responder = other(top.owner);
  if (s.players[responder].autoPass) return null;
  const legal = legalCounters(s, responder);
  if (!legal.length) return null;
  const durationMs = Math.min(BALANCE.counterWindowMaxMs, BALANCE.counterWindowMinMs + 500 * legal.length + (getCard(top.card.cardId).isUlt ? 1000 : 0));
  return { responder, targetId: top.id, durationMs };
}

export function pushItem(cx: Cx, owner: Seat, card: CardInstance, kind: StackItem['kind'], targetId?: number): StackItem {
  const { s } = cx;
  if (s.stack.length >= BALANCE.maxStackDepth) throw new Error('堆疊已達深度上限');
  const item: StackItem = { id: s.nextId++, kind, owner, card, targetId, negated: false, dampen: 0 };
  s.stack.push(item);
  s.maxDepthSeen = Math.max(s.maxDepthSeen, s.stack.length);
  const d = getCard(card.cardId);
  const actor = d.charId ?? s.players[owner].charId;
  if (kind === 'TRAP') cx.ev.push({ e: 'TRAP_TRIGGERED', p: owner, itemId: item.id, cardId: d.id, actor, vfx: d.vfxPresetId });
  else cx.ev.push({ e: 'CARD_PLAYED', p: owner, itemId: item.id, cardId: d.id, kind, actor, vfx: d.vfxPresetId, camera: d.cameraPreset, cutin: d.cutinBanner });
  return item;
}

/** 推入後推進：回傳 true 表示停在反制窗等待回應 */
export function advanceStack(cx: Cx): boolean {
  const { s } = cx;
  const top = s.stack[s.stack.length - 1]!;
  const defender = other(top.owner);
  if (s.stack.length < BALANCE.maxStackDepth) {
    const traps = s.players[defender].traps;
    const i = traps.findIndex((t) => trapMatches(getCard(t.cardId).trigger!, top));
    if (i >= 0) {
      const [trap] = traps.splice(i, 1);
      pushItem(cx, defender, trap!, 'TRAP', top.id);
      resolveAll(cx);
      return false;
    }
  }
  const w = counterWindowFor(s);
  if (w) {
    s.window = w;
    cx.ev.push({ e: 'COUNTER_WINDOW', p: w.responder, targetId: w.targetId, ms: w.durationMs });
    return true;
  }
  resolveAll(cx);
  return false;
}

export function resolveAll(cx: Cx): void {
  while (cx.s.stack.length) resolveTop(cx);
}

export function resolveTop(cx: Cx): void {
  const { s } = cx;
  const item = s.stack[s.stack.length - 1];
  if (!item) return;
  const owner = s.players[item.owner];
  const d = getCard(item.card.cardId);
  if (!item.negated && !isOver(s)) {
    cx.ev.push({ e: 'RESOLVE', p: item.owner, itemId: item.id, cardId: d.id, kind: item.kind, actor: d.charId ?? owner.charId, vfx: d.vfxPresetId, camera: d.cameraPreset, isUlt: d.isUlt });
    runOps(cx, effectiveOps(item.card), { p: item.owner, item, isAttack: d.type === 'ATTACK', isTrap: item.kind === 'TRAP' });
  }
  s.stack.pop();
  item.card.costMod = 0;
  (d.exhaust && !item.negated ? owner.exhaust : owner.discard).push(item.card);
  cx.ev.push({ e: 'RESOLVED', itemId: item.id });
  if (item.negated || isOver(s)) return;
  if (item.kind === 'TRAP') { fireHook(cx, item.owner, 'ON_TRAP_TRIGGER'); return; }
  if (item.kind === 'COUNTER') { fireHook(cx, item.owner, 'ON_COUNTER'); return; }
  fireHook(cx, item.owner, 'ON_CARD');
  if (d.type === 'ATTACK') fireHook(cx, item.owner, 'ON_ATTACK');
  if (d.type === 'SKILL') fireHook(cx, item.owner, 'ON_SKILL');
  if (d.isUlt) fireHook(cx, item.owner, 'ON_ULT');
  // 雨槐：自己的霓生牌累積曦蘊，讓姿態切換有節奏
  if (owner.charId === 'yuhuai' && d.isUlt) addStatus(cx, item.owner, 'dawn', 1);
}
