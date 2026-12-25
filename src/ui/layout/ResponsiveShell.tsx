/** 橫屏全景／直屏上舞台下手牌。Canvas 只掛載一次，切換方向不重建 WebGL。 */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { getCharacter } from '../../data/roster';
import { FACTIONS } from '../../data/factions';
import { detectQuality } from '../../render/perfGovernor';
import { GameStage } from '../../render/stage';
import { DebugOverlay } from '../../debug/DebugOverlay';
import { ComicHudChrome } from './ComicHudChrome';
import { OutcomeStamp, UltCutinBanner, VsSplash } from '../components/UltCutinBanner';
import { game } from '../controller';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { CombatHand } from '../panels/CombatHand';
import { CounterOverlay } from '../panels/CounterOverlay';
import { CardDetail, DeckInspector } from '../panels/DeckInspector';
import { DraftView, LobbyView, RoomView } from '../panels/LobbyView';
import { HelpSheet } from '../panels/HelpSheet';
import { RoundPanels } from '../panels/RoundPanels';
import { StreetStopModal } from '../panels/StreetStopModal';
import { UpdateGateBanner } from '../panels/UpdateGateBanner';
import * as S from '../store';

let cutinId = 0;
export function ResponsiveShell(): JSX.Element {
  const mount = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), pops = useRef<HTMLDivElement>(null);
  const ready = useRef(false);
  if (!ready.current) { S.portrait.value = innerWidth / innerHeight < 0.85; }
  useKeyboardShortcuts();
  useEffect(() => {
    const q = S.settings.value.quality;
    const st = new GameStage(mount.current!, canvas.current!, pops.current!, q === 'AUTO' ? detectQuality() : q, {
      onCutin: (charId, text, side) => { const id = ++cutinId; S.cutin.value = { id, charId, text, side }; setTimeout(() => { if (S.cutin.value?.id === id) S.cutin.value = null; }, 1300); },
      onSound: (n, x) => game.audio.play(n, x),
    });
    st.perf.auto = q === 'AUTO';
    st.onFallback = (on) => { S.webglLost.value = on; };
    game.stage = st;
    ready.current = true;
    const fit = (): void => { S.portrait.value = innerWidth / innerHeight < 0.85; requestAnimationFrame(() => st.resize()); };
    fit();
    addEventListener('resize', fit);
    const un = (): void => game.audio.unlock();
    addEventListener('pointerdown', un); addEventListener('keydown', un);
    const offs = [S.settings.subscribe((s) => { st.setFast(s.fast); st.setReduced(s.reduced || matchMedia('(prefers-reduced-motion:reduce)').matches); if (s.quality === 'AUTO') st.perf.auto = true; else st.setQuality(s.quality); })];
    if (!S.shown.value) { st.showcase('yourui'); st.frameShift(S.portrait.value ? 0 : -0.95); }
    void game.boot();
    // 展示模式拖曳旋轉
    const m = mount.current!;
    let p: { x: number; y: number } | null = null;
    const dn = (e: PointerEvent): void => { p = { x: e.clientX, y: e.clientY }; }, mv = (e: PointerEvent): void => { if (p) { st.orbit(e.clientX - p.x, e.clientY - p.y); p = { x: e.clientX, y: e.clientY }; } }, end = (): void => { p = null; }, wh = (e: WheelEvent): void => st.orbit(0, 0, e.deltaY * 0.004);
    m.addEventListener('pointerdown', dn); addEventListener('pointermove', mv); addEventListener('pointerup', end); m.addEventListener('wheel', wh, { passive: true });
    return () => { removeEventListener('resize', fit); removeEventListener('pointerdown', un); removeEventListener('keydown', un); offs.forEach((o) => o()); };
  }, []);
  const c = S.combat.value, seat = S.mySeat.value;
  const col = (i: 0 | 1): string | undefined => (c ? FACTIONS[getCharacter(c.players[i].charId).faction].primary : undefined);
  const t = S.toast.value;
  return (
    <div class={`shell ${S.portrait.value ? 'portrait' : 'landscape'}`} style={{ '--ca': col(seat), '--cb': col(seat === 0 ? 1 : 0) }}>
      <div class="stage" ref={mount}><canvas ref={canvas} aria-label="3D 戰鬥舞台" /><div class="pops" ref={pops} /></div>
      <div class="ui">
        <LobbyView /><RoomView /><DraftView /><StreetStopModal />
        {c && <><ComicHudChrome />{S.portrait.value ? <div class="deck-area" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}><CombatHand /></div> : <CombatHand />}<CounterOverlay /></>}
        <RoundPanels /><UltCutinBanner /><OutcomeStamp /><VsSplash /><DeckInspector /><CardDetail /><HelpSheet /><UpdateGateBanner />
        {S.shown.value && !S.vsSplash.value && <div class="absolute z-[8] flex gap-1" style={S.portrait.value ? { right: 6, top: 'calc(42dvh - 50px)' } : c ? { right: 'calc(190px + env(safe-area-inset-right))', bottom: 'calc(20px + env(safe-area-inset-bottom))' } : { left: 'calc(16px + env(safe-area-inset-left))', bottom: 'calc(20px + env(safe-area-inset-bottom))' }}><button class="icon-btn" title="靜音（M）" aria-pressed={S.muted.value} onClick={() => game.toggleMute()}>{S.muted.value ? '靜' : '聲'}</button><button class="icon-btn" title="離開這局" onClick={() => { if (S.inspector.value !== null) S.inspector.value = null; confirmLeave.value = true; }}>離</button></div>}
        {confirmLeave.value && <div class="scrim" style={{ zIndex: 65 }}><div class="panel p-5 flex flex-col gap-3" style={{ maxWidth: 360 }}><b class="text-xl">離開這局？</b><span>目前進度不會保留。</span><div class="flex gap-2"><button class="btn btn-red" onClick={() => { confirmLeave.value = false; game.leave(); }}>離開這局</button><button class="btn" onClick={() => { confirmLeave.value = false; }}>繼續玩</button></div></div></div>}
        {S.webglLost.value && <div class="absolute left-1/2 -translate-x-1/2 tag z-[9]" style={{ top: 90 }}>3D 顯示中斷，已切換為 2D 畫面，對局不受影響</div>}
        {t && <div key={t.id} class={`toast ${t.tone}`} role="status">{t.text}</div>}
        <DebugOverlay />
      </div>
    </div>
  );
}
const confirmLeave = S.confirmLeave;
