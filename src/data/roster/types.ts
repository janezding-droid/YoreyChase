import type { FactionId, TwinGroupId } from '../factions';
import type { EffectOp } from '../effects';
import type { VfxPresetId } from '../cards/types';

export type WeaponArchetype =
  | 'KNIGHT_SWORD' | 'FORGE_HAMMER' | 'BEACON_HALBERD' | 'WAR_LANCE'
  | 'CHAIN_METEOR' | 'BOULDER_SPIKES' | 'CLIFF_SHIELD' | 'MOUNTAIN_AXE'
  | 'BELL_MALLET' | 'BAGUA_TALISMAN' | 'MARSH_HALBERD' | 'INK_SCROLL'
  | 'FEATHER_KNIVES' | 'FOREST_JAVELIN' | 'WOLF_LANCE' | 'SILK_BLADES'
  | 'DUAL_HALO' | 'SUN_STAFF' | 'WISTERIA_STAFF' | 'SOUL_CHAIN'
  | 'FROST_BALLISTA' | 'SPEAR_ARRAY' | 'GIANT_BELL' | 'HUNTER_BOW'
  | 'JADE_CHISEL' | 'WATCH_BOW' | 'FORT_SABER' | 'IRON_FISTS' | 'WAR_BANNER' | 'TWIN_RIVER_BLADES';

export type HeadStyle = 'KNIGHT' | 'HORNED' | 'CREST' | 'HOOD' | 'STRAW' | 'TAOIST' | 'CROWN' | 'WOLF' | 'FEATHER' | 'MASK' | 'FLAT' | 'TOPKNOT' | 'BUCKET' | 'HALO';
export type BuildStyle = 'SLIM' | 'NORMAL' | 'HEAVY' | 'GIANT';
export type MotionStyle = 'SWING' | 'HEAVY' | 'THRUST' | 'THROW' | 'CAST' | 'DUAL' | 'SHOOT' | 'FIST';

/** 程式化保底模型的外觀參數（純資料，render 層解讀） */
export interface LookDef {
  head: HeadStyle;
  build: BuildStyle;
  motion: MotionStyle;
  cape: boolean;
  robe: boolean;
  shoulder: 0 | 1 | 2 | 3;
  /** 覆寫派系裝甲／布料色 */
  armor?: number;
  cloth?: number;
  /** 背部特殊裝飾 */
  back?: 'WINGS' | 'BANNERS' | 'SPEARS' | 'BELL' | 'DISC' | 'QUIVER' | 'ROCKS' | 'SCROLLS';
}

export type HookId =
  | 'COMBAT_START' | 'TURN_START' | 'TURN_END' | 'ON_ATTACK' | 'ON_SKILL' | 'ON_CARD'
  | 'ON_TRAP_TRIGGER' | 'ON_COUNTER' | 'ON_DAMAGED' | 'ON_ULT';

export interface PassiveDef {
  nameZh: string;
  hook: HookId;
  /** 每第 N 次觸發（預設 1） */
  every?: number;
  /** 每場戰鬥上限（預設無限） */
  limit?: number;
  ops: EffectOp[];
}

export interface CharacterDef {
  id: string;
  codeName: string;
  aliases: string[];
  titleZh: string;
  ultNameZh: string;
  faction: FactionId;
  weaponArchetype: WeaponArchetype;
  weaponZh: string;
  twinGroupId?: TwinGroupId;
  baseHp: number;
  passive: PassiveDef;
  look: LookDef;
  ultVfx: VfxPresetId;
  blurbZh: string;
}
