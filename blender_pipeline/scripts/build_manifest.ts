/** 掃描 public/assets/models/*.glb 產生 public/assets/manifest.json。前端不寫死任何模型路徑。 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CHARACTERS } from '../../src/data/roster';

const ANCHORS = ['Weapon_R', 'Weapon_L', 'VFX_Origin', 'Hit_Center', 'Camera_Ult_Anchor'];
const assets = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets');
const dir = join(assets, 'models');
interface Glb { nodes?: { name?: string }[]; animations?: { name?: string }[] }
function readGlb(p: string): Glb {
  const b = readFileSync(p);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67) throw new Error('不是合法的 GLB');
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Glb;
}
const known = new Set(ALL_CHARACTERS.map((c) => c.id));
const unknown = (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.glb') && !known.has(f.slice(0, -4)));
if (unknown.length) console.warn(`略過未知角色檔案：${unknown.join('、')}`);

let ready = 0;
const models = Object.fromEntries(ALL_CHARACTERS.map((c) => {
  const file = join(dir, `${c.id}.glb`);
  const base = { id: c.id, nameZh: c.codeName, path: null as string | null, scale: 1, fallback: true, anchors: ANCHORS, clips: {} as Record<string, { hit: number }> };
  if (!existsSync(file)) return [c.id, base];
  try {
    const g = readGlb(file), names = new Set(g.nodes?.map((n) => n.name)), miss = ANCHORS.filter((a) => !names.has(a));
    if (miss.length) console.warn(`${c.id}.glb 缺少掛點 ${miss.join('、')}，遊戲會用預設位置代替`);
    if (!g.animations?.some((a) => a.name === 'Idle')) throw new Error('沒有 Idle 動作');
    const metaFile = join(dir, `${c.id}.meta.json`);
    const clips = existsSync(metaFile) ? (JSON.parse(readFileSync(metaFile, 'utf8')) as { clips: Record<string, { hit: number }> }).clips : {};
    ready++;
    return [c.id, { ...base, path: `assets/models/${c.id}.glb`, fallback: false, clips, bytes: statSync(file).size }];
  } catch (e) { console.warn(`${c.id}.glb 無法使用，改用保底模型：${(e as Error).message}`); return [c.id, base]; }
}));
writeFileSync(join(assets, 'manifest.json'), `${JSON.stringify({ schema: 1, generatedFrom: 'blender_pipeline/scripts/build_manifest.ts', models }, null, 2)}\n`);
console.log(`manifest：${ALL_CHARACTERS.length} 位角色，${ready} 個 .glb，其餘使用程式化保底`);
