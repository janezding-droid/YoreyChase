/**
 * 房主權威協議：客戶端只送 PlayerIntent；房主驗證後執行 reducer，廣播 { seq, action, stateHash }。
 * 客戶端以相同 reducer 重放並比對雜湊，不符即要求快照重新同步。
 */
import { NET } from '../config/appConfig';
import { reduce, checkTournamentAction } from '../core/reducer';
import { restoreSnapshot, stateHash, takeSnapshot, type ReplayLog, type Snapshot } from '../core/serializer';
import { netNext, type NetState } from '../core/stateMachines/netSessionFsm';
import { alivePlayers, combatOf, createTournament, findPlayer, isAiControlled, seatIsAi, seatOwner, type SeatSetup } from '../core/stateMachines/tournamentFsm';
import type { GameMode, TournamentAction, TournamentEvent, TournamentState } from '../core/types';
import { actingSeat, nextBotMove } from '../rules/ai/botDriver';
import { isCompetitive } from '../rules/modeGuard';

export interface PlayerIntent { k: 'intent'; from: string; actionId: string; seq: number; clientVersion: string; action: TournamentAction }
export type NetMessage =
  | PlayerIntent
  | { k: 'step'; seq: number; action: TournamentAction; hash: string }
  | { k: 'reject'; to: string; actionId: string; reason: string }
  | { k: 'resync'; from: string }
  | { k: 'snapshot'; to: string; snap: Snapshot }
  | { k: 'hb'; from: string };

export interface Transport {
  readonly selfId: string;
  /** 送給房主 */
  toHost(m: NetMessage): void;
  /** 房主廣播；帶 to 的訊息只送該玩家 */
  broadcast(m: NetMessage): void;
  onMessage(fn: (m: NetMessage) => void): () => void;
  close(): void;
}

/** 動作主體必須是發送者本人；戰鬥動作還必須對應本人座位 */
export function intentOwner(t: TournamentState, a: TournamentAction): string | null {
  switch (a.t) {
    case 'DRAFT_STARTER': case 'STREET_CHOOSE': case 'READY': return a.p;
    case 'COMBAT': { if (!t.pairings.some((x) => x.combatId === a.combatId)) return null; const o = seatOwner(t, a.combatId, a.a.p); return o.ghost || o.boss ? null : o.id; }
    default: return null; // START / FORCE_DEFAULTS / SET_CONTROL / SUBMITTED 僅房主可發
  }
}

export interface HostOptions {
  mode: GameMode; seed: number; seats: SeatSetup[]; version: string; transport: Transport;
  /** 本機模式：演出播放中時暫停 AI 與倒數 */
  busy?: () => boolean;
  /** 對客戶端版本的檢查（連線房必填） */
  acceptVersion?: (v: string) => boolean;
  resume?: { state: TournamentState; seq: number };
}
export type SpectateMode = 'ASK' | 'WATCH' | 'SKIP';

export class HostSession {
  state: TournamentState;
  seq = 0;
  readonly log: TournamentAction[] = [];
  spectate: SpectateMode = 'ASK';
  private readonly seen = new Set<string>();
  private readonly lastSeen = new Map<string, number>();
  private readonly lastSeq = new Map<string, number>();
  private readonly off: () => void;
  private readonly timers = new Map<string, number>();
  private nextBotAt = 0;
  private phaseAt = -1;
  private now = 0;
  readonly setup: ReplayLog['setup'];

  constructor(private readonly o: HostOptions) {
    this.state = o.resume?.state ?? createTournament(o.mode, o.seed, o.seats);
    this.seq = o.resume?.seq ?? 0;
    this.setup = { mode: o.mode, seed: o.seed, players: this.state.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot })) };
    this.off = o.transport.onMessage((m) => this.receive(m));
  }
  start(): void { this.apply({ t: 'START' }); }
  close(): void { this.off(); }

  private apply(action: TournamentAction): TournamentEvent[] {
    const phase = this.state.phase;
    const r = reduce(this.state, action);
    this.state = r.state;
    this.seq += 1;
    this.log.push(action);
    if (this.state.phase !== phase) this.phaseAt = -1;
    this.o.transport.broadcast({ k: 'step', seq: this.seq, action, hash: stateHash(this.state) });
    return r.events;
  }
  private reject(m: PlayerIntent, reason: string): void { this.o.transport.broadcast({ k: 'reject', to: m.from, actionId: m.actionId, reason }); }

  receive(m: NetMessage): void {
    if (m.k === 'hb') { this.touch(m.from); return; }
    if (m.k === 'resync') { this.touch(m.from); this.o.transport.broadcast({ k: 'snapshot', to: m.from, snap: takeSnapshot(this.state, this.seq) }); return; }
    if (m.k !== 'intent') return;
    if (!this.state.players.some((p) => p.id === m.from && !p.isBot)) return;
    if (this.seen.has(m.actionId)) return; // 重送去重
    this.seen.add(m.actionId);
    this.touch(m.from);
    if (this.o.acceptVersion && !this.o.acceptVersion(m.clientVersion)) return this.reject(m, '版本過舊，請更新後再試');
    if (m.seq <= (this.lastSeq.get(m.from) ?? -1)) return this.reject(m, '動作序號過期');
    this.lastSeq.set(m.from, m.seq);
    if (intentOwner(this.state, m.action) !== m.from) return this.reject(m, '不能替其他玩家行動');
    const legal = checkTournamentAction(this.state, m.action);
    if (!legal.ok) return this.reject(m, legal.reason);
    this.apply(m.action);
    this.nextBotAt = this.now + NET.botDelayMs;
  }
  private touch(id: string): void {
    this.lastSeen.set(id, this.now);
    const p = this.state.players.find((x) => x.id === id);
    if (p?.aiTakeover) this.apply({ t: 'SET_CONTROL', p: id, ai: false });
  }

  /** 由外部時鐘驅動；每次最多花 budget 步，避免卡住畫面 */
  tick(nowMs: number, budget = 60): void {
    this.now = nowMs;
    const t = this.state;
    const pvp = isCompetitive(t.mode);
    if (pvp) for (const p of t.players) {
      if (p.isBot || p.aiTakeover) continue;
      const seen = this.lastSeen.get(p.id);
      if (seen === undefined) this.lastSeen.set(p.id, nowMs);
      else if (nowMs - seen > NET.aiTakeoverMs) this.apply({ t: 'SET_CONTROL', p: p.id, ai: true });
    }
    if (this.phaseAt < 0) this.phaseAt = nowMs;
    const humansAlive = alivePlayers(this.state).some((p) => !p.isBot);
    const spectating = !humansAlive && !pvp;
    if (spectating && this.spectate === 'ASK' && this.state.phase !== 'MATCH_FINISHED') return;

    for (let i = 0; i < budget; i++) {
      const held = new Set<string>();
      const watchId = spectating && this.spectate === 'WATCH' ? this.state.pairings.find((x) => this.state.combats[x.combatId]?.phase !== 'COMBAT_END')?.combatId : undefined;
      let mv = nextBotMove(this.state);
      // 先消化沒有人在看的 AI 對戰，再處理需要節奏的那一場
      while (mv && mv.combatId && (mv.watched || mv.combatId === watchId) && !(this.canPace(nowMs))) { held.add(mv.combatId); mv = nextBotMove(this.state, held); }
      if (!mv) break;
      const paced = mv.watched || mv.combatId === watchId;
      this.apply(mv.action);
      if (paced) { this.nextBotAt = nowMs + NET.botDelayMs; break; }
    }
    // 本次迴圈可能剛好淘汰最後一位真人，必須重新判斷
    const watching = !pvp && !alivePlayers(this.state).some((p) => !p.isBot);
    if (watching && this.spectate === 'ASK') return;
    this.enforceTimers(nowMs, pvp, watching);
  }
  private canPace(now: number): boolean { return now >= this.nextBotAt && !this.o.busy?.(); }

  private enforceTimers(now: number, pvp: boolean, spectating: boolean): void {
    const t = this.state;
    if (t.phase === 'ROUND_RESULT') {
      const waiting = alivePlayers(t).some((p) => !isAiControlled(p) && !p.ready);
      if (!waiting && (!spectating || this.spectate === 'SKIP' || (!this.o.busy?.() && now - this.phaseAt > 2600))) { this.apply({ t: 'READY', p: t.players[0]!.id }); return; }
      if (pvp && now - this.phaseAt > NET.resultLimitMs) this.apply({ t: 'FORCE_DEFAULTS' });
      return;
    }
    if (pvp && t.phase === 'DRAFT_STARTER' && now - this.phaseAt > NET.draftLimitMs) { this.apply({ t: 'FORCE_DEFAULTS' }); return; }
    if (pvp && t.phase === 'STREET_SCROLL' && now - this.phaseAt > NET.streetLimitMs) { this.apply({ t: 'FORCE_DEFAULTS' }); return; }
    // 反制窗與回合時限：每場戰鬥每個「等待真人」的時刻各自計時
    for (const pr of t.pairings) {
      const c = this.state.combats[pr.combatId];
      if (!c) continue;
      const seat = actingSeat(c);
      const key = pr.combatId;
      if (seat === null || seatIsAi(this.state, pr.combatId, seat)) { this.timers.delete(key); continue; }
      const counter = c.phase === 'COUNTER_WINDOW';
      const mark = `${key}|${counter ? `w${c.window!.targetId}` : `t${c.turn}-${c.active}`}`;
      const since = this.timers.get(mark);
      if (since === undefined) {
        // 本機模式等演出播完才開始倒數
        if (counter && this.o.busy?.()) continue;
        for (const k of this.timers.keys()) if (k.startsWith(`${key}|`)) this.timers.delete(k);
        this.timers.set(mark, now);
        continue;
      }
      if (counter && now - since > c.window!.durationMs + NET.counterGraceMs) this.apply({ t: 'COMBAT', combatId: key, a: { t: 'PASS_COUNTER', p: seat } });
      else if (!counter && pvp && now - since > NET.turnLimitMs) this.apply({ t: 'COMBAT', combatId: key, a: { t: 'END_TURN', p: seat } });
    }
  }
  /** 比賽結束後由房主標記已提交 */
  markSubmitted(): void { if (this.state.phase === 'MATCH_FINISHED') this.apply({ t: 'SUBMITTED' }); }
}

export interface ClientHooks { onEvents: (evs: TournamentEvent[], state: TournamentState) => void; onReset: (s: TournamentState) => void; onReject: (reason: string) => void; onNet?: (s: NetState) => void }

export class ClientSession {
  state: TournamentState | null = null;
  seq = 0;
  net: NetState = 'IDLE';
  desyncs = 0;
  private intentSeq = 0;
  private readonly off: () => void;
  private asked = false;
  constructor(readonly selfId: string, private readonly tr: Transport, private readonly version: string, private readonly hooks: ClientHooks, private readonly salt = '') {
    this.off = tr.onMessage((m) => this.receive(m));
  }
  /** 本機直接給初始狀態；連線模式不帶參數，改向房主要快照 */
  join(initial?: { state: TournamentState; seq: number }): void {
    this.setNet('JOIN');
    if (initial) { this.state = initial.state; this.seq = initial.seq; this.setNet('SNAPSHOT_OK'); this.hooks.onReset(initial.state); }
    else this.resync();
  }
  private setNet(e: Parameters<typeof netNext>[1]): void { const n = netNext(this.net, e); if (n !== this.net) { this.net = n; this.hooks.onNet?.(n); } }
  resync(): void { this.asked = true; this.tr.toHost({ k: 'resync', from: this.selfId }); }
  link(up: boolean): void { this.setNet(up ? 'LINK_BACK' : 'LINK_LOST'); if (up) this.resync(); }
  hostChanged(): void { this.setNet('HOST_LOST'); this.setNet('HOST_ELECTED'); this.resync(); }
  heartbeat(): void { this.tr.toHost({ k: 'hb', from: this.selfId }); }
  send(action: TournamentAction): void {
    const seq = this.intentSeq++;
    this.tr.toHost({ k: 'intent', from: this.selfId, actionId: `${this.selfId}${this.salt}:${seq}`, seq, clientVersion: this.version, action });
  }
  receive(m: NetMessage): void {
    if (m.k === 'reject') { if (m.to === this.selfId) this.hooks.onReject(m.reason); return; }
    if (m.k === 'snapshot') {
      if (m.to !== this.selfId) return;
      try { this.state = restoreSnapshot(m.snap); this.seq = m.snap.seq; this.asked = false; this.setNet('SNAPSHOT_OK'); this.hooks.onReset(this.state); } catch { this.resync(); }
      return;
    }
    if (m.k !== 'step' || !this.state) return;
    if (m.seq <= this.seq) return;
    if (m.seq !== this.seq + 1) { this.mismatch(); return; }
    try {
      const r = reduce(this.state, m.action);
      if (stateHash(r.state) !== m.hash) { this.mismatch(); return; }
      this.state = r.state;
      this.seq = m.seq;
      this.hooks.onEvents(r.events, r.state);
    } catch { this.mismatch(); }
  }
  private mismatch(): void { if (this.asked) return; this.desyncs++; this.setNet('HASH_MISMATCH'); this.resync(); }
  myCombat(): { id: string; seat: 0 | 1 } | null { return this.state ? combatOf(this.state, this.selfId) : null; }
  me(): ReturnType<typeof findPlayer> | null { return this.state?.players.find((p) => p.id === this.selfId) ?? null; }
  close(): void { this.off(); this.setNet('CLOSE'); }
}
