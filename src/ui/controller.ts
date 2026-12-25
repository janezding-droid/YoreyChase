/** 串接 session ↔ 3D 舞台 ↔ UI。事件依序演出，演完才更新畫面狀態。 */
import { BALANCE } from '../data/balance';
import { getCard } from '../data/cards';
import { getCharacter } from '../data/roster';
import { appGateNext, type AppGateEvent } from '../core/stateMachines/appGateFsm';
import { checkCombatAction } from '../core/stateMachines/combatFsm';
import { electHost } from '../core/stateMachines/netSessionFsm';
import { combatOf } from '../core/stateMachines/tournamentFsm';
import { stateHash, type ReplayLog } from '../core/serializer';
import type { CombatAction, CombatEvent, GameMode, TournamentAction, TournamentEvent, TournamentState } from '../core/types';
import type { FactionId } from '../data/factions';
import { NET, readFirebaseEnv } from '../config/appConfig';
import { APP_VERSION } from '../config/versionInfo';
import { SynthEngine } from '../audio/synthEngine';
import type { FirebaseClient, RoomMember, RoomMeta } from '../network/firebaseClient';
import { entryFrom, saveLocal, submitOnline } from '../network/leaderboardService';
import { LoopbackHub } from '../network/localLoopback';
import { ClientSession, HostSession, type SpectateMode, type Transport } from '../network/roomProtocol';
import { evaluateVersion, verifyVersion, type ReleaseMeta } from '../network/versionGate';
import type { GameStage } from '../render/stage';
import * as S from './store';

interface Batch { evs: TournamentEvent[]; state: TournamentState }
const sleep = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });

export class GameController {
  readonly audio = new SynthEngine();
  readonly hub = new LoopbackHub();
  stage!: GameStage;
  host: HostSession | null = null;
  client: ClientSession | null = null;
  private fb: FirebaseClient | null = null;
  private meta: ReleaseMeta | null = null;
  private tr: Transport | null = null;
  private offRoom: (() => void) | null = null;
  private roomMeta: RoomMeta | null = null;
  private members: Record<string, RoomMember> = {};
  private queue: Batch[] = [];
  private pumping = false;
  private epoch = 0;
  private buffered: string | null = null;
  private lastHb = 0;
  private walking = -1;
  private finished = false;
  lastReplay: ReplayLog | null = null;
  /** 重播必須使用開局當下的天賦，而非之後加點的結果 */
  replayTalents = S.meta.value.talents;

  constructor() { S.muted.value = this.audio.muted; setInterval(() => this.tick(), 60); }

  // ── 啟動與版本閘門 ──
  private gate(e: AppGateEvent): void { S.gate.value = appGateNext(S.gate.value, e); }
  async boot(): Promise<void> {
    const env = readFirebaseEnv();
    this.gate({ t: 'BOOTED', hasBackend: !!env });
    if (!env) return;
    try {
      const { FirebaseClient } = await import('../network/firebaseClient');
      this.fb = await Promise.race([FirebaseClient.connect(env), sleep(9000).then(() => { throw new Error('連線逾時'); })]);
      this.gate({ t: 'AUTH_OK' });
      await this.recheck();
      this.fb.onConnection((up) => { if (this.client && S.room.value) { this.client.link(up); if (up) void this.fb!.markOnline(S.room.value.id); } });
    } catch (e) { console.warn('[net]', e); this.gate({ t: 'AUTH_FAIL' }); S.notify('連不上伺服器，已切換為單人練習', 'bad'); }
  }
  /** 配對與寫榜前都會重新呼叫 */
  async recheck(): Promise<boolean> {
    if (!this.fb) return false;
    if (S.gate.value !== 'CHECK_VERSION') this.gate({ t: 'RECHECK' });
    this.meta = await this.fb.fetchMeta().catch(() => null);
    const g = await verifyVersion(this.fb, APP_VERSION);
    this.gate({ t: g.ok ? 'VERSION_OK' : 'VERSION_BAD' });
    S.gateMessage.value = g.ok ? '' : g.message;
    return g.ok;
  }

  // ── 開局 ──
  startSolo(seed = (Math.random() * 2 ** 32) >>> 0): void {
    this.leave();
    const id = 'me';
    S.selfId.value = id;
    this.hub.hostId = id;
    this.replayTalents = { ...S.meta.value.talents };
    this.host = new HostSession({ mode: 'SOLO_PRACTICE', seed, seats: [{ id, name: S.settings.value.name, talents: S.meta.value.talents }], version: APP_VERSION, transport: this.hub.connect(id), busy: () => this.pumping || this.queue.length > 0 || this.walking >= 0 });
    this.client = this.makeClient(id, this.hub.connect(id));
    this.client.join({ state: this.host.state, seq: 0 });
    this.host.start();
  }
  private makeClient(id: string, tr: Transport): ClientSession {
    return new ClientSession(id, tr, APP_VERSION, {
      onEvents: (evs, state) => { this.queue.push({ evs, state }); void this.pump(); },
      onReset: (s) => { this.queue = []; this.resetView(s); },
      onReject: (r) => { this.buffered = null; this.audio.play('deny'); S.notify(r, 'bad'); },
      onNet: (n) => { S.netInfo.value = { ...S.netInfo.value, state: n }; },
    }, `-${Date.now().toString(36)}`);
  }
  /** 重新同步：略過演出直接重建畫面 */
  private resetView(s: TournamentState): void {
    this.epoch++;
    this.pumping = false;
    S.busy.value = false;
    S.shown.value = s;
    S.watchId.value = null; S.vitals.value = null; this.walking = -1; S.arrived.value = -1;
    const mc = combatOf(s, S.selfId.value);
    if (mc && s.combats[mc.id]?.phase !== 'COMBAT_END' && (s.phase === 'COMBAT' || s.phase === 'STREET_SCROLL')) this.openCombat(s, mc.id);
    this.afterBatch();
  }
  leave(): void {
    this.epoch++; this.finished = false;
    this.host?.close(); this.client?.close(); this.tr?.close(); this.offRoom?.();
    this.host = null; this.client = null; this.tr = null; this.offRoom = null; this.queue = []; this.pumping = false; this.buffered = null; this.walking = -1;
    S.shown.value = null; S.watchId.value = null; S.vitals.value = null; S.busy.value = false; S.selected.value = null; S.outcome.value = null; S.vsSplash.value = null; S.arrived.value = -1; S.spectate.value = 'NONE'; S.room.value = null; S.inspector.value = null;
  }

  // ── 連線房 ──
  async createRoom(mode: Exclude<GameMode, 'SOLO_PRACTICE'>): Promise<void> {
    if (!this.fb || !(await this.recheck())) return;
    const id = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
    try { await this.fb.createRoom(id, mode, (Math.random() * 2 ** 32) >>> 0, S.settings.value.name, APP_VERSION); this.enter(id); } catch (e) { console.warn(e); S.notify('建立房間失敗，請稍後再試', 'bad'); }
  }
  async joinRoom(code: string): Promise<void> {
    const id = code.trim().toUpperCase();
    if (!this.fb || !(await this.recheck())) return;
    const m = await this.fb.read<RoomMeta>(`rooms/${id}/meta`).catch(() => null);
    if (!m) { S.notify('找不到這個房號', 'bad'); return; }
    if (m.clientVersion !== APP_VERSION) { S.notify('房主的版本與你不同，請雙方都重新整理', 'bad'); return; }
    try { await this.fb.enterRoom(id, S.settings.value.name); this.enter(id); } catch { S.notify('房間已經開打或已滿', 'bad'); }
  }
  private enter(id: string): void {
    this.leave();
    const fb = this.fb!;
    S.selfId.value = fb.uid;
    this.tr = fb.transport(id);
    this.offRoom = fb.watchRoom(id, (meta, members) => {
      const oldHost = this.roomMeta?.hostUid;
      this.roomMeta = meta; this.members = members;
      S.room.value = { id, mode: meta?.mode ?? '', host: meta?.hostUid === fb.uid, members: Object.entries(members).sort((a, b) => a[1].joinedAt - b[1].joinedAt).map(([k, v]) => ({ id: k, name: v.name, online: v.online })) };
      if (meta?.status === 'PLAYING' && !this.client) { this.client = this.makeClient(fb.uid, this.tr!); this.client.join(); }
      if (oldHost && meta && meta.hostUid !== oldHost && this.client && !this.host) this.client.hostChanged();
      void this.maybeTakeOver(id);
    });
  }
  private async maybeTakeOver(id: string): Promise<void> {
    const m = this.roomMeta, st = this.client?.state;
    if (!m || !st || m.status !== 'PLAYING' || this.host || this.members[m.hostUid]?.online !== false) return;
    const next = electHost(st.players.map((p) => ({ id: p.id, alive: p.alive, isBot: p.isBot, online: this.members[p.id]?.online ?? false })));
    if (next !== this.fb!.uid) return;
    await sleep(NET.hostLostMs);
    if (this.members[this.roomMeta!.hostUid]?.online !== false || this.host || !this.client?.state) return;
    await this.fb!.claimHost(id);
    this.host = this.newHost(m, [], { state: this.client.state, seq: this.client.seq });
    S.notify('原房主離線，已由你接手主持');
  }
  private newHost(m: RoomMeta, seats: { id: string; name: string }[], resume?: { state: TournamentState; seq: number }): HostSession {
    return new HostSession({ mode: m.mode, seed: m.seed, seats, version: APP_VERSION, transport: this.tr!, resume, acceptVersion: (v) => v === APP_VERSION && evaluateVersion(v, this.meta, this.fb!.serverNow()).ok });
  }
  async startRoom(): Promise<void> {
    const r = S.room.value;
    if (!r?.host || !this.roomMeta || !(await this.recheck())) return;
    const cap = this.roomMeta.mode === 'PVP_8P' ? 8 : 4;
    this.host = this.newHost(this.roomMeta, r.members.filter((x) => x.online).slice(0, cap).map((x) => ({ id: x.id, name: x.name })));
    await this.fb!.setStatus(r.id, 'PLAYING');
    if (!this.client) { this.client = this.makeClient(this.fb!.uid, this.tr!); }
    this.client.join({ state: this.host.state, seq: this.host.seq });
    await sleep(1200); // 讓其他玩家先取得快照
    this.host.start();
  }

  // ── 時鐘 ──
  private tick(): void {
    const now = performance.now();
    try { this.host?.tick(now); } catch (e) { console.error('[host]', e); }
    if (this.client && S.room.value && now - this.lastHb > NET.heartbeatMs) { this.lastHb = now; this.client.heartbeat(); }
    if (this.host && !S.room.value) {
      const mine = this.host.state.players.find((p) => p.id === S.selfId.value);
      if (mine && !mine.alive && S.spectate.value === 'NONE' && !this.pumping && S.shown.value?.phase === 'ROUND_RESULT') S.spectate.value = 'ASK';
    }
  }
  setSpectate(m: Exclude<SpectateMode, 'ASK'>): void { S.spectate.value = m; if (this.host) this.host.spectate = m; }

  // ── 演出佇列 ──
  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    const epoch = this.epoch;
    while (this.queue.length) {
      const b = this.queue.shift()!;
      const watched = b.evs.some((e) => e.e === 'PHASE' || e.e === 'STREET_REWARD' || (e.e === 'COMBAT' && this.isMine(b.state, e.combatId)));
      if (watched) S.busy.value = true;
      try {
        for (const ev of b.evs) { await this.playEvent(ev, b.state); if (epoch !== this.epoch) return; }
      } catch (e) { console.error('[present]', e); }
      if (watched || !this.queue.length) S.shown.value = b.state;
      // 沒有獎勵的選項（例如先不招募）不會產生事件，仍必須推進到下一站
      if (watched || !this.queue.length) this.afterBatch();
    }
    this.pumping = false;
    S.busy.value = false;
    this.flushBuffer();
  }
  private isMine(s: TournamentState, combatId: string): boolean {
    if (combatOf(s, S.selfId.value)?.id === combatId) return true;
    if (S.spectate.value !== 'WATCH') return false;
    return (S.watchId.value ?? s.pairings.find((x) => s.combats[x.combatId]?.phase !== 'COMBAT_END')?.combatId) === combatId;
  }
  private async playEvent(ev: TournamentEvent, state: TournamentState): Promise<void> {
    switch (ev.e) {
      case 'COMBAT': {
        if (!this.isMine(state, ev.combatId)) return;
        if (ev.ev.e === 'COMBAT_START') { this.openCombat(state, ev.combatId); await this.vs(state, ev.combatId); }
        if (S.watchId.value !== ev.combatId) return;
        this.applyVitals(ev.ev);
        this.log(ev.ev, state, ev.combatId);
        await this.stage.present(ev.ev);
        if (ev.ev.e === 'COMBAT_END') {
          const win = ev.ev.winner === S.mySeat.value;
          if (S.iPlay.value) { S.outcome.value = win ? 'WIN' : 'LOSE'; this.audio.play(win ? 'win' : 'lose'); }
          await sleep(S.settings.value.fast ? 500 : 1100);
          S.outcome.value = null; S.watchId.value = null; S.vitals.value = null; S.selected.value = null;
        }
        return;
      }
      case 'STREET_REWARD': if (ev.p === S.selfId.value) { S.notify(ev.textZh, 'good'); this.audio.play('coin'); } return;
      case 'PHASE':
        S.selected.value = null;
        if (ev.phase === 'STREET_SCROLL') { S.arrived.value = -1; S.watchId.value = null; }
        return;
      case 'ELIMINATED': return;
    }
  }
  private openCombat(s: TournamentState, id: string): void {
    const c = s.combats[id]!;
    S.shown.value = s;
    S.watchId.value = id;
    S.feed.value = [];
    S.vitals.value = { hp: [c.players[0].maxHp, c.players[1].maxHp], shield: [c.players[0].shield, c.players[1].shield] };
    if (c.turn > 1 || c.phase !== 'PLAYER_MAIN') S.vitals.value = { hp: [c.players[0].hp, c.players[1].hp], shield: [c.players[0].shield, c.players[1].shield] };
    this.stage.setupCombat(S.mySeat.value, [[c.players[0].charId, ...c.players[0].deputies], [c.players[1].charId, ...c.players[1].deputies]]);
  }
  private async vs(s: TournamentState, id: string): Promise<void> {
    const c = s.combats[id]!, m = S.mySeat.value, a = c.players[m], b = c.players[m === 0 ? 1 : 0], pr = s.pairings.find((x) => x.combatId === id)!;
    S.vsSplash.value = { a: a.charId, b: b.charId, an: a.name, bn: b.name, label: pr.elite ? '擂台挑戰' : pr.ghost ? '鏡像對決' : `第 ${s.round} 輪對決` };
    await sleep(S.settings.value.fast ? 500 : 1150);
    S.vsSplash.value = null;
  }
  private log(e: CombatEvent, s: TournamentState, id: string): void {
    const c = s.combats[id]!, nm = (p: 0 | 1): string => getCharacter(c.players[p].charId).codeName, mine = (p: 0 | 1): boolean => p === S.mySeat.value;
    const card = (x: string): string => `「${getCard(x).nameZh}」`;
    if (e.e === 'CARD_PLAYED') S.pushFeed(mine(e.p), `${nm(e.p)}${e.kind === 'COUNTER' ? '反制：' : '打出'}${card(e.cardId)}`);
    else if (e.e === 'TRAP_TRIGGERED') S.pushFeed(mine(e.p), `${nm(e.p)}的蓋牌${card(e.cardId)}發動`);
    else if (e.e === 'TRAP_SET') S.pushFeed(mine(e.p), `${nm(e.p)}蓋下一張牌`);
    else if (e.e === 'NEGATED') S.pushFeed(mine(e.p), `${card(e.cardId)}被反制，無效`);
    else if (e.e === 'DAMAGE' && e.amount > 0) S.pushFeed(!mine(e.to), `${nm(e.to)}受到 ${e.amount} 傷害${e.kind === 'burn' ? '（灼燒）' : e.kind === 'poison' ? '（毒咒）' : e.kind === 'fatigue' ? '（疲勞）' : e.kind === 'thorns' ? '（反傷）' : ''}`);
  }
  private applyVitals(e: CombatEvent): void {
    const v = S.vitals.value;
    if (!v) return;
    const hp: [number, number] = [...v.hp], sh: [number, number] = [...v.shield];
    if (e.e === 'DAMAGE') { hp[e.to] = e.hp; sh[e.to] = e.shield; } else if (e.e === 'HEAL') hp[e.p] = e.hp; else if (e.e === 'SHIELD' || e.e === 'SHIELD_BREAK') sh[e.p] = e.shield; else return;
    S.vitals.value = { hp, shield: sh };
  }
  private afterBatch(): void {
    const s = S.shown.value;
    if (!s) return;
    const c = S.combat.value;
    if (c) S.vitals.value = { hp: [c.players[0].hp, c.players[1].hp], shield: [c.players[0].shield, c.players[1].shield] };
    S.netInfo.value = { ...S.netInfo.value, seq: this.client?.seq ?? 0, hash: stateHash(s), desyncs: this.client?.desyncs ?? 0 };
    if (c && !S.meta.value.seenHelp && S.iPlay.value) { S.helpOpen.value = true; S.setMeta({ seenHelp: true }); }
    const mine = S.me.value;
    if (s.phase === 'STREET_SCROLL' && mine?.alive && !mine.street.combatId && !S.watchId.value) void this.walk(mine.street.idx);
    if ((s.phase === 'MATCH_FINISHED' || s.phase === 'LEADERBOARD_SUBMIT') && !this.finished) { this.finished = true; void this.finish(s); }
  }
  private async walk(idx: number): Promise<void> {
    const mine = S.me.value!;
    if (this.walking === idx || S.arrived.value === idx) return;
    const stop = mine.street.stops[idx];
    if (!stop) { S.arrived.value = -1; return; }
    const epoch = this.epoch;
    this.walking = idx;
    const team = [mine.charId!, ...mine.deputies];
    this.stage.setupStreet(team, mine.street.stops.map((x) => x.kind), idx);
    await this.stage.walkTo(idx, stop.npcId);
    if (epoch !== this.epoch) return;
    this.walking = -1;
    S.arrived.value = idx;
  }
  private async finish(s: TournamentState): Promise<void> {
    const p = s.players.find((x) => x.id === S.selfId.value);
    if (this.host) this.lastReplay = { version: APP_VERSION, setup: this.host.setup, actions: [...this.host.log], finalHash: stateHash(s) };
    if (!p?.charId) return;
    const e = entryFrom(s, p.id, APP_VERSION, Date.now());
    saveLocal(e);
    if (s.mode === 'SOLO_PRACTICE') S.setMeta({ points: S.meta.value.points + Math.max(1, 5 - p.placement) });
    else if (this.fb) { const g = await submitOnline(this.fb, e).catch(() => ({ ok: false as const, message: '排行榜寫入失敗' })); S.notify(g.ok ? '成績已寫入排行榜' : g.message, g.ok ? 'good' : 'bad'); }
    this.host?.markSubmitted();
    if (S.room.value?.host) void this.fb?.setStatus(S.room.value.id, 'DONE');
  }

  // ── 玩家輸入 ──
  send(a: TournamentAction): void { this.client?.send(a); }
  private combatAction(a: CombatAction): void { const id = S.watchId.value; if (id) this.send({ t: 'COMBAT', combatId: id, a }); }
  /** 點一次選取，再點一次（或上滑）打出 */
  tapCard(uid: string): void {
    if (S.selected.value === uid) this.playCard(uid);
    else { S.selected.value = uid; this.audio.play('select'); this.aim(uid); }
  }
  aim(uid: string | null): void {
    const c = S.combat.value;
    const h = uid ? c?.players[S.mySeat.value].hand.find((x) => x.uid === uid) : null;
    if (!h) { this.stage.aim(null); return; }
    const d = getCard(h.cardId);
    this.stage.aim(d.type === 'ATTACK' || d.ops.some((o) => o.op === 'damage' || (o.op === 'status' && o.to === 'enemy')) ? 'ENEMY' : 'SELF', d.faction);
  }
  playCard(uid: string): void {
    const c = S.combat.value;
    if (!c || !S.iPlay.value) return;
    if (this.pumping || S.busy.value) { this.buffered = uid; return; }
    const legal = checkCombatAction(c, { t: 'PLAY_CARD', p: S.mySeat.value, uid });
    if (!legal.ok) { this.audio.play('deny'); S.notify(legal.reason, 'bad'); return; }
    S.selected.value = null; this.stage.aim(null);
    this.combatAction({ t: 'PLAY_CARD', p: S.mySeat.value, uid });
  }
  private flushBuffer(): void { const u = this.buffered; this.buffered = null; if (u && S.combat.value?.players[S.mySeat.value].hand.some((h) => h.uid === u)) this.playCard(u); }
  counter(uid: string): void { this.combatAction({ t: 'PLAY_COUNTER', p: S.mySeat.value, uid }); }
  pass(): void { this.combatAction({ t: 'PASS_COUNTER', p: S.mySeat.value }); }
  endTurn(): void {
    const c = S.combat.value;
    if (!c || !S.iPlay.value || c.phase !== 'PLAYER_MAIN' || c.active !== S.mySeat.value || S.busy.value) return;
    S.selected.value = null; this.stage.aim(null); this.audio.play('click');
    this.combatAction({ t: 'END_TURN', p: S.mySeat.value });
  }
  toggleAutoPass(): void { const c = S.combat.value; if (c && S.iPlay.value) { const on = !c.players[S.mySeat.value].autoPass; this.combatAction({ t: 'SET_AUTOPASS', p: S.mySeat.value, on }); S.notify(on ? '本回合不再詢問反制' : '恢復反制詢問'); } }
  convert(from: FactionId, to: FactionId): void { this.combatAction({ t: 'CONVERT_ORB', p: S.mySeat.value, from, to }); }
  pickStarter(charId: string): void { this.audio.play('bond'); this.send({ t: 'DRAFT_STARTER', p: S.selfId.value, charId }); }
  choose(stop: number, optionId: string): void { this.audio.play('click'); this.send({ t: 'STREET_CHOOSE', p: S.selfId.value, stop, optionId }); }
  ready(): void { this.audio.play('click'); this.send({ t: 'READY', p: S.selfId.value }); }
  toggleMute(): void { this.audio.setMuted(!this.audio.muted); S.muted.value = this.audio.muted; }

  // ── 除錯 ──
  /** 直接把目前戰鬥推進到疲勞死鬥（僅本機房主可用） */
  jumpFatigue(): void {
    const id = S.watchId.value;
    if (!this.host || S.room.value || !id) { S.notify('請先進入單人戰鬥', 'bad'); return; }
    const c = this.host.state.combats[id]!;
    c.turn = Math.max(c.turn, BALANCE.fatigueStartTurn);
    this.client!.resync();
  }
}
export const game = new GameController();
