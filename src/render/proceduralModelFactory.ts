/** 無 .glb 時的風格化 3D 保底：低面裝甲人形 + 具象武器 + 派系光環 + 程序化骨架動畫。 */
import * as THREE from 'three';
import { FACTIONS } from '../data/factions';
import { getCharacter } from '../data/roster';
import type { BuildStyle, CharacterDef } from '../data/roster/types';
import { box, cone, cyl, ico, MeshKit, oct, plate, sph, tor, type Mat } from './meshKit';
import { type ActorModel, type AnchorName, type ClipName } from './modelTypes';
import { BONES, getClip, POSE_SIZE, samplePose, type BoneName, type Clip } from './rigAnimation';
import { actorMaterial, fxMaterial, ghostSkinMaterial, outlineMaterial, type FxMaterial } from './vfx/shaderLibrary';
import { buildWeapon, type WeaponPalette } from './weaponKit';

const PARENT: Record<BoneName, BoneName | null> = {
  hips: null, spine: 'hips', chest: 'spine', head: 'chest', armR: 'chest', foreR: 'armR', handR: 'foreR', armL: 'chest', foreL: 'armL', handL: 'foreL',
  legR: 'hips', shinR: 'legR', footR: 'shinR', legL: 'hips', shinL: 'legL', footL: 'shinL', cape1: 'chest', cape2: 'cape1', cape3: 'cape2',
};
const OFFSET: Record<BoneName, [number, number, number]> = {
  hips: [0, 0.9, 0], spine: [0, 0.1, 0], chest: [0, 0.2, 0], head: [0, 0.3, 0], armR: [-0.26, 0.2, 0], foreR: [0, -0.28, 0], handR: [0, -0.27, 0],
  armL: [0.26, 0.2, 0], foreL: [0, -0.28, 0], handL: [0, -0.27, 0], legR: [-0.115, -0.03, 0], shinR: [0, -0.42, 0], footR: [0, -0.4, 0],
  legL: [0.115, -0.03, 0], shinL: [0, -0.42, 0], footL: [0, -0.4, 0], cape1: [0, 0.2, -0.17], cape2: [0, -0.36, -0.02], cape3: [0, -0.36, 0],
};
const B = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>;
const BUILD: Record<BuildStyle, { h: number; w: number; limb: number }> = { SLIM: { h: 0.97, w: 0.88, limb: 0.86 }, NORMAL: { h: 1, w: 1, limb: 1 }, HEAVY: { h: 1.05, w: 1.16, limb: 1.16 }, GIANT: { h: 1.2, w: 1.26, limb: 1.3 } };
const mix = (a: number, b: number, k: number): number => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

function bodyParts(k: MeshKit, c: CharacterDef): { pal: WeaponPalette; glow: number; glow2: number } {
  const f = FACTIONS[c.faction];
  const L = c.look;
  const { w, limb } = BUILD[L.build];
  const armorC = L.armor ?? f.armor;
  const clothC = L.cloth ?? f.cloth;
  const armor: Mat = { c: mix(armorC, 0xffffff, 0.2), metal: 0.6, rough: 0.42 };
  const armorD: Mat = { c: mix(armorC, 0x000000, 0.35), metal: 0.65, rough: 0.48 };
  const trim: Mat = { c: mix(f.glowAlt, 0xb89a62, 0.55), metal: 0.95, rough: 0.28 };
  const under: Mat = { c: mix(armorC, 0x0b0d13, 0.72), metal: 0.1, rough: 0.85 };
  const cloth: Mat = { c: clothC, metal: 0, rough: 0.92 };
  const clothD: Mat = { c: mix(clothC, 0x000000, 0.4), metal: 0, rough: 0.95 };
  // 依亮度正規化，避免黃綠／銀白派系過曝成一片白
  const lum = (hex: number): number => { const q = new THREE.Color(hex); return q.r * 0.21 + q.g * 0.72 + q.b * 0.07; };
  const glow: Mat = { c: f.glow, glow: Math.min(2.2, 0.75 / Math.max(0.2, lum(f.glow))), metal: 0, rough: 0.5 };
  const glow2: Mat = { c: f.glowAlt, glow: Math.min(1.9, 0.7 / Math.max(0.2, lum(f.glowAlt))), metal: 0, rough: 0.5 };
  const X = (n: number): number => n * w;

  // 軀幹：倒三角胸甲 + 胸核
  k.add(B.hips, box(X(0.3), 0.17, 0.2, 1.05), under, [0, 0, 0]).add(B.hips, box(X(0.35), 0.07, 0.24), trim, [0, 0.07, 0]).add(B.hips, oct(0.05), glow, [0, 0.07, 0.13]);
  k.add(B.spine, box(X(0.27), 0.22, 0.17, 1.15), under, [0, 0.08, 0]);
  k.add(B.chest, box(X(0.36), 0.32, 0.24, 1.28, 1.12), armor, [0, 0.1, 0]).add(B.chest, box(X(0.2), 0.2, 0.05, 1.3), armorD, [0, 0.12, 0.135], [-0.12, 0, 0]);
  k.add(B.chest, oct(0.062), glow, [0, 0.14, 0.172]).add(B.chest, tor(0.075, 0.013, 4, 8), trim, [0, 0.14, 0.165], [-0.12, 0, 0]);
  for (const s of [1, -1]) k.add(B.chest, box(0.02, 0.17, 0.02), glow, [s * X(0.13), 0.06, 0.132], [-0.1, 0, s * 0.42]);
  k.add(B.chest, cyl(0.075, 0.12, 0.08, 6), armorD, [0, 0.28, 0]);
  // 腿
  k.mirror(B.legR, B.legL, () => box(0.13 * limb, 0.42, 0.15 * limb, 1.2), under, [0, -0.2, 0]).mirror(B.legR, B.legL, () => box(0.15 * limb, 0.24, 0.06, 1.1), armor, [0, -0.17, 0.075 * limb]);
  k.mirror(B.shinR, B.shinL, () => box(0.1 * limb, 0.38, 0.12 * limb, 1.3), armorD, [0, -0.19, 0]).mirror(B.shinR, B.shinL, () => box(0.12 * limb, 0.32, 0.05, 1.15), armor, [0, -0.19, 0.07 * limb]);
  k.mirror(B.shinR, B.shinL, () => oct(0.066 * limb), trim, [0, 0, 0.07 * limb]).mirror(B.shinR, B.shinL, () => box(0.014, 0.2, 0.012), glow, [0, -0.2, 0.1 * limb]);
  k.mirror(B.footR, B.footL, () => box(0.12 * limb, 0.09, 0.25 * limb, 0.85, 0.75), armorD, [0, -0.005, 0.05]);
  // 手臂
  k.mirror(B.armR, B.armL, () => box(0.105 * limb, 0.27, 0.115 * limb, 1.2), under, [0, -0.13, 0]);
  k.mirror(B.foreR, B.foreL, () => box(0.105 * limb, 0.25, 0.115 * limb, 1.25), armor, [0, -0.13, 0]).mirror(B.foreR, B.foreL, () => box(0.115 * limb, 0.035, 0.125 * limb), glow, [0, -0.2, 0]).mirror(B.foreR, B.foreL, () => oct(0.055 * limb), trim, [0, 0, -0.03]);
  k.mirror(B.handR, B.handL, () => box(0.085 * limb, 0.1, 0.095 * limb), under, [0, -0.02, 0]);

  // 肩甲
  if (L.shoulder >= 1) k.mirror(B.armR, B.armL, () => sph(0.115 * w, 7, 4), armor, [0, 0.03, 0], [0, 0, 0.2], [1.15, 0.8, 1.15]);
  if (L.shoulder >= 2) k.mirror(B.armR, B.armL, () => plate([[-0.14, -0.09], [0.1, -0.12], [0.13, 0.05], [-0.06, 0.13], [-0.2, 0.08]], 0.24 * w), armor, [-0.02, 0.05, 0]).mirror(B.armR, B.armL, () => box(0.02, 0.03, 0.25 * w), glow, [-0.15, 0.1, 0]);
  if (L.shoulder >= 3) k.mirror(B.armR, B.armL, () => cone(0.05, 0.24, 5), trim, [-0.13, 0.17, 0], [0, 0, 0.75]).mirror(B.armR, B.armL, () => cone(0.035, 0.16, 5), trim, [-0.17, 0.09, 0.08], [0, 0, 1.1]);
  // 下襬
  if (L.robe) {
    for (const [z, m] of [[0.12, cloth], [-0.12, clothD]] as const) k.add(B.hips, box(X(0.42), 0.62, 0.03, 0.72), m, [0, -0.3, z], [z > 0 ? -0.12 : 0.12, 0, 0]);
    k.mirror(B.hips, B.hips, () => box(0.03, 0.6, 0.24, 1, 0.8), clothD, [-X(0.2), -0.3, 0], [0, 0, -0.14]).add(B.hips, box(X(0.05), 0.6, 0.012), glow2, [0, -0.3, 0.155], [-0.12, 0, 0]);
    k.mirror(B.foreR, B.foreL, () => box(0.2, 0.26, 0.17, 0.55), cloth, [0, -0.14, -0.02]);
  } else {
    k.mirror(B.hips, B.hips, () => plate([[-0.09, 0.05], [0.09, 0.05], [0.07, -0.2], [0, -0.28], [-0.07, -0.2]], 0.03), armor, [-X(0.15), -0.03, 0.09], [-0.12, -0.35, 0]).add(B.hips, plate([[-0.07, 0.04], [0.07, 0.04], [0.055, -0.3], [0, -0.38], [-0.055, -0.3]], 0.02), cloth, [0, -0.02, 0.13], [-0.06, 0, 0]);
  }
  // 披風（三段骨骼）
  if (L.cape) {
    const seg = (a: number, b: number): [number, number][] => [[-a, 0.02], [a, 0.02], [b, -0.38], [-b, -0.38]];
    k.add(B.cape1, plate(seg(X(0.2), X(0.27)), 0.02), cloth).add(B.cape2, plate(seg(X(0.27), X(0.33)), 0.02), cloth);
    k.add(B.cape3, plate([[-X(0.33), 0.02], [X(0.33), 0.02], [X(0.36), -0.28], [X(0.2), -0.2], [X(0.1), -0.36], [-X(0.06), -0.22], [-X(0.2), -0.38], [-X(0.36), -0.24]], 0.02), clothD);
    k.add(B.cape2, plate([[-0.05, -0.05], [0, 0.04], [0.05, -0.05], [0, -0.3]], 0.03), glow);
    k.mirror(B.chest, B.chest, () => sph(0.045, 6, 4), trim, [-X(0.17), 0.23, 0.07]);
  }

  // 頭
  const skin: Mat = { c: 0x1a1c24, metal: 0.2, rough: 0.6 };
  const h = B.head;
  const eyes = (y = 0.15, z = 0.118): void => { for (const s of [1, -1]) k.add(h, box(0.055, 0.017, 0.02), glow, [s * 0.043, y, z], [0, 0, s * 0.22]); };
  k.add(h, box(0.18, 0.24, 0.2, 0.92), skin, [0, 0.14, 0]);
  switch (L.head) {
    case 'KNIGHT': k.add(h, box(0.225, 0.27, 0.25, 0.82), armor, [0, 0.16, -0.012]).add(h, box(0.16, 0.035, 0.02), glow, [0, 0.165, 0.118]).add(h, box(0.03, 0.2, 0.03), trim, [0, 0.13, 0.125]).add(h, plate([[0, 0], [0.2, 0.05], [0.12, 0.2], [-0.1, 0.22], [-0.24, 0.05], [-0.26, -0.15]], 0.03), cloth, [0, 0.27, -0.02], [0, H90, 0]); break;
    case 'HORNED': k.add(h, box(0.24, 0.26, 0.26, 0.85), armorD, [0, 0.16, -0.01]); eyes(0.15, 0.13); for (const s of [1, -1]) k.add(h, cone(0.045, 0.2, 5), trim, [s * 0.16, 0.27, 0], [0, 0, -s * 1.0]).add(h, cone(0.034, 0.18, 5), trim, [s * 0.24, 0.39, 0.01], [0, 0, -s * 0.15]); k.add(h, box(0.18, 0.08, 0.08), armor, [0, 0.05, 0.1]); break;
    case 'CREST': k.add(h, box(0.22, 0.2, 0.24, 0.85), armor, [0, 0.2, -0.01]); eyes(0.13); k.add(h, cone(0.022, 0.2, 5), trim, [0, 0.4, 0]).add(h, plate([[-0.02, 0], [0.02, 0], [0.07, 0.2], [0.02, 0.34], [-0.06, 0.16]], 0.03), glow, [0, 0.42, -0.02], [-0.45, 0, 0]); k.mirror(h, h, () => box(0.03, 0.18, 0.16), armor, [-0.115, 0.08, -0.02], [0, 0, -0.2]).add(h, box(0.24, 0.03, 0.27), trim, [0, 0.21, 0]); break;
    case 'HOOD': k.add(h, cone(0.2, 0.42, 7), cloth, [0, 0.26, -0.045], [-0.28, 0, 0]).add(h, tor(0.135, 0.032, 5, 10), clothD, [0, 0.16, 0.055], [-0.1, 0, 0], [0.95, 1.2, 1]); eyes(); break;
    case 'STRAW': k.add(h, cone(0.36, 0.2, 12), { c: 0x9c7f4a, metal: 0, rough: 1 }, [0, 0.31, 0]).add(h, tor(0.35, 0.014, 4, 14), glow, [0, 0.215, 0], [Math.PI / 2, 0, 0]); eyes(0.12); k.add(h, box(0.17, 0.07, 0.03), clothD, [0, 0.055, 0.1]); break;
    case 'TAOIST': k.add(h, box(0.2, 0.12, 0.2, 0.8), clothD, [0, 0.29, 0]).add(h, box(0.24, 0.025, 0.26), trim, [0, 0.36, 0], [0.1, 0, 0]).add(h, box(0.34, 0.03, 0.03), trim, [0, 0.31, -0.04]).add(h, box(0.05, 0.05, 0.02), glow, [0, 0.29, 0.1]); eyes(); k.mirror(h, h, () => box(0.03, 0.3, 0.015), glow2, [-0.09, 0.16, -0.11], [0.2, 0, 0]); break;
    case 'CROWN': k.add(h, box(0.21, 0.24, 0.23, 0.9), armor, [0, 0.16, -0.01]); eyes(0.14, 0.12); for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.6; k.add(h, cone(0.028, 0.2 - Math.abs(i - 3) * 0.03, 4), i % 2 ? glow2 : trim, [Math.sin(a) * 0.15, 0.36 - Math.abs(i - 3) * 0.012, Math.cos(a) * 0.05 - 0.04], [0, 0, -a * 0.4]); } break;
    case 'WOLF': k.add(h, box(0.23, 0.2, 0.26, 0.85), armorD, [0, 0.2, -0.02]).add(h, box(0.13, 0.09, 0.17, 0.8), armor, [0, 0.21, 0.16], [0.15, 0, 0]); for (const s of [1, -1]) k.add(h, cone(0.05, 0.15, 4), armorD, [s * 0.085, 0.36, -0.03], [-0.15, 0, -s * 0.15]).add(h, cone(0.012, 0.06, 4), trim, [s * 0.04, 0.15, 0.22], [Math.PI, 0, 0]); eyes(0.25, 0.125); k.add(h, box(0.2, 0.3, 0.08, 0.7), cloth, [0, 0.12, -0.15], [0.25, 0, 0]); break;
    case 'FEATHER': k.add(h, box(0.21, 0.15, 0.23, 0.85), clothD, [0, 0.24, -0.01]).add(h, box(0.22, 0.03, 0.24), trim, [0, 0.19, 0]); eyes(0.13); for (let i = 0; i < 4; i++) k.add(h, plate([[-0.02, 0], [0.02, 0], [0.04, 0.18], [0, 0.38], [-0.035, 0.16]], 0.012), i % 2 ? glow : cloth, [0.02 + i * 0.022, 0.29, -0.06], [-0.55 - i * 0.12, 0, -0.35 - i * 0.16]); break;
    case 'MASK': k.add(h, box(0.2, 0.23, 0.05, 0.9), { c: 0xd9d6cf, metal: 0.1, rough: 0.5 }, [0, 0.14, 0.095]); eyes(0.16, 0.13); k.add(h, box(0.07, 0.015, 0.02), glow, [0, 0.07, 0.125]).add(h, box(0.21, 0.24, 0.17, 0.85), clothD, [0, 0.17, -0.03]).add(h, box(0.05, 0.42, 0.02), cloth, [0.03, 0.06, -0.14], [0.35, 0, 0.1]).add(h, box(0.05, 0.36, 0.02), cloth, [-0.04, 0.09, -0.14], [0.5, 0, -0.15]); break;
    case 'FLAT': k.add(h, box(0.24, 0.2, 0.26, 0.92), armor, [0, 0.21, -0.01]).add(h, box(0.34, 0.03, 0.36), trim, [0, 0.17, 0.0]).add(h, box(0.16, 0.12, 0.05), armorD, [0, 0.06, 0.1]); eyes(0.135); k.add(h, box(0.05, 0.12, 0.26), glow, [0, 0.31, -0.01], [0, 0, 0], [0.5, 0.5, 1]); break;
    case 'TOPKNOT': k.add(h, box(0.2, 0.1, 0.21, 0.8), { c: 0x14151b, metal: 0.1, rough: 0.7 }, [0, 0.27, -0.01]).add(h, sph(0.055, 6, 5), { c: 0x14151b, metal: 0.1, rough: 0.7 }, [0, 0.37, -0.05]).add(h, tor(0.045, 0.012, 4, 8), glow, [0, 0.33, -0.04], [Math.PI / 2, 0, 0]).add(h, box(0.205, 0.035, 0.225), cloth, [0, 0.21, 0]).add(h, box(0.04, 0.32, 0.015), cloth, [0.03, 0.08, -0.15], [0.4, 0, 0.12]); eyes(0.14, 0.105); break;
    case 'BUCKET': k.add(h, cyl(0.13, 0.15, 0.32, 8), armor, [0, 0.16, 0]).add(h, box(0.2, 0.028, 0.04), glow, [0, 0.19, 0.13]).add(h, box(0.03, 0.28, 0.03), trim, [0, 0.15, 0.142]).add(h, cyl(0.135, 0.135, 0.03, 8), trim, [0, 0.32, 0]).add(h, box(0.02, 0.1, 0.02), armorD, [0.05, 0.08, 0.135]).add(h, box(0.02, 0.1, 0.02), armorD, [-0.05, 0.08, 0.135]); break;
    case 'HALO': k.add(h, box(0.22, 0.2, 0.22, 0.8), clothD, [0, 0.23, -0.02]).add(h, tor(0.24, 0.016, 5, 22), glow, [0, 0.3, -0.14]).add(h, tor(0.19, 0.008, 4, 20), glow2, [0, 0.3, -0.14]); eyes(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add(h, oct(0.026), glow2, [Math.cos(a) * 0.29, 0.3 + Math.sin(a) * 0.29, -0.14]); } k.add(h, box(0.24, 0.26, 0.04, 0.8), cloth, [0, 0.1, -0.12], [0.2, 0, 0]); break;
  }
  // 背飾
  const c0 = B.chest;
  switch (L.back) {
    case 'WINGS': for (const s of [1, -1]) for (let i = 0; i < 5; i++) k.add(c0, plate([[-0.03, 0], [0.03, 0], [0.055, 0.3], [0, 0.62 - i * 0.06], [-0.045, 0.28]], 0.014), i % 2 ? glow : cloth, [s * 0.09, 0.16 - i * 0.03, -0.17], [-0.35, 0, -s * (0.55 + i * 0.32)]); break;
    case 'BANNERS': for (const s of [1, -1]) k.add(c0, cyl(0.013, 0.013, 1.05, 5), trim, [s * 0.17, 0.5, -0.2], [-0.12, 0, -s * 0.18]).add(c0, plate([[0, 0], [0.24, 0.03], [0.2, 0.25], [0.25, 0.5], [0, 0.5]], 0.012), cloth, [s * 0.215, 0.44, -0.24], [-0.12, s > 0 ? 0 : Math.PI, -0.18]).add(c0, box(0.03, 0.3, 0.02), glow, [s * 0.3, 0.7, -0.27], [-0.12, 0, -s * 0.18]); break;
    case 'SPEARS': for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32; k.add(c0, cyl(0.011, 0.011, 1.3, 5), armorD, [Math.sin(a) * 0.5, 0.2 + Math.cos(a) * 0.4, -0.22], [0, 0, -a]).add(c0, cone(0.036, 0.18, 4), glow, [Math.sin(a) * 1.18, 0.2 + Math.cos(a) * 1.08, -0.22], [0, 0, -a]); } break;
    case 'BELL': k.add(c0, cyl(0.12, 0.24, 0.42, 10), { ...trim, rough: 0.4 }, [0, 0.14, -0.33]).add(c0, tor(0.235, 0.025, 4, 12), glow, [0, -0.06, -0.33], [Math.PI / 2, 0, 0]).add(c0, tor(0.07, 0.018, 4, 8), trim, [0, 0.4, -0.33]); break;
    case 'DISC': k.add(c0, tor(0.36, 0.022, 5, 24), trim, [0, 0.22, -0.24]).add(c0, tor(0.29, 0.013, 4, 24), glow, [0, 0.22, -0.24]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add(c0, box(0.1, 0.022, 0.02), i % 2 ? glow : glow2, [Math.cos(a) * 0.43, 0.22 + Math.sin(a) * 0.43, -0.24], [0, 0, a]); } break;
    case 'QUIVER': k.add(c0, cyl(0.065, 0.055, 0.42, 6), clothD, [0.1, 0.12, -0.2], [0, 0, -0.45]); for (let i = 0; i < 4; i++) k.add(c0, box(0.03, 0.12, 0.012), i % 2 ? glow : trim, [0.2 + i * 0.025, 0.36 - i * 0.012, -0.21 + (i % 2) * 0.03], [0, 0, -0.45]); break;
    case 'ROCKS': for (let i = 0; i < 5; i++) k.add(c0, ico(0.13 - i * 0.012, 0), { c: mix(armorC, 0x6b655c, 0.6), metal: 0.05, rough: 1 }, [(i - 2) * 0.12, 0.2 + (i % 2) * 0.13, -0.24], [i, i * 2, 0]); k.add(c0, box(0.42, 0.025, 0.05), glow, [0, 0.15, -0.33], [0, 0, 0.12]); break;
    case 'SCROLLS': for (const s of [1, -1]) k.add(c0, cyl(0.045, 0.045, 0.5, 7), { c: 0xddd6c2, metal: 0, rough: 1 }, [s * 0.05, 0.1, -0.21], [0, 0, s * 0.75]).add(c0, cyl(0.05, 0.05, 0.03, 7), glow, [s * -0.11, 0.28, -0.21], [0, 0, s * 0.75]); break;
    default: break;
  }
  return { pal: { steel: { c: mix(0xd6dbe4, armorC, 0.1), metal: 0.75, rough: 0.42 }, dark: armorD, trim, glow, glow2, wood: { c: 0x4a3324, metal: 0.05, rough: 0.8 }, cloth }, glow: f.glow, glow2: f.glowAlt };
}
const H90 = -Math.PI / 2;

interface Shared { geo: THREE.BufferGeometry; tip: number; left: number }
const geoCache = new Map<string, Shared>();

export class ProceduralActor implements ActorModel {
  readonly root = new THREE.Group();
  readonly source = 'procedural' as const;
  readonly anchors: Record<AnchorName, THREE.Object3D>;
  readonly triangles: number;
  private readonly bones: THREE.Bone[] = [];
  private readonly body: THREE.SkinnedMesh;
  private readonly mat;
  private readonly ink;
  private readonly aura: THREE.Mesh<THREE.PlaneGeometry, FxMaterial>;
  private readonly inner = new THREE.Group();
  private clip: Clip;
  private clipName: ClipName = 'Idle';
  private loopName: ClipName = 'Idle';
  private t = Math.random() * 2;
  private speed = 1;
  private onHit: (() => void) | undefined;
  private readonly pose = new Float32Array(POSE_SIZE);
  private readonly from = new Float32Array(POSE_SIZE);
  private readonly target = new Float32Array(POSE_SIZE);
  private blend = 1;
  private time = 0;
  private flashT = 0;
  private flashDur = 1;
  private readonly def: CharacterDef;

  constructor(charId: string) {
    this.def = getCharacter(charId);
    const c = this.def;
    const { h, w } = BUILD[c.look.build];
    for (const b of BONES) {
      const bone = new THREE.Bone();
      bone.name = b;
      const o = OFFSET[b];
      bone.position.set(b === 'armR' || b === 'armL' ? o[0] * w : o[0], o[1], o[2]);
      this.bones.push(bone);
      const par = PARENT[b];
      if (par) this.bones[B[par]]!.add(bone);
    }
    const hips = this.bones[0]!;
    hips.updateMatrixWorld(true);
    let shared = geoCache.get(charId);
    if (!shared) {
      const kit = new MeshKit();
      const { pal } = bodyParts(kit, c);
      const r = buildWeapon(kit, c.weaponArchetype, B.handR, B.handL, B.chest, pal);
      shared = { geo: kit.build(this.bones.map((b) => b.matrixWorld.clone())), ...r };
      geoCache.set(charId, shared);
    }
    const f = FACTIONS[c.faction];
    this.mat = actorMaterial(f.glow);
    this.ink = outlineMaterial();
    this.body = new THREE.SkinnedMesh(shared.geo, this.mat.material);
    const outline = new THREE.SkinnedMesh(shared.geo, this.ink.material);
    this.inner.add(hips, this.body, outline);
    const skel = new THREE.Skeleton(this.bones);
    this.body.bind(skel, new THREE.Matrix4());
    outline.bind(skel, new THREE.Matrix4());
    this.body.frustumCulled = outline.frustumCulled = false;
    this.body.castShadow = true;
    this.inner.scale.setScalar(h);
    this.triangles = shared.geo.attributes.position!.count / 3;
    // 派系地面光環
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), fxMaterial('circle', f.glow, f.glowAlt, { map: auraTexture() }));
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.position.y = 0.015;
    this.aura.material.uniforms.uK.value = 0.5;
    this.aura.material.uniforms.uA.value = 0.55;
    this.root.add(this.inner, this.aura);

    const mk = (name: AnchorName, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
    this.anchors = {
      Weapon_R: mk('Weapon_R', this.bones[B.handR]!, 0, 0, 0),
      Weapon_L: mk('Weapon_L', this.bones[B.handL]!, 0, 0, 0),
      VFX_Origin: mk('VFX_Origin', this.bones[B.handR]!, 0, 0, shared.tip * 0.8),
      Hit_Center: mk('Hit_Center', this.root, 0, 1.12 * h, 0),
      Camera_Ult_Anchor: mk('Camera_Ult_Anchor', this.root, 1.25, 0.55, 2.5 * h),
    };
    this.clip = getClip(c.look.motion, 'Idle');
    samplePose(this.clip, 0, this.pose);
    this.apply();
  }

  play(clip: ClipName, opts: { speed?: number; onHit?: () => void } = {}): number {
    // 未觸發的命中回呼不能遺失，否則傷害與特效會脫節
    if (this.onHit) { const fn = this.onHit; this.onHit = undefined; fn(); }
    this.clip = getClip(this.def.look.motion, clip);
    this.clipName = clip;
    if (this.clip.loop) this.loopName = clip;
    this.t = 0;
    this.speed = opts.speed ?? 1;
    this.onHit = opts.onHit;
    this.from.set(this.pose);
    this.blend = 0;
    return this.clip.dur / this.speed;
  }
  update(dt: number): void {
    this.time += dt;
    this.t += dt * this.speed;
    let k = this.t / this.clip.dur;
    if (this.onHit && k >= this.clip.hit) { const fn = this.onHit; this.onHit = undefined; fn(); }
    if (k >= 1) {
      if (this.clip.loop) { this.t %= this.clip.dur; k = this.t / this.clip.dur; }
      else if (this.clipName === 'KO') k = 1;
      else { this.play(this.loopName); k = 0; }
    }
    samplePose(this.clip, k, this.target);
    this.blend = Math.min(1, this.blend + dt * 9);
    const e = this.blend;
    for (let i = 0; i < POSE_SIZE; i++) this.pose[i] = this.from[i]! + (this.target[i]! - this.from[i]!) * e;
    this.apply();
    const u = this.mat.uniforms;
    u.uTime.value = this.time;
    if (this.flashT > 0) { this.flashT = Math.max(0, this.flashT - dt); u.uFlashK.value = this.flashT / this.flashDur; }
    this.aura.material.uniforms.uT.value = this.time;
    this.aura.rotation.z = this.time * 0.35;
  }
  private apply(): void {
    const p = this.pose;
    for (let i = 0; i < BONES.length; i++) this.bones[i]!.rotation.set(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
    const o = BONES.length * 3;
    this.bones[0]!.position.set(p[o]!, OFFSET.hips[1] + p[o + 1]!, p[o + 2]!);
    if (this.def.look.cape) {
      const run = this.clipName === 'Run' ? 0.75 : this.clip.loop ? 0 : 0.35;
      const lean = p[B.chest * 3]! + p[B.hips * 3]!;
      const s = this.time * (this.clipName === 'Run' ? 9 : 2.2);
      this.bones[B.cape1]!.rotation.set(Math.max(-0.25, 0.14 + run * 0.7 - lean * 0.7) + Math.sin(s) * 0.04, 0, Math.sin(s * 0.7) * 0.03);
      this.bones[B.cape2]!.rotation.set(0.05 + run * 0.35 + Math.sin(s - 0.9) * 0.08, 0, 0);
      this.bones[B.cape3]!.rotation.set(0.06 + run * 0.3 + Math.sin(s - 1.8) * 0.13, 0, 0);
    }
  }
  setGlow(k: number): void { this.mat.uniforms.uGlow.value = k; }
  setTint(hex: number | null): void {
    this.mat.uniforms.uTintK.value = hex === null ? 0 : 1;
    const f = FACTIONS[this.def.faction];
    if (hex !== null) this.mat.uniforms.uTint.value.setHex(hex);
    this.mat.uniforms.uRim.value.setHex(hex ?? f.glow);
    this.aura.material.uniforms.uC.value.setHex(hex ?? f.glow);
  }
  flash(hex: number, seconds: number): void { this.mat.uniforms.uFlash.value.setHex(hex); this.flashDur = seconds; this.flashT = seconds; }
  setDissolve(k: number): void {
    this.mat.uniforms.uDis.value = k;
    this.ink.uniforms.uDis.value = k;
    this.aura.visible = k < 0.5;
    this.inner.visible = k < 0.995;
  }
  snapshotGhost(hex: number): THREE.Object3D {
    this.root.updateMatrixWorld(true);
    const bones = this.bones.map((b) => { const n = new THREE.Bone(); n.matrixAutoUpdate = false; n.matrixWorldAutoUpdate = false; n.matrixWorld.copy(b.matrixWorld); return n; });
    const m = new THREE.SkinnedMesh(this.body.geometry, ghostSkinMaterial(hex));
    m.matrixAutoUpdate = false;
    m.matrix.copy(this.body.matrixWorld);
    m.bind(new THREE.Skeleton(bones, this.body.skeleton.boneInverses), new THREE.Matrix4());
    m.frustumCulled = false;
    return m;
  }
  anchorPos(name: AnchorName, out: THREE.Vector3): THREE.Vector3 { return this.anchors[name].getWorldPosition(out); }
  dispose(): void {
    this.mat.material.dispose();
    this.ink.material.dispose();
    this.aura.geometry.dispose();
    this.aura.material.dispose();
    this.body.skeleton.dispose();
    this.root.removeFromParent();
  }
}

let auraTex: THREE.CanvasTexture | null = null;
export function auraTexture(): THREE.CanvasTexture {
  if (auraTex) return auraTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.translate(128, 128); g.strokeStyle = '#fff'; g.lineCap = 'butt';
  for (const [r, w, d] of [[118, 3, []], [104, 9, [26, 14]], [84, 2, [4, 7]], [62, 3, [48, 17]]] as [number, number, number[]][]) { g.lineWidth = w; g.setLineDash(d); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  auraTex = new THREE.CanvasTexture(c);
  return auraTex;
}
