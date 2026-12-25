import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { getCard } from '../../data/cards';
import { ENCHANTS, type EnchantId } from '../../data/enchants';
import type { Combatant } from '../../core/types';
import { describeCard, effectiveCost } from '../../rules/cardRules';
import { artOf, badges, cssVars, TYPE_ZH } from '../cardFace';

export interface HoloProps {
  card: { cardId: string; up: boolean; ench?: EnchantId; costMod?: number };
  owner?: Combatant; compact?: boolean; dim?: boolean; locked?: boolean; width?: number;
  onClick?: () => void;
}
/** 3D 傾斜全息卡面：以指標位置驅動 CSS 變數，不觸發 Preact 重繪 */
export function HoloCard3D({ card, owner, compact, dim, locked, width, onClick }: HoloProps): JSX.Element {
  const el = useRef<HTMLDivElement>(null);
  const d = getCard(card.cardId);
  const cost = effectiveCost(card, owner);
  const move = (e: PointerEvent): void => {
    const n = el.current; if (!n) return;
    const r = n.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    n.style.transform = `perspective(520px) rotateX(${((0.5 - y) * 17).toFixed(1)}deg) rotateY(${((x - 0.5) * 21).toFixed(1)}deg)`;
    n.style.setProperty('--hx', `${(x * 100).toFixed(0)}%`); n.style.setProperty('--hy', `${(y * 100).toFixed(0)}%`); n.style.setProperty('--gl', '1'); n.style.setProperty('--ang', `${(125 + x * 60).toFixed(0)}deg`);
  };
  const reset = (): void => { const n = el.current; if (n) { n.style.transform = ''; n.style.setProperty('--gl', '0'); } };
  const label = `${d.nameZh}${card.up ? '＋' : ''}，費用 ${cost.energy}${cost.orbs ? `，共鳴球 ${cost.orbs}` : ''}，${describeCard(card)}`;
  return (
    <div ref={el} class={`card r-${d.rarity} ${compact ? 'compact' : ''} ${dim ? 'dim' : ''} ${locked ? 'locked' : ''}`} style={{ ...cssVars(d.faction), ...(width ? { '--w': `${width}px` } : {}) }}
      onPointerMove={move} onPointerLeave={reset} onPointerUp={reset} onClick={onClick} role={onClick ? 'button' : 'img'} tabIndex={onClick ? 0 : undefined} aria-label={label}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}>
      <div class="frame" />
      <div class={`cost ${cost.energy < d.cost ? 'free' : ''}`}>{cost.energy}</div>
      {cost.orbs > 0 && <div class="orbs">{Array.from({ length: cost.orbs }, (_, i) => <i key={i} class="orb" style={{ '--oc': 'var(--c1)' }} />)}</div>}
      <div class="art"><svg viewBox="0 0 100 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d={artOf(card.cardId)} fill="var(--c1)" /></svg><div class="glyph">{d.glyph}</div></div>
      <div class="nm">{d.nameZh}{card.up ? '＋' : ''}</div>
      <div class="bd">{compact ? badges(card).map((b) => <span key={b.label}>{b.label}<b class="num">{b.value}</b></span>) : describeCard(card)}</div>
      <div class="kind">{TYPE_ZH[d.type]}{card.ench ? `・${ENCHANTS[card.ench].glyph}` : ''}</div>
      <div class="holo" /><div class="glare" />
    </div>
  );
}
