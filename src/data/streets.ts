/** 街區名稱、站點定義與通用事件 */
export type StopKind = 'SPOILS' | 'RECRUIT' | 'BLACK_MARKET' | 'ENCHANT' | 'ELITE' | 'CAMP' | 'EVENT';
export interface StopKindDef { kind: StopKind; nameZh: string; glyph: string; color: number }
export const STOP_KINDS: Record<StopKind, StopKindDef> = {
  SPOILS: { kind: 'SPOILS', nameZh: '戰利品', glyph: '利', color: 0xffd45a },
  RECRUIT: { kind: 'RECRUIT', nameZh: '招募站', glyph: '募', color: 0x35e0d0 },
  BLACK_MARKET: { kind: 'BLACK_MARKET', nameZh: '黑市', glyph: '黑', color: 0xff5a3c },
  ENCHANT: { kind: 'ENCHANT', nameZh: '緻璞附魔台', glyph: '璞', color: 0x5fe0a0 },
  ELITE: { kind: 'ELITE', nameZh: '菁英擂台', glyph: '擂', color: 0xff3aa0 },
  CAMP: { kind: 'CAMP', nameZh: '營地', glyph: '營', color: 0xffa040 },
  EVENT: { kind: 'EVENT', nameZh: '街區事件', glyph: '事', color: 0x9aa8ff },
};
export const STREET_NAMES = ['霓雨橫丁', '拆字巷', '高架橋下', '末班車站前', '頂樓水塔街', '舊港倉庫線', '終夜大道', '無名十字路口'] as const;

export type EventReward =
  | { k: 'gold'; n: number } | { k: 'relic' } | { k: 'card'; rarity: 'COMMON' | 'RARE' | 'EPIC' }
  | { k: 'upgrade'; n: number } | { k: 'remove'; n: number } | { k: 'maxHp'; n: number } | { k: 'none' };
export interface StreetEventDef {
  id: string; titleZh: string; textZh: string;
  choices: { labelZh: string; cost?: { gold?: number; maxHp?: number }; reward: EventReward[] }[];
}
export const STREET_EVENTS: readonly StreetEventDef[] = [
  { id: 'e_vending', titleZh: '故障販賣機', textZh: '玻璃後面卡著一件發光的東西，投幣孔還在閃。', choices: [
    { labelZh: '投 30 街幣搖晃機台', cost: { gold: 30 }, reward: [{ k: 'relic' }] },
    { labelZh: '踹一腳（最大生命 -4）', cost: { maxHp: 4 }, reward: [{ k: 'gold', n: 55 }] },
    { labelZh: '離開', reward: [{ k: 'none' }] } ] },
  { id: 'e_graffiti', titleZh: '會動的塗鴉', textZh: '牆上的刀客抬手，示範了一招，又把你的舊招式劃掉。', choices: [
    { labelZh: '照著練：升級 2 張牌', reward: [{ k: 'upgrade', n: 2 }] },
    { labelZh: '讓它劃掉：移除 1 張基礎牌', reward: [{ k: 'remove', n: 1 }] } ] },
  { id: 'e_dice', titleZh: '巷口擲骰攤', textZh: '攤主推來一只碗：「一把定輸贏，或拿走這張舊牌。」', choices: [
    { labelZh: '付 25 街幣：獲得稀有牌', cost: { gold: 25 }, reward: [{ k: 'card', rarity: 'RARE' }] },
    { labelZh: '付 60 街幣：獲得史詩牌', cost: { gold: 60 }, reward: [{ k: 'card', rarity: 'EPIC' }] },
    { labelZh: '離開', reward: [{ k: 'none' }] } ] },
  { id: 'e_rain', titleZh: '騎樓避雨', textZh: '雨聲蓋過喇叭聲，難得有一段能坐下來的時間。', choices: [
    { labelZh: '喝碗熱湯：最大生命 +5', reward: [{ k: 'maxHp', n: 5 }] },
    { labelZh: '整理牌組：移除 1 張基礎牌', reward: [{ k: 'remove', n: 1 }] } ] },
  { id: 'e_parcel', titleZh: '無人認領的包裹', textZh: '收件人欄被雨水暈開，只剩一個「急」字。', choices: [
    { labelZh: '拆開：獲得 40 街幣', reward: [{ k: 'gold', n: 40 }] },
    { labelZh: '代送：獲得普通牌並升級 1 張', reward: [{ k: 'card', rarity: 'COMMON' }, { k: 'upgrade', n: 1 }] } ] },
];
