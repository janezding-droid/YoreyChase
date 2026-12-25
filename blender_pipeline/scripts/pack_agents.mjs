/** 角色打包：特戰英灝 13 位正式模型＋街區 17 位產物 → public/assets/models/<id>.bin（gzip 的 GLB，與特戰英灝同格式）。
 *  統一動作名與掛點名、去掉用不到的動作、貼圖轉 WebP、Draco 壓縮；並寫出各動作的命中時間。
 *  用法：node blender_pipeline/scripts/pack_agents.mjs <特戰英灝 agents 目錄> <street_roster.py 輸出目錄> */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, prune, resample, simplifyPrimitive, textureCompress, weld } from '@gltf-transform/functions';
import d3 from 'draco3dgltf';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
const [yh, raw] = process.argv.slice(2);
if (!yh || !raw) throw new Error('需要兩個來源目錄');
const out = join(dirname(fileURLToPath(import.meta.url)), '../../public/assets/models');
mkdirSync(out, { recursive: true });
// 特戰英灝特務編號（彥帛＝硯帛、勇智＝勇志、凱輒＝楷輒）
const SHARED = ['yourui', 'xinkai', 'weiting', 'chengli', 'shihong', 'yuhuai', 'binghan', 'yanxu', 'yanbo', 'mengxu', 'guanyi', 'yongzhi', 'kaizhe'];
// 動作組的普攻命中比例與大招命中秒數，來自 motion.py 的 GAIT／ULT
const ATK = [.13 / .36, .22 / .64, .06, .16, .05 / .46, .12, .2 / .56, .05 / .24, .16 / .42, .14, .15, .14 / .4, .16], ULT = [.7, .8, .7, .8, .9, .7, .8, .8, .9, .9, .9, .8, .9];
const MOTION = { guancheng: 11, jinghua: 6, zisong: 9, honggang: 6, zhipu: 6, changting: 0, shaoqi: 10, juncheng: 11, xinfu: 10, chongyi: 9, dingyu: 0, huiling: 1, hongyin: 6, yinhao: 4 };
const CUSTOM = { shaoyu: [.55, .92], yingxiang: [.55, .92], junqin: [.44, .92] };
const CLIP = { Idle: 'Idle', Run_F: 'Run', Attack_1: 'Attack', Skill_Q: 'Cast', Ult_Cast: 'Ult', Hit: 'Hit', Block: 'Block', Death: 'KO' };
// 射擊遊戲的動作很快；卡牌對戰需要看清楚，短動作放慢到這個秒數
const MIN = { Attack: .74, Cast: .95, Hit: .42, Block: .6, Ult: 1.7 };
const NODE = { Weapon_Base: 'Weapon_R', Muzzle_Socket: 'VFX_Origin', VFX_Chest: 'Hit_Center' };
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': await d3.createEncoderModule(), 'draco3d.decoder': await d3.createDecoderModule() });
/** 減面；布料是雙層薄片，減面會讓內外層互穿，維持原樣 */
const thin = (doc) => { for (const m of doc.getRoot().listMeshes()) for (const q of m.listPrimitives()) if (q.getMaterial()?.getName() !== 'Cloth') simplifyPrimitive(q, { simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.001 }); };
async function pack(id, buf, atk, ult) {
  const doc = await io.readBinary(new Uint8Array(buf)), r = doc.getRoot(), clips = {}, scaled = new Set();
  for (const a of r.listAnimations()) {
    const n = CLIP[a.getName()];
    if (!n) { for (const s of a.listSamplers()) s.dispose(); for (const c of a.listChannels()) c.dispose(); a.dispose(); continue; }
    a.setName(n);
    const dur = Math.max(...a.listSamplers().map((s) => s.getInput().getMaxNormalized([])[0])), k = Math.max(1, (MIN[n] ?? 0) / dur);
    if (k > 1) for (const s of a.listSamplers()) { const i = s.getInput().clone(); if (!scaled.has(i)) { i.setArray(i.getArray().map((t) => t * k)); scaled.add(i); } s.setInput(i); }
    clips[n] = { hit: +({ Attack: atk, Cast: .4 / dur, Ult: ult / dur, Hit: .2, Block: .1, KO: .5 }[n] ?? 0).toFixed(3) };
  }
  for (const n of r.listNodes()) if (NODE[n.getName()]) n.setName(NODE[n.getName()]);
  const by = (n) => r.listNodes().find((x) => x.getName() === n);
  by('hand_l').addChild(doc.createNode('Weapon_L'));
  r.listScenes()[0].addChild(doc.createNode('Camera_Ult_Anchor').setTranslation([1.25, .55, 2.5]));
  await doc.transform(dedup({ keepUniqueNames: true }), weld(), thin, prune({ keepLeaves: true, keepAttributes: true }), resample({ tolerance: 1e-4 }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [512, 512] }), draco({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8 }));
  const zip = gzipSync(await io.writeBinary(doc), { level: 9 });
  writeFileSync(join(out, `${id}.bin`), zip); writeFileSync(join(out, `${id}.meta.json`), JSON.stringify({ clips }) + '\n');
  const tri = r.listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, q) => a + q.getIndices().getCount() / 3, 0);
  console.log(id, `${tri} 面`, `${(zip.length / 1024).toFixed(0)} KB`, Object.keys(clips).length, '動作', JSON.stringify(clips.Attack), JSON.stringify(clips.Ult));
}
for (const [i, id] of SHARED.entries()) { const b = readFileSync(join(yh, `${i}.bin`)); await pack(id, b[0] === 0x1f ? gunzipSync(b) : b, Math.max(.25, ATK[i]), ULT[i]); }
for (const id of [...Object.keys(MOTION), ...Object.keys(CUSTOM)]) { const f = join(raw, `${id}.glb`); if (existsSync(f)) await pack(id, readFileSync(f), CUSTOM[id]?.[0] ?? Math.max(.25, ATK[MOTION[id]]), CUSTOM[id]?.[1] ?? ULT[MOTION[id]]); else console.warn('缺少', f); }
