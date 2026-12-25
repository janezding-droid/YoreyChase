/** F3：效能與同步資訊、種子重播、延遲注入、VFX & Model Lab */
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { VFX_PRESET_IDS } from '../data/cards/types';
import { FACTIONS } from '../data/factions';
import { ALL_CHARACTERS, getCharacter } from '../data/roster';
import { CLIPS, type ClipName } from '../render/modelTypes';
import type { QualityLevel } from '../render/perfGovernor';
import type { StageStats } from '../render/stage';
import { game } from '../ui/controller';
import * as S from '../ui/store';
import { runReplay } from './replayRunner';

export function DebugOverlay(): JSX.Element | null {
  const [tab, setTab] = useState<'LAB' | 'INFO'>('LAB');
  const [st, setSt] = useState<StageStats | null>(null);
  const [id, setId] = useState('yourui');
  const [seed, setSeed] = useState('42');
  const [lat, setLat] = useState(0);
  const [rep, setRep] = useState('');
  const open = S.debugOpen.value;
  useEffect(() => { if (!open) return; const h = setInterval(() => setSt(game.stage?.stats() ?? null), 400); return () => clearInterval(h); }, [open]);
  // 對戰進行中不搶走舞台
  const free = !S.shown.value;
  useEffect(() => { if (open && free && tab === 'LAB') { game.stage.showcase(id); game.stage.frameShift(S.portrait.value ? 0 : 0.95); } }, [open, free, id, tab]);
  if (!open) return null;
  const n = S.netInfo.value;
  return (
    <div class="dbg" role="dialog" aria-label="除錯與特效鑑賞台">
      <div class="flex gap-1 p-2 border-b border-white/20"><button class={tab === 'LAB' ? 'on' : ''} onClick={() => setTab('LAB')}>特效與模型鑑賞</button><button class={tab === 'INFO' ? 'on' : ''} onClick={() => setTab('INFO')}>除錯資訊</button><button class="ml-auto" onClick={() => { S.debugOpen.value = false; }}>關閉</button></div>
      <div class="p-2 border-b border-white/20 num text-[17px]">FPS {st?.fps ?? '-'}　Draw {st?.calls ?? '-'}　三角形 {st?.triangles.toLocaleString() ?? '-'}</div>
      <div class="scroll flex-1 p-2 flex flex-col gap-3">
        <div class="flex gap-1 items-center flex-wrap">畫質{(['HIGH', 'MEDIUM', 'LOW'] as QualityLevel[]).map((q) => <button key={q} class={st?.quality === q ? 'on' : ''} onClick={() => S.setSettings({ quality: q })}>{q}</button>)}<button class={S.settings.value.quality === 'AUTO' ? 'on' : ''} onClick={() => S.setSettings({ quality: 'AUTO' })}>自動</button></div>
        {tab === 'LAB' && (free ? <>
          <div class="grid grid-cols-6 gap-1">{ALL_CHARACTERS.map((c) => <button key={c.id} class={id === c.id ? 'on' : ''} style={{ borderBottom: `4px solid ${FACTIONS[c.faction].primary}`, padding: '3px 0' }} onClick={() => setId(c.id)}>{c.codeName}</button>)}</div>
          <div>{getCharacter(id).titleZh}・{getCharacter(id).weaponZh}　模型來源：{st?.source === 'glb' ? '.glb' : '程式化保底'}　拖曳舞台可旋轉</div>
          <div class="flex gap-1 flex-wrap">{CLIPS.map((c) => <button key={c} onClick={() => game.stage.playClip(c as ClipName)}>{c}</button>)}</div>
          {ALL_CHARACTERS.slice(0, 24).some((c) => c.id === id) && <button style={{ minHeight: 48, background: FACTIONS[getCharacter(id).faction].primary, color: '#000', fontWeight: 900, fontSize: 16 }} onClick={() => void game.stage.demoUlt()}>試放大招「{getCharacter(id).ultNameZh}」含運鏡</button>}
          <div>單獨試放特效（右鍵或長按為大招版）</div>
          <div class="flex gap-1 flex-wrap">{VFX_PRESET_IDS.map((v) => <button key={v} style={{ fontSize: 11 }} onClick={() => game.stage.demoPreset(v, false)} onContextMenu={(e) => { e.preventDefault(); game.stage.demoPreset(v, true); }}>{v}</button>)}</div>
        </> : <p>鑑賞台需要使用舞台，請先離開目前的對局回到大廳。</p>)}
        {tab === 'INFO' && <>
          <div style={{ overflowWrap: 'anywhere', userSelect: 'text' }}>stateHash {n.hash || '-'}<br />序號 {n.seq}　不同步次數 {n.desyncs}　連線 {n.state}<br />RTT {S.room.value ? '經由 RTDB' : `${lat * 2} ms（注入）`}<br />種子 {S.shown.value?.seed ?? '-'}　最大堆疊深度 {S.combat.value?.maxDepthSeen ?? '-'}</div>
          <label>假延遲 {lat} ms<input type="range" min={0} max={800} step={50} value={lat} class="w-full" onInput={(e) => { const v = Number(e.currentTarget.value); setLat(v); game.hub.latencyMs = v; }} /></label>
          <div class="flex gap-1"><input class="flex-1 min-w-0 px-2 bg-[#1b2130] border border-white/30" inputMode="numeric" aria-label="種子" value={seed} onInput={(e) => setSeed(e.currentTarget.value)} /><button onClick={() => { game.startSolo((Number(seed) || 0) >>> 0); }}>以此種子開局</button></div>
          <button onClick={() => { const l = game.lastReplay; if (!l) { setRep('尚無完整對局可重播。打完一局後再試。'); return; } const r = runReplay(l, game.replayTalents); setRep(r.ok ? `重播一致：${r.steps} 步，${r.ms.toFixed(0)} ms，${r.hash}` : `重播不一致：${r.error ?? `${r.hash} ≠ ${r.expected}`}`); }}>重播上一局並驗證雜湊</button>
          {rep && <div>{rep}</div>}
          <button onClick={() => game.jumpFatigue()}>跳到疲勞死鬥</button>
          <button onClick={() => game.stage.loseContext()}>模擬 WebGL 遺失</button>
        </>}
      </div>
    </div>
  );
}
