import type { Object3D, Vector3 } from 'three';

export const CLIPS = ['Idle', 'Attack', 'Cast', 'Ult', 'Hit', 'Block', 'KO', 'Run'] as const;
export type ClipName = (typeof CLIPS)[number];
export const ANCHORS = ['Weapon_R', 'Weapon_L', 'VFX_Origin', 'Hit_Center', 'Camera_Ult_Anchor'] as const;
export type AnchorName = (typeof ANCHORS)[number];

/** 程序化保底模型與 .glb 模型共用的介面：特效與運鏡只認得這個。 */
export interface ActorModel {
  readonly root: Object3D;
  readonly source: 'procedural' | 'glb';
  readonly anchors: Record<AnchorName, Object3D>;
  readonly triangles: number;
  play(clip: ClipName, opts?: { speed?: number; onHit?: () => void }): number;
  /** 目前是否站立循環（Idle / Run） */
  update(dt: number): void;
  setGlow(k: number): void;
  setTint(hex: number | null): void;
  flash(hex: number, seconds: number): void;
  setDissolve(k: number): void;
  /** 產生一個當下姿勢的發光殘影；.glb 模型若無法複製則回傳 null */
  snapshotGhost(hex: number): Object3D | null;
  anchorPos(name: AnchorName, out: Vector3): Vector3;
  dispose(): void;
}
