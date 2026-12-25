/** 監聽 core 事件並編排：卡牌具現化 → 出招 → 特效 → 打擊頓幀 → 跳字。回傳該事件需等待的秒數。 */
import * as THREE from 'three';
import { getCard } from '../../data/cards';
import type { VfxPresetId } from '../../data/cards/types';
import { FACTIONS, NEUTRAL_COLORS } from '../../data/factions';
import { getCharacter } from '../../data/roster';
import type { CombatEvent, Seat } from '../../core/types';
import type { ArenaStage } from '../arenaStage';
import type { CameraRig } from '../cameraRig';
import type { FloatingDamage } from '../floatingDamage2d';
import { ActorSlot } from '../glbLoader';
import type { SceneHost } from '../sceneHost';
import { PRESETS, TARGETS_SELF } from './factionPresets';
import type { FxWorld } from './fxWorld';
import { fxColor } from './shaderLibrary';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TAU_X = 1.95;
/** 主戰與兩位副手的站位（以左側為準） */
const SLOTS: [number, number][] = [[-TAU_X, 0], [-TAU_X - 1.15, -1.5], [-TAU_X - 1.45, 0.05]];

export interface DirectorHooks { onCutin: (charId: string, text: string, side: 0 | 1) => void; onSound: (name: string, x?: number) => void }

export class VfxDirector {
  timeScale = 1;
  fast = false;
  hitStopOn = true;
  private slow = 1;
  private hitStop = 0;
  private teams: [ActorSlot[], ActorSlot[]] = [[], []];
  /** 自己的座位永遠在左側 */
  private mySeat: Seat = 0;
  private burst = 0;
  private dissolving: { a: ActorSlot; t: number }[] = [];
  private entering: { a: ActorSlot; t: number }[] = [];

  constructor(private readonly host: SceneHost, private readonly rig: CameraRig, private readonly fx: FxWorld, private readonly arena: ArenaStage, private readonly pops: FloatingDamage, private readonly hooks: DirectorHooks) {}

  side(p: Seat): 0 | 1 { return p === this.mySeat ? 0 : 1; }
  get leads(): [ActorSlot | undefined, ActorSlot | undefined] { return [this.teams[0][0], this.teams[1][0]]; }
  get triangles(): number { return this.teams.flat().reduce((a, b) => a + b.triangles, 0); }

  setup(mySeat: Seat, teams: [string[], string[]]): void {
    this.mySeat = mySeat;
    this.clearActors();
    const ordered: [string[], string[]] = mySeat === 0 ? teams : [teams[1], teams[0]];
    this.teams = ordered.map((ids, s) => ids.map((id, i) => {
      const a = new ActorSlot(id);
      const [x, z] = SLOTS[i]!;
      a.root.position.set(s ? -x : x, 0, z);
      a.root.rotation.y = s ? -Math.PI / 2 + 0.28 : Math.PI / 2 - 0.28;
      if (i) a.root.scale.setScalar(0.88);
      a.setDissolve(1);
      this.arena.group.add(a.root);
      this.entering.push({ a, t: -i * 0.15 - s * 0.1 });
      return a;
    })) as [ActorSlot[], ActorSlot[]];
    const col = (s: 0 | 1): number => this.teams[s][0]?.glow ?? 0xffffff;
    this.arena.setFactions(col(0), col(1));
    this.arena.setDim(1);
    this.rig.halfWidth = Math.max(...ordered.map((t) => t.length)) > 1 ? 4.1 : 3.45;
    this.rig.base(true);
  }
  /** 鑑賞台借用導演：角色生命週期仍由外部管理 */
  borrow(a: ActorSlot | null, b: ActorSlot | null): void { this.mySeat = 0; this.teams = [a ? [a] : [], b ? [b] : []]; }
  clearActors(): void { for (const a of this.teams.flat()) a.dispose(); this.teams = [[], []]; this.dissolving = []; this.entering = []; this.fx.clear(); this.slow = 1; this.hitStop = 0; this.host.focus = 0; }

  /** 依角色 id 找演出者；找不到時由主戰代打 */
  private actor(p: Seat, charId: string): ActorSlot { const t = this.teams[this.side(p)]; return t.find((a) => a.charId === charId) ?? t[0]!; }
  private center(a: ActorSlot): THREE.Vector3 { return a.anchorPos('Hit_Center', V()); }
  private stop(ms: number): void { if (this.hitStopOn) this.hitStop = Math.max(this.hitStop, ms / 1000); }

  /** 供導演與鑑賞台共用的單次特效 */
  runPreset(preset: VfxPresetId, from: ActorSlot, to: ActorSlot | null, ult: boolean, color?: { c: number; c2: number }): { impact: number; tail: number } {
    const f = FACTIONS[getCharacter(from.charId).faction];
    const self = this.center(from);
    const dir: 1 | -1 = self.x <= (to ? to.root.position.x : 9) ? 1 : -1;
    const tgt = to ? this.center(to) : self.clone().add(V(dir * 3.2, 0, 0));
    const src = from.anchorPos('VFX_Origin', V());
    return PRESETS[preset]({
      fx: this.fx, src, self, tgt, dir, c: color?.c ?? f.glow, c2: color?.c2 ?? f.glowAlt, ult,
      punch: (k) => { this.rig.shake(k * 0.55); this.host.shift = Math.max(this.host.shift, k); if (k > 0.8) this.stop(k > 1.5 ? 80 : 60); },
      ghost: (at, delay, life) => {
        this.fx.after(delay, () => {
          const old = from.root.position.clone(), rot = from.root.rotation.y;
          from.root.position.copy(at); from.root.lookAt(tgt.x, 0, tgt.z);
          const g = from.snapshotGhost(f.glow);
          from.root.position.copy(old); from.root.rotation.set(0, rot, 0); from.root.updateMatrixWorld(true);
          if (!g) return;
          const mats: { uniforms: { uA: { value: number } } }[] = [];
          g.traverse((o) => { const m = (o as THREE.Mesh).material as unknown as { uniforms?: { uA: { value: number } } } | undefined; if (m?.uniforms?.uA) mats.push(m as never); });
          this.fx.spawn(g, { life, tick: (k) => { for (const m of mats) m.uniforms.uA.value = 1 - k; } });
        });
      },
    });
  }

  handle(ev: CombatEvent): number {
    const fast = this.fast ? 0.6 : 1;
    switch (ev.e) {
      case 'COMBAT_START': this.hooks.onSound('start'); return 0.9;
      case 'BOND': {
        const t = this.teams[this.side(ev.p)];
        for (const a of t) { this.fx.circle('orbit', a.root.position, 1.5, a.glow, 0xffffff, 1.4); this.fx.pillar(a.root.position, 0.6, 5, a.glow, 0xffffff, 1.1); }
        this.hooks.onSound('bond');
        return 0.7;
      }
      case 'TURN_START': this.rig.base(); this.slow = 1; this.arena.setDim(1); this.host.focus = 0; this.hooks.onSound('turn', this.side(ev.p)); return 0.32 * fast;
      case 'CARD_PLAYED': {
        const a = this.actor(ev.p, ev.actor);
        const d = getCard(ev.cardId);
        const col = d.faction === 'NEUTRAL' ? NEUTRAL_COLORS : FACTIONS[d.faction];
        // 卡面化為派系粒子飛向 VFX_Origin
        const to = a.anchorPos('VFX_Origin', V());
        const from = this.side(ev.p) === 0 ? V(to.x * 0.4, -0.2, 3.2) : V(to.x + 0.6, 3.6, 1);
        this.fx.particles.emit({ at: from, n: 54, color: col.glow, color2: col.glowAlt, shape: 'shard', area: [0.8, 1.1, 0.1], speed: [0.1, 0.8], attract: to, life: [0.24, 0.42], size: [0.05, 0.13] });
        this.fx.flashLight(to, col.glow, 14, 0.4);
        this.hooks.onSound(ev.kind === 'COUNTER' ? 'counter' : 'card');
        if (ev.kind === 'COUNTER') { this.enterDuel(); this.word(a, '反制', '#fff'); return 0.42 * fast; }
        return 0.26 * fast;
      }
      case 'TRAP_SET': { const a = this.teams[this.side(ev.p)][0]!; this.fx.ground('circle', V(a.root.position.x, 0, a.root.position.z + 1.1), 0.7, a.glow, 0xffffff, 0.9); this.hooks.onSound('trapset'); return 0.28 * fast; }
      case 'TRAP_TRIGGERED': { const a = this.actor(ev.p, ev.actor); this.enterDuel(); this.fx.circle('hunt', a.root.position, 1.5, a.glow, 0xffffff, 1); this.fx.glyph(getCard(ev.cardId).glyph, this.center(a).add(V(0, 1.55, 0.3)), 1.3, a.glow, 0xffffff, 0.95); this.word(a, '蓋牌發動', '#ffe07a'); this.hooks.onSound('trap'); return 0.55 * fast; }
      case 'COUNTER_WINDOW': this.enterDuel(); this.hooks.onSound('alarm'); return 0.12;
      case 'NEGATED': {
        const a = this.teams[this.side(ev.p)][0]!;
        const at = this.center(a).add(V(0, 0.3, 0));
        this.fx.flare(at, 4, 0xffffff); this.fx.billboard('ring', at, 3.4, 0xffffff, a.glow, 0.5);
        this.fx.particles.emit({ at, n: 60, color: 0xffffff, color2: a.glow, shape: 'shard', speed: [3, 9], gravity: 7, size: [0.07, 0.2], life: [0.5, 1] });
        this.word(a, '無效', '#ff5a4a'); this.rig.shake(0.6); this.stop(80); this.hooks.onSound('negate');
        return 0.42 * fast;
      }
      case 'RESOLVE': return this.resolve(ev, fast);
      case 'DAMAGE': return this.damage(ev);
      case 'SHIELD': if (ev.n > 0) { const a = this.lead(ev.p); this.fx.hexShield(this.center(a), 1.22, a.glow, 0xffffff, 0.75); this.pops.pop(this.center(a).add(V(0, 0.5, 0)), `+${ev.n}`, 'shield'); this.hooks.onSound('shield'); return 0.14 * fast; } return 0;
      case 'SHIELD_BREAK': { const a = this.lead(ev.p); const at = this.center(a); this.fx.particles.emit({ at, n: 46, color: 0xffffff, color2: a.glow, shape: 'shard', speed: [2, 7], gravity: 8, life: [0.5, 1], size: [0.07, 0.18] }); this.word(a, '破盾', '#ffd27a'); this.hooks.onSound('break'); return 0.12; }
      case 'HEAL': { const a = this.lead(ev.p); this.pops.pop(this.center(a).add(V(0, 0.4, 0)), `+${ev.n}`, 'heal'); this.fx.particles.emit({ at: this.center(a), n: 16, color: 0x7dffb0, color2: 0xffffff, dir: V(0, 2, 0), speed: [0.5, 1.8], area: [0.9, 1.2, 0.9], life: [0.5, 1] }); this.hooks.onSound('heal'); return 0.1; }
      case 'EVADE': { const a = this.lead(ev.p); const g = a.snapshotGhost(a.glow); if (g) this.fx.spawn(g, { life: 0.45, tick: (k) => { g.position.z = 0; g.traverse((o) => { const u = ((o as THREE.Mesh).material as { uniforms?: { uA?: { value: number } } } | undefined)?.uniforms; if (u?.uA) u.uA.value = 1 - k; }); } }); this.word(a, '閃避', '#d8ff5a'); this.hooks.onSound('evade'); return 0.13; }
      case 'STANCE': { const a = this.teams[this.side(ev.p)].find((x) => x.charId === 'yuhuai') ?? this.lead(ev.p); const dawn = ev.v === 'DAWN'; a.setTint(dawn ? 0xffd27a : 0xa050ff); this.fx.halo(this.center(a), 1.3, dawn ? 0xffd27a : 0xa050ff, 0xffffff, 0.9); this.word(a, dawn ? '曦光' : '陰林', dawn ? '#ffd27a' : '#c08aff'); return 0.35 * fast; }
      case 'LOCK': { const a = this.lead(ev.p); this.fx.net(this.center(a), 0x9ab4ff, 0xffffff, 0.8); this.word(a, `封鎖 ${ev.n} 張`, '#b8c8ff'); return 0.2; }
      case 'STATUS': { if (ev.n <= 0) return 0; const a = this.lead(ev.p); const bad = ['burn', 'poison', 'weak', 'vuln', 'mark', 'chill', 'lock'].includes(ev.s); const c = ({ burn: 0xff5a1c, poison: 0xa050ff, chill: 0xbfe0ff, vuln: 0xff3a5a, mark: 0xd8ff2e } as Record<string, number>)[ev.s] ?? (bad ? 0x8a94b0 : a.glow); this.fx.particles.emit({ at: this.center(a), n: 14, color: c, color2: 0xffffff, area: [0.9, 1.3, 0.9], dir: V(0, bad ? -1.5 : 1.5, 0), speed: [0.4, 1.5], life: [0.4, 0.8], size: [0.05, 0.12] }); return 0.05; }
      case 'PASSIVE': this.word(this.lead(ev.p), ev.name, '#fff', 0.75); return 0.1 * fast;
      case 'FATIGUE': this.arena.setDim(0.72); this.rig.shake(0.35); for (const s of [0, 1] as const) this.fx.ground('lava', V(this.teams[s][0]!.root.position.x, 0, 0), 1.6 + ev.stage * 0.2, 0xff2020, 0xffa040, 1.1, { blend: 'normal' }); this.hooks.onSound('fatigue'); return 0.35 * fast;
      case 'RESOLVED': return 0;
      case 'COMBAT_END': {
        const w = this.lead(ev.winner), l = this.lead(ev.winner === 0 ? 1 : 0);
        this.slow = 0.45; this.host.focus = 0.55; this.arena.setDim(0.55); this.rig.punchIn(l.root.position.x, 1);
        l.play('KO'); this.stop(110); this.hooks.onSound('ko');
        this.fx.after(0.35, () => { this.slow = 1; this.host.focus = 0; this.rig.base(); });
        this.fx.after(1.0, () => { this.dissolving.push({ a: l, t: 0 }); this.fx.particles.emit({ at: V(l.root.position.x, 0.4, 0), n: 120, color: l.glow, color2: 0xffffff, area: [1.6, 0.6, 1], dir: V(0, 2, 0), speed: [0.4, 2.6], life: [0.7, 1.6] }); this.fx.circle('orbit', w.root.position, 2, w.glow, 0xffffff, 1.8); w.play('Cast'); });
        return 2.3;
      }
      default: return 0;
    }
  }
  private lead(p: Seat): ActorSlot { return this.teams[this.side(p)][0]!; }
  private word(a: ActorSlot, t: string, c: string, dy = 1.05): void { this.pops.pop(this.center(a).add(V(0, dy, 0)), t, 'word', c); }
  private enterDuel(): void {
    this.rig.duel(); this.slow = 0.55; this.arena.setDim(0.5); this.host.focus = 0.22;
    const [a, b] = this.leads;
    if (a && b) this.fx.beam(this.center(a), this.center(b), 0.05, a.glow, b.glow, 0.5);
  }
  /** 反制窗結束或回合推進時恢復正常速度 */
  private leaveDuel(): void { this.slow = 1; this.host.focus = 0; this.arena.setDim(1); }

  private resolve(ev: Extract<CombatEvent, { e: 'RESOLVE' }>, fast: number): number {
    this.leaveDuel();
    this.burst = 0;
    const a = this.actor(ev.p, ev.actor);
    const t = this.lead(ev.p === 0 ? 1 : 0);
    const d = getCard(ev.cardId);
    const s = this.side(ev.p);
    const col = d.faction === 'NEUTRAL' ? undefined : { c: FACTIONS[d.faction].glow, c2: FACTIONS[d.faction].glowAlt };
    const big = ev.camera === 'ULT';
    const ultScale = ev.isUlt || big;
    if (big) {
      const quick = this.fast;
      if (!quick) { this.rig.ult(a.root, a.source === 'glb' ? a.anchors.Camera_Ult_Anchor : null, s ? -1 : 1); }
      this.arena.setDim(0.3); this.host.focus = quick ? 0.35 : 0.6; this.host.tone.copy(fxColor(col?.c ?? 0xffffff, 0.3)).multiplyScalar(1.6);
      a.setGlow(1.5);
      this.hooks.onCutin(a.charId, d.cutinBanner ?? d.nameZh, s);
      this.hooks.onSound('charge');
      this.fx.circle(d.faction === 'BLOOM' ? 'sun' : d.faction === 'AEON' ? 'ice' : 'rune', a.root.position, 1.9, a.glow, a.glow, 1.3, 0, false);
      this.fx.particles.emit({ at: this.center(a), n: 90, color: a.glow, color2: 0xffffff, area: [4, 3.4, 4], speed: [0.1, 0.5], attract: this.center(a), swirl: 2, life: [0.5, 1.0], delay: 0.5, size: [0.05, 0.12] });
      const speed = quick ? 2.1 : 1.25;
      a.play('Ult', { speed, onHit: () => {
        if (!quick) this.rig.ultHit(s ? -1 : 1);
        this.fx.glyph(d.glyph, V(t.root.position.x * 0.25, 2.5, -2.4), 5.2, col?.c ?? 0xffffff, col?.c2 ?? 0xffffff, 1.4);
        this.runPreset(ev.vfx, a, t, ultScale, col);
        this.hooks.onSound('ult'); this.stop(60);
        this.fx.after(1.25, () => { a.setGlow(1); this.arena.setDim(1); this.host.focus = 0; this.rig.base(); });
      } });
      // Ult 片段的命中點 + 該特效自身的接觸延遲
      return (1.9 * 0.62) / speed + ULT_IMPACT[ev.vfx]!;
    }
    const attack = d.type === 'ATTACK' || ev.kind === 'TRAP' || ev.kind === 'COUNTER';
    const speed = this.fast ? 1.7 : 1.15;
    const selfFx = TARGETS_SELF.has(ev.vfx) || (!attack && !d.ops.some((o) => o.op === 'damage' || (o.op === 'status' && o.to === 'enemy')));
    const clip = attack ? 'Attack' : ev.vfx === 'HEX_SHIELD' ? 'Block' : 'Cast';
    a.play(clip, { speed, onHit: () => { this.runPreset(ev.vfx, a, selfFx ? a : t, false, col); } });
    this.hooks.onSound(attack ? (['QUAKE', 'LAVA_RING', 'METEOR', 'ROCK_THROW', 'CHARGE'].includes(ev.vfx) ? 'heavy' : 'slash') : 'cast');
    if (ev.camera === 'PUNCH' && attack) this.rig.punchIn(t.root.position.x, 0.7);
    if (ev.camera === 'ORBIT') { this.rig.punchIn(0, 1); this.host.focus = 0.3; this.arena.setDim(0.6); this.fx.after(0.8, () => { this.host.focus = 0; this.arena.setDim(1); }); }
    return (clip === 'Attack' ? 0.3 : clip === 'Block' ? 0.12 : 0.34) / speed * (this.fast ? 0.9 : 1) + BASE_IMPACT[ev.vfx]! * fast;
  }

  private damage(ev: Extract<CombatEvent, { e: 'DAMAGE' }>): number {
    const a = this.lead(ev.to);
    const at = this.center(a);
    const total = ev.amount + ev.blocked;
    this.burst++;
    if (ev.blocked > 0) { this.fx.hexShield(at, 1.2, 0xbfe4ff, 0xffffff, 0.4); if (!ev.amount) this.pops.pop(at.clone().add(V(0, 0.35, 0)), `擋 ${ev.blocked}`, 'block'); }
    if (ev.amount > 0) {
      const dot = ev.kind !== 'card' && ev.kind !== 'passive';
      this.pops.pop(at.clone().add(V(0, 0.5, 0)), String(ev.amount), dot ? 'dot' : ev.amount >= 15 ? 'big' : 'dmg', ({ burn: '#ff9a3c', poison: '#c78aff', heat: '#ff7a3c', fatigue: '#ff4040', thorns: '#ffd27a' } as Record<string, string>)[ev.kind]);
      a.flash(({ burn: 0xff5a1c, poison: 0xa050ff } as Record<string, number>)[ev.kind] ?? 0xffffff, 0.16);
      if (ev.hp > 0) a.play('Hit', { speed: this.burst > 1 ? 1.5 : 1 });
      this.rig.shake(Math.min(0.75, 0.16 + ev.amount * 0.022));
      this.host.shift = Math.min(1.4, 0.25 + ev.amount * 0.03);
      if (ev.kind === 'card') this.stop(Math.min(80, 45 + ev.amount * 1.6));
      if (dot) this.fx.particles.emit({ at, n: 22, color: ev.kind === 'poison' ? 0xa050ff : 0xff5a1c, color2: 0xffffff, area: [0.7, 1.3, 0.7], dir: V(0, 1.6, 0), speed: [0.6, 2.4], life: [0.4, 0.9] });
      this.hooks.onSound(dot ? 'dot' : ev.amount >= 15 ? 'hitbig' : 'hit', this.burst);
    } else if (total > 0) { this.rig.shake(0.12); this.hooks.onSound('block'); if (ev.kind === 'card') this.stop(45); }
    return ev.kind === 'card' ? (this.fast ? 0.05 : 0.085) : 0.2;
  }

  /** 回傳套用頓幀／慢放後的世界 dt */
  scaleDt(real: number): number {
    this.host.shift = Math.max(0, this.host.shift - real * 4);
    if (this.hitStop > 0) { this.hitStop -= real; return real * 0.03; }
    return real * this.slow * this.timeScale * (this.fast ? 1.35 : 1);
  }
  update(dt: number): void {
    for (const a of this.teams.flat()) a.update(dt);
    for (let i = this.entering.length - 1; i >= 0; i--) { const e = this.entering[i]!; e.t += dt * 1.5; e.a.setDissolve(Math.min(1, Math.max(0, 1 - e.t))); if (e.t >= 1) this.entering.splice(i, 1); }
    for (const d of this.dissolving) { d.t = Math.min(1, d.t + dt * 0.9); d.a.setDissolve(d.t); }
  }
}
/** 各特效「觸發 → 首次接觸」秒數（與 factionPresets 的 impact 對應），讓跳字落在命中瞬間 */
const BASE_IMPACT: Record<VfxPresetId, number> = { SLASH: 0.07, CROSS_SLASH: 0.07, CHARGE: 0.28, WOLF: 0.32, LAVA_RING: 0.04, METEOR: 0.34, QUAKE: 0.17, FLAME: 0.22, FIST: 0.03, HEX_SHIELD: 0.1, SPIKES: 0.08, ROCK_THROW: 0.3, BAGUA: 0.15, BLACKHOLE: 0.42, INK: 0.1, WAVE: 0.36, TALISMAN: 0.24, BEAM: 0.08, FEATHERS: 0.2, SPEAR_RAIN: 0.18, AFTERIMAGE: 0.1, BALLISTA: 0.1, HALO: 0.2, SUNFALL: 0.14, VINES: 0.24, SOUL_CHAIN: 0.2, BELL: 0.16, NET: 0.26, FROST: 0.08, HEAL: 0.12, BUFF: 0.1 };
const ULT_IMPACT: Record<VfxPresetId, number> = { ...BASE_IMPACT, METEOR: 0.62, QUAKE: 0.33, BAGUA: 0.86, BLACKHOLE: 1.5, WAVE: 0.6, BEAM: 0.44, FEATHERS: 0.7, SPEAR_RAIN: 0.77, BALLISTA: 0.47, HALO: 0.86, VINES: 0.5, SOUL_CHAIN: 0.42, BELL: 0.62, NET: 0.6 };
