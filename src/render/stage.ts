/** 渲染層對外門面：UI / controller 只透過這裡操作 3D。WebGL 不可用時自動切到 2D 備援。 */
import * as THREE from 'three';
import type { CombatEvent, Seat } from '../core/types';
import type { VfxPresetId } from '../data/cards/types';
import type { StopKind } from '../data/streets';
import { getCharacter } from '../data/roster';
import { ArenaStage } from './arenaStage';
import { CameraRig } from './cameraRig';
import { Fallback2D } from './fallback2d';
import { FloatingDamage } from './floatingDamage2d';
import { ActorSlot, setInk } from './glbLoader';
import type { ClipName } from './modelTypes';
import { PerfGovernor, type QualityLevel, type QualitySpec } from './perfGovernor';
import { SceneHost } from './sceneHost';
import { StreetScrollStage } from './streetScrollStage';
import { FACTIONS, NEUTRAL_COLORS, type FactionId } from '../data/factions';
import { FxWorld } from './vfx/fxWorld';
import { fxColor, fxMaterial, type FxMaterial } from './vfx/shaderLibrary';
import { circleTexture } from './vfx/textures';
import { VfxDirector, type DirectorHooks } from './vfx/vfxDirector';

export type StageMode = 'SHOWCASE' | 'ARENA' | 'STREET';
export interface StageStats { fps: number; calls: number; triangles: number; quality: QualityLevel; source: string }

export class GameStage {
  readonly perf: PerfGovernor;
  private host!: SceneHost;
  private rig!: CameraRig;
  private fx!: FxWorld;
  private arena!: ArenaStage;
  private street!: StreetScrollStage;
  director!: VfxDirector;
  private readonly pops: FloatingDamage;
  private fallback: Fallback2D | null = null;
  private fallbackRaf = 0;
  private mode: StageMode = 'SHOWCASE';
  private solo: ActorSlot | null = null;
  private dummy: ActorSlot | null = null;
  private waits: { t: number; done: () => void }[] = [];
  private fast = false;
  /** 目前登場者，WebGL 中斷時交給 2D 備援 */
  private seat: Seat = 0;
  private cast: [string | null, string | null] = [null, null];
  private readonly aimRing = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), fxMaterial('circle', 0xffffff, 0xffffff, { map: circleTexture('hunt') }));
  private readonly aimBeam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), fxMaterial('beam', 0xffffff));
  onFallback: (on: boolean) => void = () => undefined;

  constructor(private readonly mount: HTMLElement, canvas: HTMLCanvasElement, overlay: HTMLElement, level: QualityLevel, hooks: DirectorHooks) {
    this.pops = new FloatingDamage(overlay);
    this.perf = new PerfGovernor(level, (q) => this.applyQuality(q));
    try {
      this.host = new SceneHost(canvas, this.perf.spec);
      this.rig = new CameraRig(this.host.camera);
      this.fx = new FxWorld(this.perf.spec.dynamicLights);
      this.arena = new ArenaStage();
      this.street = new StreetScrollStage();
      this.director = new VfxDirector(this.host, this.rig, this.fx, this.arena, this.pops, hooks);
      this.host.scene.add(this.arena.group, this.street.group, this.fx.group);
      this.aimRing.rotation.x = -Math.PI / 2; this.aimBeam.rotation.z = Math.PI / 2; this.aimRing.visible = this.aimBeam.visible = false;
      this.arena.group.add(this.aimRing, this.aimBeam);
      this.applyQuality(this.perf.spec);
      this.host.onFrame = (dt) => this.frame(dt);
      this.host.onLost = () => this.enableFallback(true);
      this.host.onRestored = () => this.enableFallback(false);
      this.setMode('SHOWCASE');
      this.host.start();
    } catch (e) {
      console.warn('[render] WebGL 無法啟動，改用 2D 備援', e);
      this.enableFallback(true);
    }
  }
  private get gl(): boolean { return !this.fallback; }

  private enableFallback(on: boolean): void {
    if (on && !this.fallback) {
      this.fallback = new Fallback2D(this.mount);
      this.fallback.set(...this.cast);
      let last = performance.now();
      const loop = (n: number): void => { this.fallbackRaf = requestAnimationFrame(loop); const dt = Math.min(0.1, (n - last) / 1000); last = n; this.tickWaits(dt); this.fallback!.update(dt, this.mount.clientWidth, this.mount.clientHeight); };
      this.fallbackRaf = requestAnimationFrame(loop);
    } else if (!on && this.fallback) { cancelAnimationFrame(this.fallbackRaf); this.fallback.dispose(); this.fallback = null; }
    this.onFallback(on);
  }
  private applyQuality(q: QualitySpec): void {
    if (!this.host) return;
    this.host.setQuality(q); setInk(q.level === 'HIGH'); this.fx.particles.scale = q.particles; this.fx.setLightCount(q.dynamicLights); this.arena.applyQuality(q); this.street.applyQuality(q);
  }
  setQuality(l: QualityLevel, auto = false): void { this.perf.set(l, auto); }
  setFast(on: boolean): void { this.fast = on; if (this.director) this.director.fast = on; }
  setReduced(on: boolean): void { if (this.rig) { this.rig.reduced = on; this.director.hitStopOn = !on; } }
  resize(): void { const w = this.mount.clientWidth, h = this.mount.clientHeight; if (this.host && w && h) this.host.resize(w, h); }

  setMode(m: StageMode): void {
    this.mode = m;
    if (!this.arena) return;
    this.arena.group.visible = m !== 'STREET';
    this.street.group.visible = m === 'STREET';
    if (m !== 'SHOWCASE') { this.solo?.dispose(); this.solo = null; this.dummy?.dispose(); this.dummy = null; }
    if (m !== 'ARENA') this.director.clearActors();
    this.pops.clear();
    this.aimRing.visible = this.aimBeam.visible = false;
    this.arena.setDim(1);
    if (m === 'STREET') this.rig.street(true); else if (m === 'ARENA') this.rig.base(true); else this.rig.free();
  }

  // ── 展示（大廳／選角／鑑賞台） ──
  showcase(charId: string, withDummy = false): void {
    this.cast = [charId, null];
    if (!this.gl) { this.fallback!.set(charId, null); return; }
    if (this.mode !== 'SHOWCASE') this.setMode('SHOWCASE');
    if (this.solo?.charId !== charId) {
      this.solo?.dispose();
      this.solo = new ActorSlot(charId);
      this.arena.group.add(this.solo.root);
      const c = this.solo.glow;
      this.arena.setFactions(c, c);
      this.fx.circle('orbit', new THREE.Vector3(), 1.7, c, 0xffffff, 1.1);
    }
    if (withDummy !== !!this.dummy) {
      this.dummy?.dispose(); this.dummy = null;
      if (withDummy) { this.dummy = new ActorSlot('chongyi'); this.dummy.root.position.set(1.95, 0, 0); this.dummy.root.rotation.y = -Math.PI / 2 + 0.28; this.arena.group.add(this.dummy.root); }
    }
    this.solo.root.position.set(withDummy ? -1.95 : 0, 0, 0);
    this.solo.root.rotation.y = withDummy ? Math.PI / 2 - 0.28 : 0;
    if (withDummy) { this.rig.halfWidth = 3.45; this.rig.base(); } else this.rig.free();
  }
  frameShift(x: number): void { if (this.rig) this.rig.shiftX = x; }
  orbit(dx: number, dy: number, dz = 0): void { if (!this.rig) return; const o = this.rig.orbit; o.yaw -= dx * 0.008; o.pitch = Math.min(1.1, Math.max(-0.12, o.pitch + dy * 0.005)); o.dist = Math.min(8, Math.max(2.2, o.dist + dz)); }
  playClip(c: ClipName): void { this.solo?.play(c); if (c === 'KO') setTimeout(() => this.solo?.play('Idle'), 2200); }
  /** 鑑賞台：試放某角色大招或指定特效 */
  async demoUlt(): Promise<void> {
    if (!this.gl || !this.solo) return;
    const id = this.solo.charId, c = getCharacter(id);
    this.showcase(id, true);
    this.director.borrow(this.solo, this.dummy!);
    const w = this.director.handle({ e: 'RESOLVE', p: 0, itemId: 0, cardId: `sig_${id}_4`, kind: 'CARD', actor: id, vfx: c.ultVfx, camera: 'ULT', isUlt: true });
    await this.wait(w);
    for (let i = 0; i < 4; i++) { this.director.handle({ e: 'DAMAGE', to: 1, amount: 9 + i * 7, blocked: 0, kind: 'card', hp: 99, shield: 0 }); await this.wait(0.12); }
    await this.wait(1.6);
    this.director.borrow(null, null);
  }
  demoPreset(v: VfxPresetId, ult: boolean): void { if (!this.gl || !this.solo) return; this.showcase(this.solo.charId, true); const s = this.solo, d = this.dummy!; s.play(ult ? 'Ult' : 'Attack', { onHit: () => { this.director.runPreset(v, s, d, ult); d.play('Hit'); } }); }

  // ── 對戰 ──
  setupCombat(mySeat: Seat, teams: [string[], string[]]): void {
    this.cast = [teams[mySeat][0]!, teams[mySeat === 0 ? 1 : 0][0]!];
    this.seat = mySeat;
    if (!this.gl) { this.fallback!.set(teams[mySeat][0]!, teams[mySeat === 0 ? 1 : 0][0]!); this.mode = 'ARENA'; return; }
    this.setMode('ARENA');
    this.director.setup(mySeat, teams);
  }
  async present(ev: CombatEvent): Promise<void> {
    if (!this.gl) {
      if (ev.e === 'DAMAGE') { this.fallback!.onHit(ev.to === this.seat ? 0 : 1); return this.wait(0.12); }
      if (ev.e === 'RESOLVE') { this.fallback!.onAct(ev.p === this.seat ? 0 : 1); return this.wait(0.3); }
      return ev.e === 'COMBAT_END' ? this.wait(0.8) : undefined;
    }
    const w = this.director.handle(ev);
    if (w > 0) await this.wait(w);
  }
  /** 以世界時間等待；分頁在背景時以真實時間保底，避免對局卡住 */
  wait(sec: number): Promise<void> {
    return new Promise((res) => {
      let fired = false;
      const done = (): void => { if (!fired) { fired = true; res(); } };
      this.waits.push({ t: sec, done });
      setTimeout(done, sec * 5000 + 1500);
    });
  }
  private tickWaits(dt: number): void { for (let i = this.waits.length - 1; i >= 0; i--) { const w = this.waits[i]!; w.t -= dt; if (w.t <= 0) { this.waits.splice(i, 1); w.done(); } } }

  /** 選牌瞄準環：在 3D 地面投射派系能量環與連線 */
  aim(who: 'ENEMY' | 'SELF' | null, faction?: string): void {
    if (!this.gl) return;
    const [a, b] = this.director.leads;
    const t = who === 'ENEMY' ? b : who === 'SELF' ? a : undefined;
    if (!t) { this.aimRing.visible = false; this.aimBeam.visible = false; return; }
    const f = FACTIONS[faction as FactionId] ?? NEUTRAL_COLORS;
    const u = (this.aimRing.material as FxMaterial).uniforms, w = (this.aimBeam.material as FxMaterial).uniforms;
    for (const x of [u, w]) { x.uC.value.copy(fxColor(f.glow)); x.uC2.value.copy(fxColor(f.glowAlt)); }
    u.uK.value = 0.5; w.uK.value = 0.42;
    this.aimRing.position.set(t.root.position.x, 0.04, t.root.position.z); this.aimRing.visible = true;
    this.aimBeam.visible = who === 'ENEMY' && !!a;
    if (a && b) { const x0 = a.root.position.x, x1 = b.root.position.x; this.aimBeam.position.set((x0 + x1) / 2, 0.06, 0); this.aimBeam.scale.set(0.045, Math.abs(x1 - x0) - 1.6, 0.045); }
  }

  // ── 街區 ──
  setupStreet(team: string[], stops: StopKind[], at: number): void {
    this.cast = [team[0]!, null];
    if (!this.gl) { this.fallback!.set(team[0]!, null); return; }
    this.setMode('STREET');
    this.street.setStops(stops);
    this.street.setTeam(team.map((id) => new ActorSlot(id)));
    this.street.reset();
    if (at > 0) this.street.goTo(at - 1, true);
    this.rig.streetX = this.street.cameraX;
    this.rig.street(true);
  }
  syncTeam(team: string[]): void { if (this.gl && this.mode === 'STREET') this.street.setTeam(team.map((id) => new ActorSlot(id))); }
  async walkTo(stop: number, npcId?: string): Promise<void> {
    if (!this.gl) return this.wait(0.2);
    this.street.setNpc(npcId ? new ActorSlot(npcId) : null, stop);
    this.street.goTo(stop);
    const t0 = performance.now();
    while (!this.street.arrived && performance.now() - t0 < 6000) await this.wait(0.05);
  }

  private frame(real: number): void {
    this.perf.tick(real);
    const dt = this.director.scaleDt(real);
    if (this.mode === 'STREET') { this.street.update(dt); this.rig.streetX = this.street.cameraX; }
    else { this.arena.update(dt); this.director.update(dt); if (!this.director.leads[0] || this.director.leads[0] !== this.solo) { this.solo?.update(dt); this.dummy?.update(dt); } }
    if (this.aimRing.visible) { const t = (this.aimRing.material as FxMaterial).uniforms.uT; t.value += real; (this.aimBeam.material as FxMaterial).uniforms.uT.value = t.value; this.aimRing.rotation.z += real; this.aimRing.scale.setScalar(1 + Math.sin(t.value * 6) * 0.05); }
    this.fx.update(dt);
    this.rig.update(dt, real);
    this.pops.update(real * (this.fast ? 1.3 : 1), this.host.camera, this.mount.clientWidth, this.mount.clientHeight);
    this.tickWaits(dt);
  }
  /** 測試／截圖用：以固定步長推進 */
  step(dt: number, n = 1): void { for (let i = 0; i < n; i++) this.frame(dt); }
  renderNow(): void { this.host.render(0.016); }
  pause(on: boolean): void { if (!this.host) return; if (on) this.host.stop(); else this.host.start(); }
  stats(): StageStats {
    const i = this.host?.renderer.info.render;
    return { fps: Math.round(this.perf.fps), calls: i?.calls ?? 0, triangles: i?.triangles ?? 0, quality: this.perf.level, source: this.solo?.source ?? this.director?.leads[0]?.source ?? '2d' };
  }
  loseContext(): void { this.host?.renderer.forceContextLoss(); }
}
