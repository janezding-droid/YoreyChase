/** 潮酷都市霓虹 3D 對戰舞台 */
import * as THREE from 'three';
import { buildings, rain, sign, skyDome, wetFloor, type SignSpec } from './cityKit';
import type { QualitySpec } from './perfGovernor';

const SIGNS: SignSpec[] = [
  { text: '終夜食堂', color: '#ff7a3c', x: -7.2, y: 3.4, z: -6.4, h: 3.4, vertical: true, ry: 0.35 },
  { text: '拆字', color: '#ff3d6e', x: -4.4, y: 4.7, z: -8, h: 1.25, ry: 0.15 },
  { text: '霓雨橫丁', color: '#35e0d0', x: 0.4, y: 5.4, z: -9.6, h: 1.35 },
  { text: '百貨', color: '#ffd23c', x: 4.6, y: 3.7, z: -7.8, h: 1.1, ry: -0.2 },
  { text: '麻雀', color: '#8fb4ff', x: 7.3, y: 3.6, z: -6.2, h: 2.1, vertical: true, ry: -0.4 },
  { text: '武具', color: '#c3ff3c', x: -1.9, y: 2.9, z: -8.6, h: 0.85 },
  { text: '當舖', color: '#ff5a3c', x: 2.6, y: 2.6, z: -8.4, h: 0.85 },
];

export class ArenaStage {
  readonly group = new THREE.Group();
  readonly floor;
  private readonly key = new THREE.DirectionalLight(0xffeedd, 2.6);
  private readonly rimA = new THREE.SpotLight(0xff5030, 42, 14, 0.75, 0.7, 1.5);
  private readonly rimB = new THREE.SpotLight(0x40a0ff, 42, 14, 0.75, 0.7, 1.5);
  private readonly hemi = new THREE.HemisphereLight(0x8aa0d8, 0x2a1c22, 0.9);
  private readonly slabs: THREE.InstancedMesh;
  private readonly slabInfo: { p: THREE.Vector3; r: THREE.Euler; s: number; o: number }[] = [];
  private readonly signs: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private rainfall: ReturnType<typeof rain> | null = null;
  private readonly sky = skyDome();
  private readonly hazard: THREE.Group;
  private t = 0;
  private dimGoal = 1;
  private dim = 1;

  constructor() {
    this.floor = wetFloor(4.35);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), this.floor); f.rotation.x = -Math.PI / 2;
    const city: { x: number; z: number; w: number; h: number; d: number }[] = [];
    for (let i = 0; i < 26; i++) { const row = i % 2; city.push({ x: (i - 13) * 1.75 + row * 0.6, z: -10.4 - row * 4.5 - (i % 3), w: 2.1 + (i % 4) * 0.5, h: 5 + ((i * 7) % 9) * 1.15 + row * 3.5, d: 2.6 }); }
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) city.push({ x: s * (9.6 + i * 1.6), z: -7 + i * 3.6, w: 2.4, h: 6 + ((i * 5) % 4) * 1.6, d: 3 });
    this.signs = SIGNS.map(sign);
    SIGNS.slice(0, 8).forEach((s, i) => { this.floor.uniforms.uL.value[i]!.set(s.x, s.y * 0.8, s.z, 1.15); this.floor.uniforms.uLC.value[i]!.set(s.color); });
    // 漂浮路面碎塊
    const N = 16;
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 0.8), new THREE.MeshStandardMaterial({ color: 0x3b4152, roughness: 0.7, metalness: 0.25 }), N);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const r = 6.2 + (i % 3) * 0.9; this.slabInfo.push({ p: new THREE.Vector3(Math.cos(a) * r, 1.9 + (i % 5) * 0.85, -3.6 - Math.abs(Math.sin(a)) * 3), r: new THREE.Euler(i, i * 2, i * 3), s: 0.35 + (i % 4) * 0.2, o: i * 1.7 }); }
    this.slabs.frustumCulled = false;
    // 封鎖線與路燈：交代「街頭封路對決」的場景
    this.hazard = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x20242e, roughness: 0.6, metalness: 0.6 });
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc98a).multiplyScalar(2.2), toneMapped: false });
    for (const s of [1, -1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 4.4, 8), dark); pole.position.set(s * 5.6, 2.2, -3.4);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.1), dark); arm.position.set(s * 5.1, 4.35, -3.4);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.16), lamp); head.position.set(s * 4.75, 4.3, -3.4);
      this.hazard.add(pole, arm, head);
      for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.06), new THREE.MeshStandardMaterial({ map: stripe(), roughness: 0.6 })); b.position.set(s * (3.2 + i * 1.35), 0.78, -4.6 + i * 0.35); b.rotation.y = -s * 0.12 * i; const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), dark); l1.position.set(b.position.x, 0.4, b.position.z); this.hazard.add(b, l1); }
    }
    this.key.position.set(-2.5, 7, 6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -3, near: 1, far: 18 });
    this.key.shadow.bias = -0.002;
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), new THREE.ShadowMaterial({ opacity: 0.55 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.012; shadow.receiveShadow = true;
    this.rimA.position.set(-5.5, 4.2, -4); this.rimB.position.set(5.5, 4.2, -4);
    this.rimA.target.position.set(-2, 1, 0); this.rimB.target.position.set(2, 1, 0);
    this.group.add(this.sky, f, shadow, buildings(city), ...this.signs, this.slabs, this.hazard, this.key, this.hemi, this.rimA, this.rimB, this.rimA.target, this.rimB.target);
  }
  setFactions(a: number, b: number): void {
    this.floor.uniforms.uA.value.setHex(a); this.floor.uniforms.uB.value.setHex(b);
    this.rimA.color.setHex(a); this.rimB.color.setHex(b);
  }
  /** 大招／對峙時壓暗環境光 */
  setDim(k: number): void { this.dimGoal = k; }
  applyQuality(q: QualitySpec): void {
    this.floor.uniforms.uDetail.value = q.floorDetail ? 1 : 0;
    this.key.castShadow = q.shadows;
    if (this.rainfall) { this.group.remove(this.rainfall); this.rainfall.geometry.dispose(); this.rainfall.material.dispose(); this.rainfall = null; }
    if (q.rain) { this.rainfall = rain(q.rain); this.group.add(this.rainfall); }
  }
  update(dt: number): void {
    this.t += dt;
    this.dim += (this.dimGoal - this.dim) * Math.min(1, dt * 7);
    this.floor.uniforms.uT.value = this.t; this.floor.uniforms.uDim.value = this.dim;
    this.key.intensity = 2.6 * this.dim; this.hemi.intensity = 0.9 * this.dim;
    (this.sky.material as THREE.ShaderMaterial).uniforms.uT!.value = this.t;
    if (this.rainfall) this.rainfall.material.uniforms.uT!.value = this.t;
    this.signs.forEach((s, i) => { const flick = i === 1 && Math.sin(this.t * 17) > 0.93 ? 0.35 : 1; s.material.color.setScalar(1.05 * this.dim * flick); });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    this.slabInfo.forEach((s, i) => { p.copy(s.p); p.y += Math.sin(this.t * 0.6 + s.o) * 0.16; e.set(s.r.x + this.t * 0.05, s.r.y + this.t * 0.04, s.r.z); this.slabs.setMatrixAt(i, m.compose(p, q.setFromEuler(e), sc.setScalar(s.s))); });
    this.slabs.instanceMatrix.needsUpdate = true;
  }
}
let stripeTex: THREE.CanvasTexture | null = null;
function stripe(): THREE.CanvasTexture {
  if (stripeTex) return stripeTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d')!;
  g.fillStyle = '#e8e6df'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#d8371f';
  for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 32, 32); g.lineTo(i * 32 + 16, 32); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 0); g.fill(); }
  stripeTex = new THREE.CanvasTexture(c); stripeTex.colorSpace = THREE.SRGBColorSpace;
  return stripeTex;
}
