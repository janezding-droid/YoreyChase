/** 中立卡、街區首領專用卡 */
import { counter, dmg, draw, en, foe, heal, me, sh } from '../effects';
import { card, type CardDef } from './types';

export const NEUTRAL_CARDS: readonly CardDef[] = [
  card('n_breath', '調息', 'NEUTRAL', 'SKILL', 'COMMON', 0, 'BUFF', [en(1)], { exhaust: true }),
  card('n_scout', '觀局', 'NEUTRAL', 'SKILL', 'COMMON', 0, 'BUFF', [draw(1), { op: 'discard', n: 1 }]),
  card('n_snare', '絆索', 'NEUTRAL', 'TRAP', 'COMMON', 1, 'NET', [{ op: 'dampen', pct: 40 }, foe('weak', 1)], { trigger: 'ON_ATTACK' }),
  card('n_bandage', '街邊包紮', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'HEAL', [heal(8)], { exhaust: true }),
  card('n_brick', '抄磚', 'NEUTRAL', 'ATTACK', 'COMMON', 1, 'ROCK_THROW', [dmg(9)]),
  card('n_neon', '霓虹障眼', 'NEUTRAL', 'SKILL', 'RARE', 1, 'AFTERIMAGE', [me('evade', 1), draw(1)]),
  card('n_allin', '孤注', 'NEUTRAL', 'ATTACK', 'RARE', 2, 'CROSS_SLASH', [dmg(8, 1, { scale: { by: 'missingHp', k: 0.35 } })]),
  card('n_stop', '叫停', 'NEUTRAL', 'COUNTER', 'EPIC', 3, 'BAGUA', [counter]),
  card('n_overclock', '超頻', 'NEUTRAL', 'SKILL', 'RARE', 1, 'BUFF', [en(2), foe('mark', 1), me('vuln', 1)], { exhaust: true }),
  card('n_wall', '路障', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(8)]),
];

export const BOSS_CARDS: readonly CardDef[] = [
  card('b_whistle', '響哨箭', 'NEUTRAL', 'ATTACK', 'COMMON', 1, 'BEAM', [dmg(7), foe('mark', 1)]),
  card('b_sabercut', '馬刀斬', 'NEUTRAL', 'ATTACK', 'COMMON', 1, 'CHARGE', [dmg(8)]),
  card('b_fortwall', '戍堡壁', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(8)]),
  card('b_beacon', '雙子齊攻', 'NEUTRAL', 'ATTACK', 'EPIC', 3, 'FEATHERS', [dmg(5, 4)], { cam: 'ULT', banner: '雙子齊攻' }),
  card('b_jab', '寸拳', 'NEUTRAL', 'ATTACK', 'COMMON', 0, 'FIST', [dmg(4)]),
  card('b_palm', '天罡掌', 'NEUTRAL', 'ATTACK', 'COMMON', 1, 'FIST', [dmg(9)]),
  card('b_stance', '馬步', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'BUFF', [sh(7), me('power', 1)]),
  card('b_dipper', '天罡北斗', 'NEUTRAL', 'ATTACK', 'EPIC', 2, 'FIST', [dmg(3, 7)], { cam: 'ULT', banner: '天罡北斗' }),
  card('b_command', '霸令', 'NEUTRAL', 'ATTACK', 'COMMON', 1, 'QUAKE', [dmg(9)]),
  card('b_phalanx', '方陣', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'HEX_SHIELD', [sh(9)]),
  card('b_warcry', '戰吼', 'NEUTRAL', 'SKILL', 'RARE', 1, 'BUFF', [me('power', 2)], { exhaust: true }),
  card('b_countermarch', '反制行軍', 'NEUTRAL', 'COUNTER', 'EPIC', 2, 'QUAKE', [counter, sh(5)]),
  card('b_overlord', '霸陣天威', 'NEUTRAL', 'ATTACK', 'EPIC', 3, 'QUAKE', [dmg(22), foe('vuln', 1)], { cam: 'ULT', banner: '霸陣天威' }),
  card('b_rapid', '急流斬', 'NEUTRAL', 'ATTACK', 'COMMON', 0, 'WAVE', [dmg(3), draw(1)]),
  card('b_eddy', '漩身', 'NEUTRAL', 'SKILL', 'COMMON', 1, 'WAVE', [sh(7), draw(1)]),
  card('b_parry', '截流', 'NEUTRAL', 'TRAP', 'COMMON', 1, 'SLASH', [{ op: 'dampen', pct: 50 }, dmg(6)], { trigger: 'ON_ATTACK' }),
  card('b_torrent', '急流雙刀', 'NEUTRAL', 'ATTACK', 'EPIC', 2, 'WAVE', [dmg(6, 3)], { cam: 'ULT', banner: '急流雙刀' }),
];
