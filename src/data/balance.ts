/** 所有可調數值集中於此；調整紀錄見 DECISIONS.md */
export const BALANCE = {
  baseEnergy: 3,
  handSize: 5,
  maxHand: 10,
  maxTraps: 3,
  /** 反制堆疊深度上限：超過即強制結算 */
  maxStackDepth: 8,
  counterWindowMinMs: 3000,
  counterWindowMaxMs: 5000,
  orbCap: 6,
  convertsPerTurn: 1,
  retainedCounters: 3,
  /** 後手補償 */
  secondPlayerShield: 6,
  secondPlayerCards: 1,
  firstPlayerOpeningEnergy: 2,
  /** 單回合出牌硬上限，杜絕無限循環 */
  maxCardsPerTurn: 20,
  fatigueStartTurn: 10,
  fatigueBase: 2,
  fatigueStep: 2,
  fatigueMultPerTurn: 0.25,
  /** 單場硬上限，超過判血量比例高者勝 */
  hardTurnCap: 40,
  deputyHp: 4,
  weakMult: 0.75,
  vulnMult: 1.3,
  chargeDamage: 3,
  markDamage: 3,
  echoMult: 0.5,
  upgradeMult: 1.35,
  dawnThreshold: 4,
  /** 賽制 */
  hearts: 3,
  heartLossLateRound: 5,
  startGold: 60,
  roundGold: 45,
  winGold: 20,
  streetStops: 3,
  shopCardPrice: { BASIC: 20, COMMON: 40, RARE: 65, EPIC: 95, SIGNATURE: 110 },
  removePrice: 50,
  aiCounterThreshold: 9,
} as const;
