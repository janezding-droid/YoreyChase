/** 對既有 .glb 做 Draco 壓縮：node compress_draco.mjs 檔案.glb（原地覆寫）。供沒有內建 Draco 的 bpy 環境使用。 */
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const file = process.argv[2];
if (!file) throw new Error('請指定 .glb 路徑');
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression, KHRMaterialsEmissiveStrength])
  .registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(file);
doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 5, decodeSpeed: 5 });
await io.write(file, doc);
console.log(`Draco 壓縮完成：${file}`);
