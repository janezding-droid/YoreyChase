import type { FactionId } from '../factions';
import type { EffectOp } from '../effects';

export type CardFaction = FactionId | 'NEUTRAL';
export type CardType = 'ATTACK' | 'SKILL' | 'POWER' | 'TRAP' | 'COUNTER';
export type Rarity = 'BASIC' | 'COMMON' | 'RARE' | 'EPIC' | 'SIGNATURE';
export type TrapTrigger = 'ON_ATTACK' | 'ON_SKILL' | 'ON_ANY' | 'ON_EPIC';

export const VFX_PRESET_IDS = [
  'SLASH', 'CROSS_SLASH', 'CHARGE', 'WOLF', 'LAVA_RING', 'METEOR', 'QUAKE', 'FLAME',
  'HEX_SHIELD', 'SPIKES', 'ROCK_THROW', 'BAGUA', 'BLACKHOLE', 'INK', 'WAVE', 'TALISMAN',
  'BEAM', 'FEATHERS', 'SPEAR_RAIN', 'AFTERIMAGE', 'BALLISTA', 'HALO', 'SUNFALL', 'VINES',
  'SOUL_CHAIN', 'BELL', 'NET', 'FROST', 'HEAL', 'BUFF', 'FIST',
] as const;
export type VfxPresetId = (typeof VFX_PRESET_IDS)[number];
export type CameraPreset = 'NONE' | 'PUNCH' | 'ORBIT' | 'ULT';

export interface CardDef {
  id: string;
  nameZh: string;
  /** 卡面主視覺單字 */
  glyph: string;
  faction: CardFaction;
  type: CardType;
  rarity: Rarity;
  cost: number;
  /** 需要並消耗同派系共鳴球 */
  orbCost: number;
  ops: EffectOp[];
  trigger?: TrapTrigger;
  /** 打出後本場移除 */
  exhaust: boolean;
  /** 簽名牌所屬角色 */
  charId?: string;
  isUlt: boolean;
  vfxPresetId: VfxPresetId;
  cameraPreset: CameraPreset;
  cutinBanner?: string;
}

export interface CardOpts {
  orb?: number;
  trigger?: TrapTrigger;
  exhaust?: boolean;
  charId?: string;
  ult?: boolean;
  glyph?: string;
  cam?: CameraPreset;
  banner?: string;
}

export function card(
  id: string, nameZh: string, faction: CardFaction, type: CardType, rarity: Rarity,
  cost: number, vfx: VfxPresetId, ops: EffectOp[], o: CardOpts = {},
): CardDef {
  return {
    id, nameZh, faction, type, rarity, cost, ops,
    glyph: o.glyph ?? nameZh[0]!,
    orbCost: o.orb ?? 0,
    trigger: type === 'TRAP' ? (o.trigger ?? 'ON_ATTACK') : undefined,
    exhaust: o.exhaust ?? (type === 'POWER'),
    charId: o.charId,
    isUlt: o.ult ?? false,
    vfxPresetId: vfx,
    cameraPreset: o.cam ?? (o.ult ? 'ULT' : rarity === 'EPIC' ? 'ORBIT' : type === 'ATTACK' ? 'PUNCH' : 'NONE'),
    cutinBanner: o.ult ? (o.banner ?? nameZh) : undefined,
  };
}
