export class Events {
  #m = new Map();
  on(t, f) { (this.#m.get(t) || this.#m.set(t, new Set()).get(t)).add(f); return () => this.#m.get(t)?.delete(f); }
  emit(t, ...a) { for (const f of [...(this.#m.get(t) || [])]) f(...a); }
}
