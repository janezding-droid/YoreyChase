/** UI 狀態（signals）。純前端狀態放這裡，遊戲真相永遠來自 ClientSession。 */
import { computed, signal } from '@preact/signals';
import type { AppGateState } from '../core/stateMachines/appGateFsm';
import type { CombatState, Seat, TournamentState } from '../core/types';
import type { QualityLevel } from '../render/perfGovernor';
import { ZERO_TALENTS, type TalentLevels } from '../data/metaTalents';

export function persisted<T>(key: string, init: T): { get: () => T; set: (v: T) => void } {
  return {
    get: () => { try { const s = localStorage.getItem(key); return s === null ? init : (JSON.parse(s) as T); } catch { return init; } },
    set: (v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 無法保存時僅本次有效 */ } },
  };
}
export interface Settings { quality: QualityLevel | 'AUTO'; fast: boolean; reduced: boolean; name: string }
const settingsStore = persisted<Settings>('youi.settings.v1', { quality: 'AUTO', fast: false, reduced: false, name: '無名挑戰者' });
export interface Meta { points: number; talents: TalentLevels; seenHelp: boolean }
const metaStore = persisted<Meta>('youi.meta.v1', { points: 0, talents: { ...ZERO_TALENTS }, seenHelp: false });

export const settings = signal<Settings>(settingsStore.get());
export const setSettings = (p: Partial<Settings>): void => { settings.value = { ...settings.value, ...p }; settingsStore.set(settings.value); };
export const meta = signal<Meta>(metaStore.get());
export const setMeta = (p: Partial<Meta>): void => { meta.value = { ...meta.value, ...p }; metaStore.set(meta.value); };

export const gate = signal<AppGateState>('BOOTING');
export const gateMessage = signal('');
export const muted = signal(false);
export const portrait = signal(false);
export const webglLost = signal(false);

/** 畫面上目前「已演出完畢」的狀態 */
export const shown = signal<TournamentState | null>(null);
export const selfId = signal('me');
export const watchId = signal<string | null>(null);
export const busy = signal(false);
/** 血量／護盾隨逐個事件更新，讓跳字與血條同步 */
export const vitals = signal<{ hp: [number, number]; shield: [number, number] } | null>(null);
export const selected = signal<string | null>(null);
export const cutin = signal<{ id: number; charId: string; text: string; side: 0 | 1 } | null>(null);
export const toast = signal<{ id: number; text: string; tone: 'info' | 'bad' | 'good' } | null>(null);
export const inspector = signal<null | 'DECK' | 'STACK' | 'RANK' | 'RELIC'>(null);
export const detailCard = signal<{ cardId: string; up: boolean; ench?: string } | null>(null);
/** 戰況紀錄：最近幾則已演出的事件 */
export const feed = signal<{ id: number; mine: boolean; text: string }[]>([]);
let fid = 0;
export const pushFeed = (mine: boolean, text: string): void => { feed.value = [...feed.value, { id: ++fid, mine, text }].slice(-6); };
export const helpOpen = signal(false);
export const confirmLeave = signal(false);
export const debugOpen = signal(false);
export const arrived = signal(-1);
export const vsSplash = signal<{ a: string; b: string; an: string; bn: string; label: string } | null>(null);
export const outcome = signal<'WIN' | 'LOSE' | null>(null);
export const netInfo = signal<{ state: string; rtt: number; seq: number; hash: string; desyncs: number }>({ state: 'IDLE', rtt: 0, seq: 0, hash: '', desyncs: 0 });
export const spectate = signal<'NONE' | 'ASK' | 'WATCH' | 'SKIP'>('NONE');
export const room = signal<{ id: string; mode: string; host: boolean; members: { id: string; name: string; online: boolean }[] } | null>(null);

export const me = computed(() => shown.value?.players.find((p) => p.id === selfId.value) ?? null);
export const combat = computed<CombatState | null>(() => { const id = watchId.value; return (id && shown.value?.combats[id]) || null; });
export const mySeat = computed<Seat>(() => { const pr = shown.value?.pairings.find((x) => x.combatId === watchId.value); return pr && pr.b === selfId.value && !pr.ghost && !pr.elite ? 1 : 0; });
export const iPlay = computed(() => { const pr = shown.value?.pairings.find((x) => x.combatId === watchId.value); return !!pr && (pr.a === selfId.value || (pr.b === selfId.value && !pr.ghost && !pr.elite)); });

let n = 0;
export function notify(text: string, tone: 'info' | 'bad' | 'good' = 'info'): void {
  const id = ++n;
  toast.value = { id, text, tone };
  setTimeout(() => { if (toast.value?.id === id) toast.value = null; }, 2200);
}
