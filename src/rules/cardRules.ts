/** 卡牌實例的有效費用、效果（升級／附魔後）與自動描述文字 */
import { BALANCE } from '../data/balance';
import { getCard } from '../data/cards';
import type { CardDef } from '../data/cards/types';
import type { Cond, EffectOp, ScaleBy, StatusId } from '../data/effects';
import { ENCHANTS, type EnchantId } from '../data/enchants';
import { FACTIONS } from '../data/factions';
import type { CardInstance, Combatant } from '../core/types';
import type { CardCost } from './manaStrategy';

type CardLike = Pick<CardInstance, 'cardId' | 'up' | 'ench'> & { costMod?: number };

const NO_STACK_UP: StatusId[] = ['evade', 'lock', 'chill', 'echo', 'dawn', 'power', 'guard'];

function upgradeOp(o: EffectOp): EffectOp {
  switch (o.op) {
    case 'damage': case 'shield': case 'heal':
      return { ...o, n: Math.max(o.n + 1, Math.round(o.n * BALANCE.upgradeMult)) };
    case 'status': return NO_STACK_UP.includes(o.s) ? o : { ...o, n: o.n + 1 };
    case 'dampen': return { ...o, pct: Math.min(80, o.pct + 20) };
    default: return o;
  }
}

const cache = new Map<string, { ops: EffectOp[]; costDelta: number }>();
function compiled(c: CardLike): { ops: EffectOp[]; costDelta: number } {
  const key = `${c.cardId}|${c.up ? 1 : 0}|${c.ench ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const def = getCard(c.cardId);
  let ops = def.ops;
  let costDelta = 0;
  if (c.up) {
    const next = ops.map(upgradeOp);
    // 沒有可放大的數值時，升級改為減費
    if (next.every((o, i) => o === ops[i])) costDelta -= 1;
    ops = next;
  }
  if (c.ench) {
    const e = ENCHANTS[c.ench];
    costDelta += e.costDelta;
    ops = [...ops, ...e.ops(def.faction)];
  }
  const out = { ops, costDelta };
  cache.set(key, out);
  return out;
}

export const effectiveOps = (c: CardLike): EffectOp[] => compiled(c).ops;

export function effectiveCost(c: CardLike, owner?: Pick<Combatant, 'bonds'>): CardCost {
  const def = getCard(c.cardId);
  const discount = owner?.bonds.includes('TWIN_SPEAR_INK') ? 1 : 0;
  return {
    energy: Math.max(0, def.cost + compiled(c).costDelta + (c.costMod ?? 0)),
    orbs: Math.max(0, def.orbCost - discount),
    faction: def.faction,
  };
}

export const isHighRarityInstant = (def: CardDef): boolean =>
  def.type === 'COUNTER' && (def.rarity === 'EPIC' || def.rarity === 'SIGNATURE');

export const canUpgrade = (c: { up: boolean }): boolean => !c.up;
export const canEnchant = (c: { cardId: string; ench?: EnchantId }, e: EnchantId): boolean => {
  const def = getCard(c.cardId);
  if (c.ench || !ENCHANTS[e].types.includes(def.type)) return false;
  return e !== 'SWIFT' || def.cost > 0;
};

// ── 描述 ──
export const STATUS_ZH: Record<StatusId, { name: string; glyph: string; desc: string; good: boolean }> = {
  burn: { name: '灼燒', glyph: '灼', desc: '回合開始受到等量傷害，之後減少三分之一', good: false },
  poison: { name: '毒咒', glyph: '毒', desc: '回合開始失去等量生命並 -1；期間治療減半', good: false },
  weak: { name: '弱化', glyph: '弱', desc: '造成的卡牌傷害 -25%，回合結束 -1', good: false },
  vuln: { name: '破甲', glyph: '破', desc: '受到的卡牌傷害 +30%，回合開始 -1', good: false },
  mark: { name: '標記', glyph: '標', desc: `受擊時額外受到 ${BALANCE.markDamage} 傷害並 -1`, good: false },
  power: { name: '力量', glyph: '力', desc: '每段卡牌傷害 +1／層', good: true },
  guard: { name: '堅壁', glyph: '堅', desc: '每次由卡牌獲得護盾時 +1／層', good: true },
  thorns: { name: '反傷', glyph: '棘', desc: '受到卡牌攻擊時回敬等量傷害，回合開始減半', good: true },
  evade: { name: '閃避', glyph: '閃', desc: '抵銷下一段卡牌傷害', good: true },
  heat: { name: '過熱', glyph: '熱', desc: '每段卡牌傷害 +1／層；回合開始受到一半的自傷', good: true },
  charge: { name: '蓄勢', glyph: '蓄', desc: `下一張攻擊牌首段 +${BALANCE.chargeDamage}／層，之後清空`, good: true },
  chill: { name: '霜凍', glyph: '霜', desc: '下回合能量 -1，然後 -1', good: false },
  regen: { name: '回春', glyph: '春', desc: '回合開始回復等量生命並 -1', good: true },
  echo: { name: '殘影', glyph: '殘', desc: '下一張攻擊牌的傷害以 50% 再打一次', good: true },
  lock: { name: '封鎖', glyph: '鎖', desc: '下回合手中費用最高的牌無法使用', good: false },
  dawn: { name: '曦蘊', glyph: '曦', desc: `累積 ${BALANCE.dawnThreshold} 層時切換陰林／曦光姿態`, good: true },
};
const SCALE_ZH: Record<ScaleBy, string> = {
  selfShield: '自身護盾', enemyBurn: '敵方灼燒', enemyPoison: '敵方毒咒', enemyMark: '敵方標記', combo: '本回合出牌數', heat: '過熱', handSize: '手牌數',
  discardCount: '棄牌堆張數', exhaustCount: '消耗堆張數', fatigue: '疲勞階段', missingHp: '已損生命', trapCount: '己方蓋牌數',
};
function condZh(c: Cond): string {
  switch (c.k) {
    case 'combo': return `本回合第 ${c.n} 張牌起`;
    case 'enemyHas': return `敵方有${STATUS_ZH[c.s].name}`;
    case 'selfHas': return `自身有${STATUS_ZH[c.s].name}`;
    case 'stance': return c.v === 'DAWN' ? '曦光姿態' : '陰林姿態';
    case 'enemyShield': return '敵方有護盾';
    case 'enemyNoShield': return '敵方無護盾';
    case 'selfShield': return '自身有護盾';
    case 'enemyHpBelow': return `敵方生命低於 ${c.pct}%`;
    case 'resonance': return '共鳴';
  }
}
function opZh(o: EffectOp): string {
  const sc = 'scale' in o && o.scale ? `（＋${SCALE_ZH[o.scale.by]}×${o.scale.k}）` : '';
  switch (o.op) {
    case 'damage': return `造成 ${o.n}${sc}${(o.hits ?? 1) > 1 ? ` ×${o.hits}` : ''} ${o.pierce ? '貫穿' : ''}傷害${o.lifesteal ? `，吸取 ${Math.round(o.lifesteal * 100)}%` : ''}`;
    case 'shield': return `獲得 ${o.n}${sc} 護盾`;
    case 'heal': return `回復 ${o.n} 生命${o.overflow ? `，溢補轉為 ${o.overflow === 1 ? '等量' : `${o.overflow} 倍`}傷害` : ''}`;
    case 'status': return `${o.to === 'self' ? '獲得' : '施加'} ${o.n} 層${STATUS_ZH[o.s].name}`;
    case 'multiplyStatus': return `${o.to === 'self' ? '自身' : '敵方'}${STATUS_ZH[o.s].name} ×${o.k}`;
    case 'detonate': return `引爆${STATUS_ZH[o.s].name}：造成層數 ×${o.k} 傷害`;
    case 'draw': return `抽 ${o.n} 張`;
    case 'discard': return `隨機棄 ${o.n} 張`;
    case 'energy': return `獲得 ${o.n} 能量`;
    case 'orb': return `獲得 ${o.n} 顆${FACTIONS[o.f].nameZh}共鳴球`;
    case 'convertOrbs': return `所有共鳴球轉為${FACTIONS[o.f].nameZh}`;
    case 'selfDamage': return `失去 ${o.n} 生命`;
    case 'breakShield': return o.pct >= 100 ? '擊碎全部護盾' : `削去 ${o.pct}% 護盾`;
    case 'recover': return `從棄牌／消耗堆取回 ${o.n} 張`;
    case 'reduceCost': return `隨機 ${o.n} 張手牌費用 -1`;
    case 'cleanse': return '淨化所有負面狀態';
    case 'stance': return '切換陰林／曦光姿態';
    case 'fatigue': return `疲勞提前 ${o.n} 回合`;
    case 'counter': return '反制目標牌';
    case 'dampen': return `目標牌傷害 -${o.pct}%`;
    case 'stealEnergy': return `敵方下回合能量 -${o.n}`;
  }
}
export const describeOps = (ops: readonly EffectOp[]): string =>
  ops.map((o) => (o.when ? `${condZh(o.when)}：${opZh(o)}` : opZh(o))).join('；');

const TRIGGER_ZH = { ON_ATTACK: '敵方打出攻擊牌時', ON_SKILL: '敵方打出技能牌時', ON_ANY: '敵方打出任意牌時', ON_EPIC: '敵方打出史詩／簽名牌時' } as const;
export function describeCard(c: CardLike): string {
  const def = getCard(c.cardId);
  const head = def.type === 'TRAP' ? `【蓋牌】${TRIGGER_ZH[def.trigger!]}——` : def.type === 'COUNTER' ? '【瞬發反制】' : '';
  return `${head}${describeOps(effectiveOps(c))}${def.exhaust ? '。消耗' : ''}`;
}
