import type { JSX } from 'preact';
import { getCard } from '../../data/cards';
import { FACTIONS, TWIN_BONDS } from '../../data/factions';
import { getCharacter } from '../../data/roster';
import { getRelic } from '../../data/relics';
import type { StreetOption } from '../../core/types';
import { describeCard } from '../../rules/cardRules';
import { activeBonds } from '../../rules/recruitRules';
import { HoloCard3D } from '../components/HoloCard3D';
import { cssVars } from '../cardFace';
import { game } from '../controller';
import { relicText } from '../relicText';
import { arrived, busy, inspector, me, portrait, shown, watchId } from '../store';

export function StreetStopModal(): JSX.Element | null {
  const s = shown.value, p = me.value;
  if (!s || s.phase !== 'STREET_SCROLL' || !p || watchId.value) return null;
  const idx = p.street.idx, stop = p.street.stops[idx];
  const head = (
    <div class="absolute left-0 right-0 top-0 flex items-start justify-between p-2 gap-2 z-10" style={{ paddingTop: 'calc(8px + env(safe-area-inset-top))' }}>
      <div class="btn !cursor-default !min-h-0 !py-1">第 {s.round} 輪　{s.streetName}</div>
      <div class="flex gap-2"><span class="btn btn-yel !min-h-0 !py-1 !cursor-default">街幣 <b class="num" style={{ fontSize: 20 }}>{p.gold}</b></span><button class="btn !min-h-0 !py-1" onClick={() => { inspector.value = 'DECK'; }}>隊伍</button></div>
    </div>
  );
  if (!stop) return <>{head}<Waiting text={p.alive ? '等其他人逛完這條街' : '你已淘汰'} /></>;
  if (arrived.value !== idx) return <>{head}<Progress idx={idx} stops={p.street.stops.map((x) => x.titleZh)} /></>;
  const cardish = stop.options.filter((o) => o.cardId && stop.kind !== 'ENCHANT'), rest = stop.options.filter((o) => !cardish.includes(o));
  const buy = (o: StreetOption): void => game.choose(idx, o.id);
  const off = (o: StreetOption): boolean => !!o.used || o.gold > p.gold || busy.value;
  return (
    <>
      {head}
      <div class={portrait.value ? 'absolute left-0 right-0 bottom-0 panel tone scroll !border-x-0 !border-b-0 !shadow-none' : 'absolute panel tone scroll'} style={portrait.value ? { top: '42dvh', padding: 14, paddingBottom: 'calc(14px + env(safe-area-inset-bottom))' } : { right: 28, top: 84, bottom: 28, width: 'min(560px,50vw)', padding: 20 }}>
        <h2 style={{ margin: 0, fontWeight: 900, fontSize: 26, lineHeight: 1.15 }}>{stop.titleZh}</h2>
        <p style={{ margin: '4px 0 12px', fontWeight: 500 }}>{stop.textZh}</p>
        {cardish.length > 0 && <div class="flex gap-3 justify-center flex-wrap" style={{ marginBottom: 14 }}>
          {cardish.map((o) => <div key={o.id} class="flex flex-col items-center gap-1"><HoloCard3D card={{ cardId: o.cardId!, up: o.cardUp ?? false }} width={portrait.value ? 106 : 138} dim={off(o)} onClick={() => { if (!off(o)) buy(o); }} /><button class="btn btn-red !min-h-[44px] !px-3" disabled={off(o)} onClick={() => buy(o)}>{o.used ? '已購買' : o.gold ? `${o.gold} 街幣` : '帶走'}</button></div>)}
        </div>}
        <div class="flex flex-col gap-2">
          {rest.map((o) => {
            const ch = o.charId ? getCharacter(o.charId) : null, r = o.relicId ? getRelic(o.relicId) : null;
            const nb = ch && stop.kind === 'RECRUIT' && p.charId ? activeBonds(p.charId, [...p.deputies, ch.id]).filter((b) => !activeBonds(p.charId!, p.deputies).includes(b)) : [];
            const cd = o.cardId ? getCard(o.cardId) : null;
            return (
              <button key={o.id} class="opt" disabled={off(o)} onClick={() => buy(o)}>
                {ch ? <span class="face !min-h-[48px] w-[64px] grid place-items-center flex-none" style={cssVars(ch.faction)}><span>{ch.codeName}</span></span> : r ? <span class="flex-none w-[48px] h-[48px] grid place-items-center font-black text-xl" style={{ background: 'var(--ink)', color: 'var(--yel)' }}>{r.glyph}</span> : cd ? <span class="flex-none w-[48px] h-[48px] grid place-items-center font-black text-xl" style={{ background: cd.faction === 'NEUTRAL' ? '#555' : FACTIONS[cd.faction].primary, color: '#fff' }}>{cd.glyph}</span> : null}
                <span class="flex-1 min-w-0"><b style={{ fontSize: 17 }}>{o.labelZh}</b>{nb.map((b) => <span key={b} class="tag" style={{ marginLeft: 6, background: 'var(--yel)', color: '#000' }}>成立{TWIN_BONDS[b].nameZh}</span>)}<br /><span style={{ fontSize: 13.5 }}>{o.descZh ?? (r && !ch ? relicText(r) : '')}</span></span>
                {o.gold > 0 && <span class="chip btn-yel flex-none">{o.used ? '已買' : <><span class="num">{o.gold}</span>街幣</>}</span>}
              </button>
            );
          })}
        </div>
        {stop.kind === 'SPOILS' && <p style={{ fontSize: 12.5, margin: '10px 0 0' }}>點卡面即可帶走。{cardish[0] ? describeCard({ cardId: cardish[0].cardId!, up: false }).length > 0 && '完整效果寫在卡面上。' : ''}</p>}
      </div>
    </>
  );
}
function Progress({ idx, stops }: { idx: number; stops: string[] }): JSX.Element {
  return <div class="absolute left-0 right-0 flex justify-center gap-1 flex-wrap px-2" style={{ bottom: portrait.value ? '40dvh' : 30 }}>{stops.map((t, i) => <span key={i} class="tag !text-sm !px-3 !py-1" style={i === idx ? { background: 'var(--yel)', color: '#000' } : i < idx ? { opacity: 0.45 } : {}}>{t}</span>)}</div>;
}
export function Waiting({ text }: { text: string }): JSX.Element { return <div class="absolute left-1/2 -translate-x-1/2 btn !cursor-default" style={{ bottom: portrait.value ? '30dvh' : 40 }}>{text}</div>; }
