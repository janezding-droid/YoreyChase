/** 網站更新提示：每分鐘讀一次 version.json，有較新的發布就提醒重新整理。
 *  只負責提醒，不參與配對與寫榜的資格判斷；那由 versionGate.ts 以伺服器時間把關。 */
import { BUILD } from '../config/site';
interface Release { b: string; t: number }
export const newest = (list: readonly Release[]): string => list.reduce((m, r) => (r.b > m ? r.b : m), '');
export function watchUpdates(onNew: (b: string) => void): () => void {
  if (!BUILD) return () => {};
  let stop = false;
  const ask = async (): Promise<void> => {
    try {
      const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const d = (await r.json()) as { list?: Release[] };
      const v = r.ok && Array.isArray(d.list) ? newest(d.list) : '';
      if (!stop && v > BUILD) { onNew(v); end(); }
    } catch { /* 離線：下一輪再試 */ }
  };
  const id = setInterval(() => { if (!document.hidden) void ask(); }, 60_000);
  const end = (): void => { stop = true; clearInterval(id); };
  void ask();
  return end;
}
