import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { watchUpdates } from '../../network/siteUpdate';
import { game } from '../controller';
import { gate, gateMessage, shown } from '../store';
export function UpdateGateBanner(): JSX.Element | null {
  const [fresh, setFresh] = useState(false);
  useEffect(() => watchUpdates(() => setFresh(true)), []);
  // 對局中不打斷，回到大廳才提醒
  if (gate.value !== 'OUTDATED_LOCKED') return fresh && !shown.value ? <div class="absolute left-0 right-0 top-0 z-[75] flex flex-wrap items-center justify-center gap-3 p-2" style={{ background: '#0e0c11f2', borderBottom: '1px solid var(--yel)', fontWeight: 700, paddingTop: 'calc(8px + env(safe-area-inset-top))' }} role="status"><span>有新版本</span><button class="btn btn-red !min-h-[44px]" onClick={() => location.reload()}>更新</button></div> : null;
  return (
    <div class="absolute left-0 right-0 top-0 z-[75] flex flex-wrap items-center justify-center gap-3 p-3" style={{ background: 'var(--red)', color: '#fff', borderBottom: '1px solid #000', fontWeight: 700, paddingTop: 'calc(12px + env(safe-area-inset-top))' }} role="alert">
      <span>{gateMessage.value}</span><button class="btn !min-h-[44px]" onClick={() => location.reload()}>重新整理</button><button class="btn !min-h-[44px]" onClick={() => void game.recheck()}>再檢查一次</button>
    </div>
  );
}
