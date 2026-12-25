/** 3D 弧形刀光帶：環形扇面 + 些微錐化，配合 slash shader 產生掃掠與拖尾。 */
import * as THREE from 'three';
import { fxMaterial, type FxMaterial } from './shaderLibrary';

const cache = new Map<string, THREE.BufferGeometry>();
export function arcGeometry(arc: number, inner = 0.45): THREE.BufferGeometry {
  const key = `${arc.toFixed(2)}|${inner}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const N = 40;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], nor: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = -arc / 2 + u * arc;
    // 中段寬、兩端收尖，形成月牙
    const taper = Math.sin(u * Math.PI) ** 0.6;
    for (let j = 0; j <= 1; j++) {
      const r = j ? 1 : 1 - (1 - inner) * taper;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, (j ? 0 : 0.09) * taper);
      uv.push(u, j);
      nor.push(0, 0, 1);
    }
    if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  cache.set(key, g);
  return g;
}
export interface SlashOpts { at: THREE.Vector3; radius: number; tilt: number; yaw?: number; pitch?: number; arc?: number; color: number; color2: number; flip?: boolean }
export function ribbonSlash(o: SlashOpts): THREE.Mesh<THREE.BufferGeometry, FxMaterial> {
  const m = new THREE.Mesh(arcGeometry(o.arc ?? 3.4), fxMaterial('slash', o.color, o.color2));
  // 讓月牙中段掃過目標身體，而不是以目標為圓心繞外圈
  const k = o.radius * 0.62 * (o.flip ? -1 : 1);
  m.position.set(o.at.x - Math.cos(o.tilt) * o.radius * 0.62, o.at.y - Math.sin(o.tilt) * Math.abs(k), o.at.z + 0.25);
  m.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.tilt, 'YXZ');
  m.scale.set(o.radius, o.radius * (o.flip ? -1 : 1), o.radius);
  m.renderOrder = 15;
  return m;
}
