# Codex CLI 外包任務契約

每項任務可獨立平行執行。共同前提：先讀 `CLAUDE.md`；只改「可改檔案」；完成後「驗收指令」必須全數通過；取捨寫進 `DECISIONS.md`。

## A. 卡池擴充
- **可改**：`src/data/cards/factionPools.ts`、`src/data/cards/neutralAndEvents.ts`
- **輸入**：指定派系與張數。只能使用既有 `EffectOp`。
- **限制**：id 沿用 `{前綴}_{流水號}`；避免淨賺能量又能自我回收的組合（參考 `DECISIONS.md` 的無限循環案例）。
- **驗收**：`npm test`；`npm run sim -- --matches=2500 --mode=PVP_4P --seed=7` 無例外、無死鎖，角色勝率維持 40%～60%。

## B. 模擬報表
- **可改**：`tools/**`
- **目標**：讀取 `headlessSim.ts --json` 輸出，彙整跨種子勝率、信賴區間與異常角色。
- **驗收**：相同種子重跑結果逐位元一致。

## C. 邊界測試
- **可改**：`tests/**`
- **目標**：為反制堆疊、疲勞、鏡像對戰、同歸於盡、快照遷移補測試。只加測試，不改實作；發現問題就提交會失敗的測試並說明。
- **驗收**：`npm test`

## D. Blender 匯出腳本
- **可改**：`blender_pipeline/**`
- **輸入**：真實角色 `.blend`。沒有時用 `make_sample_rig.py` 產生。
- **驗收**：合格檔回傳 0、缺掛點或缺動作的檔案回傳 1 且不留下 `.glb`；`npm run manifest` 標示 `fallback: false`。

## E. RTDB 安全規則攻擊測試
- **可改**：`firebase/database.rules.json`、`tests/*.emulator.ts`
- **目標**：嘗試冒名、覆寫、時間戳偽造、跨房讀取、超大酬載、版本鍵注入。
- **驗收**：啟動 Database Emulator（127.0.0.1:9000）後 `npm run test:rules`。
