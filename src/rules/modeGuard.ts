/** 競技隔離：PvP 模式一律歸零 metaTalents。所有建立玩家的路徑都必須經過這裡。 */
import type { GameMode } from '../core/types';
import { META_TALENTS, ZERO_TALENTS, type TalentLevels } from '../data/metaTalents';

export const isCompetitive = (mode: GameMode): boolean => mode !== 'SOLO_PRACTICE';
export const seatCount = (mode: GameMode): number => (mode === 'PVP_8P' ? 8 : 4);

export function sanitizeTalents(mode: GameMode, raw: Partial<TalentLevels> | undefined): TalentLevels {
  const out = { ...ZERO_TALENTS };
  if (isCompetitive(mode) || !raw) return out;
  for (const t of META_TALENTS) {
    const v = Math.floor(Number(raw[t.id] ?? 0));
    out[t.id] = Number.isFinite(v) ? Math.min(t.max, Math.max(0, v)) : 0;
  }
  return out;
}

export function assertCompetitiveClean(mode: GameMode, players: readonly { id: string; talents: TalentLevels }[]): void {
  if (!isCompetitive(mode)) return;
  for (const p of players) {
    if (Object.values(p.talents).some((v) => v !== 0)) throw new Error(`modeGuard：${p.id} 在 ${mode} 帶入了天賦`);
  }
}
