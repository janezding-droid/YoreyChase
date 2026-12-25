import type { JSX } from 'preact';
import { getCard } from '../../data/cards';
import { legalCounters } from '../../rules/counterStack';
import { describeCard } from '../../rules/cardRules';
import { HoloCard3D } from '../components/HoloCard3D';
import { game } from '../controller';
import { busy, combat, iPlay, mySeat, portrait } from '../store';

/** 3～5 秒條件反制窗：貼齊拇指熱區，逾時由房主自動放行 */
export function CounterOverlay(): JSX.Element | null {
  const c = combat.value;
  if (!c || busy.value || !iPlay.value || c.phase !== 'COUNTER_WINDOW' || c.window?.responder !== mySeat.value) return null;
  const w = c.window, target = c.stack.find((x) => x.id === w.targetId);
  if (!target) return null;
  const opts = legalCounters(c, mySeat.value), d = `${w.durationMs}ms`;
  return (
    <div class="counter" role="dialog" aria-label="反制時機">
      <h2>對手打出「{getCard(target.card.cardId).nameZh}」</h2>
      <p style={{ margin: 0, maxWidth: 560, textAlign: 'center', fontWeight: 700, padding: '0 12px' }}>{describeCard(target.card)}</p>
      <div class="timer" key={w.targetId}><i style={{ animationDuration: d, '--d': d }} /></div>
      <div class="flex gap-3 items-end">
        {opts.map((h) => <HoloCard3D key={h.uid} card={h} owner={c.players[mySeat.value]} width={portrait.value ? 104 : 132} compact={portrait.value} onClick={() => game.counter(h.uid)} />)}
      </div>
      <button class="btn btn-lg" onClick={() => game.pass()}>不反制</button>
    </div>
  );
}
