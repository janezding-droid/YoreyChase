/** 夜戰石街 3D 對戰舞台：砌石樓房、木招牌、火盆與拒馬 */
import * as THREE from 'three';
import { brazier, buildings, rain, sign, skyDome, tickFires, wetFloor, type SignSpec } from './cityKit';
import type { QualitySpec } from './perfGovernor';

const SIGNS: SignSpec[] = [
  { text: '終夜食堂', color: '#d08a4a', x: -7.2, y: 3.4, z: -6.4, h: 3.4, vertical: true, ry: 0.35 },
  { text: '拆字', color: '#b8434a', x: -4.4, y: 4.7, z: -8, h: 1.25, ry: 0.15 },
  { text: '霓雨橫丁', color: '#5a9a94', x: 0.4, y: 5.4, z: -9.6, h: 1.35 },
  { text: '鐵匠', color: '#c99a4a', x: 4.6, y: 3.7, z: -7.8, h: 1.1, ry: -0.2 },
  { text: '傭兵', color: '#7a86b0', x: 7.3, y: 3.6, z: -6.2, h: 2.1, vertical: true, ry: -0.4 },
  { text: '武具', color: '#8a9a5a', x: -1.9, y: 2.9, z: -8.6, h: 0.85 },
  { text: '當舖', color: '#a8583a', x: 2.6, y: 2.6, z: -8.4, h: 0.85 },
];

const FIRES: [number, number][] = [[-5.2, -3.4], [5.2, -3.4], [-2.6, -6.2], [2.6, -6.2]];

export class ArenaStage {
  readonly group = new THREE.Group();
  readonly floor;
  private readonly key = new THREE.DirectionalLight(0xffeedd, 2.6);
  private readonly rimA = new THREE.SpotLight(0xff5030, 42, 14, 0.75, 0.7, 1.5);
  private readonly rimB = new THREE.SpotLight(0x40a0ff, 42, 14, 0.75, 0.7, 1.5);
  private readonly hemi = new THREE.HemisphereLight(0xa8aac0, 0x3a2a22, 1.15);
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
    SIGNS.slice(0, 8).forEach((_, i) => { const f = FIRES[i]; if (f) { this.floor.uniforms.uL.value[i]!.set(f[0], 1.5, f[1], 1.1); this.floor.uniforms.uLC.value[i]!.set('#ff8a3a'); } });
    // 漂浮路面碎塊
    const N = 16;
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 0.8), new THREE.MeshStandardMaterial({ color: 0x3a363a, roughness: 0.92, metalness: 0.05 }), N);
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; const r = 6.2 + (i % 3) * 0.9; this.slabInfo.push({ p: new THREE.Vector3(Math.cos(a) * r, 1.9 + (i % 5) * 0.85, -3.6 - Math.abs(Math.sin(a)) * 3), r: new THREE.Euler(i, i * 2, i * 3), s: 0.35 + (i % 4) * 0.2, o: i * 1.7 }); }
    this.slabs.frustumCulled = false;
    // 火盆與削尖木拒馬：交代「夜裡封街對決」的場景
    this.hazard = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95, metalness: 0 });
    for (const [x, z] of FIRES) this.hazard.add(brazier(x, z));
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(); b.position.set(s * (3.4 + i * 1.5), 0, -4.7 + i * 0.4); b.rotation.y = -s * 0.14 * i;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), wood); beam.rotation.z = Math.PI / 2; beam.position.y = 0.5; b.add(beam);
      for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.045, 1.25, 5), wood); p.position.set(-0.55 + k * 0.22, 0.52, 0); p.rotation.x = k % 2 ? 0.7 : -0.7; b.add(p); }
      this.hazard.add(b);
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
    this.key.intensity = 2.6 * this.dim; this.hemi.intensity = 1.15 * this.dim;
    tickFires(this.hazard, this.t);
    (this.sky.material as THREE.ShaderMaterial).uniforms.uT!.value = this.t;
    if (this.rainfall) this.rainfall.material.uniforms.uT!.value = this.t;
    this.signs.forEach((s, i) => { const flick = 1 + Math.sin(this.t * 7 + i * 2.1) * 0.05; s.material.color.setScalar(0.62 * this.dim * flick); });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    this.slabInfo.forEach((s, i) => { p.copy(s.p); p.y += Math.sin(this.t * 0.6 + s.o) * 0.16; e.set(s.r.x + this.t * 0.05, s.r.y + this.t * 0.04, s.r.z); this.slabs.setMatrixAt(i, m.compose(p, q.setFromEuler(e), sc.setScalar(s.s))); });
    this.slabs.instanceMatrix.needsUpdate = true;
  }
}
