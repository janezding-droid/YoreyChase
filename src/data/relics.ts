/** 純被動遺物：只能透過 hook 觸發資料化效果或靜態修正，沒有主動使用。 */
import { dmg, draw, en, foe, heal, me, sh } from './effects';
import type { PassiveDef } from './roster/types';

export interface RelicMods {
  maxHp?: number;
  goldPerRound?: number;
  handSize?: number;
  orbCap?: number;
  shopDiscountPct?: number;
}
export interface RelicDef {
  id: string;
  nameZh: string;
  glyph: string;
  tier: 'COMMON' | 'RARE' | 'BOSS';
  price: number;
  passive?: PassiveDef;
  mods?: RelicMods;
}
const r = (id: string, nameZh: string, glyph: string, tier: RelicDef['tier'], price: number, passive?: Omit<PassiveDef, 'nameZh'>, mods?: RelicMods): RelicDef =>
  ({ id, nameZh, glyph, tier, price, passive: passive && { nameZh, ...passive }, mods });

export const RELICS: readonly RelicDef[] = [
  r('r_helm', '舊街鐵盔', '盔', 'COMMON', 60, { hook: 'COMBAT_START', ops: [sh(8)] }),
  r('r_ember', '餘燼罐', '燼', 'COMMON', 60, { hook: 'COMBAT_START', ops: [foe('burn', 5)] }),
  r('r_lunch', '便當盒', '飯', 'COMMON', 55, undefined, { maxHp: 8 }),
  r('r_dice', '灌鉛骰', '骰', 'COMMON', 60, { hook: 'ON_CARD', every: 6, ops: [draw(1)] }),
  r('r_wallet', '霓虹錢包', '財', 'COMMON', 50, undefined, { goldPerRound: 15, shopDiscountPct: 10 }),
  r('r_nail', '反骨釘', '釘', 'COMMON', 60, { hook: 'COMBAT_START', ops: [me('thorns', 6)] }),
  r('r_whet', '街邊磨刀石', '磨', 'RARE', 95, { hook: 'COMBAT_START', ops: [me('power', 1)] }),
  r('r_battery', '共鳴電池', '電', 'RARE', 110, { hook: 'TURN_START', every: 3, ops: [en(1)] }),
  r('r_orbcase', '擴容球匣', '匣', 'RARE', 80, undefined, { orbCap: 2, handSize: 0 }),
  r('r_mask', '夜市面具', '面', 'RARE', 90, { hook: 'TURN_START', every: 4, ops: [me('evade', 1)] }),
  r('r_teacup', '回甘茶盞', '茶', 'RARE', 90, { hook: 'TURN_END', ops: [heal(2)] }),
  r('r_lens', '破綻目鏡', '鏡', 'RARE', 95, { hook: 'ON_ATTACK', every: 4, ops: [foe('vuln', 1)] }),
  r('r_tripwire', '複式絆線', '絆', 'RARE', 85, { hook: 'ON_TRAP_TRIGGER', ops: [en(1), dmg(3)] }),
  r('r_satchel', '寬口斜背包', '包', 'RARE', 120, undefined, { handSize: 1 }),
  r('r_crown', '終章冠', '冠', 'RARE', 100, { hook: 'ON_ULT', ops: [sh(8), draw(1)] }),
  r('r_twin_whistle', '雙子對哨', '哨', 'BOSS', 0, { hook: 'TURN_START', every: 3, ops: [dmg(5), sh(5)] }),
  r('r_beidou', '北斗', '斗', 'BOSS', 0, { hook: 'ON_ATTACK', every: 3, ops: [dmg(3)] }),
  r('r_overlord_banner', '霸陣殘旗', '旗', 'BOSS', 0, { hook: 'COMBAT_START', ops: [me('guard', 1), me('thorns', 4), sh(6)] }),
  r('r_river_twinblade', '急流雙刃', '流', 'BOSS', 0, { hook: 'ON_CARD', every: 5, ops: [draw(1), foe('vuln', 1)] }),
];
const INDEX = new Map(RELICS.map((x) => [x.id, x]));
export function getRelic(id: string): RelicDef {
  const x = INDEX.get(id);
  if (!x) throw new Error(`未知遺物：${id}`);
  return x;
}
