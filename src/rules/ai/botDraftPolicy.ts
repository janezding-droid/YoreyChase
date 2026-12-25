/** 選角與街區決策 AI（確定性：用玩家 id + 種子衍生亂數） */
import { getCard } from '../../data/cards';
import { getCharacter } from '../../data/roster';
import { PLAYABLE_ROSTER } from '../../data/roster/playableRoster';
import { getRelic } from '../../data/relics';
import { deriveSeed } from '../../core/rng';
import type { StreetEffect, TournamentAction, TournamentPlayer, TournamentState } from '../../core/types';
import { activeBonds } from '../recruitRules';

export const botPickStarter = (t: TournamentState, p: TournamentPlayer): string =>
  PLAYABLE_ROSTER[deriveSeed(t.seed, p.id, 'starter') % PLAYABLE_ROSTER.length]!.id;

const RARITY_SCORE = { BASIC: -2, COMMON: 5, RARE: 9, EPIC: 12, SIGNATURE: 14 } as const;

function scoreEffect(t: TournamentState, p: TournamentPlayer, f: StreetEffect): number {
  switch (f.k) {
    case 'card': {
      const c = getCard(f.cardId);
      const dup = p.deck.filter((d) => d.cardId === f.cardId).length;
      let v = RARITY_SCORE[c.rarity] - dup * 3 - Math.max(0, p.deck.length - 15) * 1.2;
      if (c.faction === getCharacter(p.charId!).faction) v += 2;
      if (c.type === 'COUNTER') v += p.deck.filter((d) => getCard(d.cardId).type === 'COUNTER').length >= 2 ? -6 : 1;
      return v;
    }
    case 'recruit': return 14 + (activeBonds(p.charId!, [...p.deputies, f.charId]).length > activeBonds(p.charId!, p.deputies).length ? 12 : 0)
      + (getCharacter(f.charId).faction === getCharacter(p.charId!).faction ? 3 : 0) + (deriveSeed(t.seed, p.id, f.charId, t.round) % 5);
    case 'relic': return getRelic(f.id).tier === 'RARE' ? 13 : 10;
    case 'gold': return f.n * 0.12;
    case 'maxHp': return f.n * 1.1;
    case 'heart': return f.n * 20;
    case 'upgrade': return 6 + (getCard(p.deck.find((c) => c.uid === f.uid)?.cardId ?? 'n_wall').isUlt ? 5 : 0);
    case 'upgradeRandom': return f.n * 5;
    case 'enchant': return 6;
    case 'remove': case 'removeBasic': return 7;
    case 'fight': return t.round >= 2 ? 11 : 3;
  }
}

export function botStreetAction(t: TournamentState, p: TournamentPlayer): TournamentAction {
  const stop = p.street.stops[p.street.idx]!;
  let best = { id: stop.options[stop.options.length - 1]!.id, v: 0.5 };
  for (const o of stop.options) {
    if (o.used || o.gold > p.gold) continue;
    const v = o.effects.reduce((a, f) => a + scoreEffect(t, p, f), 0) - o.gold * 0.11;
    if (v > best.v) best = { id: o.id, v };
  }
  return { t: 'STREET_CHOOSE', p: p.id, stop: p.street.idx, optionId: best.id };
}
