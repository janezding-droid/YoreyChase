/** manifest → GLTFLoader + DRACOLoader → 掛點綁定。沒有 .glb 時回傳程序化保底，載入完成後無縫接替。 */
import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FACTIONS } from '../data/factions';
import { getCharacter } from '../data/roster';
import { ANCHORS, type ActorModel, type AnchorName, type ClipName } from './modelTypes';
import { ProceduralActor } from './proceduralModelFactory';
import { ghostSkinMaterial } from './vfx/shaderLibrary';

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
/** 解析一個 .glb（也供測試直接呼叫） */
export const loadGltf = (url: string): Promise<GLTF> => {
  const hit = cache.get(url) ?? getLoader().loadAsync(url);
  cache.set(url, hit);
  return hit;
};

export class GlbActor implements ActorModel {
  readonly root = new THREE.Group();
  readonly source = 'glb' as const;
  readonly anchors: Record<AnchorName, THREE.Object3D>;
  readonly triangles: number;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly baseEmissive: THREE.Color[] = [];
  private readonly baseIntensity: number[] = [];
  private current: THREE.AnimationAction | null = null;
  private loopName: ClipName = 'Idle';
  private name: ClipName = 'Idle';
  private t = 0;
  private dur = 1;
  private hitAt = 1;
  private onHit: (() => void) | undefined;
  private flashT = 0;
  private flashDur = 1;
  private readonly flashC = new THREE.Color();
  constructor(gltf: GLTF, private readonly entry: Pick<ManifestEntry, 'scale' | 'clips'>) {
    const m = skeletonClone(gltf.scene);
    m.scale.setScalar(entry.scale);
    this.root.add(m);
    let tris = 0;
    m.traverse((o) => {
      const x = o as THREE.Mesh;
      if (!x.isMesh) return;
      x.frustumCulled = false; x.castShadow = true;
      tris += (x.geometry.index?.count ?? x.geometry.attributes.position!.count) / 3;
      const mat = (x.material as THREE.MeshStandardMaterial).clone();
      x.material = mat; this.mats.push(mat); this.baseEmissive.push(mat.emissive?.clone() ?? new THREE.Color(0)); this.baseIntensity.push(mat.emissiveIntensity ?? 1);
    });
    this.triangles = tris;
    this.anchors = Object.fromEntries(ANCHORS.map((a) => {
      let o = m.getObjectByName(a);
      if (!o) { o = new THREE.Object3D(); o.name = a; o.position.set(...FALLBACK_POS[a]); this.root.add(o); }
      return [a, o];
    })) as Record<AnchorName, THREE.Object3D>;
    this.mixer = new THREE.AnimationMixer(m);
    for (const c of gltf.animations) this.actions.set(c.name, this.mixer.clipAction(c));
    this.play('Idle');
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
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt); const k = this.flashT / this.flashDur; this.mats.forEach((m, i) => { m.emissive?.copy(this.baseEmissive[i]!).lerp(this.flashC, k); }); }
  }
  setGlow(k: number): void { this.mats.forEach((m, i) => { m.emissiveIntensity = this.baseIntensity[i]! * k; }); }
  setTint(hex: number | null): void { this.mats.forEach((m, i) => { if (m.emissive && this.baseEmissive[i]!.getHex() !== 0) m.emissive.set(hex ?? this.baseEmissive[i]!); }); }
  flash(hex: number, s: number): void { this.flashC.setHex(hex); this.flashDur = s; this.flashT = s; }
  setDissolve(k: number): void { for (const m of this.mats) { m.transparent = k > 0; m.opacity = 1 - k; } this.root.visible = k < 0.99; }
  snapshotGhost(hex: number): THREE.Object3D | null {
    this.root.updateMatrixWorld(true);
    const g = skeletonClone(this.root);
    g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = ghostSkinMaterial(hex); });
    return g;
  }
  anchorPos(name: AnchorName, out: THREE.Vector3): THREE.Vector3 { return this.anchors[name].getWorldPosition(out); }
  dispose(): void { this.mixer.stopAllAction(); for (const m of this.mats) m.dispose(); this.root.removeFromParent(); }
}

/** 對外唯一型別：先以程序化模型上場，.glb 載完原地替換，呼叫端不需知情 */
export class ActorSlot implements ActorModel {
  readonly root = new THREE.Group();
  private inner: ActorModel;
  private dead = false;
  constructor(readonly charId: string) {
    this.inner = new ProceduralActor(charId);
    this.root.add(this.inner.root);
    const e = manifest?.models[charId];
    if (e?.path && !e.fallback) void loadGltf(`./${e.path}`).then((g) => this.swap(new GlbActor(g, e)), (err: unknown) => console.warn(`[glb] ${charId} 載入失敗，沿用保底模型`, err));
  }
  private swap(n: ActorModel): void {
    if (this.dead) { n.dispose(); return; }
    this.inner.dispose();
    this.inner = n;
    this.root.add(n.root);
  }
  get source(): 'procedural' | 'glb' { return this.inner.source; }
  get anchors(): Record<AnchorName, THREE.Object3D> { return this.inner.anchors; }
  get triangles(): number { return this.inner.triangles; }
  get glow(): number { return FACTIONS[getCharacter(this.charId).faction].glow; }
  play(c: ClipName, o?: { speed?: number; onHit?: () => void }): number { return this.inner.play(c, o); }
  update(dt: number): void { this.inner.update(dt); }
  setGlow(k: number): void { this.inner.setGlow(k); }
  setTint(h: number | null): void { this.inner.setTint(h); }
  flash(h: number, s: number): void { this.inner.flash(h, s); }
  setDissolve(k: number): void { this.inner.setDissolve(k); }
  snapshotGhost(h: number): THREE.Object3D | null { return this.inner.snapshotGhost(h); }
  anchorPos(n: AnchorName, out: THREE.Vector3): THREE.Vector3 { return this.inner.anchorPos(n, out); }
  dispose(): void { this.dead = true; this.inner.dispose(); this.root.removeFromParent(); }
}
