# 角色 .glb 建模規格

`src/render/glbLoader.ts` 以本規格載入模型。只要檔案通過 `validate_and_export_glb.py`，放進 `public/assets/models/` 並執行 `npm run manifest`，遊戲就會自動取代程式化保底模型，特效與運鏡不需改任何程式碼。

## 1. 座標與比例

| 項目 | 規定 |
| :--- | :--- |
| 單位 | 1 Blender Unit = 1 公尺 |
| 標準身高 | 1.8 m（巨漢體型如炳漢、城礫、勁樺、陰嚎可到 2.2 m） |
| 原點 | 雙腳中心，腳底貼齊 `Z = 0` |
| 朝向 | Blender 內面向 **−Y**（前視圖看得到臉）。匯出為 glTF 後即為 **+Z**，全專案統一 |
| 變形 | 匯出前對網格與骨架套用 Scale、Rotation（`Ctrl+A`） |

腳本會依 `--height` 自動縮放並把腳底移到地面；來源檔案本身不會被改動。

## 2. 預算

| 項目 | 上限 | 處理 |
| :--- | :--- | :--- |
| 本體＋武器三角面 | 12,000 | 超過即失敗 |
| 材質 | 1（建議），最多 3 | 超過 3 個即失敗，2～3 個為警告 |
| 貼圖 | 1K 為主，最大 2K | 超過 2048 即失敗 |
| 變形骨骼 | 64 | 超過為警告 |
| 每頂點權重 | 4 | 匯出時自動限制 |

## 3. 材質

- 使用 Principled BSDF，支援 PBR 金屬或 Toon 風格的 Base Color 貼圖。
- 武器刃口、胸核、眼睛、符文要放進 **Emission** 貼圖。引擎以 Bloom 提亮自發光，大招時會把 `emissiveIntensity` 拉高。
- 發光色請取自 `src/data/factions.ts` 的 `glow`／`glowAlt`，強度 1～2。黃綠與銀白派系不要超過 1，否則會過曝。
- 不要使用透明混合材質；披風鏤空請用 Alpha Clip。

## 4. 必要掛點（Empty 或同名骨骼）

| 名稱 | 建議父層 | 位置 | 用途 |
| :--- | :--- | :--- | :--- |
| `Weapon_R` | 右手骨骼 | 掌心 | 武器握點 |
| `Weapon_L` | 左手骨骼 | 掌心 | 副武器／盾 |
| `VFX_Origin` | 右手骨骼 | 武器前端 | 刀光、光束、投射物的起點，也是出牌粒子的終點 |
| `Hit_Center` | 根層 | 胸口約 `Z = 1.12` | 受擊閃光、跳字、護盾球心 |
| `Camera_Ult_Anchor` | 根層 | 角色右前方低角度，約 `(1.25, -2.5, 0.55)` | 大招特寫鏡位，引擎會從這裡環繞推近 |

名稱大小寫必須完全一致。

## 5. 武器原型

每位角色的武器由 `weaponArchetype` 指定，造型請保留可辨識輪廓。完整對照見 `src/data/roster/playableRoster.ts` 與 `src/data/streetBosses.ts`，程式化版本可在遊戲內按 `F3` 的鑑賞台逐一旋轉觀看，適合當作比例參考。

## 6. 檔名

`public/assets/models/{charId}.glb`，`charId` 為資料層的羅馬字 id，例如右鋭是 `yourui.glb`。
