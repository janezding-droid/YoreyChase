export type KeyCommand = 'END_TURN' | 'INSPECT' | 'AUTOPASS' | 'MUTE' | 'CANCEL' | 'DEBUG' | `CARD_${number}`;
export function commandFor(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey'>): KeyCommand | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === 'F3') return 'DEBUG';
  if (/^Digit[1-9]$/.test(e.code)) return `CARD_${Number(e.code[5])}`;
  switch (e.code) {
    case 'Space': case 'KeyE': return 'END_TURN';
    case 'Tab': case 'KeyQ': return 'INSPECT';
    case 'KeyS': return 'AUTOPASS';
    case 'KeyM': return 'MUTE';
    case 'Escape': return 'CANCEL';
    default: return null;
  }
}
export const KEY_HELP: [string, string][] = [['1–9', '選取／出牌'], ['Space・E', '結束回合'], ['Tab・Q', '牌庫與堆疊'], ['S', '本回合自動跳過反制'], ['M', '靜音'], ['Esc', '取消／關閉'], ['F3', '除錯與特效鑑賞台']];
