/** 型別化事件匯流排：core 事件 → render / audio / ui 單向流動 */
export type Listener<T> = (ev: T) => void;
export class EventBus<T> {
  private readonly listeners = new Set<Listener<T>>();
  on(fn: Listener<T>): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(ev: T): void { for (const fn of [...this.listeners]) fn(ev); }
  emitAll(evs: readonly T[]): void { for (const ev of evs) this.emit(ev); }
}
