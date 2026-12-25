/** WebGL 不可用或遺失時的 2D 安全備援：保證對局資訊可讀、流程不中斷。 */
import { FACTIONS } from '../data/factions';
import { getCharacter } from '../data/roster';

export class Fallback2D {
  readonly canvas = document.createElement('canvas');
  private readonly g = this.canvas.getContext('2d')!;
  private ids: [string | null, string | null] = [null, null];
  private hit: [number, number] = [0, 0];
  private act: [number, number] = [0, 0];
  constructor(host: HTMLElement) { this.canvas.className = 'fallback2d'; host.appendChild(this.canvas); }
  set(a: string | null, b: string | null): void { this.ids = [a, b]; }
  onHit(side: 0 | 1): void { this.hit[side] = 1; }
  onAct(side: 0 | 1): void { this.act[side] = 1; }
  update(dt: number, w: number, h: number): void {
    const c = this.canvas, g = this.g;
    if (c.width !== Math.round(w) || c.height !== Math.round(h)) { c.width = Math.round(w); c.height = Math.round(h); }
    g.fillStyle = '#12141c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1f2b'; g.beginPath(); g.moveTo(w * 0.54, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.46, h); g.fill();
    ([0, 1] as const).forEach((s) => {
      this.hit[s] = Math.max(0, this.hit[s] - dt * 4); this.act[s] = Math.max(0, this.act[s] - dt * 3);
      const id = this.ids[s]; if (!id) return;
      const d = getCharacter(id), f = FACTIONS[d.faction], dir = s ? -1 : 1, R = Math.min(w * 0.17, h * 0.26);
      const x = w * (s ? 0.75 : 0.25) + dir * this.act[s] * 24 - dir * this.hit[s] * 14, y = h * 0.52;
      g.save(); g.translate(x, y); g.fillStyle = f.deep; g.strokeStyle = this.hit[s] > 0.1 ? '#fff' : f.primary; g.lineWidth = 5;
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R, Math.sin(a) * R); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = `900 ${R * 0.62}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.codeName, 0, 0); g.restore();
    });
  }
  dispose(): void { this.canvas.remove(); }
}
