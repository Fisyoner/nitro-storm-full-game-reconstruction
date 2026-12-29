// One action layer for keyboard+mouse, touch joystick and gamepad-less mobile play.
export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas; this.settings = settings; this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && !matchMedia('(pointer: fine)').matches;
    this.keys = new Set(); this.look = { x: 0, y: 0 }; this.stick = { x: 0, y: 0 }; this.pressed = new Set(); this.captureEnabled = false; this.wheel = 0; this.dragId = null;
    addEventListener('keydown', (e) => {
      if (e.target.matches?.('input,select')) return;
      if (!e.repeat) { this.keys.add(e.code); this.pressed.add(e.code); }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && this.captureEnabled) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.useHeld = false; this.stick.x = this.stick.y = 0; });
    canvas.addEventListener('mousedown', (e) => { if (!this.captureEnabled || this.touch) return; if (!this.locked) this.lock(); else if (e.button === 0) { this.pressed.add('KeyE'); this.useHeld = true; } }); addEventListener('mouseup', () => { if (!this.touch) this.useHeld = false; });
    addEventListener('mousemove', (e) => { if (this.locked) this.#addLook(e.movementX, e.movementY, 0.0021); else if (this.captureEnabled && e.buttons === 1 && e.target === canvas && !this.touch) this.#addLook(e.movementX, e.movementY, 0.004); });
    addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    canvas.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) if (this.dragId === null) { this.dragId = t.identifier; this.last = [t.clientX, t.clientY]; } e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === this.dragId) { this.#addLook(t.clientX - this.last[0], t.clientY - this.last[1], 0.0052); this.last = [t.clientX, t.clientY]; } e.preventDefault(); }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) if (t.identifier === this.dragId) this.dragId = null; }; addEventListener('touchend', end); addEventListener('touchcancel', end);
  }
  #addLook(dx, dy, k) { if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; const s = this.settings.sensitivity * k; this.look.x += dx * s; this.look.y += dy * s * (this.settings.invertY ? -1 : 1); }
  get locked() { return document.pointerLockElement === this.canvas; }
  lock() { if (this.touch) return; try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* unsupported: click-drag look still works */ } }
  unlock() { if (this.locked) document.exitPointerLock(); }
  move() {
    const k = this.keys, a = (p, n) => (p.some((c) => k.has(c)) ? 1 : 0) - (n.some((c) => k.has(c)) ? 1 : 0);
    let x = a(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']) + this.stick.x, y = a(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']) + this.stick.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y };
  }
  get run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.97; }
  /** The interact control is being held (key, mouse button or touch button). */
  get holding() { return this.keys.has('KeyE') || !!this.useHeld; }
  was(...c) { return c.some((k) => this.pressed.has(k)); }
  trigger(c) { this.pressed.add(c); }
  takeLook() { const l = { ...this.look }; this.look.x = this.look.y = 0; return l; }
  endFrame() { this.pressed.clear(); this.wheel = 0; }
}
