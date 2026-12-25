/** manifest → GLTFLoader + DRACOLoader → 掛點綁定。沒有 .glb 時回傳程序化保底，載入完成後無縫接替。 */
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FACTIONS } from '../data/factions';
import { getCharacter } from '../data/roster';
import { ANCHORS, type ActorModel, type AnchorName, type ClipName } from './modelTypes';
import { auraTexture, ProceduralActor } from './proceduralModelFactory';
import { actorUniforms, fxMaterial, ghostSkinMaterial, outlineMaterial, patchActorMaterial, type ActorUniforms, type FxMaterial } from './vfx/shaderLibrary';

export interface ManifestEntry { id: string; nameZh: string; path: string | null; scale: number; fallback: boolean; anchors: AnchorName[]; clips: Partial<Record<ClipName, { hit: number }>>; bytes?: number }
export interface ModelManifest { schema: 1; generatedFrom: string; models: Record<string, ManifestEntry> }
export const DEFAULT_HIT: Record<ClipName, number> = { Idle: 0, Run: 0, Attack: 0.42, Cast: 0.45, Ult: 0.62, Hit: 0.2, Block: 0.2, KO: 0.5 };
const FALLBACK_POS: Record<AnchorName, [number, number, number]> = { Weapon_R: [-0.35, 1.0, 0.3], Weapon_L: [0.35, 1.0, 0.3], VFX_Origin: [-0.3, 1.2, 0.8], Hit_Center: [0, 1.12, 0], Camera_Ult_Anchor: [1.25, 0.55, 2.5] };

let manifest: ModelManifest | null = null;
let loader: GLTFLoader | null = null;
const cache = new Map<string, Promise<GLTF>>();

export async function loadManifest(base = './'): Promise<ModelManifest | null> {
  try {
    const r = await fetch(`${base}assets/manifest.json`);
    if (r.ok) manifest = (await r.json()) as ModelManifest;
  } catch { manifest = null; }
  return manifest;
}
function getLoader(): GLTFLoader {
  if (!loader) { const d = new DRACOLoader(); loader = new GLTFLoader(); loader.setDRACOLoader(d); }
  return loader;
}
/** 解析一個模型檔。`.bin` 是 gzip 過的 GLB（GitHub Pages 不壓縮 GLB），與特戰英灝同格式 */
export const loadGltf = (url: string): Promise<GLTF> => {
  const hit = cache.get(url) ?? read(url).catch((e: unknown) => { cache.delete(url); throw e; });
  cache.set(url, hit);
  return hit;
};
async function read(url: string): Promise<GLTF> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
  const raw = await r.arrayBuffer(), head = new Uint8Array(raw, 0, 2);
  const buf = head[0] === 0x1f && head[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw;
  const g = await getLoader().parseAsync(buf, '');
  g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) smoothNormals(m.geometry); });
  return g;
}
/** 描邊用的平滑法線：同位置頂點取平均，避免外殼在硬邊裂開 */
function smoothNormals(g: THREE.BufferGeometry): void {
  if (g.attributes.aSmooth) return;
  const p = g.attributes.position!, n = g.attributes.normal!, sum = new Map<string, [number, number, number]>(), keys: string[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`, a = sum.get(k) ?? [0, 0, 0];
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); sum.set(k, a); keys.push(k);
  }
  const out = new Float32Array(p.count * 3);
  keys.forEach((k, i) => { const a = sum.get(k)!, l = Math.hypot(...a) || 1; out.set([a[0] / l, a[1] / l, a[2] / l], i * 3); });
  g.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3));
}
/** 描邊會多畫一次角色，只在高畫質開啟 */
let ink = true;
export const setInk = (on: boolean): void => { ink = on; };

export class GlbActor implements ActorModel {
  readonly root = new THREE.Group();
  readonly source = 'glb' as const;
  readonly anchors: Record<AnchorName, THREE.Object3D>;
  readonly triangles: number;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly u: ActorUniforms;
  private readonly line = outlineMaterial();
  private readonly body: THREE.Object3D;
  private readonly aura: THREE.Mesh<THREE.PlaneGeometry, FxMaterial>;
  private current: THREE.AnimationAction | null = null;
  private loopName: ClipName = 'Idle';
  private name: ClipName = 'Idle';
  private t = 0;
  private dur = 1;
  private hitAt = 1;
  private onHit: (() => void) | undefined;
  private flashT = 0;
  private flashDur = 1;
  constructor(gltf: GLTF, private readonly entry: Pick<ManifestEntry, 'scale' | 'clips'>, private readonly glow = 0xffffff, glowAlt = 0xffffff) {
    const m = skeletonClone(gltf.scene);
    this.body = m;
    m.scale.setScalar(entry.scale);
    this.root.add(m);
    this.u = actorUniforms(glow);
    this.line.uniforms.uW.value = 0.0075;
    let tris = 0;
    const skins: THREE.SkinnedMesh[] = [];
    m.traverse((o) => {
      const x = o as THREE.SkinnedMesh;
      if (!x.isMesh) return;
      x.frustumCulled = false; x.castShadow = true;
      tris += (x.geometry.index?.count ?? x.geometry.attributes.position!.count) / 3;
      const mat = (x.material as THREE.MeshStandardMaterial).clone();
      // 射擊遊戲的自發光強度是給遠距離辨識用的；近景對戰要收斂，避免蓋掉造型
      mat.emissiveIntensity *= 0.42;
      patchActorMaterial(mat, this.u);
      x.material = mat; this.mats.push(mat);
      if (x.isSkinnedMesh && mat.name !== 'Glow') skins.push(x);
    });
    if (ink) for (const x of skins) {
      const o = new THREE.SkinnedMesh(x.geometry, this.line.material);
      o.bind(x.skeleton, x.bindMatrix); o.frustumCulled = false; o.userData.ink = true;
      x.parent!.add(o);
    }
    this.triangles = tris;
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), fxMaterial('circle', glow, glowAlt, { map: auraTexture() }));
    this.aura.rotation.x = -Math.PI / 2; this.aura.position.y = 0.015;
    this.aura.material.uniforms.uK.value = 0.5; this.aura.material.uniforms.uA.value = 0.42;
    this.root.add(this.aura);
    this.anchors = Object.fromEntries(ANCHORS.map((a) => {
      let o = m.getObjectByName(a);
      if (!o) { o = new THREE.Object3D(); o.name = a; o.position.set(...FALLBACK_POS[a]); this.root.add(o); }
      return [a, o];
    })) as Record<AnchorName, THREE.Object3D>;
    this.mixer = new THREE.AnimationMixer(m);
    for (const c of gltf.animations) this.actions.set(c.name, this.mixer.clipAction(c));
    this.play('Idle');
    this.mixer.update(Math.random() * 2);
  }
  play(clip: ClipName, opts: { speed?: number; onHit?: () => void } = {}): number {
    if (this.onHit) { const f = this.onHit; this.onHit = undefined; f(); }
    const a = this.actions.get(clip) ?? this.actions.get('Idle');
    const loop = clip === 'Idle' || clip === 'Run';
    if (loop) this.loopName = clip;
    this.name = clip; this.t = 0; this.onHit = opts.onHit;
    const sp = opts.speed ?? 1;
    this.dur = (a?.getClip().duration ?? 0.8) / sp;
    this.hitAt = (this.entry.clips[clip]?.hit ?? DEFAULT_HIT[clip]) * this.dur;
    if (a) { a.reset(); a.timeScale = sp; a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.play(); if (this.current && this.current !== a) a.crossFadeFrom(this.current, 0.12, false); this.current = a; }
    return this.dur;
  }
  update(dt: number): void {
    this.t += dt;
    if (this.onHit && this.t >= this.hitAt) { const f = this.onHit; this.onHit = undefined; f(); }
    if (this.t >= this.dur && this.name !== this.loopName && this.name !== 'KO') this.play(this.loopName);
    this.mixer.update(dt);
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt); this.u.uFlashK.value = this.flashT / this.flashDur; }
    this.aura.material.uniforms.uT.value += dt;
    this.aura.rotation.z += dt * 0.35;
  }
  setGlow(k: number): void { this.u.uGlow.value = k; }
  setTint(hex: number | null): void {
    this.u.uTintK.value = hex === null ? 0 : 1;
    if (hex !== null) this.u.uTint.value.setHex(hex);
    this.u.uRim.value.setHex(hex ?? this.glow);
    this.aura.material.uniforms.uC.value.setHex(hex ?? this.glow);
  }
  flash(hex: number, s: number): void { this.u.uFlash.value.setHex(hex); this.flashDur = s; this.flashT = s; }
  setDissolve(k: number): void { this.u.uDis.value = k; this.line.uniforms.uDis.value = k; this.aura.visible = k < 0.5; this.body.visible = k < 0.995; }
  snapshotGhost(hex: number): THREE.Object3D | null {
    this.root.updateMatrixWorld(true);
    const g = skeletonClone(this.root), drop: THREE.Object3D[] = [], mat = ghostSkinMaterial(hex);
    g.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; if (m.userData.ink || !m.isSkinnedMesh) drop.push(m); else m.material = mat; });
    for (const o of drop) o.removeFromParent();
    return g;
  }
  anchorPos(name: AnchorName, out: THREE.Vector3): THREE.Vector3 { return this.anchors[name].getWorldPosition(out); }
  dispose(): void { this.mixer.stopAllAction(); for (const m of this.mats) m.dispose(); this.line.material.dispose(); this.aura.geometry.dispose(); this.aura.material.dispose(); this.root.removeFromParent(); }
}

/** 對外唯一型別。有正式模型時先隱形等候，載完再現身；載入失敗或逾時才顯示程序化保底 */
export class ActorSlot implements ActorModel {
  readonly root = new THREE.Group();
  private inner: ActorModel;
  private dead = false;
  private last: { clip: ClipName; speed?: number; onHit?: () => void } = { clip: 'Idle' };
  private tint: number | null = null;
  constructor(readonly charId: string) {
    this.inner = new ProceduralActor(charId);
    this.root.add(this.inner.root);
    const e = manifest?.models[charId], f = FACTIONS[getCharacter(charId).faction];
    if (!e?.path || e.fallback) return;
    const stand = this.inner.root; stand.visible = false;
    const show = setTimeout(() => { stand.visible = true; }, 4000);
    void loadGltf(`./${e.path}`).then((g) => { clearTimeout(show); this.swap(new GlbActor(g, e, f.glow, f.glowAlt)); }, (err: unknown) => { clearTimeout(show); stand.visible = true; console.warn(`[模型] ${charId} 載入失敗，沿用保底模型`, err); });
  }
  private swap(n: ActorModel): void {
    if (this.dead) { n.dispose(); return; }
    this.inner.dispose();
    this.inner = n;
    this.root.add(n.root);
    if (this.tint !== null) n.setTint(this.tint);
    // 換上時若正在出招，由新模型接著演完；命中回呼由 play() 包裝，只會觸發一次
    const { clip, ...o } = this.last;
    if (clip === 'Run' || clip === 'KO' || o.onHit) n.play(clip, o);
  }
  get source(): 'procedural' | 'glb' { return this.inner.source; }
  get anchors(): Record<AnchorName, THREE.Object3D> { return this.inner.anchors; }
  get triangles(): number { return this.inner.triangles; }
  get glow(): number { return FACTIONS[getCharacter(this.charId).faction].glow; }
  play(c: ClipName, o: { speed?: number; onHit?: () => void } = {}): number {
    const prev = this.last.onHit; if (prev) prev();
    const cb = o.onHit, last: ActorSlot['last'] = { clip: c, ...(o.speed ? { speed: o.speed } : {}) };
    if (cb) last.onHit = () => { delete last.onHit; cb(); };
    this.last = last;
    return this.inner.play(c, { ...(o.speed ? { speed: o.speed } : {}), ...(last.onHit ? { onHit: () => last.onHit?.() } : {}) });
  }
  update(dt: number): void { this.inner.update(dt); }
  setGlow(k: number): void { this.inner.setGlow(k); }
  setTint(h: number | null): void { this.tint = h; this.inner.setTint(h); }
  flash(h: number, s: number): void { this.inner.flash(h, s); }
  setDissolve(k: number): void { this.inner.setDissolve(k); }
  snapshotGhost(h: number): THREE.Object3D | null { return this.inner.snapshotGhost(h); }
  anchorPos(n: AnchorName, out: THREE.Vector3): THREE.Vector3 { return this.inner.anchorPos(n, out); }
  dispose(): void { this.dead = true; this.inner.dispose(); this.root.removeFromParent(); }
}
