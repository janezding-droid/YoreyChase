import { useEffect } from 'preact/hooks';
import { commandFor } from '../../config/keybinds';
import { legalCounters } from '../../rules/counterStack';
import { game } from '../controller';
import * as S from '../store';

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const f = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || e.repeat) return;
      const cmd = commandFor(e);
      if (!cmd) return;
      const c = S.combat.value, counter = c?.phase === 'COUNTER_WINDOW' && c.window?.responder === S.mySeat.value && !S.busy.value;
      const inFight = !!c && S.iPlay.value;
      // 不在戰鬥時保留 Tab / Space 的瀏覽器預設行為（鍵盤操作選單）
      if (!inFight && (cmd === 'END_TURN' || e.code === 'Tab')) return;
      e.preventDefault();
      switch (cmd) {
        case 'DEBUG': S.debugOpen.value = !S.debugOpen.value; break;
        case 'MUTE': game.toggleMute(); break;
        case 'INSPECT': if (S.shown.value) S.inspector.value = S.inspector.value ? null : 'DECK'; break;
        case 'AUTOPASS': game.toggleAutoPass(); break;
        case 'END_TURN': if (counter) game.pass(); else if (!S.inspector.value) game.endTurn(); break;
        case 'CANCEL': if (S.detailCard.value) S.detailCard.value = null; else if (S.inspector.value) S.inspector.value = null; else if (S.selected.value) { S.selected.value = null; game.aim(null); } else S.debugOpen.value = false; break;
        default: {
          const i = Number(cmd.slice(5)) - 1;
          if (!inFight || S.inspector.value) break;
          if (counter) { const o = legalCounters(c!, S.mySeat.value)[i]; if (o) game.counter(o.uid); }
          else { const h = c!.players[S.mySeat.value].hand[i]; if (h) game.tapCard(h.uid); }
        }
      }
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, []);
}
