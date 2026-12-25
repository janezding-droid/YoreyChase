import type { JSX } from 'preact';
import { helpOpen, portrait } from '../store';

const TIPS: [string, string, string][] = [
  ['能', '能量', '每回合回到 3 點，用來出牌。沒用完的能量會留到對手回合，剛好拿來付反制牌的費用。'],
  ['球', '共鳴球', '打出派系牌會得到同色共鳴球，可跨回合累積。大招需要消耗 3 顆。每回合可點兩色轉換 1 顆。'],
  ['蓋', '蓋牌', '先付費蓋在場上，條件符合時自動發動，最多 3 張。'],
  ['反', '瞬發反制', '反制牌會留在手上。對手出牌時若你付得起，會出現幾秒的反制時機。'],
  ['死', '疲勞死鬥', '第 10 回合起雙方每回合扣血，而且所有傷害持續放大。'],
];
export function HelpSheet(): JSX.Element | null {
  if (!helpOpen.value) return null;
  return (
    <div class="scrim" style={{ zIndex: 62 }}><div class="sheet panel tone p-5 gap-3" style={{ maxWidth: 620 }} role="dialog" aria-label="玩法說明">
      <h2 class="m-0 font-black text-2xl">把對手的生命打到零</h2>
      <p class="m-0">{portrait.value ? '點一下手牌看效果，再點一次或往上滑打出。長按看詳細說明。' : '點一下手牌看效果，再點一次或往上拖打出。也可以按 1–9 選牌、空白鍵結束回合。'}</p>
      <div class="scroll flex flex-col gap-2">{TIPS.map(([g, t, d]) => <div key={t} class="flex gap-3 items-start"><span class="flex-none w-[38px] h-[38px] grid place-items-center font-black text-lg" style={{ background: 'var(--ink)', color: 'var(--yel)' }}>{g}</span><span><b>{t}</b>　{d}</span></div>)}</div>
      <button class="btn btn-lg btn-red" onClick={() => { helpOpen.value = false; }}>開打</button>
    </div></div>
  );
}
