import { describe, expect, it } from 'vitest';
import { stateHash } from '../src/core/serializer';
import { electHost, netNext, type NetEvent, type NetState } from '../src/core/stateMachines/netSessionFsm';
import type { GameMode, TournamentAction } from '../src/core/types';
import { LoopbackHub } from '../src/network/localLoopback';
import { ClientSession, HostSession } from '../src/network/roomProtocol';
import { chooseCombatAction } from '../src/rules/ai/botCombatPolicy';
import { botPickStarter, botStreetAction } from '../src/rules/ai/botDraftPolicy';

function room(ids: string[], mode: GameMode = 'PVP_4P') {
  const hub = new LoopbackHub();
  hub.hostId = ids[0]!;
  const host = new HostSession({ mode, seed: 99, seats: ids.map((id) => ({ id, name: id })), version: '1', transport: hub.connect(ids[0]!) });
  const rejects: string[] = [];
  const clients = ids.map((id) => { const c = new ClientSession(id, hub.connect(id), '1', { onEvents: () => undefined, onReset: () => undefined, onReject: (r) => rejects.push(r) }); c.join({ state: host.state, seq: host.seq }); return c; });
  return { hub, host, clients, rejects };
}
/** 用 AI 決策代替真人輸入，但一律走 intent */
function humanMove(c: ClientSession): TournamentAction | null {
  const t = c.state!, me = c.me()!;
  if (t.phase === 'DRAFT_STARTER') return me.charId ? null : { t: 'DRAFT_STARTER', p: me.id, charId: botPickStarter(t, me) };
  if (t.phase === 'ROUND_RESULT') return me.alive && !me.ready ? { t: 'READY', p: me.id } : null;
  if (t.phase === 'STREET_SCROLL' && me.alive && !me.street.combatId && me.street.idx < me.street.stops.length) return botStreetAction(t, me);
  const mc = c.myCombat();
  const s = mc && t.combats[mc.id];
  if (!s || s.phase === 'COMBAT_END') return null;
  if ((s.phase === 'COUNTER_WINDOW' ? s.window!.responder : s.active) !== mc.seat) return null;
  return { t: 'COMBAT', combatId: mc.id, a: chooseCombatAction(s, mc.seat) };
}

describe('房主權威協議', () => {
  it('兩位真人＋AI 補位打完整場，所有客戶端雜湊一致', () => {
    const { host, clients, rejects } = room(['b', 'a']);
    host.start();
    let now = 0;
    for (let i = 0; i < 40000 && host.state.phase !== 'MATCH_FINISHED'; i++) {
      now += 700;
      for (const c of clients) { c.heartbeat(); const m = humanMove(c); if (m) c.send(m); }
      host.tick(now);
    }
    expect(host.state.phase).toBe('MATCH_FINISHED');
    expect(rejects).toEqual([]);
    for (const c of clients) { expect(c.desyncs).toBe(0); expect(stateHash(c.state)).toBe(stateHash(host.state)); }
  });
  it('拒絕冒名、越權、過期序號；重送去重', () => {
    const { host, clients, rejects } = room(['a', 'b']);
    host.start();
    clients[1]!.send({ t: 'DRAFT_STARTER', p: 'a', charId: 'yourui' });
    clients[1]!.send({ t: 'FORCE_DEFAULTS' });
    clients[1]!.send({ t: 'SET_CONTROL', p: 'a', ai: true });
    expect(rejects).toEqual(Array(3).fill('不能替其他玩家行動'));
    const intent = { k: 'intent', from: 'b', actionId: 'x1', seq: 50, clientVersion: '1', action: { t: 'DRAFT_STARTER', p: 'b', charId: 'yourui' } } as const;
    host.receive(intent); const s = host.seq; host.receive(intent);
    expect(host.seq).toBe(s);
    host.receive({ ...intent, actionId: 'x2', seq: 3 });
    expect(rejects.at(-1)).toBe('動作序號過期');
  });
  it('廣播遭竄改 → 雜湊不符 → 自動 Resync', () => {
    const { hub, host, clients } = room(['a', 'b']);
    host.start();
    let once = true;
    hub.tamper = (to, m) => (to === 'b' && m.k === 'step' && once ? ((once = false), { ...m, hash: 'bad' }) : m);
    clients[0]!.send({ t: 'DRAFT_STARTER', p: 'a', charId: 'yourui' });
    expect(clients[1]!.desyncs).toBe(1);
    expect(clients[1]!.net).toBe('SYNCED');
    expect(stateHash(clients[1]!.state)).toBe(stateHash(host.state));
  });
  it('漏收一個 step 也會重新同步', () => {
    const { hub, host, clients } = room(['a', 'b']);
    host.start();
    let drop = true;
    hub.tamper = (to, m) => (to === 'b' && m.k === 'step' && drop ? ((drop = false), null) : m);
    clients[0]!.send({ t: 'DRAFT_STARTER', p: 'a', charId: 'yourui' });
    clients[1]!.send({ t: 'DRAFT_STARTER', p: 'b', charId: 'yanxu' });
    expect(stateHash(clients[1]!.state)).toBe(stateHash(host.state));
  });
  it('斷線逾 6 秒由 AI 接管，重連收回控制', () => {
    const { host, clients } = room(['a', 'b']);
    host.start();
    host.tick(0); clients.forEach((c) => c.heartbeat());
    clients[0]!.heartbeat(); host.tick(5900);
    expect(host.state.players[1]!.aiTakeover).toBe(false);
    clients[0]!.heartbeat(); host.tick(6100);
    expect(host.state.players[1]!.aiTakeover).toBe(true);
    clients[1]!.heartbeat();
    expect(host.state.players[1]!.aiTakeover).toBe(false);
  });
  it('房主遷移：字典序最小的存活在線者接任，狀態延續', () => {
    const { hub, host, clients } = room(['c', 'a', 'b']);
    host.start();
    host.close(); hub.online.delete('c');
    const next = electHost(['c', 'a', 'b'].map((id) => ({ id, alive: true, online: hub.online.has(id), isBot: false })));
    expect(next).toBe('a');
    hub.hostId = next!;
    const a = clients[1]!;
    const h2 = new HostSession({ mode: 'PVP_4P', seed: 99, seats: [], version: '1', transport: hub.connect('a'), resume: { state: a.state!, seq: a.seq } });
    clients[2]!.hostChanged();
    clients[2]!.send({ t: 'DRAFT_STARTER', p: 'b', charId: 'yanxu' });
    expect(h2.state.players.find((p) => p.id === 'b')!.charId).toBe('yanxu');
    expect(stateHash(clients[2]!.state)).toBe(stateHash(h2.state));
  });
  it('PvP 房間在協議層也帶不進天賦', () => {
    const hub = new LoopbackHub(); hub.hostId = 'a';
    const h = new HostSession({ mode: 'PVP_4P', seed: 1, seats: [{ id: 'a', name: 'a', talents: { VITALITY: 3 } }], version: '1', transport: hub.connect('a') });
    expect(h.state.players[0]!.talents.VITALITY).toBe(0);
  });
  it('netSessionFsm 路徑', () => {
    expect(['JOIN', 'SNAPSHOT_OK', 'HASH_MISMATCH', 'SNAPSHOT_OK', 'LINK_LOST', 'TAKEOVER_TIMEOUT', 'LINK_BACK', 'SNAPSHOT_OK'].reduce<NetState>((s, e) => netNext(s, e as NetEvent), 'IDLE')).toBe('SYNCED');
  });
});
