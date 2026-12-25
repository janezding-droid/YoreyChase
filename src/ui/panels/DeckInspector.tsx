/** 牌庫／堆疊／遺物／淘汰榜抽屜，以及長按卡牌的詳細檢視 */
import type { JSX } from 'preact';
import { getCard } from '../../data/cards';
import { FACTIONS, TWIN_BONDS } from '../../data/factions';
import { getCharacter } from '../../data/roster';
import { getRelic } from '../../data/relics';
import type { EnchantId } from '../../data/enchants';
import { describeCard, describeOps, effectiveOps, STATUS_ZH } from '../../rules/cardRules';
import { activeBonds } from '../../rules/recruitRules';
import { RankStrip } from '../layout/ComicHudChrome';
import { HoloCard3D } from '../components/HoloCard3D';
import { cssVars, RARITY_ZH, TYPE_ZH } from '../cardFace';
import { passiveText, relicText } from '../relicText';
import { combat, detailCard, inspector, me, mySeat, shown } from '../store';

type Tab = NonNullable<typeof inspector.value>;
const TABS: [Tab, string][] = [['DECK', '牌庫'], ['STACK', '堆疊與棄牌'], ['RELIC', '隊伍與遺物'], ['RANK', '淘汰榜']];
export function DeckInspector(): JSX.Element | null {
  const t = inspector.value, p = me.value;
  if (!t || !shown.value) return null;
  const close = (): void => { inspector.value = null; };
  const c = combat.value, mine = c?.players[mySeat.value];
  const order = (a: { cardId: string }, b: { cardId: string }): number => getCard(a.cardId).cost - getCard(b.cardId).cost || (a.cardId < b.cardId ? -1 : 1);
  const show = (h: { cardId: string; up: boolean; ench?: EnchantId }): void => { detailCard.value = { cardId: h.cardId, up: h.up, ench: h.ench }; };
  return (
    <div class="scrim" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div class="sheet panel" role="dialog" aria-label="牌庫檢視">
        <div class="tabs">{TABS.map(([k, l]) => <button key={k} class={t === k ? 'on' : ''} onClick={() => { inspector.value = k; }}>{l}</button>)}<button onClick={close} style={{ flex: 'none' }}>關閉</button></div>
        <div class="scroll tone" style={{ minHeight: 240 }}>
          {t === 'DECK' && <div class="grid-cards">{[...(mine ? mine.draw : (p?.deck ?? []))].sort(order).map((h) => <HoloCard3D key={h.uid} card={h} width={112} onClick={() => show(h)} />)}{mine && !mine.draw.length && <p>牌庫已空，下次抽牌會洗回棄牌堆。</p>}</div>}
          {t === 'STACK' && <div class="p-4">
            {!mine && <p>進入戰鬥後會顯示堆疊與棄牌堆。</p>}
            {c && mine && <><h3 class="font-black text-lg">反制堆疊（由上而下結算）</h3>{c.stack.length ? [...c.stack].reverse().map((x) => <p key={x.id}><b>{getCard(x.card.cardId).nameZh}</b>　{describeCard(x.card)}{x.negated ? '（已無效）' : ''}</p>) : <p>目前沒有等待結算的牌。</p>}
              <h3 class="font-black text-lg mt-3">棄牌堆 {mine.discard.length} 張，消耗 {mine.exhaust.length} 張</h3><div class="grid-cards">{[...mine.discard, ...mine.exhaust].map((h) => <HoloCard3D key={h.uid} card={h} width={104} onClick={() => show(h)} />)}</div></>}
          </div>}
          {t === 'RELIC' && p?.charId && <div class="p-4 flex flex-col gap-3">
            {[p.charId, ...p.deputies].map((id, i) => { const ch = getCharacter(id); return <div key={id} class="infobox" style={cssVars(ch.faction)}><b class="text-lg">{ch.codeName}</b>　{ch.titleZh}・{FACTIONS[ch.faction].nameZh}<span class="tag ml-2">{i ? '副手' : '主戰'}</span><br />{i ? '提供簽名牌與最大生命' : `被動「${ch.passive.nameZh}」：${passiveText(ch.passive)}`}</div>; })}
            {activeBonds(p.charId, p.deputies).map((b) => <div key={b} class="opt" style={{ background: 'var(--yel)' }}><b>{TWIN_BONDS[b].nameZh}</b>{TWIN_BONDS[b].descZh}</div>)}
            <h3 class="font-black text-lg m-0">遺物</h3>{p.relics.length ? p.relics.map((id) => { const r = getRelic(id); return <div key={id} class="opt"><b class="flex-none text-xl w-8 text-center">{r.glyph}</b><span><b>{r.nameZh}</b><br />{relicText(r)}</span></div>; }) : <p class="m-0">還沒有遺物。黑市、街區事件與擂台可以取得。</p>}
          </div>}
          {t === 'RANK' && <div class="p-4"><RankStrip inline /></div>}
        </div>
      </div>
    </div>
  );
}
export function CardDetail(): JSX.Element | null {
  const d = detailCard.value;
  if (!d) return null;
  const card = { cardId: d.cardId, up: d.up, ench: d.ench as EnchantId | undefined }, def = getCard(d.cardId);
  const text = describeOps(effectiveOps(card));
  const terms = Object.values(STATUS_ZH).filter((s) => text.includes(s.name));
  return (
    <div class="scrim" style={{ zIndex: 60, alignItems: 'center' }} onClick={() => { detailCard.value = null; }}>
      <div class="flex flex-wrap items-center justify-center gap-5 p-4" style={{ maxWidth: 680 }}>
        <HoloCard3D card={card} width={210} />
        <div class="panel p-4" style={{ width: 'min(340px,90vw)' }}>
          <b class="text-xl">{def.nameZh}{d.up ? '＋' : ''}</b>　{RARITY_ZH[def.rarity]}{TYPE_ZH[def.type]}{def.charId ? `，${getCharacter(def.charId).codeName}專屬` : ''}
          <p class="my-2">{describeCard(card)}</p>
          {terms.map((s) => <p key={s.name} class="m-0 text-[13px]"><b>{s.name}</b>：{s.desc}</p>)}
        </div>
      </div>
    </div>
  );
}
