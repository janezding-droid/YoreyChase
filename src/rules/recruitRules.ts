/** 1 主戰 + 最多 2 副手 + 雙生羈絆判定 */
import type { TwinGroupId } from '../data/factions';
import { getCharacter } from '../data/roster';
import { PLAYABLE_ROSTER } from '../data/roster/playableRoster';
import type { TournamentPlayer } from '../core/types';

export const MAX_DEPUTIES = 2;

export function activeBonds(charId: string, deputies: readonly string[]): TwinGroupId[] {
  const seen = new Map<TwinGroupId, number>();
  for (const id of new Set([charId, ...deputies])) {
    const g = getCharacter(id).twinGroupId;
    if (g) seen.set(g, (seen.get(g) ?? 0) + 1);
  }
  return [...seen].filter(([, n]) => n >= 2).map(([g]) => g).sort();
}

export type RecruitCheck = { ok: true } | { ok: false; reason: string };
export function canRecruit(p: Pick<TournamentPlayer, 'charId' | 'deputies'>, charId: string): RecruitCheck {
  if (!p.charId) return { ok: false, reason: '尚未選擇主戰' };
  if (!PLAYABLE_ROSTER.some((c) => c.id === charId)) return { ok: false, reason: '此角色無法招募' };
  if (p.charId === charId || p.deputies.includes(charId)) return { ok: false, reason: '已在隊伍中' };
  if (p.deputies.length >= MAX_DEPUTIES) return { ok: false, reason: '副手已滿' };
  return { ok: true };
}
/** 尚缺的雙生夥伴（招募站加權用） */
export function missingTwins(p: Pick<TournamentPlayer, 'charId' | 'deputies'>): string[] {
  const team = [p.charId, ...p.deputies].filter((x): x is string => !!x);
  const groups = new Set(team.map((id) => getCharacter(id).twinGroupId).filter(Boolean));
  return PLAYABLE_ROSTER.filter((c) => c.twinGroupId && groups.has(c.twinGroupId) && !team.includes(c.id)).map((c) => c.id);
}
