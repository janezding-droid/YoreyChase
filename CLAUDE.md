# 右鋭宇宙：街區競逐 — 開發規則

卡牌構築 Roguelike × 多人競逐淘汰。TypeScript、Three.js、Preact、Tailwind、Vitest、Firebase RTDB。介面與註解一律繁體中文。

## 依賴方向（單向，違反即退回）

```text
data ← rules ← core ← network ← ui
                 ↑                ↑
               tools      render / audio / debug
```

- `src/data`、`src/rules`、`src/core`：禁止匯入 three、preact、firebase、render、audio、ui、network、debug；禁止 `Math.random()`、`Date.now()`、`performance.now()`、DOM。隨機走 `core/rng.ts`，時間走參數。`tests/rosterIntegrity.test.ts` 會掃描原始碼把關。
- `render` 只讀 `data` 與 `core/types`，透過 `CombatEvent` 收指令，不改遊戲狀態。
- `ui` 的遊戲真相只來自 `ClientSession`；`ui/store.ts` 放前端狀態。

## 絕對規則

1. 角色字形不可改。「右鋭」是 U+92ED 的「鋭」，不是「銳」；「鉄壁」派系名用「鉄」。舊名與同音字放 `aliases`。
2. 24 位可玩＋6 位街區首領，不得加入任何地方傳奇。
3. `metaTalents` 只在 `SOLO_PRACTICE` 生效。新增建立玩家或組裝戰鬥的路徑，都要經過 `rules/modeGuard.ts`。
4. 配對與寫榜前必須重新呼叫 `verifyVersion`，不可使用快取。伺服器端規則是最後防線，`versionGate.ts` 與 `database.rules.json` 的 172800000 必須一致。
5. 改動 `CombatState`／`TournamentState` 結構或規則數值，等同改變 `stateHash`，必須提升 `package.json` 版本，否則新舊客戶端會不同步。
6. 新增 WebGL Context 一律禁止，場景以 `GameStage.setMode` 切換。

## 常用流程

| 要做的事 | 改哪裡 |
| :--- | :--- |
| 新增卡牌 | `data/cards/*`，效果用 `data/effects.ts` 的建構子。描述文字由 `rules/cardRules.ts` 自動產生，不手寫 |
| 新增效果種類 | `effects.ts` 型別 → `rules/effects.ts` 解譯 → `cardRules.ts` 描述 → `botCombatPolicy.ts` 估值 |
| 新增特效 | `cards/types.ts` 的 `VFX_PRESET_IDS` → `factionPresets.ts` → `vfxDirector.ts` 的 `BASE_IMPACT`／`ULT_IMPACT` |
| 調平衡 | `data/balance.ts` 或卡牌數值 → 至少跑 2000 場 → 記錄到 `DECISIONS.md` |
| 換模型 | 見 `blender_pipeline/spec/`，放入 `.glb` 後 `npm run manifest` |

樣式注意：Preact 11 不會替數字樣式補 `px`，由 `src/main.ts` 的 `options.vnode` 統一處理。

## 提交前檢查

```bash
npm run typecheck
npm test
npm run sim -- --matches=200 --mode=PVP_4P --seed=42
npm run build
```

動到 `firebase/` 或 `network/` 時再加 `npm run test:rules`（需先啟動 Database Emulator）。
