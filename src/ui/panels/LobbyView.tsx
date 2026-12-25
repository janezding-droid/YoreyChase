import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { FACTION_IDS, FACTIONS, TWIN_BONDS } from '../../data/factions';
import { getCharacter, searchCharacters } from '../../data/roster';
import { PLAYABLE_BY_FACTION } from '../../data/roster/playableRoster';
import { SIGNATURES_BY_CHAR } from '../../data/cards';
import { META_TALENTS, type TalentId } from '../../data/metaTalents';
import { KEY_HELP } from '../../config/keybinds';
import { APP_VERSION } from '../../config/versionInfo';
import { canMatchmake } from '../../core/stateMachines/appGateFsm';
import { localScores } from '../../network/leaderboardService';
import type { QualityLevel } from '../../render/perfGovernor';
import { HoloCard3D } from '../components/HoloCard3D';
import { cssVars } from '../cardFace';
import { game } from '../controller';
import { passiveText } from '../relicText';
import { debugOpen, detailCard, gate, helpOpen, me, meta, portrait, room, setMeta, setSettings, settings, shown } from '../store';

export function RosterGrid({ sel, onPick, q = '' }: { sel: string; onPick: (id: string) => void; q?: string }): JSX.Element {
  const hit = new Set(searchCharacters(q).map((c) => c.id));
  return <div class="flex flex-col gap-1.5">{FACTION_IDS.map((f) => { const row = PLAYABLE_BY_FACTION[f].filter((c) => hit.has(c.id)); return row.length ? <div key={f} class="rosterline">{row.map((c) => <button key={c.id} class={`face ${sel === c.id ? 'on' : ''}`} style={cssVars(f)} aria-label={`${c.codeName}，${c.titleZh}，${FACTIONS[f].nameZh}`} onClick={() => onPick(c.id)}><span>{c.codeName}</span>{c.twinGroupId && <i class="tw not-italic">雙生</i>}</button>)}</div> : null; })}</div>;
}
export function CharInfo({ id }: { id: string }): JSX.Element {
  const c = getCharacter(id), f = FACTIONS[c.faction];
  return (
    <div class="infobox" style={cssVars(c.faction)}>
      <div style={{ fontWeight: 900, fontSize: 24, lineHeight: 1.2 }}>{c.codeName}<span style={{ fontSize: 15, marginLeft: 10, color: f.primary }}>{f.nameZh}・{c.titleZh}</span></div>
      <div style={{ fontSize: 14 }}>{c.weaponZh}，{c.blurbZh}。生命 {c.baseHp}</div>
      <div style={{ fontSize: 14 }}><b>被動「{c.passive.nameZh}」</b> {passiveText(c.passive)}</div>
      {c.twinGroupId && <div style={{ fontSize: 13, color: 'var(--yel)' }}>{TWIN_BONDS[c.twinGroupId].nameZh}：{TWIN_BONDS[c.twinGroupId].descZh}</div>}
      <div class="flex gap-2 mt-2 overflow-x-auto pb-1">{(SIGNATURES_BY_CHAR.get(id) ?? []).map((k) => <HoloCard3D key={k.id} card={{ cardId: k.id, up: false }} width={portrait.value ? 78 : 92} compact onClick={() => { detailCard.value = { cardId: k.id, up: false }; }} />)}</div>
    </div>
  );
}
export function DraftView(): JSX.Element | null {
  const [sel, setSel] = useState('yourui');
  const s = shown.value, on = s?.phase === 'DRAFT_STARTER';
  useEffect(() => { if (on) { game.stage.showcase(sel); game.stage.frameShift(portrait.value ? 0 : 0.95); } }, [sel, on]);
  if (!on) return null;
  const done = !!me.value?.charId;
  const btn = <button class="btn btn-lg btn-red w-full" disabled={done} onClick={() => game.pickStarter(sel)}>{done ? '等待其他玩家選角' : `以${getCharacter(sel).codeName}出戰`}</button>;
  return portrait.value
    ? <div class="deck-area flex flex-col gap-2 p-2.5" style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}><div class="scroll flex-1 flex flex-col gap-2"><RosterGrid sel={sel} onPick={setSel} /><CharInfo id={sel} /></div>{btn}</div>
    : <><h2 class="title absolute" style={{ left: 30, top: 20, fontSize: 40, margin: 0 }}>選擇主戰</h2><div class="absolute flex flex-col gap-3 scroll" style={{ right: 24, top: 20, bottom: 20, width: 'min(470px,44vw)' }}><RosterGrid sel={sel} onPick={setSel} /><CharInfo id={sel} />{btn}</div></>;
}

type Pane = 'HOME' | 'ROSTER' | 'TALENT' | 'ONLINE' | 'SCORE' | 'SETTING';
const NAV: [Pane, string][] = [['ROSTER', '角色圖鑑'], ['ONLINE', '多人競逐'], ['TALENT', '單人天賦'], ['SCORE', '戰績'], ['SETTING', '設定']];
export function LobbyView(): JSX.Element | null {
  const [pane, setPane] = useState<Pane>('HOME');
  const [sel, setSel] = useState('yourui');
  const [q, setQ] = useState('');
  const show = !shown.value && !room.value && !debugOpen.value;
  useEffect(() => { if (show) { game.stage?.showcase(sel); game.stage?.frameShift(portrait.value || pane !== 'HOME' ? 0 : -0.95); } }, [sel, show, pane]);
  if (!show) return null;
  const tall = portrait.value;
  const body = pane === 'HOME' ? null : (
    <div class={tall ? 'scroll flex-1' : 'absolute panel tone scroll'} style={tall ? {} : { right: 24, top: 24, bottom: 24, width: 'min(520px,46vw)', padding: 18 }}>
      <div class={tall ? 'panel tone p-3' : ''}>
        <div class="flex justify-between items-center mb-2"><h2 class="m-0 font-black text-2xl">{NAV.find(([k]) => k === pane)![1]}</h2><button class="btn !min-h-[44px]" onClick={() => setPane('HOME')}>返回</button></div>
        {pane === 'ROSTER' && <><input class="w-full border-3 border-black px-3 min-h-[44px] mb-2 bg-white" style={{ border: '3px solid #000' }} placeholder="搜尋名字、別名、稱號或大招" aria-label="搜尋角色" value={q} onInput={(e) => setQ(e.currentTarget.value)} /><RosterGrid sel={sel} onPick={setSel} q={q} />{!searchCharacters(q).length && <p>找不到符合的角色，換個關鍵字試試。</p>}<div class="mt-2"><CharInfo id={sel} /></div></>}
        {pane === 'TALENT' && <TalentPane />}
        {pane === 'ONLINE' && <OnlinePane />}
        {pane === 'SCORE' && <ScorePane />}
        {pane === 'SETTING' && <SettingPane />}
      </div>
    </div>
  );
  const nav = <div class={tall ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap gap-2'}>{NAV.map(([k, l]) => <button key={k} class={`btn ${pane === k ? 'btn-yel' : ''} ${tall ? '!px-1' : ''}`} onClick={() => setPane(pane === k ? 'HOME' : k)}>{l}</button>)}<button class={`btn ${tall ? '!px-1' : ''}`} onClick={() => { debugOpen.value = true; }}>特效鑑賞</button></div>;
  const title = <h1 class="title m-0"><span class="t1">右鋭宇宙</span><span class="t2">街區競逐</span></h1>;
  const go = <button class="btn btn-lg btn-red" style={{ fontSize: 24, minHeight: 66 }} onClick={() => { game.audio.unlock(); game.startSolo(); }}>開始單人練習</button>;
  return tall
    ? <><div class="absolute left-4" style={{ top: 'calc(14px + env(safe-area-inset-top))' }}>{title}</div><div class="deck-area flex flex-col gap-3 p-3" style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom))' }}>{body ?? <div class="scroll flex-1"><CharInfo id={sel} /></div>}{pane === 'HOME' && go}{nav}</div></>
    : <><div class="absolute flex flex-col items-start gap-5" style={{ left: 'max(28px,4vw)', bottom: 40, maxWidth: '50vw' }}>{title}{go}{nav}</div>{body}</>;
}
function TalentPane(): JSX.Element {
  const m = meta.value;
  const buy = (id: TalentId, cost: number, max: number): void => { if (m.points >= cost && m.talents[id] < max) { setMeta({ points: m.points - cost, talents: { ...m.talents, [id]: m.talents[id] + 1 } }); game.audio.play('coin'); } };
  return <><p class="mt-0">完成單人練習可獲得天賦點。天賦只在單人練習生效，多人競逐一律歸零。</p><p><b>可用點數 <span class="num text-2xl">{m.points}</span></b></p><div class="flex flex-col gap-2">{META_TALENTS.map((t) => { const lv = m.talents[t.id]; return <button key={t.id} class="opt" disabled={lv >= t.max || m.points < t.cost} onClick={() => buy(t.id, t.cost, t.max)}><span class="flex-1"><b>{t.nameZh}</b>　{lv}／{t.max}<br /><span class="text-sm">{t.descZh}</span></span><span class="chip btn-yel">{lv >= t.max ? '已滿' : `${t.cost} 點`}</span></button>; })}</div></>;
}
function OnlinePane(): JSX.Element {
  const [code, setCode] = useState('');
  const ok = canMatchmake(gate.value);
  return <>
    {!ok && <p class="mt-0">{gate.value === 'OUTDATED_LOCKED' ? '版本過舊，更新後才能配對。' : gate.value === 'OFFLINE_SOLO_ONLY' ? '這個版本尚未接上伺服器，目前只能單人練習。單人練習同樣是四人競逐，由 AI 補位。' : '正在連線並檢查版本。'}</p>}
    <label class="font-black">顯示名稱<input class="w-full px-3 min-h-[44px] mb-3 bg-white" style={{ border: '3px solid #000' }} maxLength={16} value={settings.value.name} onInput={(e) => setSettings({ name: e.currentTarget.value.trim() || '無名挑戰者' })} /></label>
    <div class="flex gap-2 flex-wrap mb-3"><button class="btn btn-red" disabled={!ok} onClick={() => void game.createRoom('PVP_4P')}>建立四人房</button><button class="btn btn-red" disabled={!ok} onClick={() => void game.createRoom('PVP_8P')}>建立八人房</button></div>
    <div class="flex gap-2"><input class="flex-1 min-w-0 px-3 min-h-[44px] bg-white uppercase" style={{ border: '3px solid #000' }} maxLength={5} placeholder="五碼房號" aria-label="房號" value={code} onInput={(e) => setCode(e.currentTarget.value)} /><button class="btn" disabled={!ok || code.trim().length !== 5} onClick={() => void game.joinRoom(code)}>加入房間</button></div>
  </>;
}
function ScorePane(): JSX.Element {
  const s = localScores();
  return s.length ? <div class="flex flex-col gap-1.5">{s.slice(0, 12).map((e, i) => <div key={i} class="opt !min-h-0"><b class="num text-2xl w-12">{e.score}</b><span class="flex-1"><b>{getCharacter(e.charId).codeName}</b>　第 {e.placement} 名，{e.wins} 勝，{e.rounds} 輪<br /><span class="text-xs">種子 {e.matchSeed}　{new Date(e.submittedAt).toLocaleDateString('zh-TW')}</span></span></div>)}</div> : <p>還沒有戰績。打完一局就會記錄在這台裝置上。</p>;
}
function SettingPane(): JSX.Element {
  const s = settings.value;
  const seg = <T extends string>(label: string, val: T, opts: [T, string][], on: (v: T) => void): JSX.Element => <div class="mb-3"><b>{label}</b><div class="flex flex-wrap gap-2 mt-1">{opts.map(([v, l]) => <button key={v} class={`btn !min-h-[44px] !px-4 ${val === v ? 'btn-yel' : ''}`} aria-pressed={val === v} onClick={() => on(v)}>{l}</button>)}</div></div>;
  return <>
    {seg<QualityLevel | 'AUTO'>('畫質', s.quality, [['AUTO', '自動'], ['HIGH', '高'], ['MEDIUM', '中'], ['LOW', '低']], (v) => setSettings({ quality: v }))}
    {seg('演出', s.fast ? 'F' : 'N', [['N', '完整運鏡'], ['F', '快速演出']], (v) => setSettings({ fast: v === 'F' }))}
    {seg('震動與頓幀', s.reduced ? 'R' : 'N', [['N', '開啟'], ['R', '減弱']], (v) => setSettings({ reduced: v === 'R' }))}
    <button class="btn mb-3" onClick={() => { helpOpen.value = true; }}>看玩法說明</button><br />
    <b>電腦快捷鍵</b><div class="grid gap-x-3 gap-y-1 mt-1 text-sm" style={{ gridTemplateColumns: 'auto 1fr' }}>{KEY_HELP.map(([k, d]) => <><b key={k}>{k}</b><span>{d}</span></>)}</div>
    <p class="text-xs mb-0">版本 {APP_VERSION}</p>
  </>;
}
export function RoomView(): JSX.Element | null {
  const r = room.value;
  if (!r || shown.value) return null;
  return <div class="scrim"><div class="sheet panel tone p-5 gap-3" style={{ maxWidth: 480 }}>
    <h2 class="m-0 font-black text-2xl">{r.mode === 'PVP_8P' ? '八人' : '四人'}競逐　房號 <span class="num text-4xl" style={{ letterSpacing: 3, userSelect: 'text' }}>{r.id}</span></h2>
    <p class="m-0">把房號傳給朋友。空位會由 AI 補上。</p>
    {r.members.map((m) => <div key={m.id} class="opt !min-h-[44px]"><b class="flex-1">{m.name}</b>{m.online ? '在線' : '離線'}</div>)}
    <div class="flex gap-2"><button class="btn btn-lg btn-red" disabled={!r.host} onClick={() => void game.startRoom()}>{r.host ? '開始競逐' : '等待房主開始'}</button><button class="btn btn-lg" onClick={() => game.leave()}>離開</button></div>
  </div></div>;
}
