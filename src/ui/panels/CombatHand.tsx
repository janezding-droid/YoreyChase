/** 橫屏扇形手牌／直屏拇指弧形手牌，支援點選、上滑拖曳出牌與長按檢視 */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getCard } from '../../data/cards';
import { FACTION_IDS, FACTIONS, type FactionId } from '../../data/factions';
import { checkCombatAction } from '../../core/stateMachines/combatFsm';
import { estimateCard } from '../../rules/ai/botCombatPolicy';
import { describeCard } from '../../rules/cardRules';
import { getManaStrategy } from '../../rules/manaStrategy';
import { HoloCard3D } from '../components/HoloCard3D';
import { game } from '../controller';
import { busy, combat, detailCard, feed, inspector, iPlay, mySeat, portrait, selected } from '../store';

export function CombatHand(): JSX.Element | null {
  const c = combat.value;
  const [size, setSize] = useState({ w: innerWidth, h: innerHeight });
  const [drag, setDrag] = useState<{ uid: string; dx: number; dy: number } | null>(null);
  const press = useRef<{ uid: string; x: number; y: number; t: number; long: boolean } | null>(null);
  const known = useRef(new Set<string>());
  const [from, setFrom] = useState<FactionId | null>(null);
  useEffect(() => { const f = (): void => setSize({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  if (!c) return null;
  const seat = mySeat.value, me = c.players[seat], mine = iPlay.value, tall = portrait.value;
  const myTurn = mine && c.phase === 'PLAYER_MAIN' && c.active === seat;
  const n = me.hand.length;
  const cw = tall ? Math.min(150, size.w * 0.335, size.h * 0.165) : Math.min(152, size.h * 0.212);
  const span = tall ? size.w - cw - 36 : Math.min(size.w * 0.58, n * cw * 0.92);
  const step = n > 1 ? Math.min(cw * (tall ? 0.9 : 0.94), span / (n - 1)) : 0;
  const sel = me.hand.find((h) => h.uid === selected.value);
  const est = sel && mine ? estimateCard(c, seat, sel) : null;
  const mana = getManaStrategy(c.mana);
  // 反制窗開啟時收起手牌，避免與可選的反制牌重疊
  const responding = mine && !busy.value && c.phase === 'COUNTER_WINDOW' && c.window?.responder === seat;

  const down = (e: PointerEvent, uid: string): void => {
    if (!mine) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = { uid, x: e.clientX, y: e.clientY, t: performance.now(), long: false };
    press.current = p;
    setTimeout(() => { if (press.current === p && !drag) { p.long = true; const h = me.hand.find((x) => x.uid === uid); if (h) detailCard.value = { cardId: h.cardId, up: h.up, ench: h.ench }; } }, 480);
  };
  const moveP = (e: PointerEvent): void => {
    const p = press.current; if (!p || p.long) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) > 12) { if (!drag) game.aim(p.uid); setDrag({ uid: p.uid, dx, dy }); }
  };
  const up = (e: PointerEvent): void => {
    const p = press.current; press.current = null;
    if (!p) return;
    const dy = e.clientY - p.y, dragged = drag?.uid === p.uid;
    setDrag(null);
    if (p.long) return;
    if (dragged) { if (dy < -Math.max(60, cw * 0.7)) game.playCard(p.uid); else game.aim(null); }
    else game.tapCard(p.uid);
  };
  const cancel = (): void => { press.current = null; setDrag(null); game.aim(null); };
  const handH = cw * 1.42 + (tall ? 18 : 10);
  const legalConvert = (t: FactionId): boolean => !!from && mana.canConvert(me, from, t);

  return (
    <>
      <div class="hand" style={{ display: responding ? 'none' : undefined, '--handh': `${handH}px` }}>
        {me.hand.map((h, i) => {
          const u = n > 1 ? i - (n - 1) / 2 : 0, on = selected.value === h.uid, dg = drag?.uid === h.uid ? drag : null;
          const rot = u * (tall ? 4.2 : 3.4), lift = Math.abs(u) ** 1.7 * (tall ? 4 : 3);
          const isNew = !known.current.has(h.uid); known.current.add(h.uid);
          const playable = myTurn && checkCombatAction(c, { t: 'PLAY_CARD', p: seat, uid: h.uid }).ok;
          const base = `translate(${(u * step - cw / 2).toFixed(1)}px,${lift.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
          const t = dg ? `translate(${(u * step - cw / 2 + dg.dx).toFixed(1)}px,${dg.dy.toFixed(1)}px) scale(1.12)` : on ? `translate(${(u * step - cw / 2).toFixed(1)}px,${tall ? -26 : -34}px) scale(1.16)` : base;
          return (
            <div key={h.uid} class={`slot ${dg ? 'drag' : ''} ${isNew ? 'new' : ''}`} style={{ transform: t, zIndex: on ? 40 : i, animationDelay: `${i * 45}ms` }} onPointerDown={(e) => down(e, h.uid)} onPointerMove={moveP} onPointerUp={up} onPointerCancel={cancel}>
              <HoloCard3D card={h} owner={me} width={cw} dim={mine && !playable && getCard(h.cardId).type !== 'COUNTER'} locked={me.locked.includes(h.uid)} />
            </div>
          );
        })}
      </div>
      {tall && !sel && <ul class="feed" aria-live="polite">{feed.value.map((f) => <li key={f.id} class={f.mine ? 'mine' : ''}>{f.text}</li>)}</ul>}
      {sel && !drag && <div class="sel-tip" style={{ '--handh': `${handH + (tall ? 30 : 48)}px` }}><b>{getCard(sel.cardId).nameZh}</b>　{describeCard(sel)}{est && est.damage > 0 ? <b style={{ color: 'var(--yel)' }}>　預估 {est.damage} 傷害</b> : null}</div>}

      {/* 能量、共鳴球、行動按鈕 */}
      <div class={tall ? 'absolute left-2 right-2 top-2 flex items-center gap-2 z-20' : 'absolute z-20 flex flex-col gap-3 items-start'} style={tall ? {} : { left: 'calc(16px + env(safe-area-inset-left))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }}>
        <div class="energy"><div class="big" aria-label={`能量 ${me.energy}`}><b>{me.energy}</b></div></div>
        <div class={`orbbank ${tall ? 'flex-1 flex-wrap' : 'flex-wrap max-w-[210px]'}`} aria-label="共鳴球，點兩色可轉換">
          {FACTION_IDS.filter((f) => me.orbs[f] > 0 || (from && legalConvert(f))).map((f) => (
            <button key={f} class={from === f ? 'on' : ''} title={`${FACTIONS[f].nameZh}共鳴球`} disabled={!myTurn} onClick={() => { if (from && from !== f && legalConvert(f)) { game.convert(from, f); setFrom(null); } else setFrom(from === f || me.convertsLeft <= 0 ? null : f); }}><i class="orb" style={{ '--oc': FACTIONS[f].primary }} />{me.orbs[f]}</button>
          ))}
          {from && <span class="tag self-center">選目標色轉換</span>}
        </div>
        {tall && mine && <Actions myTurn={myTurn} auto={me.autoPass} />}
      </div>
      {!tall && mine && <div class="absolute z-20 flex flex-col gap-2 items-end" style={{ right: 'calc(16px + env(safe-area-inset-right))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }}><Actions myTurn={myTurn} auto={me.autoPass} /></div>}
      {!mine && <div class="absolute z-20 left-1/2 -translate-x-1/2 tag !text-base" style={{ bottom: `${handH + 16}px` }}>觀戰中</div>}
    </>
  );
}
function Actions({ myTurn, auto }: { myTurn: boolean; auto: boolean }): JSX.Element {
  const tall = portrait.value, c = combat.value!;
  const p = c.players[mySeat.value];
  return (
    <>
      <div class="flex gap-1">
        <button class="icon-btn" title="牌庫與堆疊（Tab）" onClick={() => { inspector.value = 'DECK'; }}><span class="num">{p.draw.length}</span><span style={{ fontSize: 10, lineHeight: 1 }}>牌庫</span></button>
        <button class="icon-btn" title="本回合自動跳過反制（S）" aria-pressed={auto} style={auto ? { background: 'var(--yel)', color: '#000' } : {}} onClick={() => game.toggleAutoPass()}><span style={{ fontSize: 11, lineHeight: 1.1 }}>自動<br />跳過</span></button>
      </div>
      <button class={`btn btn-red ${tall ? '!px-3' : 'btn-lg'}`} disabled={!myTurn || busy.value} onClick={() => game.endTurn()}>結束回合</button>
    </>
  );
}
