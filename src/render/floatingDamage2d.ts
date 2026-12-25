/** 3D 世界座標投影到螢幕的漫畫斜切跳字 */
import * as THREE from 'three';

export type PopKind = 'dmg' | 'big' | 'block' | 'heal' | 'shield' | 'word' | 'dot';
export class FloatingDamage {
  private readonly live: { el: HTMLElement; at: THREE.Vector3; t: number; life: number; dx: number; k: number }[] = [];
  private readonly v = new THREE.Vector3();
  private n = 0;
  constructor(private readonly host: HTMLElement) {}
  pop(at: THREE.Vector3, text: string, kind: PopKind, color?: string): void {
    const el = document.createElement('div');
    el.className = `pop pop-${kind}`;
    el.textContent = text;
    if (color) el.style.setProperty('--pc', color);
    this.host.appendChild(el);
    const side = this.n++ % 3 - 1;
    this.live.push({ el, at: at.clone().add(new THREE.Vector3(side * 0.28, (this.n % 2) * 0.22, 0)), t: 0, life: kind === 'big' || kind === 'word' ? 1.15 : 0.9, dx: side * 26, k: kind === 'big' ? 1.25 : 1 });
    if (this.live.length > 24) this.live.shift()!.el.remove();
  }
  update(dt: number, cam: THREE.Camera, w: number, h: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i]!;
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { p.el.remove(); this.live.splice(i, 1); continue; }
      this.v.copy(p.at).project(cam);
      const x = (this.v.x * 0.5 + 0.5) * w + p.dx * k, y = (-this.v.y * 0.5 + 0.5) * h - 46 * (1 - (1 - k) ** 2);
      const s = p.k * (k < 0.12 ? 1.7 - (k / 0.12) * 0.7 : 1);
      p.el.style.transform = `translate(${Math.min(w - 24, Math.max(24, x)).toFixed(1)}px,${Math.max(20, y).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(3)}) skewX(-10deg)`;
      p.el.style.opacity = k > 0.72 ? String((1 - k) / 0.28) : '1';
    }
  }
  clear(): void { for (const p of this.live) p.el.remove(); this.live.length = 0; }
}
