/** HIGH / MEDIUM / LOW 三檔畫質與自動降級 */
export type QualityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export interface QualitySpec { level: QualityLevel; dpr: number; bloom: number; bloomScale: number; samples: number; antialias: boolean; shadows: boolean; particles: number; dynamicLights: number; rain: number; floorDetail: boolean }

export const QUALITY: Record<QualityLevel, QualitySpec> = {
  HIGH: { level: 'HIGH', dpr: 2, bloom: 0.62, bloomScale: 0.5, samples: 4, antialias: false, shadows: true, particles: 1, dynamicLights: 3, rain: 700, floorDetail: true },
  MEDIUM: { level: 'MEDIUM', dpr: 1.4, bloom: 0.5, bloomScale: 0.34, samples: 0, antialias: false, shadows: false, particles: 0.65, dynamicLights: 2, rain: 260, floorDetail: true },
  LOW: { level: 'LOW', dpr: 1, bloom: 0, bloomScale: 0.25, samples: 0, antialias: false, shadows: false, particles: 0.35, dynamicLights: 1, rain: 0, floorDetail: false },
};

export function detectQuality(): QualityLevel {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse && small) return cores <= 4 ? 'LOW' : 'MEDIUM';
  return cores <= 2 ? 'MEDIUM' : 'HIGH';
}

/** 連續低幀才降級；切換後給暖機時間，避免誤判 shader 編譯卡頓 */
export class PerfGovernor {
  fps = 60;
  auto = true;
  private slow = 0;
  private warm = 3;
  constructor(public level: QualityLevel, private readonly onChange: (q: QualitySpec) => void) {}
  get spec(): QualitySpec { return QUALITY[this.level]; }
  tick(dt: number): void {
    if (dt <= 0) return;
    this.fps += (1 / dt - this.fps) * 0.06;
    if (this.warm > 0) { this.warm -= dt; return; }
    if (!this.auto || this.level === 'LOW') return;
    const floor = this.level === 'HIGH' ? 42 : 32;
    this.slow = this.fps < floor ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5) this.set(this.level === 'HIGH' ? 'MEDIUM' : 'LOW', true);
  }
  set(level: QualityLevel, auto = false): void {
    this.auto = auto;
    this.slow = 0;
    this.warm = 3;
    this.fps = 60;
    if (level === this.level) return;
    this.level = level;
    this.onChange(QUALITY[level]);
  }
}
