/** 6 派系配色、光效色票、共鳴門檻與雙生羈絆表（純資料） */
export const FACTION_IDS = ['VANGUARD', 'AEGIS', 'CIPHER', 'GALE', 'BLOOM', 'AEON'] as const;
export type FactionId = (typeof FACTION_IDS)[number];

export interface FactionDef {
  id: FactionId;
  nameZh: string;
  motif: string;
  /** UI 主色 / 輔色 / 深色 */
  primary: string;
  secondary: string;
  deep: string;
  /** 3D 發光色（線性強度由 shader 決定） */
  glow: number;
  glowAlt: number;
  armor: number;
  cloth: number;
  /** 持有此數量以上的共鳴球時，該派系卡牌獲得「共鳴」條件 */
  resonanceThreshold: number;
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  VANGUARD: { id: 'VANGUARD', nameZh: '鋒刃', motif: '血紅刀光・熔岩灼燒・破甲', primary: '#d8493c', secondary: '#f08a3c', deep: '#4a120c', glow: 0xff3a1c, glowAlt: 0xffa63a, armor: 0x5c2620, cloth: 0x8f1c16, resonanceThreshold: 3 },
  AEGIS: { id: 'AEGIS', nameZh: '鉄壁', motif: '六角力場・岩柱震裂・反傷', primary: '#d0a04a', secondary: '#6f9bb8', deep: '#22333f', glow: 0xffb03a, glowAlt: 0x7cc4ea, armor: 0x4a5e6c, cloth: 0x2d4252, resonanceThreshold: 3 },
  CIPHER: { id: 'CIPHER', nameZh: '駭脈', motif: '旋轉法陣・黑洞引力・反制', primary: '#35b4b8', secondary: '#5a86e0', deep: '#0a2f3a', glow: 0x1ff2e0, glowAlt: 0x4a78ff, armor: 0x24414c, cloth: 0x123f4a, resonanceThreshold: 3 },
  GALE: { id: 'GALE', nameZh: '疾影', motif: '殘影分身・飛刃齊射・貫穿', primary: '#a8c04a', secondary: '#e6c84a', deep: '#30380c', glow: 0xd8ff2e, glowAlt: 0xffe14d, armor: 0x47501f, cloth: 0x5e6b18, resonanceThreshold: 3 },
  BLOOM: { id: 'BLOOM', nameZh: '霓生', motif: '雙態光環・毒藤鎖鏈・聖光', primary: '#d65a98', secondary: '#a98bff', deep: '#43123a', glow: 0xff4fa8, glowAlt: 0xffd27a, armor: 0x5a2b52, cloth: 0x7a2262, resonanceThreshold: 3 },
  AEON: { id: 'AEON', nameZh: '裁律', motif: '冰晶結界・巨弩光束・喪鐘', primary: '#8fa3e8', secondary: '#e8edf7', deep: '#1d2350', glow: 0x8fb4ff, glowAlt: 0xeaf2ff, armor: 0x7d88a6, cloth: 0x2a3272, resonanceThreshold: 3 },
};

export const NEUTRAL_COLORS = { primary: '#c4b998', secondary: '#8a8475', deep: '#2c2a26', glow: 0xffe9c0, glowAlt: 0xffffff } as const;

export type TwinGroupId = 'TWIN_CLIFF' | 'TWIN_SPEAR_INK' | 'TWIN_FINALE' | 'TWIN_FRONTIER';

export interface TwinBondDef {
  id: TwinGroupId;
  nameZh: string;
  descZh: string;
  playable: boolean;
}

export const TWIN_BONDS: Record<TwinGroupId, TwinBondDef> = {
  TWIN_CLIFF: { id: 'TWIN_CLIFF', nameZh: '雙生・斷崖負山', descZh: '戰鬥開始獲得 4 層反傷；反傷造成的傷害 ×1.5。', playable: true },
  TWIN_SPEAR_INK: { id: 'TWIN_SPEAR_INK', nameZh: '雙生・矛墨同書', descZh: '所有卡牌的共鳴球需求 -1。', playable: true },
  TWIN_FINALE: { id: 'TWIN_FINALE', nameZh: '雙生・終焉獵圍', descZh: '己方承受的疲勞傷害減半；蓋牌傷害 +50%。', playable: true },
  TWIN_FRONTIER: { id: 'TWIN_FRONTIER', nameZh: '雙子・邊塞戍防', descZh: '街區首領專屬：每第 3 回合兩人同時出手。', playable: false },
};
