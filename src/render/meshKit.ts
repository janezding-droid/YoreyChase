/** 低面零件組裝器：所有零件烘成一個 SkinnedMesh（1 本體 + 1 描邊 draw call）。 */
import * as THREE from 'three';

export interface Mat { c: number; glow?: number; metal?: number; rough?: number }
interface Part { geo: THREE.BufferGeometry; bone: number; mat: Mat; m: THREE.Matrix4 }
type P3 = [number, number, number];

export const box = (w: number, h: number, d: number, topX = 1, topZ = topX): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * topX, p.getY(i), p.getZ(i) * topZ);
  return g;
};
export const cyl = (rt: number, rb: number, h: number, s = 6): THREE.BufferGeometry => new THREE.CylinderGeometry(rt, rb, h, s);
export const cone = (r: number, h: number, s = 5): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, s);
export const ico = (r: number, d = 0): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, d);
export const oct = (r: number): THREE.BufferGeometry => new THREE.OctahedronGeometry(r);
export const sph = (r: number, a = 8, b = 6): THREE.BufferGeometry => new THREE.SphereGeometry(r, a, b);
export const tor = (r: number, t: number, a = 5, b = 14, arc = Math.PI * 2): THREE.BufferGeometry => new THREE.TorusGeometry(r, t, a, b, arc);
/** 沿 XY 輪廓擠出的薄片（刀刃、斧面、羽毛） */
export const plate = (pts: [number, number][], depth: number): THREE.BufferGeometry => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
};

export class MeshKit {
  private readonly parts: Part[] = [];
  /** 目前零件座標系（方便武器整組旋轉） */
  frame = new THREE.Matrix4();
  add(bone: number, geo: THREE.BufferGeometry, mat: Mat, pos: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], scale: number | P3 = 1): this {
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
    this.parts.push({ geo, bone, mat, m: this.frame.clone().multiply(m) });
    return this;
  }
  /** 左右對稱 */
  mirror(boneR: number, boneL: number, geo: () => THREE.BufferGeometry, mat: Mat, pos: P3, rot: P3 = [0, 0, 0], scale: number | P3 = 1): this {
    this.add(boneR, geo(), mat, pos, rot, scale);
    return this.add(boneL, geo(), mat, [-pos[0], pos[1], pos[2]], [rot[0], -rot[1], -rot[2]], scale);
  }
  build(boneWorld: THREE.Matrix4[]): THREE.BufferGeometry {
    const pos: number[] = [], nor: number[] = [], smo: number[] = [], col: number[] = [], fx: number[] = [], si: number[] = [], sw: number[] = [];
    const c = new THREE.Color();
    const n = new THREE.Vector3();
    for (const p of this.parts) {
      let g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      if (g === p.geo) g = g.clone();
      g.applyMatrix4(p.m);
      g.applyMatrix4(boneWorld[p.bone]!);
      g.computeVertexNormals();
      const a = g.attributes.position as THREE.BufferAttribute;
      const b = g.attributes.normal as THREE.BufferAttribute;
      const acc = new Map<string, THREE.Vector3>();
      const key = (i: number): string => `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
      for (let i = 0; i < a.count; i++) {
        const k = key(i);
        n.fromBufferAttribute(b, i);
        const v = acc.get(k);
        if (v) v.add(n); else acc.set(k, n.clone());
      }
      c.setHex(p.mat.c);
      for (let i = 0; i < a.count; i++) {
        pos.push(a.getX(i), a.getY(i), a.getZ(i));
        nor.push(b.getX(i), b.getY(i), b.getZ(i));
        const s = n.copy(acc.get(key(i))!).normalize();
        smo.push(s.x, s.y, s.z);
        col.push(c.r, c.g, c.b);
        fx.push(p.mat.glow ?? 0, p.mat.metal ?? 0.2, p.mat.rough ?? 0.6);
        si.push(p.bone, 0, 0, 0);
        sw.push(1, 0, 0, 0);
      }
      g.dispose();
      p.geo.dispose();
    }
    const out = new THREE.BufferGeometry();
    const f = (name: string, arr: number[], size: number): void => { out.setAttribute(name, new THREE.Float32BufferAttribute(arr, size)); };
    f('position', pos, 3); f('normal', nor, 3); f('aSmooth', smo, 3); f('color', col, 3); f('aFx', fx, 3); f('skinWeight', sw, 4);
    out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    return out;
  }
}
