/** 多人競逐淘汰賽制狀態機（SOLO_PRACTICE / PVP_4P / PVP_8P 共用） */
import { BALANCE } from '../../data/balance';
import { getBoss, getCharacter } from '../../data/roster';
import { PLAYABLE_ROSTER } from '../../data/roster/playableRoster';
import { getRelic } from '../../data/relics';
import { STREET_NAMES } from '../../data/streets';
import type { TalentLevels } from '../../data/metaTalents';
import { assertCompetitiveClean, sanitizeTalents, seatCount } from '../../rules/modeGuard';
import { activeBonds } from '../../rules/recruitRules';
import { applyEffects, buildStreet, starterDeck } from '../../rules/streetRules';
import { deriveSeed, nextInt, sample, shuffle } from '../rng';
import type {
  GameMode, Pairing, Seat, TournamentAction, TournamentEvent, TournamentPhase, TournamentPlayer, TournamentState,
} from '../types';
import { checkCombatAction, createCombat, stepCombat, type CombatantSetup, type Legality } from './combatFsm';

export const TOURNAMENT_TRANSITIONS: Record<TournamentPhase, TournamentPhase[]> = {
  LOBBY: ['DRAFT_STARTER'],
  DRAFT_STARTER: ['STREET_SCROLL'],
  STREET_SCROLL: ['MATCH_PAIRING'],
  MATCH_PAIRING: ['COMBAT'],
  COMBAT: ['ROUND_RESULT'],
  ROUND_RESULT: ['STREET_SCROLL', 'MATCH_FINISHED'],
  MATCH_FINISHED: ['LEADERBOARD_SUBMIT'],
  LEADERBOARD_SUBMIT: [],
};
function go(t: TournamentState, ev: TournamentEvent[], to: TournamentPhase): void {
  if (!TOURNAMENT_TRANSITIONS[t.phase].includes(to)) throw new Error(`非法賽制轉移 ${t.phase} → ${to}`);
  t.phase = to;
  ev.push({ e: 'PHASE', phase: to, round: t.round });
}

const BOT_NAMES = ['巷口阿柴', '夜班超商', '三號月台', '頂樓鴿子', '雨衣怪客', '投幣電話', '鐵門半掩', '最後一碗麵'];

export interface SeatSetup { id: string; name: string; isBot?: boolean; talents?: Partial<TalentLevels> }
export function createTournament(mode: GameMode, seed: number, seats: SeatSetup[]): TournamentState {
  const n = seatCount(mode);
  if (seats.length > n) throw new Error('人數超過模式上限');
  const names = [...BOT_NAMES];
  const full: SeatSetup[] = [...seats];
  while (full.length < n) full.push({ id: `bot${full.length}`, name: names.shift()!, isBot: true });
  const players: TournamentPlayer[] = full.map((s) => ({
    id: s.id, name: s.name, isBot: s.isBot ?? false, aiTakeover: false, alive: true, hearts: BALANCE.hearts, placement: 0,
    charId: null, deputies: [], deck: [], relics: [], gold: BALANCE.startGold, maxHpBonus: 0,
    talents: sanitizeTalents(mode, s.talents), street: { stops: [], idx: 0 }, ready: false, wins: 0, lastFoe: null,
  }));
  assertCompetitiveClean(mode, players);
  return { mode, seed: seed >>> 0, rng: deriveSeed(seed, mode), phase: 'LOBBY', round: 0, streetName: '', players, pairings: [], combats: {}, nextUid: 1, results: [] };
}

export const findPlayer = (t: TournamentState, id: string): TournamentPlayer => {
  const p = t.players.find((x) => x.id === id);
  if (!p) throw new Error(`沒有玩家 ${id}`);
  return p;
};
export const isAiControlled = (p: TournamentPlayer): boolean => p.isBot || p.aiTakeover;
export const alivePlayers = (t: TournamentState): TournamentPlayer[] => t.players.filter((p) => p.alive);
export function seatOwner(t: TournamentState, combatId: string, seat: Seat): { id: string; ghost: boolean; boss: boolean } {
  const pr = t.pairings.find((x) => x.combatId === combatId);
  if (!pr) throw new Error(`沒有對局 ${combatId}`);
  return { id: seat === 0 ? pr.a : pr.b, ghost: seat === 1 && pr.ghost, boss: seat === 1 && pr.elite };
}
/** 這個座位是否由 AI 操作 */
export function seatIsAi(t: TournamentState, combatId: string, seat: Seat): boolean {
  const o = seatOwner(t, combatId, seat);
  return o.ghost || o.boss || isAiControlled(findPlayer(t, o.id));
}
export const combatOf = (t: TournamentState, playerId: string): { id: string; seat: Seat } | null => {
  // 同一條街可能打過多場擂台，取最新的一場
  const pr = t.pairings.findLast((x) => x.a === playerId || (x.b === playerId && !x.ghost && !x.elite));
  return pr ? { id: pr.combatId, seat: pr.a === playerId ? 0 : 1 } : null;
};

export function combatantFromPlayer(t: TournamentState, p: TournamentPlayer, ghost = false): CombatantSetup {
  const mods = p.relics.map((id) => getRelic(id).mods ?? {});
  const sum = (k: 'maxHp' | 'handSize' | 'orbCap'): number => mods.reduce((a, m) => a + (m[k] ?? 0), 0);
  const talents = sanitizeTalents(t.mode, p.talents);
  return {
    name: ghost ? `${p.name}的鏡像` : p.name, charId: p.charId!, deputies: p.deputies, bonds: activeBonds(p.charId!, p.deputies), relics: p.relics,
    maxHp: Math.max(20, getCharacter(p.charId!).baseHp + p.maxHpBonus + p.deputies.length * BALANCE.deputyHp + (t.round - 1) * 3 + sum('maxHp') + talents.VITALITY * 4),
    orbCap: BALANCE.orbCap + sum('orbCap'), handSize: BALANCE.handSize + sum('handSize'), startShield: talents.HEADSTART * 4,
    deck: p.deck.map((c) => ({ uid: c.uid, cardId: c.cardId, up: c.up, ench: c.ench })),
  };
}
export function combatantFromBoss(t: TournamentState, bossId: string): CombatantSetup {
  const b = getBoss(bossId);
  const deputies = b.partnerId ? [b.partnerId] : [];
  return {
    name: b.partnerId ? `${b.codeName}＋${getCharacter(b.partnerId).codeName}` : b.codeName, charId: b.id, deputies, bonds: activeBonds(b.id, deputies), relics: [],
    maxHp: b.baseHp + (t.round - 1) * 6, orbCap: BALANCE.orbCap, handSize: BALANCE.handSize, startShield: 0,
    deck: b.deck.map((cardId, i) => ({ uid: `z${i}`, cardId, up: t.round >= 4 })),
  };
}

function openCombat(t: TournamentState, ev: TournamentEvent[], pr: Pairing, a: CombatantSetup, b: CombatantSetup): void {
  const seed = deriveSeed(t.seed, pr.combatId);
  const r = createCombat({ id: pr.combatId, seed, first: pr.elite ? 0 : ((seed >>> 7) & 1) as Seat, players: [a, b] });
  t.pairings.push(pr);
  t.combats[pr.combatId] = r.state;
  for (const e of r.events) ev.push({ e: 'COMBAT', combatId: pr.combatId, ev: e });
}

function startStreet(t: TournamentState, ev: TournamentEvent[]): void {
  t.round += 1;
  t.streetName = STREET_NAMES[(t.round - 1) % STREET_NAMES.length]!;
  t.pairings = [];
  t.combats = {};
  for (const p of t.players) {
    p.ready = false;
    if (p.alive) buildStreet(t, p); else p.street = { stops: [], idx: 0 };
  }
  go(t, ev, 'STREET_SCROLL');
}

function makePairings(t: TournamentState, ev: TournamentEvent[]): void {
  go(t, ev, 'MATCH_PAIRING');
  t.pairings = [];
  t.combats = {};
  const alive = alivePlayers(t);
  let order = shuffle(t, [...alive]);
  // 盡量避免連續兩輪遇到同一人
  for (let i = 0; i < 6 && alive.length > 2; i++) {
    let clash = false;
    for (let j = 0; j + 1 < order.length; j += 2) if (order[j]!.lastFoe === order[j + 1]!.id) clash = true;
    if (!clash) break;
    order = shuffle(t, [...alive]);
  }
  for (let j = 0; j < order.length; j += 2) {
    const a = order[j]!;
    const b = order[j + 1];
    if (b) {
      a.lastFoe = b.id; b.lastFoe = a.id;
      openCombat(t, ev, { combatId: `r${t.round}m${j / 2}`, a: a.id, b: b.id, ghost: false, elite: false }, combatantFromPlayer(t, a), combatantFromPlayer(t, b));
    } else {
      const pool = t.players.filter((x) => x.id !== a.id && x.charId);
      const g = pool[nextInt(t, pool.length)]!;
      a.lastFoe = null;
      openCombat(t, ev, { combatId: `r${t.round}m${j / 2}`, a: a.id, b: g.id, ghost: true, elite: false }, combatantFromPlayer(t, a), combatantFromPlayer(t, g, true));
    }
  }
  go(t, ev, 'COMBAT');
}

function finishRound(t: TournamentState, ev: TournamentEvent[]): void {
  const loss = t.round >= BALANCE.heartLossLateRound ? 2 : 1;
  const before = alivePlayers(t).length;
  for (const pr of t.pairings) {
    const c = t.combats[pr.combatId]!;
    const w = c.winner === 0 ? pr.a : pr.b;
    const l = c.winner === 0 ? pr.b : pr.a;
    t.results.push({ round: t.round, combatId: pr.combatId, winner: w, loser: l, ghost: pr.ghost });
    if (!(pr.ghost && w === pr.b)) { const p = findPlayer(t, w); p.wins += 1; p.gold += BALANCE.winGold; }
    if (!(pr.ghost && l === pr.b)) findPlayer(t, l).hearts = Math.max(0, findPlayer(t, l).hearts - loss);
  }
  for (const p of alivePlayers(t)) p.gold += BALANCE.roundGold + p.relics.reduce((a, id) => a + (getRelic(id).mods?.goldPerRound ?? 0), 0);
  // 同輪多人歸零時依勝場、街幣、id 排名，至少保留一人
  const out = alivePlayers(t).filter((p) => p.hearts <= 0).sort((a, b) => a.wins - b.wins || a.gold - b.gold || (a.id < b.id ? -1 : 1));
  if (out.length === before) { const s = out.pop()!; s.hearts = 1; }
  out.forEach((p, i) => { p.alive = false; p.placement = before - i; ev.push({ e: 'ELIMINATED', p: p.id, placement: p.placement }); });
  for (const p of t.players) p.ready = false;
  go(t, ev, 'ROUND_RESULT');
}

function afterResult(t: TournamentState, ev: TournamentEvent[]): void {
  const alive = alivePlayers(t);
  if (alive.length <= 1) {
    if (alive[0]) alive[0].placement = 1;
    go(t, ev, 'MATCH_FINISHED');
  } else startStreet(t, ev);
}

const no = (reason: string): Legality => ({ ok: false, reason });
export function checkTournamentAction(t: TournamentState, a: TournamentAction): Legality {
  switch (a.t) {
    case 'START': return t.phase === 'LOBBY' ? { ok: true } : no('比賽已開始');
    case 'FORCE_DEFAULTS': case 'SET_CONTROL': return { ok: true };
    case 'SUBMITTED': return t.phase === 'MATCH_FINISHED' ? { ok: true } : no('比賽尚未結束');
    case 'READY': return t.phase === 'ROUND_RESULT' ? { ok: true } : no('現在不是結算階段');
    case 'DRAFT_STARTER': {
      if (t.phase !== 'DRAFT_STARTER') return no('現在不是選角階段');
      if (findPlayer(t, a.p).charId) return no('已經選過主戰');
      return PLAYABLE_ROSTER.some((c) => c.id === a.charId) ? { ok: true } : no('此角色無法作為主戰');
    }
    case 'STREET_CHOOSE': {
      if (t.phase !== 'STREET_SCROLL') return no('現在不在街區');
      const p = findPlayer(t, a.p);
      if (!p.alive) return no('已淘汰');
      if (p.street.combatId) return no('擂台戰進行中');
      if (a.stop !== p.street.idx) return no('已離開這個站點');
      const o = p.street.stops[p.street.idx]?.options.find((x) => x.id === a.optionId);
      if (!o) return no('沒有這個選項');
      if (o.used) return no('已經買過了');
      return p.gold >= o.gold ? { ok: true } : no('街幣不足');
    }
    case 'COMBAT': {
      const c = t.combats[a.combatId];
      if (!c || (t.phase !== 'COMBAT' && t.phase !== 'STREET_SCROLL')) return no('沒有這場戰鬥');
      return checkCombatAction(c, a.a);
    }
  }
}

/** 直接修改傳入的草稿 */
export function stepTournament(t: TournamentState, a: TournamentAction): TournamentEvent[] {
  const legal = checkTournamentAction(t, a);
  if (!legal.ok) throw new Error(legal.reason);
  const ev: TournamentEvent[] = [];
  switch (a.t) {
    case 'START': go(t, ev, 'DRAFT_STARTER'); break;
    case 'DRAFT_STARTER': draft(t, a.p, a.charId); checkDraft(t, ev); break;
    case 'STREET_CHOOSE': choose(t, ev, findPlayer(t, a.p), a.optionId); checkStreet(t, ev); break;
    case 'COMBAT': {
      const c = t.combats[a.combatId]!;
      for (const e of stepCombat(c, a.a)) ev.push({ e: 'COMBAT', combatId: a.combatId, ev: e });
      if (c.phase === 'COMBAT_END') onCombatEnd(t, ev, a.combatId);
      break;
    }
    case 'READY': findPlayer(t, a.p).ready = true; checkReady(t, ev); break;
    case 'SET_CONTROL': findPlayer(t, a.p).aiTakeover = a.ai; if (t.phase === 'ROUND_RESULT') checkReady(t, ev); break;
    case 'FORCE_DEFAULTS': forceDefaults(t, ev); break;
    case 'SUBMITTED': go(t, ev, 'LEADERBOARD_SUBMIT'); break;
  }
  return ev;
}

function draft(t: TournamentState, id: string, charId: string): void {
  const p = findPlayer(t, id);
  p.charId = charId;
  p.deck = starterDeck(t, charId);
  p.gold += p.talents.POCKET * 20;
  for (const c of p.deck.slice(0, p.talents.APPRENTICE)) c.up = true;
}
function checkDraft(t: TournamentState, ev: TournamentEvent[]): void {
  if (t.players.every((p) => p.charId)) startStreet(t, ev);
}
function choose(t: TournamentState, ev: TournamentEvent[], p: TournamentPlayer, optionId: string): void {
  const stop = p.street.stops[p.street.idx]!;
  const o = stop.options.find((x) => x.id === optionId)!;
  p.gold -= o.gold;
  const r = applyEffects(t, p, o.effects);
  if (r.textZh) ev.push({ e: 'STREET_REWARD', p: p.id, textZh: r.textZh });
  if (r.fight) {
    const combatId = `e${t.round}_${p.id}_${p.street.idx}`;
    p.street.combatId = combatId;
    o.used = true;
    openCombat(t, ev, { combatId, a: p.id, b: r.fight, ghost: false, elite: true }, combatantFromPlayer(t, p), combatantFromBoss(t, r.fight));
    return;
  }
  if (o.stay) { o.used = true; return; }
  p.street.idx += 1;
}
const streetDone = (p: TournamentPlayer): boolean => !p.alive || (!p.street.combatId && p.street.idx >= p.street.stops.length);
function checkStreet(t: TournamentState, ev: TournamentEvent[]): void {
  if (t.phase === 'STREET_SCROLL' && t.players.every(streetDone)) makePairings(t, ev);
}
function onCombatEnd(t: TournamentState, ev: TournamentEvent[], combatId: string): void {
  const pr = t.pairings.find((x) => x.combatId === combatId)!;
  if (pr.elite) {
    const p = findPlayer(t, pr.a);
    if (t.combats[combatId]!.winner === 0) {
      const relic = getBoss(pr.b).rewardRelicId;
      const r = applyEffects(t, p, [{ k: 'gold', n: 40 }, ...(relic ? [{ k: 'relic' as const, id: relic }] : [])]);
      ev.push({ e: 'STREET_REWARD', p: p.id, textZh: r.textZh });
    } else ev.push({ e: 'STREET_REWARD', p: p.id, textZh: '擂台落敗，沒有損失' });
    delete p.street.combatId;
    p.street.idx += 1;
    checkStreet(t, ev);
    return;
  }
  if (t.phase === 'COMBAT' && t.pairings.every((x) => t.combats[x.combatId]!.phase === 'COMBAT_END')) finishRound(t, ev);
}
function checkReady(t: TournamentState, ev: TournamentEvent[]): void {
  // 淘汰者與 AI 視為自動準備
  if (t.players.every((p) => !p.alive || isAiControlled(p) || p.ready)) afterResult(t, ev);
}
/** 逾時安全預設：選第一個 safe 選項，沒有就選最後一個（離開） */
function forceDefaults(t: TournamentState, ev: TournamentEvent[]): void {
  if (t.phase === 'DRAFT_STARTER') {
    for (const p of t.players) if (!p.charId) draft(t, p.id, sample(t, PLAYABLE_ROSTER, 1)[0]!.id);
    checkDraft(t, ev);
  } else if (t.phase === 'STREET_SCROLL') {
    for (const p of alivePlayers(t)) {
      while (!p.street.combatId && p.street.idx < p.street.stops.length) {
        const os = p.street.stops[p.street.idx]!.options;
        choose(t, ev, p, (os.find((o) => o.safe) ?? os[os.length - 1]!).id);
      }
    }
    checkStreet(t, ev);
  } else if (t.phase === 'ROUND_RESULT') afterResult(t, ev);
}
