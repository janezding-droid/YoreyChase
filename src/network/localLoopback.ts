/** 同一程序內的房間傳輸層：單人練習與測試共用，可注入延遲／丟包／竄改。 */
import type { NetMessage, Transport } from './roomProtocol';

export class LoopbackHub {
  private readonly subs = new Map<string, Set<(m: NetMessage) => void>>();
  hostId = '';
  /** 0–800ms，由除錯面板注入 */
  latencyMs = 0;
  online = new Set<string>();
  tamper: ((to: string, m: NetMessage) => NetMessage | null) | null = null;
  schedule: (fn: () => void, ms: number) => void = (fn, ms) => { setTimeout(fn, ms); };

  connect(selfId: string): Transport {
    this.online.add(selfId);
    const mine = new Set<(m: NetMessage) => void>();
    this.subs.set(`${selfId}#${this.subs.size}`, mine);
    return {
      selfId,
      toHost: (m) => { if (this.online.has(selfId)) this.deliver(this.hostId, m, true); },
      broadcast: (m) => {
        const ids = new Set([...this.subs.keys()].map((k) => k.slice(0, k.lastIndexOf('#'))));
        for (const id of ids) if (!('to' in m) || m.to === id) this.deliver(id, m, false);
      },
      onMessage: (fn) => { mine.add(fn); return () => mine.delete(fn); },
      close: () => { this.online.delete(selfId); mine.clear(); },
    };
  }
  private deliver(to: string, raw: NetMessage, host: boolean): void {
    if (!this.online.has(to)) return;
    const m = this.tamper ? this.tamper(to, raw) : raw;
    if (!m) return;
    const go = (): void => { for (const [k, set] of [...this.subs]) if (k.slice(0, k.lastIndexOf('#')) === to) for (const fn of [...set]) if (host || (m.k !== 'intent' && m.k !== 'hb' && m.k !== 'resync')) fn(m); };
    if (this.latencyMs > 0) this.schedule(go, this.latencyMs); else go();
  }
}
