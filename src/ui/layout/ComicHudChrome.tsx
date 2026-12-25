/** 戰鬥 HUD：雙方斜切名牌、回合標記、右側淘汰榜 */
import type { JSX } from 'preact';
import { FACTION_IDS, FACTIONS, TWIN_BONDS } from '../../data/factions';
import { getCard } from '../../data/cards';
import { getCharacter } from '../../data/roster';
import { fatigueStage } from '../../rules/fatigueRules';
import { STATUS_ZH } from '../../rules/cardRules';
import type { StatusId } from '../../data/effects';
import type { Seat } from '../../core/types';
import { combat, mySeat, portrait, selfId, shown, vitals } from '../store';

function Plate({ seat, side }: { seat: Seat; side: 'l' | 'r' }): JSX.Element {
  const c = combat.value!, p = c.players[seat], v = vitals.value;
  const ch = getCharacter(p.charId), f = FACTIONS[ch.faction];
  const hp = v?.hp[seat] ?? p.hp, sh = v?.shield[seat] ?? p.shield, k = Math.max(0, hp / p.maxHp);
  const mine = side === 'l';
  const st = Object.entries(p.status).filter(([, n]) => n) as [StatusId, number][];
  return (
    <div class={`plate ${side}`} style={{ '--fc': f.primary }}>
      <div class="nm">{p.name === ch.codeName ? ch.codeName : mine ? <>{ch.codeName}<small>{p.name}</small></> : <><small>{p.name}</small>{ch.codeName}</>}</div>
      <div class="hpbar" role="meter" aria-label={`${ch.codeName} 生命`} aria-valuenow={hp} aria-valuemax={p.maxHp}><i class="lag" style={{ transform: `scaleX(${k})` }} /><i class="cur" style={{ transform: `scaleX(${k})` }} /><b>{hp}／{p.maxHp}</b></div>
      <div class="row">
        {sh > 0 && <span class="chip shieldtag">盾<span class="num">{sh}</span></span>}
        {!mine && <span class="chip" style={{ background: 'var(--bone)', color: '#0b0a0d' }}>手牌<span class="num">{p.hand.length}</span></span>}
        {p.stance !== 'NONE' && <span class="chip" style={{ background: p.stance === 'DAWN' ? '#ffd27a' : '#c08aff', color: '#000' }}>{p.stance === 'DAWN' ? '曦光' : '陰林'}</span>}
        {st.map(([s, n]) => <span key={s} class={`chip ${STATUS_ZH[s].good ? 'st-good' : 'st-bad'}`} title={`${STATUS_ZH[s].name}：${STATUS_ZH[s].desc}`}>{STATUS_ZH[s].glyph}<span class="num">{n}</span></span>)}
        {p.bonds.map((b) => <span key={b} class="chip" style={{ background: 'var(--yel)', color: '#000' }} title={TWIN_BONDS[b].descZh}>雙生</span>)}
      </div>
      <div class="row" style={{ marginTop: 4 }}>
        {p.traps.map((t) => (mine ? <span key={t.uid} class="trapback own" title={getCard(t.cardId).nameZh}>{getCard(t.cardId).glyph}</span> : <span key={t.uid} class="trapback" aria-label="蓋牌" />))}
        {!mine && FACTION_IDS.flatMap((x) => Array.from({ length: p.orbs[x] }, (_, i) => <i key={x + i} class="orb" style={{ '--oc': FACTIONS[x].primary }} />))}
      </div>
    </div>
  );
}
export function RankStrip({ inline }: { inline?: boolean }): JSX.Element | null {
  const s = shown.value;
  if (!s) return null;
  const list = [...s.players].sort((a, b) => Number(b.alive) - Number(a.alive) || b.hearts - a.hearts || a.placement - b.placement);
  return (
    <ul class={inline ? 'rank !static !w-auto' : 'rank'} style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {list.map((p) => <li key={p.id} class={`${p.alive ? '' : 'out'} ${p.id === selfId.value ? 'me' : ''}`} style={{ '--fc': p.charId ? FACTIONS[getCharacter(p.charId).faction].primary : '#888' }}><span>{p.charId ? getCharacter(p.charId).codeName : '？'}</span><span style={{ fontWeight: 500, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span><span class="hearts" aria-label={`鬥志 ${p.hearts}`}>{'♥'.repeat(p.hearts)}</span></li>)}
    </ul>
  );
}
export function ComicHudChrome(): JSX.Element | null {
  const c = combat.value;
  if (!c) return null;
  const m = mySeat.value, o: Seat = m === 0 ? 1 : 0, mine = c.active === m, fs = fatigueStage(c);
  return (
    <>
      <Plate seat={m} side="l" /><Plate seat={o} side="r" />
      <div class={`turnmark ${mine ? 'mine' : ''} ${fs ? 'fatigue' : ''}`}>第 {c.turn} 回合　{fs ? `死鬥 ${fs}　` : ''}{mine ? '你的回合' : '對手回合'}</div>
      {!portrait.value && <RankStrip />}
    </>
  );
}
