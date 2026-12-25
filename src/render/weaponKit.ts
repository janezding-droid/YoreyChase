/** 30 種武器原型。手部座標：武器沿 +Z 向前；手肘彎曲時即為豎起。 */
import type { WeaponArchetype } from '../data/roster/types';
import { box, cone, cyl, ico, MeshKit, oct, plate, sph, tor, type Mat } from './meshKit';

export interface WeaponPalette { steel: Mat; dark: Mat; trim: Mat; glow: Mat; glow2: Mat; wood: Mat; cloth: Mat }
const H = Math.PI / 2;

/** 回傳武器尖端距離（VFX_Origin 用） */
export function buildWeapon(k: MeshKit, w: WeaponArchetype, R: number, L: number, chest: number, p: WeaponPalette): { tip: number; left: number } {
  const pole = (len: number, back: number, mat = p.wood, r = 0.022): void => { k.add(R, cyl(r, r, len, 6), mat, [0, 0, len / 2 - back], [H, 0, 0]); };
  const blade = (b: number, len: number, wide: number, z0: number, mat = p.steel, edge = p.glow): void => {
    k.add(b, plate([[-wide, 0], [wide, 0], [wide * 0.86, len * 0.82], [0, len], [-wide * 0.86, len * 0.82]], 0.022), mat, [0, 0, z0], [H, 0, 0]);
    k.add(b, plate([[-wide * 0.28, 0], [wide * 0.28, 0], [wide * 0.2, len * 0.86], [0, len * 0.93], [-wide * 0.2, len * 0.86]], 0.034), edge, [0, 0, z0], [H, 0, 0]);
  };
  switch (w) {
    case 'KNIGHT_SWORD':
      k.add(R, cyl(0.022, 0.022, 0.26), p.dark, [0, 0, -0.02], [H, 0, 0]).add(R, oct(0.045), p.glow, [0, 0, -0.17]).add(R, box(0.34, 0.05, 0.06, 0.8), p.trim, [0, 0, 0.12]).add(R, oct(0.05), p.glow, [0, 0, 0.12]);
      blade(R, 1.15, 0.062, 0.14);
      k.add(L, plate([[-0.2, 0.2], [0.2, 0.2], [0.17, -0.1], [0, -0.3], [-0.17, -0.1]], 0.05), p.dark, [0.07, -0.02, 0.02], [0, H, 0]).add(L, plate([[-0.03, 0.17], [0.03, 0.17], [0.03, -0.2], [-0.03, -0.2]], 0.07), p.glow, [0.08, -0.02, 0.02], [0, H, 0]);
      return { tip: 1.25, left: 0.1 };
    case 'FORGE_HAMMER':
      pole(1.35, 0.35, p.dark, 0.03);
      k.add(R, box(0.3, 0.52, 0.32, 0.9), p.dark, [0, 0, 1.0]).add(R, box(0.34, 0.1, 0.36), p.trim, [0, 0.24, 1.0]).add(R, box(0.34, 0.1, 0.36), p.trim, [0, -0.24, 1.0]);
      for (const y of [-0.1, 0, 0.1]) k.add(R, box(0.315, 0.03, 0.335), p.glow, [0, y, 1.0]);
      k.add(R, cyl(0.13, 0.13, 0.04, 6), p.glow, [0, 0.3, 1.0]).add(R, cyl(0.13, 0.13, 0.04, 6), p.glow, [0, -0.3, 1.0]);
      return { tip: 1.1, left: 0 };
    case 'BEACON_HALBERD':
      pole(1.95, 0.8, p.dark);
      blade(R, 0.42, 0.045, 1.15);
      k.add(R, plate([[0, -0.16], [0.26, -0.24], [0.34, 0], [0.26, 0.24], [0, 0.16]], 0.025), p.steel, [0.02, 0, 1.0], [H, 0, 0]).add(R, plate([[0.24, -0.22], [0.36, 0], [0.24, 0.22], [0.29, 0]], 0.04), p.glow, [0.02, 0, 1.0], [H, 0, 0]);
      k.add(R, cyl(0.075, 0.05, 0.14, 6), p.trim, [-0.1, 0, 0.98], [H, 0, 0]).add(R, cone(0.075, 0.26, 5), p.glow, [-0.1, 0, 1.18], [H, 0, 0]).add(R, cone(0.045, 0.17, 5), p.glow2, [-0.1, 0, 1.2], [H, 0, 0]);
      return { tip: 1.55, left: 0 };
    case 'WAR_LANCE':
      pole(0.9, 0.65, p.dark, 0.032);
      k.add(R, cone(0.17, 0.2, 8), p.trim, [0, 0, 0.24], [-H, 0, 0]).add(R, cone(0.095, 1.45, 8), p.steel, [0, 0, 0.98], [H, 0, 0]);
      for (let i = 0; i < 3; i++) k.add(R, tor(0.085 - i * 0.02, 0.012, 4, 10), p.glow, [0, 0, 0.45 + i * 0.32]);
      return { tip: 1.7, left: 0 };
    case 'CHAIN_METEOR':
      pole(0.55, 0.25, p.dark, 0.028);
      for (let i = 0; i < 6; i++) k.add(R, tor(0.042, 0.012, 4, 8), p.steel, [0, -0.02 * i * i * 0.35, 0.34 + i * 0.075], [i % 2 ? H : 0, 0, 0]);
      k.add(R, ico(0.2, 1), p.dark, [0, -0.28, 0.86]);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1 - (i / 8) * 2, r = Math.sqrt(1 - y * y); k.add(R, cone(0.042, 0.13, 4), p.glow, [Math.cos(a) * r * 0.24, -0.28 + y * 0.24, 0.86 + Math.sin(a) * r * 0.24], [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)]); }
      return { tip: 0.95, left: 0 };
    case 'BOULDER_SPIKES':
      k.add(R, ico(0.27, 0), { ...p.dark, metal: 0.05, rough: 0.95 }, [0, -0.24, 0.05], [0.3, 0.5, 0]).add(R, ico(0.2, 0), p.glow, [0.01, -0.24, 0.06], [0.9, 0.1, 0.4], [1.24, 0.35, 1.24]);
      k.add(L, box(0.17, 0.3, 0.17), p.dark, [0, 0.06, 0]);
      for (let i = 0; i < 6; i++) k.add(L, cone(0.026, 0.3, 4), p.glow, [0.04 * Math.cos(i * 1.05), -0.2, 0.04 * Math.sin(i * 1.05)], [Math.PI, 0, 0]);
      return { tip: 0.35, left: 0.2 };
    case 'CLIFF_SHIELD':
      k.add(L, plate([[-0.34, 0.62], [-0.1, 0.72], [0.3, 0.6], [0.36, 0.1], [0.24, -0.56], [-0.05, -0.7], [-0.32, -0.45], [-0.38, 0.1]], 0.1), p.dark, [0.12, 0, 0.1], [0, H, 0]);
      k.add(L, plate([[-0.05, 0.6], [0.04, 0.6], [0.1, 0.15], [-0.02, -0.1], [0.06, -0.55], [-0.03, -0.55], [-0.1, -0.08], [0.02, 0.15]], 0.125), p.glow, [0.12, 0, 0.1], [0, H, 0]);
      for (const y of [0.4, 0, -0.35]) k.add(L, box(0.05, 0.05, 0.62), p.trim, [0.14, y, 0.1]);
      k.add(R, cyl(0.03, 0.03, 0.6), p.dark, [0, 0, 0.1], [H, 0, 0]).add(R, ico(0.12, 0), p.steel, [0, 0, 0.45]).add(R, tor(0.1, 0.02, 4, 6), p.glow, [0, 0, 0.45]);
      return { tip: 0.5, left: 0.25 };
    case 'MOUNTAIN_AXE':
      pole(1.6, 0.55, p.wood, 0.034);
      for (const s of [1, -1]) k.add(R, plate([[0.03, -0.12], [0.34, -0.36], [0.46, 0], [0.34, 0.36], [0.03, 0.12]], 0.06), p.dark, [0, 0, 0.88], [H, 0, s > 0 ? 0 : Math.PI]).add(R, plate([[0.33, -0.35], [0.49, 0], [0.33, 0.35], [0.38, 0]], 0.07), p.glow, [0, 0, 0.88], [H, 0, s > 0 ? 0 : Math.PI]);
      k.add(R, ico(0.12, 0), p.steel, [0, 0, 0.88]).add(R, cone(0.06, 0.22, 4), p.steel, [0, 0, 1.12], [H, 0, 0]);
      return { tip: 1.15, left: 0 };
    case 'BELL_MALLET':
      pole(1.55, 0.7, p.wood, 0.026);
      k.add(R, cyl(0.11, 0.11, 0.46, 8), p.wood, [0, 0, 0.85], [0, 0, H]).add(R, tor(0.115, 0.018, 4, 10), p.glow, [0.16, 0, 0.85], [0, H, 0]).add(R, tor(0.115, 0.018, 4, 10), p.glow, [-0.16, 0, 0.85], [0, H, 0]);
      for (let i = 0; i < 5; i++) k.add(L, sph(0.032, 6, 4), p.glow, [0.05 * Math.sin(i * 1.25), -0.06, 0.05 * Math.cos(i * 1.25)]);
      return { tip: 0.95, left: 0.1 };
    case 'BAGUA_TALISMAN':
      k.add(L, cyl(0.2, 0.2, 0.035, 8), p.dark, [0, -0.12, 0.04]).add(L, tor(0.2, 0.018, 4, 8), p.glow, [0, -0.12, 0.04], [H, 0, Math.PI / 8]).add(L, sph(0.07, 8, 5), p.glow2, [0, -0.13, 0.04], [0, 0, 0], [1, 0.5, 1]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; for (let j = 0; j < 3; j++) k.add(L, box(0.055, 0.02, 0.01), p.glow, [Math.cos(a) * (0.115 + j * 0.025), -0.145, 0.04 + Math.sin(a) * (0.115 + j * 0.025)], [0, -a + H, 0]); }
      for (let i = 0; i < 4; i++) k.add(R, box(0.09, 0.006, 0.24), i % 2 ? p.glow2 : { c: 0xe8d27a, glow: 0.35, metal: 0, rough: 0.9 }, [(i - 1.5) * 0.07, 0, 0.2], [0, (i - 1.5) * -0.28, 0]);
      return { tip: 0.4, left: 0.2 };
    case 'MARSH_HALBERD':
      pole(2.0, 0.85, p.dark);
      k.add(R, plate([[-0.03, 0], [0.03, 0], [0.09, 0.3], [0.02, 0.62], [-0.04, 0.3]], 0.022), p.steel, [0, 0, 1.12], [H, 0, 0]);
      for (const s of [1, -1]) k.add(R, plate([[0, 0], [0.2, 0.02], [0.27, 0.22], [0.22, 0.4], [0.19, 0.2], [0, 0.1]], 0.024), s > 0 ? p.glow : p.steel, [0, 0, 0.98], [H, 0, s > 0 ? 0 : Math.PI]);
      k.add(R, tor(0.055, 0.016, 4, 8), p.glow, [0, 0, 1.08]);
      return { tip: 1.7, left: 0 };
    case 'INK_SCROLL':
      k.add(R, cyl(0.012, 0.012, 0.5, 5), p.wood, [0, 0, 0.12], [H, 0, 0]).add(R, cone(0.035, 0.14, 6), { ...p.dark, c: 0x07090f }, [0, 0, 0.44], [H, 0, 0]).add(R, tor(0.03, 0.01, 4, 8), p.glow, [0, 0, 0.35]);
      k.add(L, cyl(0.045, 0.045, 0.42, 8), p.trim, [0, -0.08, 0.02], [0, 0, H]).add(L, box(0.36, 0.62, 0.012), { c: 0xddd6c2, glow: 0.12, metal: 0, rough: 1 }, [0, -0.38, 0.05], [0.1, 0, 0]);
      for (let i = 0; i < 4; i++) k.add(L, box(0.03, 0.12 + (i % 2) * 0.05, 0.02), p.glow, [-0.11 + i * 0.075, -0.34 - (i % 2) * 0.08, 0.055], [0.1, 0, 0]);
      return { tip: 0.5, left: 0.3 };
    case 'FEATHER_KNIVES':
      for (const b of [R, L]) for (let i = 0; i < 4; i++) k.add(b, plate([[-0.02, 0], [0.02, 0], [0.05, 0.2], [0, 0.42], [-0.035, 0.2]], 0.012), i % 2 ? p.glow : p.steel, [(i - 1.5) * 0.045, 0, 0.08], [H, 0, (i - 1.5) * 0.24]);
      return { tip: 0.5, left: 0.5 };
    case 'FOREST_JAVELIN':
      pole(1.9, 0.75, p.wood);
      blade(R, 0.46, 0.05, 1.12);
      for (let i = 0; i < 3; i++) k.add(R, plate([[0, 0], [0.09, 0.05], [0.12, 0.16], [0.03, 0.1]], 0.012), p.glow, [0, 0, 0.8 + i * 0.12], [H, 0, i * 2.1]);
      return { tip: 1.55, left: 0 };
    case 'WOLF_LANCE':
      pole(1.8, 0.8, p.dark, 0.026);
      k.add(R, box(0.15, 0.13, 0.2, 0.8), p.steel, [0, 0, 1.02]).add(R, cone(0.04, 0.12, 4), p.steel, [0.06, 0.09, 0.96]).add(R, cone(0.04, 0.12, 4), p.steel, [-0.06, 0.09, 0.96]).add(R, oct(0.025), p.glow, [0.06, 0.04, 1.12]).add(R, oct(0.025), p.glow, [-0.06, 0.04, 1.12]);
      blade(R, 0.55, 0.055, 1.1);
      return { tip: 1.65, left: 0 };
    case 'SILK_BLADES':
      for (const b of [R, L]) {
        k.add(b, cyl(0.018, 0.018, 0.16), p.dark, [0, 0, 0], [H, 0, 0]).add(b, plate([[-0.025, 0], [0.03, 0], [0.085, 0.34], [0.05, 0.66], [0.015, 0.34]], 0.016), p.steel, [0, 0, 0.08], [H, 0, 0]).add(b, plate([[0.02, 0], [0.032, 0], [0.09, 0.34], [0.05, 0.68], [0.07, 0.34]], 0.024), p.glow, [0, 0, 0.08], [H, 0, 0]);
        k.add(b, box(0.05, 0.36, 0.008), p.cloth, [0, -0.17, -0.1], [0.5, 0, 0]);
      }
      return { tip: 0.75, left: 0.75 };
    case 'DUAL_HALO':
      k.add(R, tor(0.26, 0.028, 5, 20), p.glow, [0, -0.02, 0.22], [0, H, 0]).add(R, tor(0.18, 0.014, 4, 16), p.trim, [0, -0.02, 0.22], [0, H, 0]);
      for (let i = 0; i < 6; i++) { const a = i * 1.047; k.add(R, cone(0.03, 0.12, 4), p.steel, [0, -0.02 + Math.sin(a) * 0.32, 0.22 + Math.cos(a) * 0.32], [H - a, 0, 0]); }
      k.add(L, plate([[0, -0.4], [0.1, -0.18], [0.12, 0], [0.1, 0.18], [0, 0.4], [0.06, 0]], 0.02), p.glow2, [0, 0, 0.06], [0, -H, 0]);
      return { tip: 0.5, left: 0.2 };
    case 'SUN_STAFF':
      pole(1.75, 0.8, p.trim, 0.024);
      k.add(R, sph(0.12, 10, 7), p.glow2, [0, 0, 1.15]).add(R, tor(0.22, 0.024, 5, 18), p.trim, [0, 0, 1.15], [H, 0, 0]);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add(R, cone(0.035, i % 2 ? 0.14 : 0.22, 4), p.glow, [Math.cos(a) * 0.3, 0, 1.15 + Math.sin(a) * 0.3], [H, 0, 0].map((v, n) => (n === 1 ? H - a : v)) as [number, number, number]); }
      return { tip: 1.2, left: 0 };
    case 'WISTERIA_STAFF':
      pole(1.7, 0.8, p.wood, 0.024);
      k.add(R, tor(0.17, 0.026, 5, 12, 4.6), p.wood, [0, 0, 1.05], [0, H, 0]);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) k.add(R, oct(0.036 - j * 0.005), j % 2 ? p.glow2 : p.glow, [(i - 1.5) * 0.06, 0.02 * i, 1.1 - j * 0.07 + (i % 2) * 0.05]);
      k.add(R, ico(0.07, 0), p.glow, [0, 0, 1.05]);
      return { tip: 1.15, left: 0 };
    case 'SOUL_CHAIN':
      for (let i = 0; i < 7; i++) { k.add(R, tor(0.05, 0.014, 4, 8), i % 2 ? p.steel : p.glow, [0, -0.03 * i, 0.05 + i * 0.082], [i % 2 ? H : 0, 0, 0]); k.add(L, tor(0.05, 0.014, 4, 8), i % 2 ? p.steel : p.glow, [0, -0.08 * i, 0.02], [i % 2 ? H : 0, H, 0]); }
      k.add(R, plate([[-0.03, 0], [0.03, 0], [0.16, 0.16], [0.09, 0.32], [0.08, 0.17]], 0.03), p.steel, [0, -0.22, 0.62], [H, 0, 0]).add(R, oct(0.05), p.glow2, [0, -0.22, 0.62]).add(L, cyl(0.09, 0.07, 0.17, 6), p.glow, [0, -0.64, 0.02]).add(L, cone(0.12, 0.08, 6), p.dark, [0, -0.52, 0.02]);
      return { tip: 0.95, left: 0.6 };
    case 'FROST_BALLISTA':
      k.add(R, box(0.13, 0.15, 1.0), p.dark, [0, 0.02, 0.32]).add(R, box(0.05, 0.03, 1.1), p.glow, [0, 0.11, 0.36]).add(R, cone(0.055, 0.24, 4), p.glow2, [0, 0.11, 1.02], [H, 0, 0]);
      for (const s of [1, -1]) k.add(R, plate([[0, -0.05], [0.42, -0.2], [0.52, -0.26], [0.44, -0.11], [0, 0.07]], 0.05), p.steel, [0, 0.07, 0.68], [H, 0, s > 0 ? 0 : Math.PI]).add(R, oct(0.05), p.glow, [s * 0.5, 0.07, s > 0 ? 0.44 : 0.92]);
      k.add(L, cyl(0.02, 0.02, 1.2, 6), p.dark, [0, 0, 0.1], [H, 0, 0]).add(L, plate([[-0.05, 0], [0.05, 0], [0.12, 0.16], [0, 0.4], [-0.12, 0.16]], 0.025), p.glow, [0, 0, 0.68], [H, 0, 0]);
      return { tip: 1.15, left: 1.0 };
    case 'SPEAR_ARRAY':
      pole(2.05, 0.85, p.dark, 0.02);
      blade(R, 0.4, 0.055, 1.18);
      k.add(R, box(0.13, 0.04, 0.04), p.trim, [0, 0, 1.16]).add(R, plate([[0, 0], [0.24, 0.05], [0.2, 0.14], [0.26, 0.24], [0, 0.2]], 0.008), p.cloth, [0, 0, 0.88], [H, 0, 0]);
      return { tip: 1.6, left: 0 };
    case 'GIANT_BELL':
      pole(0.75, 0.35, p.dark, 0.034);
      k.add(R, cyl(0.17, 0.32, 0.5, 10), { ...p.steel, rough: 0.35 }, [0, 0, 0.66], [H, 0, 0]).add(R, tor(0.315, 0.035, 5, 14), p.trim, [0, 0, 0.42]).add(R, tor(0.25, 0.018, 4, 14), p.glow, [0, 0, 0.62]).add(R, tor(0.2, 0.018, 4, 14), p.glow, [0, 0, 0.8]).add(R, sph(0.09, 8, 6), p.glow2, [0, 0, 0.4]);
      return { tip: 0.95, left: 0 };
    case 'HUNTER_BOW': case 'WATCH_BOW': {
      const big = w === 'HUNTER_BOW' ? 1.12 : 0.95;
      for (const s of [1, -1]) k.add(L, plate([[0, 0], [0.05, 0], [0.12, 0.28 * big], [0.02, 0.66 * big], [-0.02, 0.64 * big], [0.06, 0.28 * big]], 0.035), p.wood, [0.0, 0, 0.06], [s > 0 ? 0 : Math.PI, -H, 0]).add(L, oct(0.035), p.glow, [0, s * 0.62 * big, 0.06]);
      k.add(L, cyl(0.005, 0.005, 1.26 * big, 4), p.glow, [0, 0, 0.04]).add(L, box(0.05, 0.16, 0.06), p.trim, [0, 0, 0.08]);
      k.add(R, cyl(0.009, 0.009, 0.75, 4), p.wood, [0, 0, 0.3], [H, 0, 0]).add(R, cone(0.03, 0.1, 4), p.glow, [0, 0, 0.72], [H, 0, 0]);
      if (w === 'HUNTER_BOW') for (let i = 0; i < 3; i++) k.add(chest, tor(0.07 + i * 0.045, 0.01, 4, 8), p.glow2, [0.17, -0.16, 0.13], [0, 0.4, 0]);
      else k.add(R, cyl(0.03, 0.02, 0.09, 6), p.trim, [0, 0.03, 0.62], [H, 0, 0]);
      return { tip: 0.75, left: 0.1 };
    }
    case 'JADE_CHISEL':
      k.add(R, cyl(0.024, 0.024, 0.42), p.wood, [0, 0, 0.1], [H, 0, 0]).add(R, box(0.26, 0.12, 0.12), p.glow, [0, 0, 0.32]).add(L, cyl(0.02, 0.026, 0.3, 5), p.steel, [0, 0, 0.1], [H, 0, 0]).add(L, cone(0.05, 0.12, 4), p.glow, [0, 0, 0.3], [H, 0, 0]);
      return { tip: 0.4, left: 0.4 };
    case 'FORT_SABER':
      k.add(R, cyl(0.022, 0.022, 0.2), p.dark, [0, 0, 0], [H, 0, 0]).add(R, tor(0.09, 0.014, 4, 8, Math.PI), p.trim, [0, -0.02, 0.03], [0, H, 0]).add(R, plate([[-0.03, 0], [0.045, 0], [0.09, 0.45], [0.02, 0.95], [-0.01, 0.45]], 0.02), p.steel, [0, 0, 0.1], [H, 0, 0]).add(R, plate([[0.035, 0], [0.05, 0], [0.1, 0.45], [0.02, 0.98], [0.07, 0.45]], 0.03), p.glow, [0, 0, 0.1], [H, 0, 0]);
      k.add(L, cyl(0.2, 0.2, 0.05, 8), p.dark, [0.08, 0, 0], [0, 0, H]).add(L, cyl(0.07, 0.07, 0.08, 8), p.glow, [0.08, 0, 0], [0, 0, H]);
      return { tip: 1.05, left: 0.1 };
    case 'IRON_FISTS':
      for (const b of [R, L]) k.add(b, box(0.2, 0.2, 0.22, 0.9), p.dark, [0, -0.02, 0]).add(b, box(0.21, 0.05, 0.23), p.trim, [0, 0.07, 0]).add(b, box(0.13, 0.03, 0.02), p.glow, [0, -0.13, 0.09]).add(b, oct(0.05), p.glow, [0, -0.02, 0.12]);
      return { tip: 0.15, left: 0.15 };
    case 'WAR_BANNER':
      pole(2.3, 0.8, p.dark, 0.032);
      k.add(R, plate([[0, 0], [0.62, 0.05], [0.5, 0.35], [0.66, 0.7], [0, 0.78]], 0.014), p.cloth, [0, 0, 0.65], [H, 0, 0]).add(R, plate([[0.1, 0.2], [0.36, 0.22], [0.32, 0.56], [0.1, 0.58], [0.18, 0.4]], 0.024), p.glow, [0, 0, 0.65], [H, 0, 0]);
      blade(R, 0.3, 0.05, 1.48);
      return { tip: 1.75, left: 0 };
    case 'TWIN_RIVER_BLADES':
      for (const [b, len] of [[R, 0.95], [L, 0.7]] as const) k.add(b, cyl(0.02, 0.02, 0.22), p.dark, [0, 0, 0], [H, 0, 0]).add(b, cyl(0.06, 0.06, 0.018, 6), p.trim, [0, 0, 0.12], [H, 0, 0]).add(b, plate([[-0.022, 0], [0.026, 0], [0.05, len * 0.6], [0.02, len], [-0.005, len * 0.6]], 0.016), p.steel, [0, 0, 0.12], [H, 0, 0]).add(b, plate([[0.018, 0], [0.03, 0], [0.056, len * 0.6], [0.02, len], [0.04, len * 0.6]], 0.024), p.glow, [0, 0, 0.12], [H, 0, 0]);
      return { tip: 1.0, left: 0.8 };
  }
}
