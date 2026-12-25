/** 程式化貼圖：法陣、巨字、霓虹招牌。全部用 Canvas 產生並快取。 */
import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
function make(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
const ring = (g: CanvasRenderingContext2D, r: number, w: number, dash: number[] = []): void => { g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); };
const poly = (g: CanvasRenderingContext2D, r: number, n: number, rot: number, w: number): void => { g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) { const a = rot + (i / n) * Math.PI * 2; if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); };
const glyphs = (g: CanvasRenderingContext2D, s: string, r: number, size: number): void => {
  g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...s].forEach((ch, i) => { g.save(); g.rotate((i / s.length) * Math.PI * 2); g.translate(0, -r); g.fillText(ch, 0, 0); g.restore(); });
};

export type CircleStyle = 'bagua' | 'rune' | 'sun' | 'ice' | 'hunt' | 'orbit';
export function circleTexture(style: CircleStyle): THREE.CanvasTexture {
  return make(`circle:${style}`, 512, 512, (g) => {
    g.translate(256, 256); g.strokeStyle = g.fillStyle = '#fff';
    if (style === 'bagua') {
      ring(g, 246, 4); ring(g, 232, 2); poly(g, 196, 8, Math.PI / 8, 4); poly(g, 126, 8, Math.PI / 8, 2);
      // 八卦：乾兌離震坤艮坎巽 的爻（1 陽 0 陰，由內而外）
      ['111', '110', '101', '100', '000', '001', '010', '011'].forEach((t, i) => { g.save(); g.rotate((i / 8) * Math.PI * 2); [...t].forEach((b, j) => { const y = -140 - j * 17; if (b === '1') g.fillRect(-32, y, 64, 9); else { g.fillRect(-32, y, 26, 9); g.fillRect(6, y, 26, 9); } }); g.restore(); });
      glyphs(g, '乾兌離震坤艮坎巽', 213, 24);
      g.beginPath(); g.arc(0, 0, 84, Math.PI / 2, -Math.PI / 2); g.arc(0, -42, 42, -Math.PI / 2, Math.PI / 2); g.arc(0, 42, 42, -Math.PI / 2, Math.PI / 2, true); g.fill();
      ring(g, 84, 3); g.fillStyle = '#000'; g.beginPath(); g.arc(0, -42, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 42, 12, 0, 7); g.fill();
    } else if (style === 'rune') {
      ring(g, 246, 3); ring(g, 204, 5); glyphs(g, '天地玄黃宇宙洪荒日月盈昃辰宿列張', 225, 27); poly(g, 200, 3, -Math.PI / 2, 4); poly(g, 200, 3, Math.PI / 2, 4); ring(g, 100, 3); ring(g, 86, 8, [18, 9]); poly(g, 62, 6, 0, 3);
    } else if (style === 'sun') {
      ring(g, 110, 6); ring(g, 240, 3, [2, 12]); for (let i = 0; i < 24; i++) { g.save(); g.rotate((i / 24) * Math.PI * 2); g.beginPath(); const l = i % 2 ? 170 : 236; g.moveTo(-12, -122); g.lineTo(0, -l); g.lineTo(12, -122); g.fill(); g.restore(); } ring(g, 80, 12, [30, 12]); ring(g, 50, 3);
    } else if (style === 'ice') {
      ring(g, 240, 3); for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * Math.PI * 2); g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -226); for (const y of [-80, -130, -180]) { g.moveTo(0, y); g.lineTo(34, y - 34); g.moveTo(0, y); g.lineTo(-34, y - 34); } g.stroke(); g.restore(); } poly(g, 150, 6, 0, 3); poly(g, 190, 6, Math.PI / 6, 2);
    } else if (style === 'hunt') {
      ring(g, 240, 6, [70, 24]); ring(g, 170, 3); ring(g, 90, 3, [10, 10]); for (let i = 0; i < 4; i++) { g.save(); g.rotate((i / 4) * Math.PI * 2); g.fillRect(-3, -246, 6, 110); g.beginPath(); g.moveTo(-14, -150); g.lineTo(0, -112); g.lineTo(14, -150); g.fill(); g.restore(); }
    } else { ring(g, 240, 3); ring(g, 200, 12, [40, 20]); ring(g, 150, 3); ring(g, 120, 6, [6, 14]); ring(g, 60, 3); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * Math.PI * 2); g.fillRect(-3, -190, 6, 36); g.restore(); } }
  });
}
export const glyphTexture = (ch: string): THREE.CanvasTexture => make(`glyph:${ch}`, 512, 512, (g) => {
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.translate(256, 268); g.transform(1, 0, -0.14, 1, 0, 0);
  g.font = `900 430px ${FONT}`; g.fillText(ch, 0, 0);
});
/** 彩色霓虹招牌 */
export function signTexture(text: string, color: string, vertical: boolean): THREE.CanvasTexture {
  const n = [...text].length;
  const [w, h] = vertical ? [128, 32 + n * 104] : [32 + n * 104, 128];
  return make(`sign:${text}${color}${vertical}`, w, h, (g) => {
    // 木底鐵框的招牌：字用骨白，顏色只留在框線與底紋
    g.fillStyle = '#241c17'; g.fillRect(0, 0, w, h); g.strokeStyle = '#00000055'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.beginPath(); if (vertical) { g.moveTo((w / 6) * i, 0); g.lineTo((w / 6) * i, h); } else { g.moveTo(0, (h / 6) * i); g.lineTo(w, (h / 6) * i); } g.stroke(); }
    g.globalAlpha = 0.16; g.fillStyle = color; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.strokeStyle = '#0b0a0d'; g.lineWidth = 12; g.strokeRect(4, 4, w - 8, h - 8); g.strokeStyle = color; g.globalAlpha = 0.75; g.lineWidth = 3; g.strokeRect(13, 13, w - 26, h - 26); g.globalAlpha = 1;
    g.font = `900 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillStyle = '#e9e0cd';
    [...text].forEach((ch, i) => { const p = 16 + 52 + i * 104; if (vertical) g.fillText(ch, w / 2, p + 4); else g.fillText(ch, p, h / 2 + 5); });
  });
}
