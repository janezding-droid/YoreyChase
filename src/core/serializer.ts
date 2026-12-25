/** 正規化序列化、stateHash（Desync 偵測）、快照與重播日誌 */
import type { TournamentAction, TournamentState } from './types';

export function clone<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) {
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = clone(v[i]);
    return out as T;
  }
  const out: Record<string, unknown> = {};
  for (const k in v) out[k] = clone((v as Record<string, unknown>)[k]);
  return out as T;
}

/** 鍵排序、略過 undefined；RTDB 會丟棄空物件／陣列，因此空容器一律視為不存在 */
export function canonical(v: unknown): string {
  if (v === null || v === undefined) return 'n';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return v.length ? `[${v.map(canonical).join(',')}]` : 'n';
  const o = v as Record<string, unknown>;
  const parts: string[] = [];
  for (const k of Object.keys(o).sort()) {
    const c = canonical(o[k]);
    if (c !== 'n') parts.push(`${k}:${c}`);
  }
  return parts.length ? `{${parts.join(',')}}` : 'n';
}

/** cyrb53：53-bit 非加密雜湊，足以偵測不同步 */
export function hashString(s: string, seed = 0): string {
  let a = 0xdeadbeef ^ seed;
  let b = 0x41c6ce57 ^ seed;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, '0');
}
export const stateHash = (state: unknown): string => hashString(canonical(state));

export interface Snapshot { seq: number; hash: string; json: string }
export const takeSnapshot = (state: TournamentState, seq: number): Snapshot => ({ seq, hash: stateHash(state), json: JSON.stringify(state) });
export function restoreSnapshot(s: Snapshot): TournamentState {
  const state = JSON.parse(s.json) as TournamentState;
  if (stateHash(state) !== s.hash) throw new Error('快照雜湊不符');
  return state;
}

export interface ReplayLog {
  version: string;
  setup: { mode: TournamentState['mode']; seed: number; players: { id: string; name: string; isBot: boolean }[] };
  actions: TournamentAction[];
  finalHash: string;
}
