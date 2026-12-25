/** 街區站點生成與獎勵套用。所有選項在進站前就由種子決定，中途不再擲骰。 */
import { BALANCE } from '../data/balance';
import { ALL_CARDS, basicGuardId, basicStrikeId, getCard, SIGNATURES_BY_CHAR } from '../data/cards';
import type { CardDef, Rarity } from '../data/cards/types';
import { ENCHANT_IDS, ENCHANTS, type EnchantId } from '../data/enchants';
import { getBoss, getCharacter } from '../data/roster';
import { PLAYABLE_ROSTER } from '../data/roster/playableRoster';
import { getRelic, RELICS } from '../data/relics';
import { STOP_KINDS, STREET_EVENTS, type StopKind } from '../data/streets';
import { nextFloat, nextInt, pick, sample, shuffle, type RngHolder } from '../core/rng';
import type { DeckCard, StreetEffect, StreetOption, StreetStop, TournamentPlayer, TournamentState } from '../core/types';
import { canEnchant, canUpgrade, describeCard } from './cardRules';
import { canRecruit, MAX_DEPUTIES, missingTwins } from './recruitRules';

export const newDeckCard = (t: Pick<TournamentState, 'nextUid'>, cardId: string, up = false, owner?: string): DeckCard =>
  ({ uid: `k${t.nextUid++}`, cardId, up, ...(owner ? { owner } : {}) });

export function starterDeck(t: Pick<TournamentState, 'nextUid'>, charId: string): DeckCard[] {
  const f = getCharacter(charId).faction;
  const out: DeckCard[] = [];
  for (let i = 0; i < 4; i++) out.push(newDeckCard(t, basicStrikeId(f)));
  for (let i = 0; i < 3; i++) out.push(newDeckCard(t, basicGuardId(f)));
  for (const c of SIGNATURES_BY_CHAR.get(charId) ?? []) out.push(newDeckCard(t, c.id, false, charId));
  return out;
}

const isBasic = (c: DeckCard): boolean => getCard(c.cardId).rarity === 'BASIC';

/** 隊伍可獲得的卡池：隊伍派系 + 中立 + 隊伍簽名牌 */
function cardPool(p: TournamentPlayer): CardDef[] {
  const team = [p.charId!, ...p.deputies];
  const factions = new Set(team.map((id) => getCharacter(id).faction));
  return ALL_CARDS.filter((c) => {
    if (c.id.startsWith('b_') || c.rarity === 'BASIC') return false;
    if (c.charId) return team.includes(c.charId) && !c.isUlt;
    return c.faction === 'NEUTRAL' || factions.has(c.faction);
  });
}
function rollRarity(r: RngHolder, round: number): Rarity {
  const x = nextFloat(r) + round * 0.025;
  return x > 0.9 ? 'EPIC' : x > 0.55 ? 'RARE' : 'COMMON';
}
export function rollCards(r: RngHolder, p: TournamentPlayer, n: number, round: number, fixed?: Rarity): CardDef[] {
  const pool = cardPool(p);
  const out: CardDef[] = [];
  for (let guard = 0; out.length < n && guard < 40; guard++) {
    const rar = fixed ?? rollRarity(r, round);
    const c = pick(r, pool.filter((x) => x.rarity === rar));
    if (!out.includes(c)) out.push(c);
  }
  return out;
}
export const rollRelics = (r: RngHolder, p: TournamentPlayer, n: number): string[] =>
  sample(r, RELICS.filter((x) => x.tier !== 'BOSS' && !p.relics.includes(x.id)), n).map((x) => x.id);

const opt = (id: string, labelZh: string, effects: StreetEffect[], x: Partial<StreetOption> = {}): StreetOption => ({ id, labelZh, gold: 0, effects, ...x });
const leave = (labelZh = '繼續前進'): StreetOption => opt('leave', labelZh, [], { safe: true });

function buildStop(t: TournamentState, r: RngHolder, p: TournamentPlayer, kind: StopKind): StreetStop {
  const base = { kind, titleZh: STOP_KINDS[kind].nameZh };
  const discount = p.relics.reduce((a, id) => a + (getRelic(id).mods?.shopDiscountPct ?? 0), 0);
  const price = (n: number): number => Math.ceil(n * (1 - discount / 100));
  switch (kind) {
    case 'SPOILS': {
      const cards = rollCards(r, p, 3, t.round);
      return { ...base, textZh: '街角留著上一場的戰利品，選一張帶走。', options: [
        ...cards.map((c, i) => opt(`c${i}`, c.nameZh, [{ k: 'card', cardId: c.id }], { cardId: c.id })), leave('都不要（獲得 15 街幣）')].map((o) => (o.id === 'leave' ? { ...o, effects: [{ k: 'gold' as const, n: 15 }] } : o)) };
    }
    case 'RECRUIT': {
      const twins = missingTwins(p);
      const rest = shuffle(r, PLAYABLE_ROSTER.filter((c) => canRecruit(p, c.id).ok && !twins.includes(c.id)).map((c) => c.id));
      const ids = [...(twins.length && nextFloat(r) < 0.55 ? [pick(r, twins)] : []), ...rest].slice(0, 3);
      return { ...base, textZh: `副手 ${p.deputies.length}／${MAX_DEPUTIES}。副手會帶來自己的簽名牌，並使最大生命 +${BALANCE.deputyHp}。`, options: [
        ...ids.map((id) => { const c = getCharacter(id); return opt(`r_${id}`, `招募${c.codeName}`, [{ k: 'recruit', charId: id }], { charId: id, descZh: `${c.titleZh}・${c.blurbZh}` }); }), leave('先不招募')] };
    }
    case 'BLACK_MARKET': {
      const cards = rollCards(r, p, 3, t.round + 2);
      const relics = rollRelics(r, p, 2);
      const removable = p.deck.filter(isBasic)[0];
      return { ...base, textZh: '貨都在燈照不到的地方。可以連買。', options: [
        ...cards.map((c, i) => opt(`c${i}`, c.nameZh, [{ k: 'card', cardId: c.id }], { cardId: c.id, gold: price(BALANCE.shopCardPrice[c.rarity]), stay: true })),
        ...relics.map((id, i) => opt(`x${i}`, getRelic(id).nameZh, [{ k: 'relic', id }], { relicId: id, gold: price(getRelic(id).price), stay: true })),
        ...(removable ? [opt('rm', `移除 1 張${getCard(removable.cardId).nameZh}`, [{ k: 'remove', uid: removable.uid }], { gold: price(BALANCE.removePrice), stay: true })] : []),
        ...(t.round >= 2 ? [opt('twin', '接下雙子防衛戰', [{ k: 'fight', bossId: 'shaoyu' }], { charId: 'shaoyu', descZh: '哨虞＋哨騎同時出手，獎勵「雙子對哨」' })] : []),
        leave('離開黑市')] };
    }
    case 'ENCHANT': {
      const ups = sample(r, p.deck.filter(canUpgrade), 3);
      const ench = sample(r, p.deck, p.deck.length);
      const picks: StreetOption[] = [];
      for (const e of sample(r, ENCHANT_IDS, ENCHANT_IDS.length) as EnchantId[]) {
        if (picks.length >= 2) break;
        const c = ench.find((x) => canEnchant(x, e) && !picks.some((q) => q.effects.some((f) => f.k === 'enchant' && f.uid === x.uid)));
        if (c) picks.push(opt(`e_${e}`, `附魔「${ENCHANTS[e].nameZh}」→ ${getCard(c.cardId).nameZh}`, [{ k: 'enchant', uid: c.uid, ench: e }], { cardId: c.cardId, cardUp: c.up, descZh: describeCard({ ...c, ench: e }) }));
      }
      const shatter = p.deck.filter(isBasic)[0];
      return { ...base, npcId: 'zhipu', textZh: '緻璞把鑿子在燈下轉了半圈：「磨一張，還是碎一張？」', options: [
        ...ups.map((c) => opt(`u_${c.uid}`, `升級 ${getCard(c.cardId).nameZh}`, [{ k: 'upgrade', uid: c.uid }], { cardId: c.cardId, cardUp: true, descZh: describeCard({ ...c, up: true }) })),
        ...picks,
        ...(shatter ? [opt('shatter', '玉碎：摧毀 1 張基礎牌，隨機升級 2 張', [{ k: 'remove', uid: shatter.uid }, { k: 'upgradeRandom', n: 2 }])] : []),
        leave('道謝離開')] };
    }
    case 'ELITE': {
      const bossId = t.round >= 3 ? 'chongyi' : 'honggang';
      const b = getBoss(bossId);
      return { ...base, npcId: bossId, titleZh: `${b.roleZh}・${b.codeName}`, textZh: `${b.titleZh}${b.codeName}在擂台中央等你。勝利可得「${getRelic(b.rewardRelicId!).nameZh}」與 40 街幣，落敗沒有損失。`, options: [
        opt('fight', `挑戰${b.codeName}`, [{ k: 'fight', bossId }], { charId: bossId, relicId: b.rewardRelicId }), leave('繞路')] };
    }
    case 'CAMP': {
      const canDuel = !p.relics.includes('r_river_twinblade');
      return { ...base, npcId: canDuel ? 'dingyu' : undefined, textZh: '鐵桶裡的火還旺著。鼎渝靠在牆邊磨刀，偶爾抬眼。', options: [
        opt('rest', '休息：最大生命 +6', [{ k: 'maxHp', n: 6 }], { safe: true }),
        opt('train', '夜訓：隨機升級 2 張牌', [{ k: 'upgradeRandom', n: 2 }]),
        ...(canDuel ? [opt('duel', '與鼎渝過招', [{ k: 'fight', bossId: 'dingyu' }], { charId: 'dingyu', descZh: '勝利可得「急流雙刃」與 40 街幣' })] : [])] };
    }
    case 'EVENT': {
      const ev = pick(r, STREET_EVENTS);
      return { ...base, titleZh: ev.titleZh, textZh: ev.textZh, options: ev.choices.map((c, i) => {
        const fx: StreetEffect[] = [];
        if (c.cost?.maxHp) fx.push({ k: 'maxHp', n: -c.cost.maxHp });
        for (const w of c.reward) {
          if (w.k === 'gold') fx.push({ k: 'gold', n: w.n });
          else if (w.k === 'relic') { const [id] = rollRelics(r, p, 1); fx.push(id ? { k: 'relic', id } : { k: 'gold', n: 60 }); }
          else if (w.k === 'card') fx.push({ k: 'card', cardId: rollCards(r, p, 1, t.round, w.rarity)[0]!.id });
          else if (w.k === 'upgrade') fx.push({ k: 'upgradeRandom', n: w.n });
          else if (w.k === 'remove') fx.push({ k: 'removeBasic', n: w.n });
          else if (w.k === 'maxHp') fx.push({ k: 'maxHp', n: w.n });
        }
        return opt(`v${i}`, c.labelZh, fx, { gold: c.cost?.gold ?? 0, safe: !c.cost });
      }) };
    }
  }
}

export function buildStreet(t: TournamentState, p: TournamentPlayer): void {
  const r = t;
  const kinds: StopKind[] = [];
  if (p.deputies.length < MAX_DEPUTIES && (t.round <= 2 || nextInt(r, 2) === 0)) kinds.push('RECRUIT');
  const bag = shuffle(r, ['BLACK_MARKET', 'ENCHANT', 'CAMP', 'EVENT', ...(t.round >= 2 ? (['ELITE'] as StopKind[]) : [])] as StopKind[]);
  while (kinds.length < BALANCE.streetStops) kinds.push(bag.pop()!);
  p.street = { stops: [buildStop(t, r, p, 'SPOILS'), ...kinds.map((k) => buildStop(t, r, p, k))], idx: 0 };
}

export function applyEffects(t: TournamentState, p: TournamentPlayer, fx: readonly StreetEffect[]): { textZh: string; fight?: string } {
  const msg: string[] = [];
  let fight: string | undefined;
  const find = (uid: string): DeckCard | undefined => p.deck.find((c) => c.uid === uid);
  for (const f of fx) {
    switch (f.k) {
      case 'card': p.deck.push(newDeckCard(t, f.cardId, f.up)); msg.push(`獲得「${getCard(f.cardId).nameZh}」`); break;
      case 'recruit': {
        const ok = canRecruit(p, f.charId);
        if (!ok.ok) { msg.push(ok.reason); break; }
        p.deputies.push(f.charId);
        const sig = SIGNATURES_BY_CHAR.get(f.charId) ?? [];
        for (const c of sig) p.deck.push(newDeckCard(t, c.id, false, f.charId));
        // 同步抽換兩張主戰基礎牌，避免牌組無限膨脹
        for (let i = 0; i < 2; i++) { const j = p.deck.findIndex(isBasic); if (j >= 0) p.deck.splice(j, 1); }
        msg.push(`${getCharacter(f.charId).codeName}加入隊伍`);
        break;
      }
      case 'relic': if (!p.relics.includes(f.id)) { p.relics.push(f.id); msg.push(`獲得遺物「${getRelic(f.id).nameZh}」`); } break;
      case 'gold': p.gold = Math.max(0, p.gold + f.n); msg.push(`${f.n >= 0 ? '獲得' : '失去'} ${Math.abs(f.n)} 街幣`); break;
      case 'maxHp': p.maxHpBonus += f.n; msg.push(`最大生命 ${f.n >= 0 ? '+' : ''}${f.n}`); break;
      case 'heart': p.hearts += f.n; break;
      case 'upgrade': { const c = find(f.uid); if (c) { c.up = true; msg.push(`「${getCard(c.cardId).nameZh}」已升級`); } break; }
      case 'upgradeRandom': {
        const pool = shuffle(t, p.deck.filter(canUpgrade)).slice(0, f.n);
        for (const c of pool) c.up = true;
        if (pool.length) msg.push(`升級：${pool.map((c) => getCard(c.cardId).nameZh).join('、')}`);
        break;
      }
      case 'enchant': { const c = find(f.uid); if (c && canEnchant(c, f.ench)) { c.ench = f.ench; msg.push(`「${getCard(c.cardId).nameZh}」獲得${ENCHANTS[f.ench].nameZh}`); } break; }
      case 'remove': case 'removeBasic': {
        const n = f.k === 'remove' ? 1 : f.n;
        for (let i = 0; i < n; i++) {
          const j = f.k === 'remove' ? p.deck.findIndex((c) => c.uid === f.uid) : p.deck.findIndex(isBasic);
          if (j < 0 || p.deck.length <= 6) break;
          msg.push(`移除「${getCard(p.deck[j]!.cardId).nameZh}」`);
          p.deck.splice(j, 1);
        }
        break;
      }
      case 'fight': fight = f.bossId; break;
    }
  }
  return { textZh: msg.join('、'), fight };
}
