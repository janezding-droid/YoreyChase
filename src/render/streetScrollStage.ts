/** 3D 橫向霓虹街區：與 arenaStage 共用同一 Renderer，隊伍沿街奔跑並停靠立體牌樓。 */
import * as THREE from 'three';
import { STOP_KINDS, type StopKind } from '../data/streets';
import { buildings, rain, sign, skyDome, wetFloor } from './cityKit';
import type { ActorModel } from './modelTypes';
import type { QualitySpec } from './perfGovernor';

export const STOP_GAP = 9;
const SHOP = ['深夜刀削', '符紙批發', '鐵鋪', '夜市', '當舖', '茶行', '麻雀', '修錶', '牌藝社', '卦攤', '麵', '藥'];
const hexCss = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

export class StreetScrollStage {
  readonly group = new THREE.Group();
  private readonly floor = wetFloor(0);
  private readonly sky = skyDome();
  private gates: THREE.Group[] = [];
  private team: ActorModel[] = [];
  private npc: ActorModel | null = null;
  private x = 0;
  private goal = 0;
  private running = false;
  private t = 0;
  private rainfall: ReturnType<typeof rain> | null = null;
  private readonly key = new THREE.DirectionalLight(0xfff0e0, 2.4);
  private readonly front = new THREE.PointLight(0xffc080, 26, 9, 1.4);
  private stopLights: { x: number; color: number }[] = [];
  get cameraX(): number { return this.x; }

  constructor() {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(160, 40), this.floor); f.rotation.x = -Math.PI / 2; f.position.x = 25;
    const list: { x: number; z: number; w: number; h: number; d: number }[] = [];
    for (let i = 0; i < 46; i++) { list.push({ x: -16 + i * 1.7, z: -4.9 - (i % 3) * 0.35, w: 1.9, h: 3.4 + ((i * 7) % 5) * 0.9, d: 2 }); if (i % 2) list.push({ x: -18 + i * 1.9, z: -12 - (i % 5), w: 3.2, h: 9 + ((i * 11) % 7) * 1.6, d: 3 }); }
    this.group.add(this.sky, f, buildings(list));
    for (let i = 0; i < 26; i++) {
      const s = sign({ text: SHOP[(i * 5) % SHOP.length]!, color: ['#ff7a3c', '#35e0d0', '#ff4f8a', '#ffd23c', '#8fb4ff', '#c3ff3c'][i % 6]!, x: -13 + i * 2.7, y: 2.2 + ((i * 3) % 4) * 0.55, z: -3.55, h: i % 3 === 0 ? 1.9 : 0.62, vertical: i % 3 === 0 });
      if (i % 3 === 0) { s.rotation.y = 0.9; s.position.z = -3.0; }
      s.material.fog = true;
      this.group.add(s);
    }
    // 沿路纜線與燈籠
    const lantern = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a38).multiplyScalar(1.5), toneMapped: false }), 60);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 60; i++) m.setPosition(-14 + i * 1.15, 4.1 - Math.abs(Math.sin(i * 0.52)) * 0.55, -2.2), lantern.setMatrixAt(i, m);
    lantern.frustumCulled = false;
    this.key.position.set(-3, 7, 7);
    this.group.add(lantern, this.key, this.key.target, new THREE.HemisphereLight(0x90a4dc, 0x3a2420, 1.0), this.front);
  }
  setStops(kinds: StopKind[]): void {
    for (const g of this.gates) { this.group.remove(g); g.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } }); }
    this.stopLights = [];
    this.gates = kinds.map((k, i) => {
      const d = STOP_KINDS[k];
      const g = new THREE.Group(); g.position.set((i + 1) * STOP_GAP + 1.9, 0, -1.7);
      const post = new THREE.MeshStandardMaterial({ color: 0x5a1a16, roughness: 0.5, metalness: 0.2, emissive: d.color, emissiveIntensity: 0.05 });
      const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(d.color).multiplyScalar(1.7), toneMapped: false });
      for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.1, 0.24), post); p.position.set(s * 1.35, 1.55, 0); const n = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.9, 0.05), neon); n.position.set(s * 1.35, 1.5, 0.16); g.add(p, n); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.24, 0.34), post); beam.position.y = 3.15;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.7), post); roof.position.y = 3.62; const e = new THREE.Mesh(new THREE.BoxGeometry(4.24, 0.045, 0.045), neon); e.position.set(0, 3.55, 0.36);
      const board = sign({ text: d.nameZh, color: hexCss(d.color), x: 0, y: 2.62, z: 0.2, h: 0.72 });
      g.add(beam, roof, e, board);
      this.group.add(g);
      this.stopLights.push({ x: g.position.x, color: d.color });
      return g;
    });
  }
  setTeam(team: ActorModel[]): void {
    for (const a of this.team) a.dispose();
    this.team = team;
    team.forEach((a, i) => { a.root.rotation.y = Math.PI / 2; a.root.position.z = [0, -0.75, 0.75][i]!; this.group.add(a.root); });
    this.layout();
  }
  setNpc(a: ActorModel | null, stop: number): void {
    this.npc?.dispose();
    this.npc = a;
    if (a) { a.root.position.set((stop + 1) * STOP_GAP + 2.5, 0, -0.6); a.root.rotation.y = -Math.PI / 2 + 0.45; this.group.add(a.root); }
  }
  goTo(stop: number, instant = false): void {
    this.goal = (stop + 1) * STOP_GAP;
    if (instant) { this.x = this.goal; this.layout(); return; }
    if (!this.running && this.x < this.goal - 0.1) { this.running = true; for (const a of this.team) a.play('Run', { speed: 1.05 }); }
  }
  reset(): void { this.x = 0; this.goal = 0; this.running = false; this.layout(); }
  get arrived(): boolean { return !this.running; }
  private layout(): void { this.team.forEach((a, i) => { a.root.position.x = this.x - [0, 1.15, 1.35][i]!; }); }
  applyQuality(q: QualitySpec): void {
    this.floor.uniforms.uDetail.value = q.floorDetail ? 1 : 0;
    if (this.rainfall) { this.group.remove(this.rainfall); this.rainfall.geometry.dispose(); this.rainfall.material.dispose(); this.rainfall = null; }
    if (q.rain) { this.rainfall = rain(q.rain >> 1); this.group.add(this.rainfall); }
  }
  update(dt: number): void {
    this.t += dt;
    if (this.running) {
      this.x = Math.min(this.goal, this.x + dt * 7.2);
      if (this.x >= this.goal) { this.running = false; for (const a of this.team) a.play('Idle'); }
      this.layout();
    }
    for (const a of this.team) a.update(dt);
    this.npc?.update(dt);
    this.floor.uniforms.uT.value = this.t;
    const near = [...this.stopLights].sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x)).slice(0, 3);
    for (let i = 0; i < 8; i++) {
      const L = this.floor.uniforms.uL.value[i]!, C = this.floor.uniforms.uLC.value[i]!;
      const g = near[i];
      if (g) { L.set(g.x, 2.3, -1.6, 1.3); C.setHex(g.color); }
      else { const bx = Math.floor(this.x / 5.4) * 5.4 + (i - 5) * 5.4; L.set(bx, 2.4, -3.4, 0.8); C.setHSL(((bx * 0.137) % 1 + 1) % 1, 0.85, 0.55); }
    }
    this.front.position.set(this.x + 1.5, 2.6, 2.4);
    this.key.position.x = this.x - 3; this.key.target.position.set(this.x, 1, 0);
    this.sky.position.x = this.x;
    (this.sky.material as THREE.ShaderMaterial).uniforms.uT!.value = this.t;
    if (this.rainfall) { this.rainfall.material.uniforms.uT!.value = this.t; this.rainfall.material.uniforms.uX!.value = this.x; }
  }
}
