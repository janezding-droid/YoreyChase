import type { FactionId, TwinGroupId } from '../data/factions';
import type { StanceId, StatusId } from '../data/effects';
import type { CameraPreset, VfxPresetId } from '../data/cards/types';
import type { EnchantId } from '../data/enchants';
import type { StopKind } from '../data/streets';
import type { TalentLevels } from '../data/metaTalents';

export type Seat = 0 | 1;
export const other = (p: Seat): Seat => (p === 0 ? 1 : 0);

export interface CardInstance {
  uid: string;
  cardId: string;
  up: boolean;
  ench?: EnchantId;
  costMod: number;
}

export type CombatPhase =
  | 'COMBAT_INIT' | 'TURN_START' | 'PLAYER_MAIN' | 'PUSH_STACK' | 'COUNTER_WINDOW' | 'RESOLVE_TOP' | 'TURN_END' | 'COMBAT_END';

export interface Combatant {
  name: string;
  charId: string;
  deputies: string[];
  bonds: TwinGroupId[];
  relics: string[];
  hp: number;
  maxHp: number;
  shield: number;
  energy: number;
  maxEnergy: number;
  orbs: Record<FactionId, number>;
  orbCap: number;
  handSize: number;
  status: Partial<Record<StatusId, number>>;
  stance: StanceId;
  draw: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  exhaust: CardInstance[];
  traps: CardInstance[];
  locked: string[];
  combo: number;
  convertsLeft: number;
  autoPass: boolean;
  hookCount: Record<string, number>;
  hookFired: Record<string, number>;
}

export type StackKind = 'CARD' | 'TRAP' | 'COUNTER';
export interface StackItem {
  id: number;
  kind: StackKind;
  owner: Seat;
  card: CardInstance;
  targetId?: number;
  negated: boolean;
  /** 0~1，傷害削減比例 */
  dampen: number;
}

export interface CounterWindow { responder: Seat; targetId: number; durationMs: number }

export type ManaStrategyId = 'RESONANCE_ORB' | 'TEAM_QUOTA' | 'BURN_CONVERT';

export interface CombatState {
  id: string;
  rng: number;
  mana: ManaStrategyId;
  phase: CombatPhase;
  turn: number;
  active: Seat;
  first: Seat;
  fatigueOffset: number;
  players: [Combatant, Combatant];
  stack: StackItem[];
  window: CounterWindow | null;
  nextId: number;
  winner: Seat | null;
  maxDepthSeen: number;
}

export type CombatAction =
  | { t: 'PLAY_CARD'; p: Seat; uid: string }
  | { t: 'PLAY_COUNTER'; p: Seat; uid: string }
  | { t: 'PASS_COUNTER'; p: Seat }
  | { t: 'CONVERT_ORB'; p: Seat; from: FactionId; to: FactionId }
  | { t: 'SET_AUTOPASS'; p: Seat; on: boolean }
  | { t: 'END_TURN'; p: Seat };

export type DamageKind = 'card' | 'passive' | 'thorns' | 'burn' | 'poison' | 'heat' | 'fatigue' | 'self';

/** core 只發資料化演出指令，render / audio / ui 自行解讀 */
export type CombatEvent =
  | { e: 'COMBAT_START'; first: Seat }
  | { e: 'BOND'; p: Seat; bond: TwinGroupId }
  | { e: 'TURN_START'; p: Seat; turn: number }
  | { e: 'CARD_PLAYED'; p: Seat; itemId: number; cardId: string; kind: StackKind; actor: string; vfx: VfxPresetId; camera: CameraPreset; cutin?: string }
  | { e: 'TRAP_SET'; p: Seat; count: number }
  | { e: 'TRAP_TRIGGERED'; p: Seat; itemId: number; cardId: string; actor: string; vfx: VfxPresetId }
  | { e: 'COUNTER_WINDOW'; p: Seat; targetId: number; ms: number }
  | { e: 'NEGATED'; p: Seat; itemId: number; cardId: string }
  | { e: 'RESOLVE'; p: Seat; itemId: number; cardId: string; kind: StackKind; actor: string; vfx: VfxPresetId; camera: CameraPreset; isUlt: boolean }
  | { e: 'RESOLVED'; itemId: number; hash?: string }
  | { e: 'DAMAGE'; to: Seat; amount: number; blocked: number; kind: DamageKind; hp: number; shield: number }
  | { e: 'SHIELD'; p: Seat; n: number; shield: number }
  | { e: 'SHIELD_BREAK'; p: Seat; shield: number }
  | { e: 'HEAL'; p: Seat; n: number; hp: number }
  | { e: 'STATUS'; p: Seat; s: StatusId; n: number; total: number }
  | { e: 'EVADE'; p: Seat }
  | { e: 'DRAW'; p: Seat; n: number }
  | { e: 'ENERGY'; p: Seat; n: number }
  | { e: 'ORB'; p: Seat; f: FactionId; total: number }
  | { e: 'STANCE'; p: Seat; v: StanceId }
  | { e: 'LOCK'; p: Seat; n: number }
  | { e: 'PASSIVE'; p: Seat; name: string }
  | { e: 'FATIGUE'; stage: number }
  | { e: 'COMBAT_END'; winner: Seat };

// ── 賽制 ──
export type GameMode = 'SOLO_PRACTICE' | 'PVP_4P' | 'PVP_8P';
export type TournamentPhase =
  | 'LOBBY' | 'DRAFT_STARTER' | 'STREET_SCROLL' | 'MATCH_PAIRING' | 'COMBAT' | 'ROUND_RESULT' | 'MATCH_FINISHED' | 'LEADERBOARD_SUBMIT';

export interface DeckCard { uid: string; cardId: string; up: boolean; ench?: EnchantId; owner?: string }

export type StreetEffect =
  | { k: 'card'; cardId: string; up?: boolean }
  | { k: 'recruit'; charId: string }
  | { k: 'relic'; id: string }
  | { k: 'gold'; n: number }
  | { k: 'maxHp'; n: number }
  | { k: 'heart'; n: number }
  | { k: 'upgrade'; uid: string }
  | { k: 'upgradeRandom'; n: number }
  | { k: 'enchant'; uid: string; ench: EnchantId }
  | { k: 'remove'; uid: string }
  | { k: 'removeBasic'; n: number }
  | { k: 'fight'; bossId: string };

export interface StreetOption {
  id: string;
  labelZh: string;
  descZh?: string;
  gold: number;
  effects: StreetEffect[];
  /** 顯示用 */
  cardId?: string;
  cardUp?: boolean;
  charId?: string;
  relicId?: string;
  /** 選了之後仍留在本站（黑市連買） */
  stay?: boolean;
  safe?: boolean;
  used?: boolean;
}
export interface StreetStop { kind: StopKind; titleZh: string; textZh: string; npcId?: string; options: StreetOption[] }
export interface StreetProgress { stops: StreetStop[]; idx: number; combatId?: string }

export interface TournamentPlayer {
  id: string;
  name: string;
  isBot: boolean;
  aiTakeover: boolean;
  alive: boolean;
  hearts: number;
  placement: number;
  charId: string | null;
  deputies: string[];
  deck: DeckCard[];
  relics: string[];
  gold: number;
  maxHpBonus: number;
  talents: TalentLevels;
  street: StreetProgress;
  ready: boolean;
  wins: number;
  lastFoe: string | null;
}

export interface Pairing { combatId: string; a: string; b: string; ghost: boolean; elite: boolean }

export interface TournamentState {
  mode: GameMode;
  seed: number;
  rng: number;
  phase: TournamentPhase;
  round: number;
  streetName: string;
  players: TournamentPlayer[];
  pairings: Pairing[];
  combats: Record<string, CombatState>;
  nextUid: number;
  results: { round: number; combatId: string; winner: string; loser: string; ghost: boolean }[];
}

export type TournamentAction =
  | { t: 'START' }
  | { t: 'DRAFT_STARTER'; p: string; charId: string }
  | { t: 'STREET_CHOOSE'; p: string; stop: number; optionId: string }
  | { t: 'COMBAT'; combatId: string; a: CombatAction }
  | { t: 'READY'; p: string }
  | { t: 'SET_CONTROL'; p: string; ai: boolean }
  | { t: 'FORCE_DEFAULTS' }
  | { t: 'SUBMITTED' };

export type TournamentEvent =
  | { e: 'PHASE'; phase: TournamentPhase; round: number }
  | { e: 'COMBAT'; combatId: string; ev: CombatEvent }
  | { e: 'STREET_REWARD'; p: string; textZh: string }
  | { e: 'ELIMINATED'; p: string; placement: number };
