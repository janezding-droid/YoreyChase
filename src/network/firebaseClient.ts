/** Firebase RTDB 連線層。只有在 .env 齊全時才會動態載入 SDK，離線玩家不會下載這個 chunk。 */
import type { FirebaseEnv } from '../config/appConfig';
import type { GameMode } from '../core/types';
import type { ReleaseMeta, VersionSource } from './versionGate';
import type { NetMessage, Transport } from './roomProtocol';

export interface RoomMeta { hostUid: string; mode: GameMode; seed: number; clientVersion: string; status: 'LOBBY' | 'PLAYING' | 'DONE'; createdAt: number }
export interface RoomMember { name: string; online: boolean; joinedAt: number }

export class FirebaseClient implements VersionSource {
  uid = '';
  private offset = 0;
  private constructor(private readonly db: import('firebase/database').Database, private readonly api: typeof import('firebase/database')) {}

  static async connect(env: FirebaseEnv): Promise<FirebaseClient> {
    const [{ initializeApp }, { getAuth, signInAnonymously }, api] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/database')]);
    const app = initializeApp(env);
    const cred = await signInAnonymously(getAuth(app));
    const c = new FirebaseClient(api.getDatabase(app), api);
    c.uid = cred.user.uid;
    api.onValue(api.ref(c.db, '.info/serverTimeOffset'), (s) => { c.offset = Number(s.val() ?? 0); });
    return c;
  }
  serverNow(): number { return Date.now() + this.offset; }
  onConnection(fn: (up: boolean) => void): () => void { return this.api.onValue(this.api.ref(this.db, '.info/connected'), (s) => fn(s.val() === true)); }
  async fetchMeta(): Promise<ReleaseMeta | null> { return (await this.api.get(this.api.ref(this.db, 'meta'))).val() as ReleaseMeta | null; }
  async write(path: string, v: unknown): Promise<void> { await this.api.set(this.api.ref(this.db, path), v); }
  async read<T>(path: string): Promise<T | null> { return (await this.api.get(this.api.ref(this.db, path))).val() as T | null; }
  stamp(): object { return this.api.serverTimestamp(); }
  async topScores<T>(path: string, child: string, n: number): Promise<T[]> {
    const a = this.api;
    const s = await a.get(a.query(a.ref(this.db, path), a.orderByChild(child), a.limitToLast(n)));
    const out: T[] = [];
    s.forEach((x) => { out.push(x.val() as T); });
    return out.reverse();
  }

  // ── 房間 ──
  async createRoom(roomId: string, mode: GameMode, seed: number, name: string, version: string): Promise<void> {
    const a = this.api;
    await a.set(a.ref(this.db, `rooms/${roomId}/meta`), { hostUid: this.uid, mode, seed, clientVersion: version, status: 'LOBBY', createdAt: a.serverTimestamp() });
    await this.enterRoom(roomId, name);
  }
  async enterRoom(roomId: string, name: string): Promise<void> {
    const a = this.api, r = a.ref(this.db, `rooms/${roomId}/members/${this.uid}`);
    await a.set(r, { name, online: true, joinedAt: a.serverTimestamp() });
    await a.onDisconnect(a.child(r, 'online')).set(false);
  }
  async markOnline(roomId: string): Promise<void> { const a = this.api, r = a.ref(this.db, `rooms/${roomId}/members/${this.uid}/online`); await a.set(r, true); await a.onDisconnect(r).set(false); }
  watchRoom(roomId: string, fn: (meta: RoomMeta | null, members: Record<string, RoomMember>) => void): () => void {
    const a = this.api;
    let meta: RoomMeta | null = null, members: Record<string, RoomMember> = {};
    const o1 = a.onValue(a.ref(this.db, `rooms/${roomId}/meta`), (s) => { meta = s.val() as RoomMeta | null; fn(meta, members); });
    const o2 = a.onValue(a.ref(this.db, `rooms/${roomId}/members`), (s) => { members = (s.val() ?? {}) as Record<string, RoomMember>; fn(meta, members); });
    return () => { o1(); o2(); };
  }
  async setStatus(roomId: string, status: RoomMeta['status']): Promise<void> { await this.write(`rooms/${roomId}/meta/status`, status); }
  /** 接任房主：規則只允許在原房主離線時改寫 */
  async claimHost(roomId: string): Promise<void> { await this.write(`rooms/${roomId}/meta/hostUid`, this.uid); }

  transport(roomId: string): Transport {
    const a = this.api, base = `rooms/${roomId}`, uid = this.uid;
    const fns = new Set<(m: NetMessage) => void>();
    const emit = (m: NetMessage): void => { for (const f of [...fns]) f(m); };
    const parse = (raw: unknown): NetMessage | null => { try { return JSON.parse(String((raw as { d?: string })?.d ?? '')) as NetMessage; } catch { return null; } };
    const since = this.serverNow() - 1500;
    const recent = (path: string) => a.query(a.ref(this.db, path), a.orderByChild('at'), a.startAt(since));
    const offs = [
      a.onChildAdded(recent(`${base}/steps`), (s) => { const m = parse(s.val()); if (m) emit(m); }),
      a.onChildAdded(recent(`${base}/direct/${uid}`), (s) => { const m = parse(s.val()); if (m) emit(m); void a.remove(s.ref); }),
      // 訂閱全部意圖僅房主有權限；非房主會被規則拒絕，屬預期行為
      a.onChildAdded(a.ref(this.db, `${base}/intents`), (g) => { offs.push(a.onChildAdded(recent(`${base}/intents/${g.key}`), (s) => { const m = parse(s.val()); if (m && (m.k === 'intent' || m.k === 'hb' || m.k === 'resync') && m.from === g.key) emit(m); })); }, () => undefined),
    ];
    const push = (path: string, m: NetMessage): void => { void a.push(a.ref(this.db, path), { d: JSON.stringify(m), at: a.serverTimestamp() }).catch((e: unknown) => console.warn('[rtdb]', e)); };
    return {
      selfId: uid,
      toHost: (m) => push(`${base}/intents/${uid}`, m),
      broadcast: (m) => { if ('to' in m) push(`${base}/direct/${m.to}`, m); else if (m.k === 'step') void a.set(a.ref(this.db, `${base}/steps/${m.seq}`), { d: JSON.stringify(m), at: a.serverTimestamp() }); },
      onMessage: (fn) => { fns.add(fn); return () => fns.delete(fn); },
      close: () => { for (const o of offs) o(); fns.clear(); },
    };
  }
}
