/** 6 位街區 NPC／菁英首領。資料範圍僅限街區角色。 */
import { dmg, en, foe, me, sh } from './effects';
import type { CharacterDef } from './roster/types';

export type StreetRole = 'ENCHANT_NPC' | 'TWIN_DEFENSE' | 'DOJO_ELITE' | 'GATE_ELITE' | 'CAMP_DUEL';

export interface StreetBossDef extends CharacterDef {
  role: StreetRole;
  roleZh: string;
  partnerId?: string;
  deck: string[];
  rewardRelicId?: string;
}

export const STREET_BOSSES: readonly StreetBossDef[] = [
  { id: 'zhipu', codeName: '緻璞', aliases: [], titleZh: '玉璞匠師', ultNameZh: '玉碎', faction: 'BLOOM', weaponArchetype: 'JADE_CHISEL', weaponZh: '璞石巨錘', baseHp: 60,
    role: 'ENCHANT_NPC', roleZh: '附魔台匠師', passive: { nameZh: '琢磨', hook: 'TURN_START', ops: [sh(3)] },
    look: { head: 'TOPKNOT', build: 'NORMAL', motion: 'SWING', cape: false, robe: true, shoulder: 0, armor: 0x5f8f78, cloth: 0x2c5b49 }, ultVfx: 'BUFF', blurbZh: '玉碎附魔、升級卡牌', deck: [] },
  { id: 'shaoyu', codeName: '哨虞', aliases: [], titleZh: '邊塞獵哨', ultNameZh: '哨箭連營', faction: 'GALE', weaponArchetype: 'WATCH_BOW', weaponZh: '響哨長弓', twinGroupId: 'TWIN_FRONTIER', baseHp: 58, partnerId: 'shaoqi',
    role: 'TWIN_DEFENSE', roleZh: '黑市雙子防衛戰', passive: { nameZh: '雙子戍防', hook: 'TURN_START', every: 3, ops: [dmg(6), sh(6)] },
    look: { head: 'HOOD', build: 'SLIM', motion: 'SHOOT', cape: true, robe: false, shoulder: 1, armor: 0x5f5136, back: 'QUIVER' }, ultVfx: 'FEATHERS', blurbZh: '與哨騎同守邊塞',
    deck: ['b_whistle', 'b_whistle', 'b_whistle', 'b_sabercut', 'b_sabercut', 'b_fortwall', 'b_fortwall', 'b_fortwall', 'n_snare', 'b_beacon'], rewardRelicId: 'r_twin_whistle' },
  { id: 'shaoqi', codeName: '哨騎', aliases: [], titleZh: '戍堡長官', ultNameZh: '戍堡衝陣', faction: 'AEGIS', weaponArchetype: 'FORT_SABER', weaponZh: '戍堡號角與馬刀', twinGroupId: 'TWIN_FRONTIER', baseHp: 58, partnerId: 'shaoyu',
    role: 'TWIN_DEFENSE', roleZh: '黑市雙子防衛戰', passive: { nameZh: '雙子戍防', hook: 'TURN_START', every: 3, ops: [dmg(6), sh(6)] },
    look: { head: 'FLAT', build: 'HEAVY', motion: 'SWING', cape: true, robe: false, shoulder: 2, armor: 0x4b5a4c }, ultVfx: 'CHARGE', blurbZh: '與哨虞同守邊塞', deck: [] },
  { id: 'honggang', codeName: '鴻罡', aliases: [], titleZh: '天罡拳宗', ultNameZh: '天罡北斗', faction: 'VANGUARD', weaponArchetype: 'IRON_FISTS', weaponZh: '天罡棍與拳甲', baseHp: 60,
    role: 'DOJO_ELITE', roleZh: '街區武館試煉', passive: { nameZh: '七星步', hook: 'ON_ATTACK', every: 3, ops: [dmg(4)] },
    look: { head: 'TOPKNOT', build: 'HEAVY', motion: 'FIST', cape: false, robe: false, shoulder: 1, armor: 0x8a4a22, cloth: 0xc98a2a }, ultVfx: 'FIST', blurbZh: '低費連擊試煉',
    deck: ['b_jab', 'b_jab', 'b_jab', 'b_jab', 'b_palm', 'b_palm', 'b_stance', 'b_stance', 'b_stance', 'b_dipper'], rewardRelicId: 'r_beidou' },
  { id: 'chongyi', codeName: '崇役', aliases: [], titleZh: '霸陣統帥', ultNameZh: '霸陣天威', faction: 'AEON', weaponArchetype: 'WAR_BANNER', weaponZh: '帥權杖與霸陣旗', baseHp: 82,
    role: 'GATE_ELITE', roleZh: '中盤守門菁英', passive: { nameZh: '霸陣', hook: 'COMBAT_START', ops: [me('power', 1), me('guard', 1), me('thorns', 4), sh(10)] },
    look: { head: 'CREST', build: 'GIANT', motion: 'HEAVY', cape: true, robe: false, shoulder: 3, armor: 0x3a3d52, cloth: 0x7d1f2c, back: 'BANNERS' }, ultVfx: 'QUAKE', blurbZh: '開局掛載霸陣，考驗拆陣',
    deck: ['b_command', 'b_command', 'b_command', 'b_phalanx', 'b_phalanx', 'b_phalanx', 'b_warcry', 'n_snare', 'b_countermarch', 'b_overlord'], rewardRelicId: 'r_overlord_banner' },
  { id: 'dingyu', codeName: '鼎渝', aliases: [], titleZh: '急流劍豪', ultNameZh: '急流雙刀', faction: 'CIPHER', weaponArchetype: 'TWIN_RIVER_BLADES', weaponZh: '急流雙刀', baseHp: 64,
    role: 'CAMP_DUEL', roleZh: '營地過渡挑戰', passive: { nameZh: '急流', hook: 'ON_CARD', every: 3, ops: [en(1), foe('vuln', 1)] },
    look: { head: 'TOPKNOT', build: 'NORMAL', motion: 'DUAL', cape: false, robe: true, shoulder: 0, armor: 0x2a4d63, cloth: 0x1c6a8a }, ultVfx: 'WAVE', blurbZh: '連抽雙刀流',
    deck: ['b_rapid', 'b_rapid', 'b_rapid', 'b_rapid', 'b_eddy', 'b_eddy', 'b_eddy', 'b_parry', 'b_parry', 'b_torrent'], rewardRelicId: 'r_river_twinblade' },
];
