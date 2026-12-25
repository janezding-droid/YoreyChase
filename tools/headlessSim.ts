/** Node 無頭平衡模擬：npm run sim -- --matches=200 --mode=PVP_4P --seed=42 [--json=out.json] */
import { writeFileSync } from 'node:fs';
import { deriveSeed } from '../src/core/rng';
import { stateHash } from '../src/core/serializer';
import { createTournament, stepTournament } from '../src/core/stateMachines/tournamentFsm';
import type { GameMode, TournamentState } from '../src/core/types';
import { getCharacter } from '../src/data/roster';
import { nextBotMove } from '../src/rules/ai/botDriver';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=') as [string, string]));
const matches = Number(args.matches ?? 200);
const mode = (args.mode ?? 'PVP_4P') as GameMode;
const seed = Number(args.seed ?? 42);
const MAX_STEPS = 60_000;

const chars = new Map<string, { fights: number; wins: number; champs: number; games: number }>();
const turns: number[] = [];
const rounds: number[] = [];
let exceptions = 0, deadlocks = 0, fights = 0, firstWins = 0, maxDepth = 0, windows = 0, counters = 0, traps = 0, ults = 0, fatigueFights = 0, elite = 0, eliteWins = 0, capped = 0;
const bonds = { fights: 0, wins: 0 };
const hashes: string[] = [];
const rec = (id: string) => chars.get(id) ?? chars.set(id, { fights: 0, wins: 0, champs: 0, games: 0 }).get(id)!;

function tally(t: TournamentState, combatId: string): void {
  const c = t.combats[combatId]!;
  const pr = t.pairings.find((x) => x.combatId === combatId)!;
  maxDepth = Math.max(maxDepth, c.maxDepthSeen);
  if (pr.elite) { elite++; if (c.winner === 0) eliteWins++; return; }
  fights++;
  turns.push(c.turn);
  if (c.turn + c.fatigueOffset >= 10) fatigueFights++;
  if (c.turn >= 40) capped++;
  if (c.winner === c.first) firstWins++;
  c.players.forEach((p, i) => {
    const r = rec(p.charId);
    r.fights++;
    if (c.winner === i) r.wins++;
    if (p.bonds.length) { bonds.fights++; if (c.winner === i) bonds.wins++; }
  });
}

const t0 = performance.now();
for (let m = 0; m < matches; m++) {
  const t = createTournament(mode, deriveSeed(seed, m), []);
  try {
    stepTournament(t, { t: 'START' });
    let steps = 0;
    while (t.phase !== 'MATCH_FINISHED') {
      if (++steps > MAX_STEPS) { deadlocks++; break; }
      const mv = nextBotMove(t);
      const action = mv?.action ?? (t.phase === 'ROUND_RESULT' ? { t: 'READY' as const, p: t.players[0]!.id } : null);
      if (!action) { deadlocks++; break; }
      const before = action.t === 'COMBAT' ? action.combatId : null;
      const pre = before ? t.combats[before] : null;
      const evs = stepTournament(t, action);
      for (const e of evs) if (e.e === 'COMBAT') {
        if (e.ev.e === 'COUNTER_WINDOW') windows++;
        if (e.ev.e === 'CARD_PLAYED' && e.ev.kind === 'COUNTER') counters++;
        if (e.ev.e === 'TRAP_TRIGGERED') traps++;
        if (e.ev.e === 'RESOLVE' && e.ev.isUlt) ults++;
      }
      if (before && pre?.phase === 'COMBAT_END' && t.combats[before]) tally(t, before);
    }
    rounds.push(t.round);
    for (const p of t.players) if (p.charId) { const r = rec(p.charId); r.games++; if (p.placement === 1) r.champs++; }
    hashes.push(stateHash(t));
  } catch (e) {
    exceptions++;
    console.error(`match ${m}:`, e);
  }
}
const avg = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const pct = (a: number, b: number): string => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
turns.sort((a, b) => a - b);
const table = [...chars].map(([id, r]) => ({ id, name: getCharacter(id).codeName, faction: getCharacter(id).faction, fights: r.fights, winRate: r.wins / r.fights, champRate: r.champs / Math.max(1, r.games) })).sort((a, b) => b.winRate - a.winRate);
const spread = table.length ? [table[table.length - 1]!.winRate, table[0]!.winRate] : [0, 0];
console.log(`\n模式 ${mode}｜種子 ${seed}｜${matches} 場賽事｜${((performance.now() - t0) / 1000).toFixed(1)}s`);
console.log(`例外 ${exceptions}｜死鎖 ${deadlocks}｜對戰 ${fights}｜回合硬上限 ${capped}`);
console.log(`平均輪數 ${avg(rounds).toFixed(2)}｜單場平均回合 ${avg(turns).toFixed(2)}（P50 ${turns[turns.length >> 1]}，P95 ${turns[Math.floor(turns.length * 0.95)]}，最長 ${turns[turns.length - 1]}）`);
console.log(`先攻勝率 ${pct(firstWins, fights)}｜進入疲勞 ${pct(fatigueFights, fights)}｜菁英戰 ${elite}，玩家勝率 ${pct(eliteWins, elite)}`);
console.log(`反制窗 ${windows}｜實際反制 ${counters}｜蓋牌觸發 ${traps}｜大招 ${ults}（每場 ${(ults / Math.max(1, fights + elite)).toFixed(2)}）｜最大堆疊深度 ${maxDepth}`);
console.log(`有雙生羈絆 ${bonds.fights} 次，勝率 ${pct(bonds.wins, bonds.fights)}`);
console.log(`角色單場勝率區間 ${(spread[0]! * 100).toFixed(1)}% ~ ${(spread[1]! * 100).toFixed(1)}%`);
for (const r of table) console.log(`  ${r.name}  ${r.faction.padEnd(8)}  場次 ${String(r.fights).padStart(4)}  勝率 ${(r.winRate * 100).toFixed(1).padStart(5)}%  奪冠 ${(r.champRate * 100).toFixed(1).padStart(5)}%`);
console.log(`整批雜湊 ${stateHash(hashes)}`);
if (args.json) writeFileSync(args.json, JSON.stringify({ mode, seed, matches, exceptions, deadlocks, fights, table }, null, 2));
if (exceptions || deadlocks) process.exit(1);
