/** 特效世界：短命物件的生命週期、排程、動態點光源與常用原型。 */
import * as THREE from 'three';
import { cyl, ico, MeshKit } from '../meshKit';
import { ParticleSystem } from './particleSystem';
import { ribbonSlash, type SlashOpts } from './ribbonSlash';
import { fxColor, fxMaterial, type FxMaterial, type FxShader } from './shaderLibrary';
import { circleTexture, glyphTexture, type CircleStyle } from './textures';

export interface Fx { obj: THREE.Object3D; life: number; t: number; mats: FxMaterial[]; tick?: (k: number, t: number, dt: number) => void; ownGeo: boolean }
interface SpawnOpts { life: number; delay?: number; tick?: Fx['tick']; ownGeo?: boolean }
const plane = new THREE.PlaneGeometry(1, 1);
const openCyl = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true);
const sphere = new THREE.SphereGeometry(1, 40, 26);
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const outBack = (x: number): number => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export class FxWorld {
  readonly group = new THREE.Group();
  readonly particles = new ParticleSystem();
  private readonly live: Fx[] = [];
  private queue: { at: number; fn: () => void }[] = [];
  private time = 0;
  private readonly lights: { l: THREE.PointLight; t: number; life: number; k: number }[] = [];

  constructor(lightCount: number) { this.group.add(this.particles.mesh); this.setLightCount(lightCount); }
  setLightCount(n: number): void {
    while (this.lights.length > n) this.group.remove(this.lights.pop()!.l);
    while (this.lights.length < n) { const l = new THREE.PointLight(0xffffff, 0, 9, 1.6); this.group.add(l); this.lights.push({ l, t: 1, life: 1, k: 0 }); }
  }
  get busy(): boolean { return this.live.length > 0 || this.queue.length > 0; }
  after(sec: number, fn: () => void): void { this.queue.push({ at: this.time + sec, fn }); }
  flashLight(at: THREE.Vector3, color: number, k = 30, life = 0.35): void {
    if (!this.lights.length) return;
    const s = this.lights.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    s.l.position.copy(at); s.l.color.setHex(color); s.t = 0; s.life = life; s.k = k;
  }
  spawn<T extends THREE.Object3D>(obj: T, o: SpawnOpts): T {
    const mats: FxMaterial[] = [];
    obj.traverse((c) => { const m = (c as THREE.Mesh).material as FxMaterial | undefined; if (m?.uniforms?.uK) mats.push(m); });
    const start = (): void => { this.group.add(obj); this.live.push({ obj, life: o.life, t: 0, mats, tick: o.tick, ownGeo: o.ownGeo ?? false }); o.tick?.(0, 0, 0); };
    if (o.delay) this.after(o.delay, start); else start();
    return obj;
  }
  update(dt: number): void {
    this.time += dt;
    if (this.queue.length) {
      const due = this.queue.filter((q) => q.at <= this.time).sort((a, b) => a.at - b.at);
      if (due.length) { this.queue = this.queue.filter((q) => q.at > this.time); for (const d of due) d.fn(); }
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const f = this.live[i]!;
      f.t += dt;
      const k = Math.min(1, f.t / f.life);
      for (const m of f.mats) { m.uniforms.uK.value = k; m.uniforms.uT.value = f.t; }
      f.tick?.(k, f.t, dt);
      if (k >= 1) { this.live.splice(i, 1); this.kill(f); }
    }
    for (const s of this.lights) { s.t += dt; const k = clamp01(s.t / s.life); s.l.intensity = s.k * (1 - k) ** 2; }
    this.particles.update(dt);
  }
  private kill(f: Fx): void {
    this.group.remove(f.obj);
    f.obj.traverse((c) => {
      const m = c as THREE.Mesh;
      if (!m.isMesh) return;
      (m.material as THREE.Material).dispose();
      if (f.ownGeo) m.geometry.dispose();
      if ((m as unknown as THREE.SkinnedMesh).isSkinnedMesh) (m as unknown as THREE.SkinnedMesh).skeleton.dispose();
    });
  }
  clear(): void { for (const f of this.live) this.kill(f); this.live.length = 0; this.queue = []; }
  dispose(): void { this.clear(); this.particles.dispose(); }

  // ── 原型 ──
  slash(o: SlashOpts & { life?: number; delay?: number }): void { this.spawn(ribbonSlash(o), { life: o.life ?? 0.42, delay: o.delay }); }
  billboard(kind: FxShader, at: THREE.Vector3, size: number, c: number, c2: number, life: number, x: { delay?: number; map?: THREE.Texture; blend?: 'add' | 'normal'; tick?: (m: THREE.Mesh, k: number) => void; depthTest?: boolean } = {}): void {
    const m = new THREE.Mesh(plane, fxMaterial(kind, c, c2, { map: x.map, blend: x.blend, depthTest: x.depthTest }));
    m.position.copy(at); m.scale.setScalar(size); m.renderOrder = 18;
    m.onBeforeRender = (_r, _s, cam) => { m.quaternion.copy(cam.quaternion); m.updateMatrixWorld(); };
    this.spawn(m, { life, delay: x.delay, tick: x.tick && ((k) => x.tick!(m, k)) });
  }
  flare(at: THREE.Vector3, size: number, c: number, delay = 0): void { this.billboard('flare', at, size, c, 0xffffff, 0.32, { delay }); }
  ground(kind: FxShader, at: THREE.Vector3, r: number, c: number, c2: number, life: number, x: { delay?: number; map?: THREE.Texture; spin?: number; y?: number; blend?: 'normal' } = {}): void {
    const m = new THREE.Mesh(plane, fxMaterial(kind, c, c2, { map: x.map ?? (kind === 'circle' ? circleTexture('orbit') : undefined), blend: x.blend }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, x.y ?? 0.03, at.z); m.scale.setScalar(r * 2); m.renderOrder = 6;
    this.spawn(m, { life, delay: x.delay, tick: x.spin ? (_k, _t, dt) => { m.rotation.z += dt * x.spin!; } : undefined });
  }
  shock(at: THREE.Vector3, r: number, c: number, c2: number, delay = 0, life = 0.55): void { this.ground('ring', at, r, c, c2, life, { delay }); }
  circle(style: CircleStyle, at: THREE.Vector3, r: number, c: number, c2: number, life: number, delay = 0, withWall = true): void {
    this.ground('circle', at, r, c, c2, life, { map: circleTexture(style), spin: 0.9, delay });
    this.ground('circle', at, r * 0.62, c2, c, life, { map: circleTexture('orbit'), spin: -1.7, y: 0.22, delay });
    if (!withWall) return;
    const wall = new THREE.Mesh(openCyl, fxMaterial('wall', c, c2));
    wall.scale.set(r * 0.96, 1.7, r * 0.96); wall.position.set(at.x, 0.85, at.z);
    this.spawn(wall, { life, delay });
  }
  hexShield(at: THREE.Vector3, r: number, c: number, c2: number, life = 1): void {
    const m = new THREE.Mesh(sphere, fxMaterial('hex', c, c2));
    m.position.copy(at); m.renderOrder = 14;
    this.spawn(m, { life, tick: (k) => m.scale.setScalar(r * (0.82 + 0.18 * outBack(clamp01(k * 4)))) });
  }
  beam(from: THREE.Vector3, to: THREE.Vector3, r: number, c: number, c2: number, life = 0.6): void {
    const d = to.clone().sub(from);
    const len = d.length();
    for (const [rr, col] of [[r, c], [r * 0.38, c2]] as const) {
      const m = new THREE.Mesh(openCyl, fxMaterial('beam', col, 0xffffff));
      m.position.copy(from).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
      this.spawn(m, { life, tick: (k) => { const q = rr * (1 + Math.sin(k * 40) * 0.07) * (1 - k * k * 0.7); m.scale.set(q, len, q); } });
    }
    for (let i = 1; i <= 3; i++) {
      const m = new THREE.Mesh(plane, fxMaterial('ring', c, c2));
      m.position.copy(from).addScaledVector(d, i * 0.24); m.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize());
      this.spawn(m, { life: 0.45, delay: i * 0.05, tick: () => m.scale.setScalar(r * 9) });
    }
  }
  pillar(at: THREE.Vector3, r: number, h: number, c: number, c2: number, life: number, delay = 0): void {
    for (const s of [1, 0.55]) {
      const m = new THREE.Mesh(openCyl, fxMaterial('pillar', s < 1 ? c2 : c, c2));
      m.position.set(at.x, h / 2, at.z);
      this.spawn(m, { life, delay, tick: (k) => { const q = r * s * Math.min(1, k * 7) * (1 - Math.max(0, k - 0.7) * 2.4); m.scale.set(q, h, q); } });
    }
  }
  /** n 個投射物依序飛向目標（共用一個 InstancedMesh） */
  volley(o: { from: (i: number) => THREE.Vector3; to: (i: number) => THREE.Vector3; n: number; geo: THREE.BufferGeometry; c: number; c2: number; flight: number; stagger: number; arc?: number; scale?: number; spin?: number; hang?: number; stick?: number; trail?: boolean; onHit?: (at: THREE.Vector3, i: number) => void }): number {
    const mat = new THREE.MeshBasicMaterial({ color: fxColor(o.c2, 0.4).multiplyScalar(2), toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(o.geo, mat, o.n);
    mesh.frustumCulled = false;
    const a = Array.from({ length: o.n }, (_, i) => o.from(i));
    const b = Array.from({ length: o.n }, (_, i) => o.to(i));
    const done = new Uint8Array(o.n);
    const p = V(), q = V(), dir = V(), quat = new THREE.Quaternion(), mtx = new THREE.Matrix4(), sc = V();
    const hang = o.hang ?? 0;
    const total = hang + o.n * o.stagger + o.flight + (o.stick ?? 0.12);
    const col = new THREE.Color();
    for (let i = 0; i < o.n; i++) mesh.setColorAt(i, col.set(i % 3 ? 0xffffff : o.c));
    const at = (i: number, k: number, out: THREE.Vector3): void => { out.lerpVectors(a[i]!, b[i]!, k); out.y += Math.sin(k * Math.PI) * (o.arc ?? 0) * (0.7 + (i % 3) * 0.3); };
    this.spawn(mesh, { life: total, ownGeo: false, tick: (_k, t) => {
      for (let i = 0; i < o.n; i++) {
        const u = (t - hang - i * o.stagger) / o.flight;
        const k = clamp01(u);
        at(i, k, p); at(i, Math.min(1, k + 0.02), q);
        dir.subVectors(q, p);
        if (dir.lengthSq() < 1e-8) dir.subVectors(b[i]!, a[i]!);
        quat.setFromUnitVectors(V(0, 1, 0), dir.normalize());
        if (o.spin) quat.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), t * o.spin + i));
        const appear = hang > 0 ? clamp01((t - i * (hang * 0.5 / o.n)) * 9) : u > 0 ? 1 : 0;
        const gone = u > 1 ? clamp01(1 - (u - 1) * o.flight / Math.max(0.01, o.stick ?? 0.05)) : 1;
        mesh.setMatrixAt(i, mtx.compose(p, quat, sc.setScalar((o.scale ?? 1) * appear * gone)));
        if (o.trail && u > 0 && u < 1 && (i + Math.floor(t * 60)) % 2 === 0) this.particles.emit({ at: p, n: 1, color: o.c, color2: o.c2, speed: [0, 0.3], life: [0.18, 0.4], size: [0.07, 0.13] });
        if (u >= 1 && !done[i]) { done[i] = 1; o.onHit?.(b[i]!, i); }
      }
      mesh.instanceMatrix.needsUpdate = true;
    } });
    return hang + o.flight;
  }
  spikes(at: THREE.Vector3, n: number, r: number, c: number, c2: number, h = 1.3, life = 1.15): void {
    const g = new THREE.ConeGeometry(0.11, 1, 5); g.translate(0, 0.5, 0);
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: c2, emissive: fxColor(c), emissiveIntensity: 0.45, metalness: 0.6, roughness: 0.35, flatShading: true }), n);
    const items = Array.from({ length: n }, (_, i) => { const a = i * 2.399, q = Math.sqrt(i / n) * r; return { p: V(at.x + Math.cos(a) * q, 0, at.z + Math.sin(a) * q), h: h * (1.15 - (q / r) * 0.55) * (0.8 + Math.random() * 0.4), d: (q / r) * 0.16, rot: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(a) * 0.4 * (q / r), 0, -Math.cos(a) * 0.4 * (q / r))) }; });
    const mtx = new THREE.Matrix4(), s = V();
    this.spawn(m, { life, ownGeo: true, tick: (k, t) => { items.forEach((it, i) => { const u = outBack(clamp01((t - it.d) * 8)) * (1 - clamp01((k - 0.72) * 4)); m.setMatrixAt(i, mtx.compose(it.p, it.rot, s.set(1, Math.max(0.001, u * it.h), 1))); }); m.instanceMatrix.needsUpdate = true; } });
    this.particles.emit({ at, n: 24, color: 0x6b5f52, color2: c, shape: 'shard', speed: [2, 5], dir: V(0, 1.6, 0), gravity: 9, size: [0.05, 0.13], area: [r, 0, r] });
  }
  rockBurst(at: THREE.Vector3, n: number, c: number): void {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), new THREE.MeshStandardMaterial({ color: 0x575049, emissive: c, emissiveIntensity: 0.35, roughness: 0.9, flatShading: true }), n);
    const it = Array.from({ length: n }, () => ({ v: V((Math.random() - 0.5) * 6, 2.5 + Math.random() * 4, (Math.random() - 0.5) * 5), s: 0.4 + Math.random() * 1.2, r: Math.random() * 9 }));
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V();
    this.spawn(m, { life: 1, ownGeo: true, tick: (k, t) => { it.forEach((x, i) => { p.set(at.x + x.v.x * t, Math.max(0.08, 0.15 + x.v.y * t - 5.5 * t * t), at.z + x.v.z * t); q.setFromEuler(new THREE.Euler(t * x.r, t * 5, x.r)); m.setMatrixAt(i, mtx.compose(p, q, s.setScalar(x.s * (1 - k * k)))); }); m.instanceMatrix.needsUpdate = true; } });
  }
  blackHole(at: THREE.Vector3, r: number, c: number, c2: number, life: number): void {
    const g = new THREE.Group(); g.position.copy(at);
    const hole = new THREE.Mesh(sphere, fxMaterial('hole', c, c2, { blend: 'normal', depthWrite: true }));
    const disk = new THREE.Mesh(plane, fxMaterial('disk', c, c2)); disk.scale.setScalar(6.4); disk.rotation.x = -1.18;
    const disk2 = new THREE.Mesh(plane, fxMaterial('disk', c2, c)); disk2.scale.setScalar(4.6); disk2.rotation.set(-0.2, 0.5, 0);
    g.add(hole, disk, disk2);
    this.spawn(g, { life, tick: (k, t) => { const q = r * outBack(clamp01(k * 5)) * (k > 0.86 ? Math.max(0.001, 1 - (k - 0.86) * 7.1) : 1) * (1 + Math.sin(t * 22) * 0.02); g.scale.setScalar(Math.max(0.001, q)); disk.rotation.z = t * 3.2; disk2.rotation.z = -t * 2.4; } });
    for (let i = 0; i < 7; i++) this.after((i * life) / 9, () => this.particles.emit({ at, n: 22, color: c, color2: c2, shape: i % 2 ? 'shard' : 'spark', area: [7, 4, 5], speed: [0.1, 0.6], attract: at, swirl: 3.2, life: [0.5, 0.9], size: [0.05, 0.13] }));
  }
  meteor(to: THREE.Vector3, c: number, c2: number, fall: number, size: number, chain: boolean, onHit: () => void): void {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshStandardMaterial({ color: 0x3a332f, emissive: c, emissiveIntensity: 0.32, flatShading: true, roughness: 0.8 }));
    const shell = new THREE.Mesh(sphere, fxMaterial('ghost', c, c2)); shell.scale.set(size * 1.4, size * 2.6, size * 1.4); shell.position.y = size * 1.1;
    g.add(rock, shell);
    const from = V(to.x - 3.4, 8.5, to.z - 1.5);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(to).normalize());
    let hit = false;
    this.spawn(g, { life: fall + 0.06, tick: (_k, t) => {
      const u = clamp01(t / fall); g.position.lerpVectors(from, V(to.x, size * 0.6, to.z), u * u); rock.rotation.set(t * 7, t * 5, 0);
      this.particles.emit({ at: g.position, n: 3, color: c, color2: c2, speed: [0.3, 1.6], life: [0.25, 0.6], size: [0.12, 0.3], area: [size, size, size] });
      if (chain) this.particles.emit({ at: g.position, n: 1, color: 0xaab4c4, shape: 'shard', speed: [0, 0.2], life: [0.4, 0.5], size: [0.12, 0.16] });
      if (u >= 1 && !hit) { hit = true; onHit(); }
    } });
  }
  vines(at: THREE.Vector3, n: number, c: number, c2: number, life: number): void {
    for (let i = 0; i < n; i++) {
      const base = (i / n) * Math.PI * 2, dir = i % 2 ? 1 : -1, pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 16; j++) { const u = j / 16, a = base + dir * u * 6.4, r = 1.35 * (1 - u) ** 1.4 + 0.42 - u * 0.1; pts.push(V(at.x + Math.cos(a) * r, 0.02 + u * 2.05, at.z + Math.sin(a) * r)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.05, 5), fxMaterial('grow', c, c2, { blend: 'normal', depthWrite: true }));
      this.spawn(m, { life, ownGeo: true, delay: i * 0.03 });
    }
    this.particles.emit({ at: V(at.x, 1.1, at.z), n: 46, color: c, color2: c2, shape: 'petal', area: [2, 1.8, 2], speed: [0.2, 1], gravity: 0.7, swirl: 1.4, life: [0.9, 1.7], size: [0.09, 0.17], delay: 0.6 });
  }
  /** 鎖鏈：沿貝茲曲線排列的 instanced 環 */
  chains(from: THREE.Vector3, to: THREE.Vector3, n: number, c: number, c2: number, life: number): void {
    for (let i = 0; i < n; i++) {
      const s = (i - (n - 1) / 2) / Math.max(1, n - 1);
      const mid = from.clone().lerp(to, 0.5).add(V(0, 0.9 - Math.abs(s) * 1.4, s * 4));
      const end = to.clone().add(V(0, s * 0.9, 0));
      const curve = new THREE.QuadraticBezierCurve3(from, mid, end);
      const L = 34;
      const m = new THREE.InstancedMesh(new THREE.TorusGeometry(0.075, 0.021, 5, 9), new THREE.MeshBasicMaterial({ color: fxColor(i % 2 ? c2 : c, 0.35).multiplyScalar(1.8), toneMapped: false }), L);
      m.frustumCulled = false;
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), sc = V(), p = V();
      this.spawn(m, { life, ownGeo: true, tick: (k, t) => {
        const grow = clamp01(k * 4.2), fade = 1 - clamp01((k - 0.78) * 4.6);
        for (let j = 0; j < L; j++) { const u = j / (L - 1); curve.getPoint(u, p); p.y += Math.sin(u * 14 - t * 16) * 0.05 * (1 - k); q.setFromUnitVectors(V(1, 0, 0), curve.getTangent(u)); q.multiply(roll.setFromAxisAngle(V(1, 0, 0), j % 2 ? Math.PI / 2 : 0)); m.setMatrixAt(j, mtx.compose(p, q, sc.set(1.5, 1, 1).multiplyScalar(u <= grow ? Math.max(0.001, fade) : 0.001))); }
        m.instanceMatrix.needsUpdate = true;
      } });
    }
  }
  /** 半透明幽影模型沿路徑奔過 */
  spirit(geo: THREE.BufferGeometry, from: THREE.Vector3, to: THREE.Vector3, scale: number, c: number, c2: number, life: number, delay: number, hop = 0.3): void {
    const m = new THREE.Mesh(geo, fxMaterial('ghost', c, c2));
    m.scale.setScalar(scale);
    m.lookAt(to.clone().sub(from).setY(0).normalize());
    const q0 = m.quaternion.clone(), qx = new THREE.Quaternion();
    this.spawn(m, { life, delay, tick: (k, t) => { m.position.lerpVectors(from, to, k); m.position.y += Math.abs(Math.sin(t * 13)) * hop; m.quaternion.copy(q0).multiply(qx.setFromAxisAngle(V(1, 0, 0), Math.sin(t * 13) * 0.2)); if (Math.random() < 0.6) this.particles.emit({ at: m.position, n: 1, color: c, color2: c2, speed: [0.2, 1], life: [0.2, 0.5], size: [0.06, 0.14], area: [0.3, 0.6, 0.3] }); } });
  }
  bell(at: THREE.Vector3, c: number, c2: number, life: number, onRing: (i: number) => void): void {
    const pts = [[0, 1.5], [0.2, 1.48], [0.45, 1.36], [0.6, 1.0], [0.66, 0.55], [0.82, 0.16], [1.02, 0], [0.92, -0.02]].map(([x, y]) => new THREE.Vector2(x, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), fxMaterial('ghost', c, c2));
    const cap = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 6, 32), fxMaterial('ghost', c2, 0xffffff)); cap.rotation.x = Math.PI / 2;
    const g = new THREE.Group(); g.add(m, cap); g.scale.setScalar(1.6);
    this.spawn(g, { life, ownGeo: true, tick: (k, t) => { const d = outBack(clamp01(k * 4)); g.position.set(at.x, 6.2 - d * 3.4, at.z); g.rotation.z = Math.sin(t * 9) * 0.22 * (1 - k); } });
    [0.3, 0.5, 0.7].forEach((f, i) => this.after(life * f, () => {
      onRing(i);
      for (let j = 0; j < 3; j++) { const r = new THREE.Mesh(plane, fxMaterial('ring', c, c2)); r.position.set(at.x, 2.5 - j * 0.9, at.z); r.rotation.x = -Math.PI / 2; this.spawn(r, { life: 0.7, delay: j * 0.06, tick: () => r.scale.setScalar(6 - j) }); }
    }));
  }
  net(at: THREE.Vector3, c: number, c2: number, life: number): void {
    const m = new THREE.Mesh(sphere, fxMaterial('net', c, c2));
    this.spawn(m, { life, tick: (k) => { const e = clamp01(k * 4.5); m.position.set(at.x, 3.4 - (3.4 - 0.95) * e * e, at.z); const r = 2.5 - 1.45 * outBack(e); m.scale.set(r, 0.35 + e * 0.85, r); m.rotation.y = k * 2.5; } });
  }
  /** 浪丘：朝前捲的立體水丘，任何側視角都看得到浪面 */
  wave(from: THREE.Vector3, to: THREE.Vector3, c: number, c2: number, h: number, life: number): void {
    const dir = to.clone().sub(from).setY(0).normalize();
    for (let j = 0; j < 3; j++) {
      const g = new THREE.PlaneGeometry(2, 2, 26, 22);
      const p = g.attributes.position as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getY(i);
        const y = Math.exp(-((x - 0.15) ** 2) * 4.2) * Math.max(0, 1 - z * z) ** 0.7;
        p.setXYZ(i, z * 1.9, y, x * 1.7 + y * y * 1.05);
        uv.setXY(i, z * 0.5 + 0.5, y);
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, fxMaterial('wave', c, c2, { blend: 'normal' }));
      m.rotation.y = Math.atan2(dir.x, dir.z);
      const hh = h * (1 - j * 0.24);
      this.spawn(m, { life, ownGeo: true, delay: j * 0.12, tick: (k) => {
        m.position.copy(from).addScaledVector(dir, 0.2 + k * (from.distanceTo(to) + 1.4)); m.position.y = -0.05;
        const q = Math.sin(Math.min(1, k * 1.6 + 0.12) * Math.PI * 0.66); m.scale.set(1, hh * q, 1.15);
        this.particles.emit({ at: V(m.position.x + dir.x * 0.8, hh * q * 0.85, m.position.z), n: 4, color: 0xffffff, color2: c, shape: 'drop', area: [1, 0.5, 2.4], speed: [1, 4], dir: V(dir.x * 1.4, 1.1, 0), gravity: 8, size: [0.06, 0.15], life: [0.4, 0.8] });
      } });
    }
  }
  halo(at: THREE.Vector3, r: number, c: number, c2: number, life: number, tilt = 0): void {
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r * (1 - i * 0.2), 0.035, 6, 48), fxMaterial('ghost', i % 2 ? c2 : c, 0xffffff));
      m.position.copy(at); m.rotation.set(Math.PI / 2 + tilt + i * 0.5, i * 0.6, 0);
      this.spawn(m, { life, ownGeo: true, tick: (k, _t, dt) => { m.rotation.z += dt * (3 + i * 2); m.rotation.y += dt * (i % 2 ? -2.2 : 2.2); m.scale.setScalar(0.4 + outBack(clamp01(k * 4)) * 0.6 + Math.max(0, k - 0.8) * 3); } });
    }
  }
  glyph(ch: string, at: THREE.Vector3, size: number, c: number, c2: number, life: number, delay = 0): void {
    this.billboard('glyph', at, size, c, c2, life, { map: glyphTexture(ch), delay, tick: (m, k) => m.scale.setScalar(size * (1.35 - 0.35 * Math.min(1, k * 7) + k * 0.06)) });
  }
}

// ── 靈體幾何（狼、戰馬、雁） ──
const spiritCache = new Map<string, THREE.BufferGeometry>();
export function spiritGeometry(kind: 'wolf' | 'horse' | 'goose'): THREE.BufferGeometry {
  const hit = spiritCache.get(kind);
  if (hit) return hit;
  const k = new MeshKit(), M = { c: 0xffffff };
  const b = (w: number, h: number, d: number, p: [number, number, number], r: [number, number, number] = [0, 0, 0], t = 1): void => { const g = new THREE.BoxGeometry(w, h, d); if (t !== 1) { const q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) if (q.getZ(i) > 0) q.setXYZ(i, q.getX(i) * t, q.getY(i) * t, q.getZ(i)); } k.add(0, g, M, p, r); };
  if (kind === 'goose') {
    k.add(0, ico(0.1), M, [0, 0, 0], [0, 0, 0], [0.6, 0.6, 2.2]).add(0, cyl(0.012, 0.035, 0.24, 5), M, [0, 0.03, 0.27], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) k.add(0, new THREE.BoxGeometry(0.42, 0.015, 0.16), M, [s * 0.23, 0.07, 0], [0, s * 0.25, s * 0.4]).add(0, new THREE.BoxGeometry(0.34, 0.012, 0.1), M, [s * 0.55, 0.11, -0.07], [0, s * 0.55, -s * 0.15]);
  } else {
    const horse = kind === 'horse', L = horse ? 1.25 : 1;
    b(0.3, 0.36 * L, 0.95 * L, [0, 0.72 * L, 0], [0, 0, 0], 1.15); b(0.2, 0.5 * L, 0.24, [0, 0.98 * L, 0.52 * L], [horse ? 0.6 : 0.95, 0, 0]); b(0.2, 0.22, horse ? 0.52 : 0.32, [0, horse ? 1.42 : 1.12, horse ? 0.92 : 0.8], [0.35, 0, 0], 0.7);
    if (!horse) { b(0.11, 0.09, 0.24, [0, 1.03, 1.0], [0.2, 0, 0], 0.7); for (const s of [1, -1]) k.add(0, new THREE.ConeGeometry(0.055, 0.17, 4), M, [s * 0.075, 1.28, 0.72]); }
    else { for (let i = 0; i < 5; i++) b(0.03, 0.2, 0.13, [0, 1.42 - i * 0.12, 0.62 - i * 0.12], [0.7, 0, 0]); for (const s of [1, -1]) k.add(0, new THREE.ConeGeometry(0.035, 0.12, 4), M, [s * 0.06, 1.6, 0.76]); }
    const lh = 0.62 * L;
    for (const [x, z, r] of [[0.11, 0.42, -0.75], [-0.11, 0.42, -0.35], [0.11, -0.42, 0.75], [-0.11, -0.42, 0.45]] as const) b(0.085, lh, 0.1, [x, 0.36 * L, z * L - r * 0.25], [r, 0, 0]);
    b(0.09, 0.09, horse ? 0.6 : 0.5, [0, 0.82 * L, -0.72 * L], [horse ? 0.7 : -0.5, 0, 0], 1.6);
  }
  const g = k.build([new THREE.Matrix4()]);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position!.count * 2), 2));
  spiritCache.set(kind, g);
  return g;
}
const projCache = new Map<string, THREE.BufferGeometry>();
/** 投射物幾何，尖端朝 +Y */
export function projectileGeometry(kind: 'feather' | 'spear' | 'paper' | 'sword' | 'rock' | 'bolt' | 'arrow'): THREE.BufferGeometry {
  const hit = projCache.get(kind);
  if (hit) return hit;
  let g: THREE.BufferGeometry;
  const shape = (p: [number, number][], d: number): THREE.BufferGeometry => { const e = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }); e.translate(0, 0, -d / 2); return e; };
  switch (kind) {
    case 'feather': g = shape([[-0.012, -0.28], [0.012, -0.28], [0.07, 0.02], [0, 0.3], [-0.05, 0.02]], 0.012); break;
    case 'spear': g = shape([[-0.014, -1.1], [0.014, -1.1], [0.014, 0.42], [0.075, 0.5], [0, 0.95], [-0.075, 0.5], [-0.014, 0.42]], 0.03); break;
    case 'sword': g = shape([[-0.02, -0.5], [0.02, -0.5], [0.02, -0.3], [0.13, -0.3], [0.13, -0.25], [0.05, -0.25], [0.045, 0.5], [0, 0.7], [-0.045, 0.5], [-0.05, -0.25], [-0.13, -0.25], [-0.13, -0.3], [-0.02, -0.3]], 0.03); break;
    case 'arrow': g = shape([[-0.01, -0.5], [0.01, -0.5], [0.01, 0.3], [0.05, 0.3], [0, 0.5], [-0.05, 0.3], [-0.01, 0.3]], 0.02); break;
    case 'bolt': g = shape([[-0.05, -1.5], [0.05, -1.5], [0.05, 0.6], [0.18, 0.5], [0, 1.5], [-0.18, 0.5], [-0.05, 0.6]], 0.1); break;
    case 'paper': g = new THREE.PlaneGeometry(0.17, 0.4); break;
    case 'rock': g = new THREE.IcosahedronGeometry(0.24, 0); break;
  }
  projCache.set(kind, g);
  return g;
}
