/** 長線天賦：僅 SOLO_PRACTICE 生效，由 rules/modeGuard.ts 硬隔離。 */
export const TALENT_IDS = ['VITALITY', 'POCKET', 'HEADSTART', 'APPRENTICE'] as const;
export type TalentId = (typeof TALENT_IDS)[number];
export type TalentLevels = Record<TalentId, number>;
export interface TalentDef { id: TalentId; nameZh: string; descZh: string; max: number; cost: number }
export const META_TALENTS: readonly TalentDef[] = [
  { id: 'VITALITY', nameZh: '厚底', descZh: '每級最大生命 +4', max: 3, cost: 2 },
  { id: 'POCKET', nameZh: '私房錢', descZh: '每級開局街幣 +20', max: 3, cost: 1 },
  { id: 'HEADSTART', nameZh: '先聲', descZh: '戰鬥開始獲得 4 護盾', max: 2, cost: 2 },
  { id: 'APPRENTICE', nameZh: '師承', descZh: '每級開局升級 1 張基礎牌', max: 2, cost: 2 },
];
export const ZERO_TALENTS: TalentLevels = { VITALITY: 0, POCKET: 0, HEADSTART: 0, APPRENTICE: 0 };
