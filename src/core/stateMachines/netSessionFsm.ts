export type NetState = 'IDLE' | 'JOINING' | 'SYNCED' | 'RESYNCING' | 'RECONNECTING' | 'AI_TAKEOVER' | 'MIGRATING' | 'CLOSED';
export type NetEvent = 'JOIN' | 'SNAPSHOT_OK' | 'HASH_MISMATCH' | 'LINK_LOST' | 'LINK_BACK' | 'TAKEOVER_TIMEOUT' | 'HOST_LOST' | 'HOST_ELECTED' | 'CLOSE';
const T: Record<NetState, Partial<Record<NetEvent, NetState>>> = {
  IDLE: { JOIN: 'JOINING' },
  JOINING: { SNAPSHOT_OK: 'SYNCED', LINK_LOST: 'RECONNECTING' },
  SYNCED: { HASH_MISMATCH: 'RESYNCING', LINK_LOST: 'RECONNECTING', HOST_LOST: 'MIGRATING', SNAPSHOT_OK: 'SYNCED' },
  RESYNCING: { SNAPSHOT_OK: 'SYNCED', LINK_LOST: 'RECONNECTING', HOST_LOST: 'MIGRATING' },
  RECONNECTING: { LINK_BACK: 'RESYNCING', TAKEOVER_TIMEOUT: 'AI_TAKEOVER' },
  AI_TAKEOVER: { LINK_BACK: 'RESYNCING' },
  MIGRATING: { HOST_ELECTED: 'RESYNCING', LINK_LOST: 'RECONNECTING' },
  CLOSED: {},
};
export const netNext = (s: NetState, e: NetEvent): NetState => (e === 'CLOSE' ? 'CLOSED' : (T[s][e] ?? s));
/** 房主遷移：存活且在線者中 playerId 字典序最小者接任 */
export const electHost = (players: readonly { id: string; alive: boolean; online: boolean; isBot: boolean }[]): string | null =>
  players.filter((p) => p.alive && p.online && !p.isBot).map((p) => p.id).sort()[0] ?? players.filter((p) => p.online && !p.isBot).map((p) => p.id).sort()[0] ?? null;
