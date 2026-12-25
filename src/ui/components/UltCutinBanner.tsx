import type { JSX } from 'preact';
import { getCharacter } from '../../data/roster';
import { cssVars } from '../cardFace';
import { cutin, outcome, vsSplash } from '../store';

export function UltCutinBanner(): JSX.Element | null {
  const c = cutin.value;
  if (!c) return null;
  const ch = getCharacter(c.charId);
  return <div key={c.id} class={`cutin ${c.side ? 'r' : ''}`} style={cssVars(ch.faction)} aria-hidden="true"><b><small>{ch.codeName}</small>{c.text}</b></div>;
}
export function VsSplash(): JSX.Element | null {
  const v = vsSplash.value;
  if (!v) return null;
  const a = getCharacter(v.a), b = getCharacter(v.b);
  return (
    <div class="vs">
      <div class="half a" style={cssVars(a.faction)}><p>{v.an}</p><h3>{a.codeName}</h3><p>{a.titleZh}</p></div>
      <div class="half b" style={cssVars(b.faction)}><p>{v.bn}</p><h3>{b.codeName}</h3><p>{b.titleZh}</p></div>
      <div class="lb">{v.label}</div>
    </div>
  );
}
export function OutcomeStamp(): JSX.Element | null {
  const o = outcome.value;
  return o ? <div class="outcome"><b style={{ color: o === 'WIN' ? 'var(--yel)' : '#9fb0c8' }}>{o === 'WIN' ? '勝' : '敗'}</b></div> : null;
}
