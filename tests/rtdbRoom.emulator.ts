/** 兩個客戶端透過真的 RTDB 模擬器＋正式安全規則打完整場：npm run test:rules 會一併執行。 */
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import * as api from 'firebase/database';
import { stateHash } from '../src/core/serializer';
import type { TournamentAction } from '../src/core/types';
import { FirebaseClient } from '../src/network/firebaseClient';
import { entryFrom, submitOnline } from '../src/network/leaderboardService';
import { ClientSession, HostSession } from '../src/network/roomProtocol';
import { verifyVersion } from '../src/network/versionGate';
import { chooseCombatAction } from '../src/rules/ai/botCombatPolicy';
import { botPickStarter, botStreetAction } from '../src/rules/ai/botDraftPolicy';

const env = await initializeTestEnvironment({ projectId: 'youi-room', database: { host: '127.0.0.1', port: 9000, rules: readFileSync('firebase/database.rules.json', 'utf8') } });
await env.withSecurityRulesDisabled(async (c) => { await api.set(api.ref(c.database(), '/'), { meta: { releaseInfo: { latestVersion: '1.0.0', latestReleasedAtMs: Date.now() - 1000, minAllowedVersion: '1.0.0' }, releases: { '1_0_0': { releasedAtMs: Date.now() - 1000 } } } }); });
const make = (uid: string): FirebaseClient => { const c = new (FirebaseClient as unknown as new (db: unknown, a: typeof api) => FirebaseClient)(env.authenticatedContext(uid).database(), api); c.uid = uid; return c; };
const sleep = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
const a = make('hostA'), b = make('guestB');
const gate = await verifyVersion(a, '1.0.0');
if (!gate.ok) throw new Error(gate.message);
await a.createRoom('TEST1', 'PVP_4P', 4242, '阿甲', '1.0.0');
await b.enterRoom('TEST1', '阿乙');
const ta = a.transport('TEST1'), tb = b.transport('TEST1');
await sleep(300);
const host = new HostSession({ mode: 'PVP_4P', seed: 4242, seats: [{ id: 'hostA', name: '阿甲' }, { id: 'guestB', name: '阿乙' }], version: '1.0.0', transport: ta, acceptVersion: (v) => v === '1.0.0' });
await a.setStatus('TEST1', 'PLAYING');
const rejects: string[] = [];
const hooks = { onEvents: () => undefined, onReset: () => undefined, onReject: (r: string) => { rejects.push(r); } };
const ca = new ClientSession('hostA', ta, '1.0.0', hooks), cb = new ClientSession('guestB', tb, '1.0.0', hooks);
ca.join({ state: host.state, seq: 0 }); cb.join();
await sleep(400);
host.start();
const move = (c: ClientSession): TournamentAction | null => {
  const t = c.state, m = c.me(); if (!t || !m) return null;
  if (t.phase === 'DRAFT_STARTER') return m.charId ? null : { t: 'DRAFT_STARTER', p: m.id, charId: botPickStarter(t, m) };
  if (t.phase === 'ROUND_RESULT') return m.alive && !m.ready ? { t: 'READY', p: m.id } : null;
  if (t.phase === 'STREET_SCROLL' && m.alive && !m.street.combatId && m.street.idx < m.street.stops.length) return botStreetAction(t, m);
  const mc = c.myCombat(), s = mc && t.combats[mc.id];
  if (!s || s.phase === 'COMBAT_END') return null;
  return (s.phase === 'COUNTER_WINDOW' ? s.window!.responder : s.active) === mc.seat ? { t: 'COMBAT', combatId: mc.id, a: chooseCombatAction(s, mc.seat) } : null;
};
let now = 0; const sent = new Map<ClientSession, number>(); const t0 = Date.now();
while (host.state.phase !== 'MATCH_FINISHED' && Date.now() - t0 < 150_000) {
  now += 700;
  for (const c of [ca, cb]) { if (now % 2100 === 0) c.heartbeat(); if (sent.get(c) === c.seq) continue; const m = move(c); if (m) { sent.set(c, c.seq); c.send(m); } }
  host.tick(now, 400);
  await sleep(4);
}
await sleep(800);
const same = stateHash(cb.state) === stateHash(host.state) && stateHash(ca.state) === stateHash(host.state);
const g = await submitOnline(b, entryFrom(host.state, 'guestB', '1.0.0', 0));
console.log(`RTDB 實戰：${host.state.phase}，${host.seq} 步，雜湊一致 ${same}，不同步 ${ca.desyncs + cb.desyncs}，寫榜 ${g.ok}，拒絕 ${[...new Set(rejects)].join('、') || '無'}，${((Date.now() - t0) / 1000).toFixed(1)}s`);
const ok = host.state.phase === 'MATCH_FINISHED' && same && g.ok;
void env.cleanup().catch(() => undefined);
setTimeout(() => process.exit(ok ? 0 : 1), 300);
