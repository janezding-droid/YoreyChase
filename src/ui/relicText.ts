import type { HookId, PassiveDef } from '../data/roster/types';
import type { RelicDef } from '../data/relics';
import { describeOps } from '../rules/cardRules';
const HOOK: Record<HookId, string> = { COMBAT_START: '戰鬥開始', TURN_START: '回合開始', TURN_END: '回合結束', ON_ATTACK: '打出攻擊牌', ON_SKILL: '打出技能牌', ON_CARD: '打出牌', ON_TRAP_TRIGGER: '蓋牌觸發', ON_COUNTER: '反制成功', ON_DAMAGED: '受到傷害', ON_ULT: '施放大招' };
export const passiveText = (p: PassiveDef): string => `${HOOK[p.hook]}${p.every && p.every > 1 ? `，每第 ${p.every} 次` : ''}：${describeOps(p.ops)}${p.limit ? `（每場最多 ${p.limit} 次）` : ''}`;
export function relicText(r: RelicDef): string {
  const m = r.mods ?? {}, a: string[] = [];
  if (r.passive) a.push(passiveText(r.passive));
  if (m.maxHp) a.push(`最大生命 +${m.maxHp}`);
  if (m.goldPerRound) a.push(`每輪街幣 +${m.goldPerRound}`);
  if (m.shopDiscountPct) a.push(`黑市折扣 ${m.shopDiscountPct}%`);
  if (m.handSize) a.push(`每回合多抽 ${m.handSize} 張`);
  if (m.orbCap) a.push(`共鳴球上限 +${m.orbCap}`);
  return a.join('；');
}
