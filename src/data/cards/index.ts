import { BOSS_CARDS, NEUTRAL_CARDS } from './neutralAndEvents';
import { FACTION_CARDS } from './factionPools';
import { SIGNATURE_CARDS } from './signatureCards';
import type { CardDef } from './types';
import type { FactionId } from '../factions';

export const ALL_CARDS: readonly CardDef[] = [...SIGNATURE_CARDS, ...FACTION_CARDS, ...NEUTRAL_CARDS, ...BOSS_CARDS];
const INDEX = new Map(ALL_CARDS.map((c) => [c.id, c]));

export function getCard(id: string): CardDef {
  const c = INDEX.get(id);
  if (!c) throw new Error(`未知卡牌：${id}`);
  return c;
}
export const hasCard = (id: string): boolean => INDEX.has(id);

export const SIGNATURES_BY_CHAR: ReadonlyMap<string, CardDef[]> = SIGNATURE_CARDS.reduce((m, c) => {
  m.set(c.charId!, [...(m.get(c.charId!) ?? []), c]);
  return m;
}, new Map<string, CardDef[]>());

const PREFIX: Record<FactionId, string> = { VANGUARD: 'van', AEGIS: 'aeg', CIPHER: 'cip', GALE: 'gal', BLOOM: 'blo', AEON: 'aeo' };
export const basicStrikeId = (f: FactionId): string => `${PREFIX[f]}_strike`;
export const basicGuardId = (f: FactionId): string => `${PREFIX[f]}_guard`;
