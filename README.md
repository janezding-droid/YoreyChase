# 右鋭宇宙：街區競逐

**線上玩：https://janezding-droid.github.io/YoreyChase/**

選一位主戰，沿夜戰街區招募副手、升級牌組，和其他三到七人競逐到最後。

## 開始

需要 Node.js 22 以上。

```bash
npm install
npm run dev        # 開發伺服器，網址會顯示在終端機
npm run build      # 正式建置，輸出到 dist/
npm run preview    # 預覽正式建置
```

## 發布

原始碼直接提交到 `main`，網站由 `gh-pages` 分支發布（與特戰英灝相同），不使用 GitHub Actions。

1. 跑完提交前檢查。
2. `npm run release`：在 `public/version.json` 登記新版本編號，並建置到 `dist/`。
3. 提交並推送到 `main`。
4. `npm run publish:pages`：把 `dist/` 推到 `gh-pages`，約一分鐘後生效。

已開啟的頁面每分鐘檢查一次版本，回到大廳時會提示更新。

## 看特效

大廳點「特效鑑賞」（電腦也可按 `F3`），選角色後按「試放大招」。下方可單獨試放 31 種特效，右鍵或長按是大招版。

## 角色模型

30 位都是正式 3D 模型，放在 `public/assets/models/*.bin`（gzip 的 GLB，選到才下載，每位約 0.35 MB）。右鋭、鑫鎧、衛亭、城礫、釋弘、雨槐、炳漢、雁序、硯帛、盟煦、官儀、勇志、楷輒直接沿用特戰英灝的模型；其餘 17 位由 `blender_pipeline/agents/` 的同一套產生器製作，配色、頭盔與武器取自右鋭特攻的首領設定。

重新產生（需要 Python 的 `bpy`，以及 `git clone https://github.com/makehumancommunity/mpfb2`）：

```bash
MPFB_DATA=<mpfb2>/src/mpfb/data YH_RAW=blender_pipeline/raw python3 blender_pipeline/agents/street_roster.py
npm run pack:agents -- <特戰英灝>/public/assets/models/agents blender_pipeline/raw
npm run manifest
```

素材授權：人體底模與權重來自 MakeHuman／MPFB2（CC0），其餘網格、貼圖與動作皆由腳本產生。

## 換上自製 Blender 模型

1. 依 `blender_pipeline/spec/` 的規格製作，或先用範例起始檔：
   `blender -b --python blender_pipeline/scripts/make_sample_rig.py -- blender_pipeline/source_blends/yourui.blend`
2. 驗證並匯出：
   `blender -b blender_pipeline/source_blends/yourui.blend --python blender_pipeline/scripts/validate_and_export_glb.py -- --char yourui`
3. 刪掉同名的 `.bin`（`.bin` 優先於 `.glb`），執行 `npm run manifest`，重新整理遊戲。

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
