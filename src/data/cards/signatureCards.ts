/** 24 位角色專屬簽名核心牌，每人 4 張（第 4 張為大招）。 */
import { counter, dmg, draw, en, foe, heal, hurt, me, orb, sh, type EffectOp } from '../effects';
import type { FactionId } from '../factions';
import { card, type CardDef, type CardOpts, type CardType, type Rarity, type VfxPresetId } from './types';

type Row = [name: string, type: CardType, rarity: Rarity, cost: number, vfx: VfxPresetId, ops: EffectOp[], opts?: CardOpts];
function set(charId: string, f: FactionId, rows: Row[]): CardDef[] {
  return rows.map(([name, type, rarity, cost, vfx, ops, o], i) =>
    card(`sig_${charId}_${i + 1}`, name, f, type, rarity, cost, vfx, ops, { ...o, charId, exhaust: o?.exhaust ?? type === 'POWER' }));
}
const ult = (orbCost: number, glyph: string, x: CardOpts = {}): CardOpts => ({ ult: true, orb: orbCost, glyph, ...x });

export const SIGNATURE_CARDS: readonly CardDef[] = [
  // ── VANGUARD ──
  ...set('yourui', 'VANGUARD', [
    ['裂甲突刺', 'ATTACK', 'COMMON', 1, 'SLASH', [dmg(5), foe('vuln', 1)]],
    ['連環斬', 'ATTACK', 'RARE', 1, 'CROSS_SLASH', [dmg(3, 3), draw(1, { k: 'combo', n: 3 })]],
    ['破甲回能', 'SKILL', 'RARE', 0, 'BUFF', [en(1, { k: 'enemyHas', s: 'vuln' }), draw(1)]],
    ['血色連斬劍氣', 'ATTACK', 'SIGNATURE', 2, 'CROSS_SLASH', [dmg(4, 4, { scale: { by: 'combo', k: 1 } }), foe('vuln', 1)], ult(3, '斬')],
  ]),
  ...set('binghan', 'VANGUARD', [
    ['熔爐重鎚', 'ATTACK', 'COMMON', 2, 'LAVA_RING', [dmg(12), me('heat', 1)]],
    ['添薪', 'SKILL', 'RARE', 0, 'FLAME', [hurt(4), me('heat', 1), en(1)]],
    ['灼甲', 'SKILL', 'RARE', 1, 'FLAME', [sh(7), foe('burn', 2), me('heat', 1)]],
    ['熾燼煉獄', 'ATTACK', 'SIGNATURE', 3, 'LAVA_RING', [dmg(16, 1, { scale: { by: 'heat', k: 3 } }), foe('burn', 4)], ult(3, '燼')],
  ]),
  ...set('hongyin', 'VANGUARD', [
    ['點烽', 'ATTACK', 'COMMON', 1, 'FLAME', [dmg(5), foe('burn', 4)]],
    ['火印', 'TRAP', 'RARE', 1, 'FLAME', [foe('burn', 7), { op: 'dampen', pct: 30 }], { trigger: 'ON_ATTACK' }],
    ['風助火勢', 'SKILL', 'RARE', 1, 'FLAME', [foe('burn', 2), { op: 'multiplyStatus', to: 'enemy', s: 'burn', k: 1.5 }]],
    ['烽火燎原', 'ATTACK', 'SIGNATURE', 3, 'FLAME', [dmg(11), foe('burn', 6), { op: 'detonate', s: 'burn', k: 1.6 }], ult(3, '烽')],
  ]),
  ...set('guancheng', 'VANGUARD', [
    ['衝鋒', 'ATTACK', 'COMMON', 1, 'CHARGE', [{ op: 'breakShield', pct: 50 }, dmg(8)]],
    ['蓄馬勢', 'SKILL', 'COMMON', 1, 'BUFF', [me('charge', 2), sh(6)]],
    ['連營突擊', 'ATTACK', 'RARE', 2, 'CHARGE', [dmg(7, 2), en(1, { k: 'enemyNoShield' })]],
    ['萬騎踏陣', 'ATTACK', 'SIGNATURE', 3, 'CHARGE', [{ op: 'breakShield', pct: 100 }, dmg(7, 5)], ult(3, '騎')],
  ]),
  // ── AEGIS ──
  ...set('xinkai', 'AEGIS', [
    ['流星墜', 'ATTACK', 'COMMON', 1, 'METEOR', [dmg(7, 1, { scale: { by: 'selfShield', k: 0.5 } })]],
    ['督軍令', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(9), orb('AEGIS', 1)]],
    ['斷勢鎖鏈', 'COUNTER', 'EPIC', 2, 'METEOR', [counter, sh(6), foe('weak', 1)]],
    ['破城星墜', 'ATTACK', 'SIGNATURE', 3, 'METEOR', [sh(10), dmg(18, 1, { scale: { by: 'selfShield', k: 0.8 } }), foe('weak', 2)], ult(3, '墜')],
  ]),
  ...set('chengli', 'AEGIS', [
    ['投石', 'ATTACK', 'COMMON', 1, 'ROCK_THROW', [dmg(8), foe('weak', 1, { k: 'enemyShield' })]],
    ['釘機括', 'TRAP', 'COMMON', 1, 'SPIKES', [dmg(9), sh(4)], { trigger: 'ON_ATTACK' }],
    ['碎石壁', 'SKILL', 'RARE', 1, 'HEX_SHIELD', [sh(8), me('thorns', 4)]],
    ['鐵處女萬釘陣', 'ATTACK', 'SIGNATURE', 3, 'SPIKES', [dmg(5, 4, { scale: { by: 'trapCount', k: 2 } }), me('thorns', 6), foe('vuln', 2)], ult(3, '釘')],
  ]),
  ...set('junqin', 'AEGIS', [
    ['盾擊', 'ATTACK', 'COMMON', 1, 'QUAKE', [dmg(6), sh(7)]],
    ['斷崖疊甲', 'SKILL', 'RARE', 2, 'HEX_SHIELD', [sh(13), me('guard', 1)]],
    ['崖盾反制', 'COUNTER', 'EPIC', 2, 'HEX_SHIELD', [counter, sh(10), me('thorns', 6)]],
    ['斷崖崩落', 'ATTACK', 'SIGNATURE', 3, 'QUAKE', [sh(16), dmg(12, 1, { scale: { by: 'selfShield', k: 0.8 } }), me('thorns', 6)], ult(3, '崖')],
  ]),
  ...set('jinghua', 'AEGIS', [
    ['負山劈', 'ATTACK', 'COMMON', 2, 'QUAKE', [dmg(10, 1, { scale: { by: 'selfShield', k: 0.7 } })]],
    ['山腰固守', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(11), me('charge', 1)]],
    ['蓄岳', 'SKILL', 'RARE', 1, 'BUFF', [me('charge', 3), sh(8)]],
    ['負山墜星', 'ATTACK', 'SIGNATURE', 3, 'QUAKE', [sh(12), dmg(13, 1, { scale: { by: 'selfShield', k: 0.9 } })], ult(3, '山')],
  ]),
  // ── CIPHER ──
  ...set('shihong', 'CIPHER', [
    ['回聲鐘擊', 'ATTACK', 'COMMON', 1, 'BELL', [dmg(7), foe('weak', 1)]],
    ['當頭棒喝', 'COUNTER', 'EPIC', 1, 'BLACKHOLE', [counter, dmg(5)]],
    ['空相', 'SKILL', 'RARE', 1, 'BLACKHOLE', [{ op: 'stealEnergy', n: 1 }, sh(6), draw(1)]],
    ['虛空黑洞', 'COUNTER', 'SIGNATURE', 3, 'BLACKHOLE', [counter, dmg(18), { op: 'breakShield', pct: 100 }, { op: 'stealEnergy', n: 1 }], ult(2, '空')],
  ]),
  ...set('guanyi', 'CIPHER', [
    ['鎮煞符', 'ATTACK', 'COMMON', 1, 'TALISMAN', [dmg(7), foe('chill', 1, { k: 'resonance' })]],
    ['坎位伏符', 'TRAP', 'COMMON', 1, 'TALISMAN', [{ op: 'dampen', pct: 50 }, dmg(9)], { trigger: 'ON_ATTACK' }],
    ['離位封咒', 'TRAP', 'EPIC', 2, 'BAGUA', [counter, foe('weak', 1)], { trigger: 'ON_SKILL' }],
    ['封天八卦陣', 'SKILL', 'SIGNATURE', 3, 'BAGUA', [dmg(16, 1, { scale: { by: 'trapCount', k: 6 } }), foe('lock', 2), foe('weak', 2), sh(8)], ult(3, '封')],
  ]),
  ...set('yanbo', 'CIPHER', [
    ['澤浪戟', 'ATTACK', 'COMMON', 1, 'WAVE', [dmg(8), draw(1), { op: 'discard', n: 1 }]],
    ['引流', 'SKILL', 'COMMON', 1, 'WAVE', [draw(3), sh(6), { op: 'discard', n: 1 }]],
    ['蓄洪', 'SKILL', 'RARE', 1, 'WAVE', [sh(6, { scale: { by: 'handSize', k: 1.5 } }), orb('CIPHER', 1)]],
    ['怒潮決堤', 'ATTACK', 'SIGNATURE', 3, 'WAVE', [dmg(22, 1, { scale: { by: 'discardCount', k: 2 } }), { op: 'breakShield', pct: 50 }, draw(2)], ult(3, '潮')],
  ]),
  ...set('xinfu', 'CIPHER', [
    ['墨符擲', 'ATTACK', 'COMMON', 1, 'INK', [dmg(6), orb('CIPHER', 1)]],
    ['改寫', 'COUNTER', 'EPIC', 2, 'INK', [counter, draw(1), { op: 'reduceCost', n: 1 }]],
    ['研墨', 'SKILL', 'RARE', 1, 'INK', [{ op: 'reduceCost', n: 1 }, sh(5), draw(1)]],
    ['墨符天書', 'SKILL', 'SIGNATURE', 3, 'INK', [dmg(6, 3), { op: 'convertOrbs', f: 'CIPHER' }, { op: 'reduceCost', n: 1 }, draw(1)], ult(3, '書')],
  ]),
  // ── GALE ──
  ...set('yanxu', 'GALE', [
    ['雁翎連擲', 'ATTACK', 'COMMON', 1, 'FEATHERS', [dmg(3, 3)]],
    ['迴翼', 'ATTACK', 'COMMON', 0, 'FEATHERS', [dmg(3), draw(1, { k: 'combo', n: 3 })]],
    ['羽幕', 'SKILL', 'RARE', 1, 'FEATHERS', [sh(6), me('power', 1)]],
    ['千雁歸巢', 'ATTACK', 'SIGNATURE', 2, 'FEATHERS', [dmg(2, 8), draw(1)], ult(3, '雁')],
  ]),
  ...set('kaizhe', 'GALE', [
    ['穿林槍', 'ATTACK', 'COMMON', 1, 'BEAM', [dmg(7), foe('mark', 1)]],
    ['林獵標記', 'SKILL', 'COMMON', 0, 'BUFF', [foe('mark', 2)]],
    ['追跡連刺', 'ATTACK', 'RARE', 1, 'BEAM', [dmg(4, 2), dmg(4, 1, { when: { k: 'enemyHas', s: 'mark' } })]],
    ['萬木穿心', 'ATTACK', 'SIGNATURE', 3, 'BEAM', [dmg(18, 1, { pierce: true, scale: { by: 'enemyMark', k: 3 } }), foe('vuln', 1)], ult(3, '穿')],
  ]),
  ...set('yongzhi', 'GALE', [
    ['狼突', 'ATTACK', 'COMMON', 1, 'WOLF', [dmg(8), dmg(4, 1, { when: { k: 'enemyHpBelow', pct: 50 } })]],
    ['單挑', 'SKILL', 'RARE', 1, 'WOLF', [me('power', 2), foe('vuln', 1)]],
    ['撕咬', 'ATTACK', 'RARE', 1, 'WOLF', [dmg(6, 1, { lifesteal: 0.5 }), en(1, { k: 'enemyHpBelow', pct: 50 })]],
    ['群狼狩獵', 'ATTACK', 'SIGNATURE', 3, 'WOLF', [dmg(6, 4), en(2, { k: 'enemyHpBelow', pct: 35 }), draw(2, { k: 'enemyHpBelow', pct: 35 })], ult(3, '狼')],
  ]),
  ...set('changting', 'GALE', [
    ['綾羅雙刺', 'ATTACK', 'COMMON', 1, 'AFTERIMAGE', [dmg(4, 2)]],
    ['綾幕', 'TRAP', 'COMMON', 1, 'AFTERIMAGE', [me('evade', 1), dmg(4)], { trigger: 'ON_ATTACK' }],
    ['瞬背刺', 'COUNTER', 'EPIC', 1, 'AFTERIMAGE', [me('evade', 1), dmg(10)]],
    ['綾羅殘影', 'ATTACK', 'SIGNATURE', 2, 'AFTERIMAGE', [me('echo', 1), dmg(6, 2), me('evade', 1)], ult(3, '影')],
  ]),
  // ── BLOOM ──
  ...set('yuhuai', 'BLOOM', [
    ['陰林箭', 'ATTACK', 'COMMON', 1, 'HALO', [dmg(4, 2), foe('weak', 1, { k: 'stance', v: 'SHADE' }), me('dawn', 1)]],
    ['曦光輪轉', 'SKILL', 'RARE', 0, 'HALO', [{ op: 'stance' }, draw(1), sh(3)]],
    ['林曦庇', 'SKILL', 'COMMON', 1, 'HEAL', [sh(8), heal(6, 0, { k: 'stance', v: 'DAWN' }), me('dawn', 1)]],
    ['永劫靜滯儀', 'SKILL', 'SIGNATURE', 3, 'HALO', [dmg(17), foe('chill', 2), foe('weak', 2), heal(8, 0, { k: 'stance', v: 'DAWN' }), { op: 'stance' }], ult(3, '劫')],
  ]),
  ...set('mengxu', 'BLOOM', [
    ['熾光', 'ATTACK', 'COMMON', 1, 'SUNFALL', [dmg(7), heal(3, 1)]],
    ['晨曦祝禱', 'SKILL', 'COMMON', 1, 'HEAL', [heal(8, 1), sh(3), { op: 'cleanse' }]],
    ['日輪護佑', 'SKILL', 'RARE', 1, 'SUNFALL', [sh(7), me('regen', 3)]],
    ['烈日審判', 'ATTACK', 'SIGNATURE', 3, 'SUNFALL', [heal(9, 2), dmg(20), { op: 'cleanse' }], ult(3, '日')],
  ]),
  ...set('zisong', 'BLOOM', [
    ['紫藤刺', 'ATTACK', 'COMMON', 1, 'VINES', [dmg(4), foe('poison', 2)]],
    ['蔓生', 'SKILL', 'COMMON', 1, 'VINES', [foe('poison', 3), sh(5)]],
    ['咒縛', 'TRAP', 'RARE', 1, 'VINES', [foe('poison', 4), foe('weak', 1)], { trigger: 'ON_ANY' }],
    ['紫藤鎖獄', 'SKILL', 'SIGNATURE', 3, 'VINES', [foe('poison', 4), { op: 'multiplyStatus', to: 'enemy', s: 'poison', k: 1.5 }, foe('lock', 1), dmg(6)], ult(3, '藤')],
  ]),
  ...set('huiling', 'BLOOM', [
    ['鎖魂', 'ATTACK', 'COMMON', 1, 'SOUL_CHAIN', [dmg(8, 1, { lifesteal: 0.5 })]],
    ['招渡', 'SKILL', 'RARE', 1, 'SOUL_CHAIN', [{ op: 'recover', n: 2 }, sh(6)]],
    ['分魂', 'SKILL', 'RARE', 1, 'SOUL_CHAIN', [sh(7), me('thorns', 5)]],
    ['冥渡牽魂', 'ATTACK', 'SIGNATURE', 3, 'SOUL_CHAIN', [dmg(20, 1, { lifesteal: 0.5, scale: { by: 'exhaustCount', k: 2 } }), { op: 'recover', n: 2 }], ult(3, '魂')],
  ]),
  // ── AEON ──
  ...set('weiting', 'AEON', [
    ['霜戟', 'ATTACK', 'COMMON', 1, 'FROST', [dmg(5), sh(4), foe('chill', 1, { k: 'resonance' })]],
    ['戍衛蓄勢', 'SKILL', 'COMMON', 1, 'FROST', [sh(7), me('charge', 2)]],
    ['上弦', 'SKILL', 'RARE', 0, 'BUFF', [me('charge', 2), draw(1)]],
    ['屠龍攻城巨弩', 'ATTACK', 'SIGNATURE', 3, 'BALLISTA', [dmg(22, 1, { pierce: true }), foe('chill', 1)], ult(3, '弩')],
  ]),
  ...set('juncheng', 'AEON', [
    ['列矛刺', 'ATTACK', 'COMMON', 1, 'SPEAR_RAIN', [dmg(4, 2), orb('AEON', 1)]],
    ['矛陣', 'SKILL', 'COMMON', 1, 'SPEAR_RAIN', [sh(6), me('thorns', 4)]],
    ['號令', 'SKILL', 'RARE', 1, 'BUFF', [me('power', 1), orb('CIPHER', 1), orb('AEON', 1), draw(1)]],
    ['銳矛千列', 'ATTACK', 'SIGNATURE', 3, 'SPEAR_RAIN', [foe('vuln', 1), dmg(3, 8)], ult(3, '矛')],
  ]),
  ...set('yinhao', 'AEON', [
    ['低鳴', 'ATTACK', 'COMMON', 1, 'BELL', [dmg(6, 1, { scale: { by: 'fatigue', k: 2 } }), foe('weak', 1, { k: 'resonance' })]],
    ['催命鐘', 'SKILL', 'RARE', 1, 'BELL', [{ op: 'fatigue', n: 1 }, sh(8)]],
    ['巨軀', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(8), me('regen', 2)]],
    ['喪鐘送終', 'ATTACK', 'SIGNATURE', 3, 'BELL', [{ op: 'fatigue', n: 2 }, dmg(15, 1, { scale: { by: 'fatigue', k: 3 } }), foe('weak', 1)], ult(3, '鐘')],
  ]),
  ...set('yingxiang', 'AEON', [
    ['獵矢', 'ATTACK', 'COMMON', 1, 'BEAM', [dmg(7), foe('mark', 1)]],
    ['獵網', 'TRAP', 'RARE', 1, 'NET', [{ op: 'dampen', pct: 50 }, foe('mark', 1)], { trigger: 'ON_ATTACK' }],
    ['捕獸夾', 'TRAP', 'RARE', 1, 'NET', [counter, dmg(3)], { trigger: 'ON_EPIC' }],
    ['荒野獵圍', 'ATTACK', 'SIGNATURE', 3, 'NET', [dmg(14, 1, { scale: { by: 'trapCount', k: 4 } }), foe('lock', 1), foe('mark', 3)], ult(3, '獵')],
  ]),
];
