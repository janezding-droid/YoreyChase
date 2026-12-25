import { STREET_BOSSES, type StreetBossDef } from '../streetBosses';
import { PLAYABLE_ROSTER } from './playableRoster';
import type { CharacterDef } from './types';

const INDEX = new Map<string, CharacterDef>([...PLAYABLE_ROSTER, ...STREET_BOSSES].map((c) => [c.id, c]));
export const ALL_CHARACTERS: readonly CharacterDef[] = [...INDEX.values()];

export function getCharacter(id: string): CharacterDef {
  const c = INDEX.get(id);
  if (!c) throw new Error(`未知角色：${id}`);
  return c;
}
export function getBoss(id: string): StreetBossDef {
  const b = STREET_BOSSES.find((x) => x.id === id);
  if (!b) throw new Error(`未知街區首領：${id}`);
  return b;
}
/** 圖鑑搜尋：同時比對正式名、別名、稱號、大招 */
export function searchCharacters(q: string): CharacterDef[] {
  const s = q.trim();
  if (!s) return [...ALL_CHARACTERS];
  return ALL_CHARACTERS.filter((c) => [c.codeName, ...c.aliases, c.titleZh, c.ultNameZh].some((t) => t.includes(s)));
}
