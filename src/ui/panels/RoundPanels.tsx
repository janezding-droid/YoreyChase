/** 輪次結算、淘汰後觀戰選擇、終局 */
import type { JSX } from 'preact';
import { getCharacter } from '../../data/roster';
import { RankStrip } from '../layout/ComicHudChrome';
import { game } from '../controller';
import { busy, inspector, me, portrait, room, selfId, shown, spectate, watchId } from '../store';
import { Waiting } from './StreetStopModal';

export function RoundPanels(): JSX.Element | null {
  const s = shown.value, p = me.value;
  if (!s || watchId.value || !p) return null;
  const box = (kids: JSX.Element): JSX.Element => <div class="scrim" style={{ background: '#05070d99', zIndex: 20 }}><div class="sheet panel tone" style={{ padding: 20, gap: 12, maxWidth: 560 }}>{kids}</div></div>;
  if (s.phase === 'MATCH_FINISHED' || s.phase === 'LEADERBOARD_SUBMIT') {
    const champ = s.players.find((x) => x.placement === 1), won = champ?.id === selfId.value;
    return box(<>
      <h2 style={{ margin: 0, fontWeight: 900, fontSize: 34, lineHeight: 1.1 }}>{won ? '你拿下這條街' : `第 ${p.placement} 名`}</h2>
      <p class="m-0">{champ?.charId ? `冠軍是${getCharacter(champ.charId).codeName}（${champ.name}）。` : ''}你共贏了 {p.wins} 場，走過 {s.round} 條街。{s.mode === 'SOLO_PRACTICE' ? `獲得 ${Math.max(1, 5 - p.placement)} 點天賦點。` : ''}</p>
      <RankStrip inline />
      <div class="flex gap-2 flex-wrap"><button class="btn btn-lg btn-red" onClick={() => { if (room.value) game.leave(); else game.startSolo(); }}>{room.value ? '回大廳' : '再來一局'}</button>{!room.value && <button class="btn btn-lg" onClick={() => game.leave()}>回大廳</button>}<button class="btn btn-lg" onClick={() => { inspector.value = 'DECK'; }}>看最終牌組</button></div>
    </>);
  }
  if (!p.alive && !room.value && spectate.value !== 'WATCH' && spectate.value !== 'SKIP') return box(<>
    <h2 style={{ margin: 0, fontWeight: 900, fontSize: 32 }}>鬥志歸零，第 {p.placement} 名</h2>
    <p class="m-0">剩下的人還在打。要留下來看，還是直接看結果？</p><RankStrip inline />
    <div class="flex gap-2 flex-wrap"><button class="btn btn-lg btn-red" onClick={() => game.setSpectate('WATCH')}>留下觀戰</button><button class="btn btn-lg" onClick={() => game.setSpectate('SKIP')}>直接看結果</button></div>
  </>);
  if (s.phase === 'ROUND_RESULT') {
    const last = s.results.filter((r) => r.round === s.round), mine = last.find((r) => r.winner === p.id || r.loser === p.id);
    const nm = (id: string): string => { const x = s.players.find((q) => q.id === id)!; return getCharacter(x.charId!).codeName; };
    return box(<>
      <h2 style={{ margin: 0, fontWeight: 900, fontSize: 32 }}>第 {s.round} 輪{mine ? (mine.winner === p.id ? '勝利' : '落敗') : '結束'}</h2>
      <div>{last.map((r) => <p key={r.combatId} class="m-0"><b>{nm(r.winner)}</b> 擊敗 {nm(r.loser)}{r.ghost ? '（鏡像戰）' : ''}</p>)}</div>
      <RankStrip inline />
      {p.alive && <button class="btn btn-lg btn-red" disabled={p.ready || busy.value} onClick={() => game.ready()}>{p.ready ? '等待其他玩家' : '前往下一條街'}</button>}
    </>);
  }
  if (s.phase === 'COMBAT') return <Waiting text={portrait.value ? '等待其他對局' : '你的對局已結束，等待其他人分出勝負'} />;
  return null;
}
