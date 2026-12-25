/** 戰鬥主鏡、受擊震動、大招 Camera_Ult_Anchor 運鏡、反制對峙。以彈簧插值在鏡位間切換。 */
import * as THREE from 'three';

export interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
type Mode = 'BASE' | 'ULT' | 'ULT_HIT' | 'DUEL' | 'FREE' | 'STREET';
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);

export class CameraRig {
  private readonly cur: Shot = { pos: V(0, 2.4, 9), look: V(0, 1.2, 0), fov: 38 };
  private readonly goal: Shot = { pos: V(0, 2.4, 9), look: V(0, 1.2, 0), fov: 38 };
  private mode: Mode = 'BASE';
  private modeT = 0;
  private stiff = 5;
  private trauma = 0;
  private zoom = 0;
  private zoomX = 0;
  private time = 0;
  /** 需完整入鏡的水平半寬（公尺） */
  halfWidth = 3.75;
  private anchor: THREE.Object3D | null = null;
  private subject: THREE.Object3D | null = null;
  private side = 1;
  orbit = { yaw: 0.5, pitch: 0.12, dist: 4.4, y: 1.05 };
  streetX = 0;
  /** 展示鏡頭的水平構圖偏移（公尺），避開 UI 面板 */
  shiftX = 0;
  reduced = false;

  constructor(private readonly cam: THREE.PerspectiveCamera) {}

  shake(k: number): void { this.trauma = Math.min(1, this.trauma + k * (this.reduced ? 0.2 : 1)); }
  punchIn(x: number, k = 1): void { this.zoom = Math.max(this.zoom, k); this.zoomX = x; }
  base(cut = false): void { this.set('BASE', cut ? 99 : 4.5); }
  street(cut = false): void { this.set('STREET', cut ? 99 : 3.2); }
  free(): void { this.set('FREE', 7); }
  duel(): void { this.set('DUEL', 4.2); }
  /** 有錨點就用 Camera_Ult_Anchor，否則退回自動低角環繞 */
  ult(subject: THREE.Object3D, anchor: THREE.Object3D | null, side: number): void { this.subject = subject; this.anchor = anchor; this.side = side; this.set('ULT', 11); }
  ultHit(side: number): void { this.side = side; this.set('ULT_HIT', 9); }
  private set(m: Mode, stiff: number): void { this.mode = m; this.modeT = 0; this.stiff = stiff; }
  get current(): Mode { return this.mode; }

  /** 讓雙方角色在任何長寬比都完整入鏡 */
  private fit(fov: number, half: number): number {
    const v = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    return Math.max(half / (v * this.cam.aspect), 2.05 / v);
  }
  private solve(): void {
    const g = this.goal, t = this.modeT, tall = this.cam.aspect < 1.35;
    switch (this.mode) {
      case 'BASE': {
        g.fov = tall ? 42 : 36;
        const d = this.fit(g.fov, this.halfWidth);
        g.pos.set(Math.sin(this.time * 0.17) * 0.35, 1.9 + d * 0.085, d * 0.985);
        g.look.set(0, tall ? 1.15 : 1.22, 0);
        if (this.zoom > 0) { g.pos.lerp(V(this.zoomX * 0.8, 1.5, d * 0.6), this.zoom * 0.35); g.look.x += this.zoomX * this.zoom * 0.35; }
        break;
      }
      case 'DUEL': { g.fov = 30; const d = this.fit(30, this.halfWidth * 0.82); g.pos.set(Math.sin(t * 0.5) * 0.9, 1.05, d); g.look.set(0, 1.3, 0); break; }
      case 'ULT': {
        if (!this.subject) break;
        const s = this.subject.getWorldPosition(V());
        if (this.anchor) { this.anchor.getWorldPosition(g.pos); }
        else g.pos.set(s.x + this.side * 2.3, 0.6, s.z + 1.9);
        // 從錨點緩慢環繞並推近
        const r = g.pos.clone().sub(s); const a = t * 0.42 * -this.side; const c = Math.cos(a), q = Math.sin(a), k = Math.max(0.72, 1.08 - t * 0.2) * (tall ? 1.25 : 1.1);
        g.pos.set(s.x + (r.x * c - r.z * q) * k, r.y * k + t * 0.12, s.z + (r.x * q + r.z * c) * k);
        g.look.set(s.x, 1.35, s.z); g.fov = 40; break;
      }
      case 'ULT_HIT': { g.fov = tall ? 50 : 44; const d = this.fit(g.fov, this.halfWidth * 0.95); g.pos.set(-this.side * (1.9 - t * 0.6), 0.95 + t * 0.35, d); g.look.set(this.side * 0.7, 1.55, 0); break; }
      case 'FREE': { const o = this.orbit; const k = tall ? 1.15 : 1; g.pos.set(Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist * k, o.y + Math.sin(o.pitch) * o.dist * k + 0.15, Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist * k); const sx = this.shiftX * (o.dist / 4.4), rx = Math.cos(o.yaw) * sx, rz = -Math.sin(o.yaw) * sx; g.pos.x += rx; g.pos.z += rz; g.look.set(rx, o.y, rz); g.fov = 36; break; }
      case 'STREET': { g.fov = tall ? 50 : 40; const d = this.fit(g.fov, tall ? 3.5 : 5.2); g.pos.set(this.streetX + (tall ? 0.6 : 1.1), 2.15, d); g.look.set(this.streetX + (tall ? 0.8 : 1.5), 1.55, 0); break; }
    }
  }
  update(dt: number, real: number): void {
    this.time += real; this.modeT += dt;
    this.zoom = Math.max(0, this.zoom - real * 2.6);
    this.trauma = Math.max(0, this.trauma - real * 1.9);
    this.solve();
    const k = 1 - Math.exp(-this.stiff * real);
    if (this.stiff > 50) this.stiff = 5;
    this.cur.pos.lerp(this.goal.pos, k); this.cur.look.lerp(this.goal.look, k); this.cur.fov += (this.goal.fov - this.cur.fov) * k;
    const s = this.trauma * this.trauma, n = this.time * 34;
    this.cam.position.set(this.cur.pos.x + Math.sin(n * 1.1) * s * 0.2, Math.max(0.25, this.cur.pos.y + Math.sin(n * 1.37 + 2) * s * 0.17), this.cur.pos.z);
    this.cam.up.set(Math.sin(n * 0.9) * s * 0.045, 1, 0);
    this.cam.lookAt(this.cur.look);
    if (Math.abs(this.cam.fov - this.cur.fov) > 0.01) { this.cam.fov = this.cur.fov; this.cam.updateProjectionMatrix(); }
  }
}
