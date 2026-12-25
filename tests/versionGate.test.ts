import { describe, expect, it, vi } from 'vitest';
import { appGateNext, canMatchmake } from '../src/core/stateMachines/appGateFsm';
import { compareVersions, evaluateVersion, sanitizeVersionKey, verifyVersion, type ReleaseMeta } from '../src/network/versionGate';

const H = 3_600_000, M = 60_000, NOW = 2_000_000_000_000;
const meta = (lag: number, min = '1.0.0'): ReleaseMeta => ({ releaseInfo: { latestVersion: '1.2.0', latestReleasedAtMs: NOW, minAllowedVersion: min }, releases: { '1_1_0': { releasedAtMs: NOW - lag }, '1_2_0': { releasedAtMs: NOW } } });

describe('versionGate', () => {
  it('47h59m 放行、恰好 48h 放行、48h01m 鎖定', () => {
    expect(evaluateVersion('1.1.0', meta(47 * H + 59 * M), NOW).ok).toBe(true);
    expect(evaluateVersion('1.1.0', meta(48 * H), NOW).ok).toBe(true);
    expect(evaluateVersion('1.1.0', meta(48 * H + M), NOW)).toMatchObject({ ok: false, code: 'STALE_48H' });
  });
  it('低於最低版本立即鎖定，不看時間', () => expect(evaluateVersion('1.1.0', meta(0, '1.1.1'), NOW)).toMatchObject({ code: 'BELOW_MIN' }));
  it('不在白名單的自報版本一律拒絕', () => expect(evaluateVersion('9.9.9', meta(0), NOW)).toMatchObject({ code: 'UNKNOWN_VERSION' }));
  it('讀不到 meta 時預設鎖定（fail closed）', () => expect(evaluateVersion('1.2.0', null, NOW)).toMatchObject({ code: 'NO_META' }));
  it('排程中的未來版本不會提前鎖定現役玩家', () => {
    const m = meta(60 * H);
    m.releaseInfo.latestReleasedAtMs = NOW + H;
    expect(evaluateVersion('1.1.0', m, NOW).ok).toBe(true);
    expect(evaluateVersion('1.1.0', m, NOW + H).ok).toBe(false);
  });
  it('版本比較與鍵名淨化', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(sanitizeVersionKey('1.2.0')).toBe('1_2_0');
  });
  it('每次驗證都重新抓取，不吃快取；網路錯誤視為未通過', async () => {
    const fetchMeta = vi.fn(async () => meta(0));
    const src = { fetchMeta, serverNow: () => NOW };
    await verifyVersion(src, '1.2.0'); await verifyVersion(src, '1.2.0');
    expect(fetchMeta).toHaveBeenCalledTimes(2);
    expect((await verifyVersion({ fetchMeta: async () => { throw new Error('x'); }, serverNow: () => NOW }, '1.2.0')).ok).toBe(false);
  });
  it('appGateFsm：無後端進離線單人；過舊鎖定後可重驗', () => {
    expect(appGateNext('BOOTING', { t: 'BOOTED', hasBackend: false })).toBe('OFFLINE_SOLO_ONLY');
    let s = appGateNext('BOOTING', { t: 'BOOTED', hasBackend: true });
    s = appGateNext(s, { t: 'AUTH_OK' });
    s = appGateNext(s, { t: 'VERSION_BAD' });
    expect([s, canMatchmake(s)]).toEqual(['OUTDATED_LOCKED', false]);
    s = appGateNext(appGateNext(s, { t: 'RECHECK' }), { t: 'VERSION_OK' });
    expect(canMatchmake(s)).toBe(true);
  });
});
