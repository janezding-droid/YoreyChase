/** 資源制策略介面。預設共鳴球；TEAM_QUOTA / BURN_CONVERT 為可抽換的替代實作。 */
import { BALANCE } from '../data/balance';
import { FACTION_IDS, type FactionId } from '../data/factions';
import { getCharacter } from '../data/roster';
import type { CardDef, CardFaction } from '../data/cards/types';
import type { Combatant, ManaStrategyId } from '../core/types';

export interface CardCost { energy: number; orbs: number; faction: CardFaction }

export interface ManaStrategy {
  readonly id: ManaStrategyId;
  onTurnStart(c: Combatant): void;
  onCardPaid(c: Combatant, def: CardDef): FactionId | null;
  canPay(c: Combatant, cost: CardCost): boolean;
  pay(c: Combatant, cost: CardCost): void;
  canConvert(c: Combatant, from: FactionId, to: FactionId): boolean;
  convert(c: Combatant, from: FactionId, to: FactionId): void;
}

export const emptyOrbs = (): Record<FactionId, number> => Object.fromEntries(FACTION_IDS.map((f) => [f, 0])) as Record<FactionId, number>;

export function gainOrb(c: Combatant, f: FactionId, n: number): number {
  const before = c.orbs[f];
  c.orbs[f] = Math.min(c.orbCap, before + n);
  return c.orbs[f] - before;
}

class ResonanceOrbStrategy implements ManaStrategy {
  readonly id: ManaStrategyId = 'RESONANCE_ORB';
  onTurnStart(c: Combatant): void {
    c.energy = c.maxEnergy;
    c.convertsLeft = BALANCE.convertsPerTurn;
  }
  onCardPaid(c: Combatant, def: CardDef): FactionId | null {
    // 需要共鳴球的牌本身不再產球，避免自我循環
    if (def.faction === 'NEUTRAL' || def.orbCost > 0) return null;
    return gainOrb(c, def.faction, 1) > 0 ? def.faction : null;
  }
  canPay(c: Combatant, cost: CardCost): boolean {
    if (c.energy < cost.energy) return false;
    return cost.orbs === 0 || (cost.faction !== 'NEUTRAL' && c.orbs[cost.faction] >= cost.orbs);
  }
  pay(c: Combatant, cost: CardCost): void {
    if (!this.canPay(c, cost)) throw new Error('資源不足');
    c.energy -= cost.energy;
    if (cost.orbs > 0 && cost.faction !== 'NEUTRAL') c.orbs[cost.faction] -= cost.orbs;
  }
  canConvert(c: Combatant, from: FactionId, to: FactionId): boolean {
    return from !== to && c.convertsLeft > 0 && c.orbs[from] >= 1 && c.orbs[to] < c.orbCap;
  }
  convert(c: Combatant, from: FactionId, to: FactionId): void {
    if (!this.canConvert(c, from, to)) throw new Error('無法轉色');
    c.orbs[from] -= 1;
    c.orbs[to] += 1;
    c.convertsLeft -= 1;
  }
}

/** 依隊伍編成每回合固定配給共鳴球，打牌不產球 */
class TeamQuotaStrategy extends ResonanceOrbStrategy {
  override readonly id = 'TEAM_QUOTA' as const;
  override onTurnStart(c: Combatant): void {
    super.onTurnStart(c);
    for (const id of [c.charId, ...c.deputies]) gainOrb(c, getCharacter(id).faction, 1);
  }
  override onCardPaid(): null { return null; }
}

/** 轉色不限次數，但每次燃燒 2 點生命 */
class BurnConvertStrategy extends ResonanceOrbStrategy {
  override readonly id = 'BURN_CONVERT' as const;
  override canConvert(c: Combatant, from: FactionId, to: FactionId): boolean {
    return from !== to && c.hp > 2 && c.orbs[from] >= 1 && c.orbs[to] < c.orbCap;
  }
  override convert(c: Combatant, from: FactionId, to: FactionId): void {
    if (!this.canConvert(c, from, to)) throw new Error('無法轉色');
    c.hp -= 2;
    c.orbs[from] -= 1;
    c.orbs[to] += 1;
  }
}

const STRATEGIES: Record<ManaStrategyId, ManaStrategy> = {
  RESONANCE_ORB: new ResonanceOrbStrategy(),
  TEAM_QUOTA: new TeamQuotaStrategy(),
  BURN_CONVERT: new BurnConvertStrategy(),
};
export const getManaStrategy = (id: ManaStrategyId): ManaStrategy => STRATEGIES[id];
