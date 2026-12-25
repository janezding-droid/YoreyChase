/**
 * RTDB 安全規則攻擊測試（需要 Firebase Database Emulator 在 127.0.0.1:9000）：npm run test:rules
 * 不納入預設 vitest，因為需要 Java 與模擬器。
 */
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, get, serverTimestamp, set, update } from 'firebase/database';

const H = 3_600_000;
const now = Date.now();
const env = await initializeTestEnvironment({ projectId: 'youi-test', database: { host: '127.0.0.1', port: 9000, rules: readFileSync('firebase/database.rules.json', 'utf8') } });
let pass = 0, fail = 0;
const it = async (name: string, fn: () => Promise<unknown>): Promise<void> => { try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${(e as Error).message}`); } };
const seed = (lagMs: number) => env.withSecurityRulesDisabled(async (c) => { await set(ref(c.database(), '/'), { meta: { releaseInfo: { latestVersion: '1.2.0', latestReleasedAtMs: now, minAllowedVersion: '1.0.0' }, releases: { '1_1_0': { releasedAtMs: now - lagMs }, '1_2_0': { releasedAtMs: now } } } }); });
const db = (uid: string) => env.authenticatedContext(uid).database();
const room = (hostUid: string, v = '1.2.0', x = {}) => ({ hostUid, mode: 'PVP_4P', seed: 7, clientVersion: v, status: 'LOBBY', createdAt: serverTimestamp(), ...x });
const member = (x = {}) => ({ name: '阿柴', online: true, joinedAt: serverTimestamp(), ...x });
const score = (v = '1.2.0', x = {}) => ({ name: '阿柴', mode: 'PVP_4P', charId: 'yourui', placement: 1, wins: 4, rounds: 5, score: 300 + 160 + 25, matchSeed: 7, clientVersion: v, submittedAt: serverTimestamp(), ...x });

await seed(47 * H + 59 * 60_000);
await it('未登入不能建房', () => assertFails(set(ref(env.unauthenticatedContext().database(), 'rooms/r0/meta'), room('x'))));
await it('任何客戶端都不能改 meta/releases', () => assertFails(set(ref(db('a'), 'meta/releases/9_9_9'), { releasedAtMs: now })));
await it('不能替別人掛名房主', () => assertFails(set(ref(db('a'), 'rooms/r0/meta'), room('b'))));
await it('不在白名單的版本不能建房', () => assertFails(set(ref(db('a'), 'rooms/r0/meta'), room('a', '9.9.9'))));
await it('47h59m 的舊版可以建房', () => assertSucceeds(set(ref(db('a'), 'rooms/r1/meta'), room('a', '1.1.0'))));
await it('47h59m 的舊版可以寫榜', () => assertSucceeds(set(ref(db('a'), 'leaderboard/PVP_4P/a/m1'), score('1.1.0'))));
await it('成員可加入 LOBBY', async () => { await assertSucceeds(set(ref(db('a'), 'rooms/r1/members/a'), member())); await assertSucceeds(set(ref(db('b'), 'rooms/r1/members/b'), member())); });
await it('不能替別人加入', () => assertFails(set(ref(db('b'), 'rooms/r1/members/c'), member())));
await it('非房主不能寫 steps', () => assertFails(set(ref(db('b'), 'rooms/r1/steps/1'), { d: 'x', at: serverTimestamp() })));
await it('房主可寫 steps，且不可覆寫', async () => { const r = ref(db('a'), 'rooms/r1/steps/1'); await assertSucceeds(set(r, { d: 'x', at: serverTimestamp() })); await assertFails(set(r, { d: 'y', at: serverTimestamp() })); });
await it('房外人不能讀 steps', () => assertFails(get(ref(db('z'), 'rooms/r1/steps'))));
await it('不能冒名送 intent；非房主不能讀別人的 intent', async () => { await assertFails(set(ref(db('b'), 'rooms/r1/intents/a/i1'), { d: 'x', at: serverTimestamp() })); await assertSucceeds(set(ref(db('b'), 'rooms/r1/intents/b/i1'), { d: 'x', at: serverTimestamp() })); await assertFails(get(ref(db('b'), 'rooms/r1/intents/a'))); await assertSucceeds(get(ref(db('a'), 'rooms/r1/intents'))); });
await it('房主在線時不能搶房主', () => assertFails(set(ref(db('b'), 'rooms/r1/meta/hostUid'), 'b')));
await it('房主離線後成員可接任，房外人不行', async () => { await assertSucceeds(set(ref(db('a'), 'rooms/r1/members/a/online'), false)); await assertFails(set(ref(db('z'), 'rooms/r1/meta/hostUid'), 'z')); await assertSucceeds(set(ref(db('b'), 'rooms/r1/meta/hostUid'), 'b')); });
await it('種子建立後不可更改', () => assertFails(update(ref(db('b'), 'rooms/r1/meta'), { seed: 8 })));
await it('不能寫別人的排行榜路徑', () => assertFails(set(ref(db('b'), 'leaderboard/PVP_4P/a/m9'), score())));
await it('不能覆寫既有成績', () => assertFails(set(ref(db('a'), 'leaderboard/PVP_4P/a/m1'), score())));
await it('分數必須與名次／勝場／輪數吻合', () => assertFails(set(ref(db('a'), 'leaderboard/PVP_4P/a/m2'), score('1.2.0', { score: 99999 }))));
await it('自報時間戳被拒', () => assertFails(set(ref(db('a'), 'leaderboard/PVP_4P/a/m2'), score('1.2.0', { submittedAt: now - 1000 }))));
await it('夾帶額外欄位被拒', () => assertFails(set(ref(db('a'), 'leaderboard/PVP_4P/a/m2'), score('1.2.0', { hack: 1 }))));
await it('SOLO 不進線上榜', () => assertFails(set(ref(db('a'), 'leaderboard/SOLO_PRACTICE/a/m2'), score('1.2.0', { mode: 'SOLO_PRACTICE' }))));
await seed(48 * H + 60_000);
await it('48h01m 的舊版不能建房', () => assertFails(set(ref(db('a'), 'rooms/r2/meta'), room('a', '1.1.0'))));
await it('48h01m 的舊版不能寫榜', () => assertFails(set(ref(db('a'), 'leaderboard/PVP_4P/a/m3'), score('1.1.0'))));
await it('最新版照常寫榜', () => assertSucceeds(set(ref(db('a'), 'leaderboard/PVP_4P/a/m3'), score())));
await env.cleanup();
console.log(`RTDB 規則：${pass} 通過，${fail} 失敗`);
process.exit(fail ? 1 : 0);
