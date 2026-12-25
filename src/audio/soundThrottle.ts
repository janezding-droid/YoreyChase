/** 同名音效最小間隔節流，並限制同時發聲數，避免爆音 */
export class SoundThrottle {
  private readonly last = new Map<string, number>();
  private voices: number[] = [];
  constructor(private readonly minGapMs = 60, private readonly maxVoices = 14) {}
  allow(name: string, nowMs: number, durMs = 300): boolean {
    if (nowMs - (this.last.get(name) ?? -1e9) < this.minGapMs) return false;
    this.voices = this.voices.filter((t) => t > nowMs);
    if (this.voices.length >= this.maxVoices) return false;
    this.last.set(name, nowMs);
    this.voices.push(nowMs + durMs);
    return true;
  }
}
