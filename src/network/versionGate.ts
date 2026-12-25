/** 版本閘門：以伺服器端 meta/releases 白名單時間戳判斷，不採信客戶端自報建置時間。 */
export const MAX_VERSION_LAG_MS = 172_800_000; // 48 小時

export interface ReleaseInfo { latestVersion: string; latestReleasedAtMs: number; minAllowedVersion: string }
export type ReleaseMap = Record<string, { releasedAtMs: number }>;
export interface ReleaseMeta { releaseInfo: ReleaseInfo; releases: ReleaseMap }
export type GateResult = { ok: true } | { ok: false; code: 'BELOW_MIN' | 'STALE_48H' | 'UNKNOWN_VERSION' | 'NO_META'; message: string };

/** RTDB 鍵不可含 . # $ [ ] / */
export const sanitizeVersionKey = (v: string): string => v.replace(/[.#$[\]/]/g, '_');

export function compareVersions(a: string, b: string): number {
  const p = (v: string): number[] => v.split('-')[0]!.split('.').map((x) => Number.parseInt(x, 10) || 0);
  const x = p(a), y = p(b);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

export function evaluateVersion(clientVersion: string, meta: ReleaseMeta | null, serverNowMs: number): GateResult {
  if (!meta?.releaseInfo) return { ok: false, code: 'NO_META', message: '讀不到伺服器版本資料，連線功能暫時鎖定。單人練習不受影響。' };
  const { releaseInfo: i, releases } = meta;
  if (compareVersions(clientVersion, i.minAllowedVersion) < 0) return { ok: false, code: 'BELOW_MIN', message: `目前版本 ${clientVersion} 低於最低允許版本 ${i.minAllowedVersion}，請重新整理以更新。` };
  const mine = releases[sanitizeVersionKey(clientVersion)];
  if (!mine || typeof mine.releasedAtMs !== 'number') return { ok: false, code: 'UNKNOWN_VERSION', message: `版本 ${clientVersion} 不在官方發布清單中，無法配對或寫入排行榜。` };
  // 排程中的未來版本在實際發布前不會把現役版本擠下線
  if (i.latestReleasedAtMs > serverNowMs) return { ok: true };
  if (i.latestReleasedAtMs - mine.releasedAtMs > MAX_VERSION_LAG_MS) return { ok: false, code: 'STALE_48H', message: `已有新版 ${i.latestVersion}，目前版本落後超過 48 小時，請重新整理以更新。` };
  return { ok: true };
}
export interface VersionSource { fetchMeta(): Promise<ReleaseMeta | null>; serverNow(): number }
/** 配對與寫榜前都必須重新呼叫（不使用快取結果） */
export async function verifyVersion(src: VersionSource, clientVersion: string): Promise<GateResult> {
  try { return evaluateVersion(clientVersion, await src.fetchMeta(), src.serverNow()); }
  catch { return { ok: false, code: 'NO_META', message: '版本驗證失敗，請檢查網路後重試。' }; }
}
