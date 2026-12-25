export type AppGateState = 'BOOTING' | 'AUTH_ANON' | 'CHECK_VERSION' | 'READY' | 'OUTDATED_LOCKED' | 'OFFLINE_SOLO_ONLY';
export type AppGateEvent =
  | { t: 'BOOTED'; hasBackend: boolean } | { t: 'AUTH_OK' } | { t: 'AUTH_FAIL' }
  | { t: 'VERSION_OK' } | { t: 'VERSION_BAD' } | { t: 'RECHECK' } | { t: 'NET_LOST' };

export function appGateNext(s: AppGateState, e: AppGateEvent): AppGateState {
  if (e.t === 'NET_LOST') return s === 'OUTDATED_LOCKED' ? s : 'OFFLINE_SOLO_ONLY';
  switch (s) {
    case 'BOOTING': return e.t === 'BOOTED' ? (e.hasBackend ? 'AUTH_ANON' : 'OFFLINE_SOLO_ONLY') : s;
    case 'AUTH_ANON': return e.t === 'AUTH_OK' ? 'CHECK_VERSION' : e.t === 'AUTH_FAIL' ? 'OFFLINE_SOLO_ONLY' : s;
    case 'CHECK_VERSION': return e.t === 'VERSION_OK' ? 'READY' : e.t === 'VERSION_BAD' ? 'OUTDATED_LOCKED' : s;
    case 'READY': case 'OUTDATED_LOCKED': return e.t === 'RECHECK' ? 'CHECK_VERSION' : e.t === 'VERSION_BAD' ? 'OUTDATED_LOCKED' : s;
    case 'OFFLINE_SOLO_ONLY': return e.t === 'BOOTED' && e.hasBackend ? 'AUTH_ANON' : s;
  }
}
export const canMatchmake = (s: AppGateState): boolean => s === 'READY';
export const canPlaySolo = (s: AppGateState): boolean => s !== 'BOOTING';
