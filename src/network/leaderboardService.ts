import { hashString } from '../core/serializer';
import type { GameMode, TournamentState } from '../core/types';
import type { FirebaseClient } from './firebaseClient';
import { verifyVersion, type GateResult } from './versionGate';

export interface ScoreEntry { name: string; mode: GameMode; charId: string; placement: number; wins: number; rounds: number; score: number; matchSeed: number; clientVersion: string; submittedAt: number }
const KEY = 'youi.scores.v1';

export const computeScore = (placement: number, wins: number, rounds: number, seats: number): number => (seats - placement) * 100 + wins * 40 + rounds * 5;
export function entryFrom(t: TournamentState, playerId: string, version: string, now: number): ScoreEntry {
  const p = t.players.find((x) => x.id === playerId)!;
  return { name: p.name.slice(0, 16), mode: t.mode, charId: p.charId!, placement: p.placement, wins: p.wins, rounds: t.round, score: computeScore(p.placement, p.wins, t.round, t.players.length), matchSeed: t.seed, clientVersion: version, submittedAt: now };
}
export function localScores(): ScoreEntry[] { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as ScoreEntry[]; } catch { return []; } }
export function saveLocal(e: ScoreEntry): void {
  try { localStorage.setItem(KEY, JSON.stringify([...localScores(), e].sort((a, b) => b.score - a.score).slice(0, 30))); } catch { /* 隱私模式下無法保存，不影響遊玩 */ }
}
/** 線上榜單：寫入前強制複驗版本；時間戳由伺服器產生 */
export async function submitOnline(fb: FirebaseClient, e: ScoreEntry): Promise<GateResult> {
  const g = await verifyVersion(fb, e.clientVersion);
  if (!g.ok) return g;
  const id = hashString(`${fb.uid}|${e.matchSeed}`);
  await fb.write(`leaderboard/${e.mode}/${fb.uid}/${id}`, { ...e, submittedAt: fb.stamp() });
  return { ok: true };
}
