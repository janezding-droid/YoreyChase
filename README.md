# 右鋭宇宙：街區競逐

選一位主戰，沿霓虹街區招募副手、升級牌組，和其他三到七人競逐到最後。

## 開始

需要 Node.js 22 以上。

```bash
npm install
npm run dev        # 開發伺服器，網址會顯示在終端機
npm run build      # 正式建置，輸出到 dist/
npm run preview    # 預覽正式建置
```

`dist/` 是純靜態檔案，可放到 GitHub Pages 或任何靜態空間。請用網址開啟，不能直接雙擊 `index.html`。

## 看特效

大廳點「特效鑑賞」（電腦也可按 `F3`），選角色後按「試放大招」。下方可單獨試放 31 種特效，右鍵或長按是大招版。

## 換上 Blender 模型

1. 依 `blender_pipeline/spec/` 的規格製作，或先用範例起始檔：
   `blender -b --python blender_pipeline/scripts/make_sample_rig.py -- blender_pipeline/source_blends/yourui.blend`
2. 驗證並匯出：
   `blender -b blender_pipeline/source_blends/yourui.blend --python blender_pipeline/scripts/validate_and_export_glb.py -- --char yourui`
3. `npm run manifest`，重新整理遊戲。

## 開放多人連線

1. 在 Firebase 主控台建立專案，啟用 Authentication 的「匿名」登入與 Realtime Database。
2. 把 `.env.example` 複製成 `.env`，填入專案設定裡的數值。
3. 把 `firebase/database.rules.json` 貼到 Realtime Database 的「規則」並發布。
4. 把 `firebase/release-meta.example.json` 的內容匯入到資料庫的 `/meta`，時間改成實際發布時間（毫秒）。
5. 重新 `npm run build`。

每次發新版：提高 `package.json` 的版本，在 `/meta/releases` 新增該版本（點改成底線，例如 `1_0_1`），再更新 `/meta/releaseInfo`。落後最新版超過 48 小時的客戶端會被鎖定配對與寫榜。

## 測試

```bash
npm test
npm run sim -- --matches=200 --mode=PVP_4P --seed=42
npm run test:rules   # 需先在 127.0.0.1:9000 啟動 Firebase Database Emulator
```
