import type { JSX } from 'preact';
import { game } from '../controller';
import { gate, gateMessage } from '../store';
export function UpdateGateBanner(): JSX.Element | null {
  if (gate.value !== 'OUTDATED_LOCKED') return null;
  return (
    <div class="absolute left-0 right-0 top-0 z-[75] flex flex-wrap items-center justify-center gap-3 p-3" style={{ background: 'var(--red)', color: '#fff', borderBottom: '4px solid #000', fontWeight: 700, paddingTop: 'calc(12px + env(safe-area-inset-top))' }} role="alert">
      <span>{gateMessage.value}</span><button class="btn !min-h-[44px]" onClick={() => location.reload()}>重新整理</button><button class="btn !min-h-[44px]" onClick={() => void game.recheck()}>再檢查一次</button>
    </div>
  );
}
