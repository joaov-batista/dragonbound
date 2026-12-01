// Semantic input per player seat. Sources: keyboard (layout A, B or both), a gamepad, touch.
// Movement is screen space: right = +x, down = +y. Semantic buttons:
// action tool run menu back next prev swap up down left right slot0..9
export type KeyLayout = 'all' | 'a' | 'b' | 'none';

const MAP_A: Record<string, string[]> = {
  KeyW: ['up'], KeyS: ['down'], KeyA: ['left'], KeyD: ['right'], Space: ['action'], KeyE: ['action'], KeyF: ['tool'], KeyC: ['tool'],
  ShiftLeft: ['run'], Escape: ['menu', 'back'], Tab: ['menu'], KeyM: ['menu'], KeyQ: ['next'], KeyX: ['swap'],
};
const MAP_B: Record<string, string[]> = {
  ArrowUp: ['up'], ArrowDown: ['down'], ArrowLeft: ['left'], ArrowRight: ['right'], Enter: ['action'], NumpadEnter: ['action'], Period: ['tool'], Numpad1: ['tool'],
  ShiftRight: ['run'], Backspace: ['menu', 'back'], Comma: ['next'], Numpad0: ['action'],
};
for (let i = 0; i < 10; i++) MAP_A['Digit' + ((i + 1) % 10)] = ['slot' + i];

export interface PadState { mx: number; my: number; held: Set<string> }

export class Input {
  mx = 0; my = 0; wheel = 0;
  private held = new Set<string>();
  private pressed = new Set<string>();
  private padHeld = new Set<string>();
  touch = false;
  private stickId: number | null = null; private ox = 0; private oy = 0; private sx = 0; private sy = 0;
  private keymap: Record<string, string[]> = {};
  enabled = true;

  constructor(public layout: KeyLayout, public pad: number | null, touchRoot: HTMLElement | null) {
    if (layout === 'all' || layout === 'a') Object.assign(this.keymap, MAP_A);
    if (layout === 'all' || layout === 'b') Object.assign(this.keymap, MAP_B);
    if (layout !== 'none') {
      addEventListener('keydown', e => {
        const sem = this.keymap[e.code]; if (!sem) return;
        if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code) && !(e.target instanceof HTMLInputElement)) e.preventDefault();
        if (e.target instanceof HTMLInputElement) return;
        if (e.repeat) return; for (const s of sem) { this.held.add(s); this.pressed.add(s); }
      });
      addEventListener('keyup', e => { const sem = this.keymap[e.code]; if (sem) for (const s of sem) this.held.delete(s); });
      addEventListener('blur', () => this.held.clear());
      if (layout !== 'b') addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    }
    if (touchRoot) this.bindTouch(touchRoot);
  }
  private bindTouch(root: HTMLElement) {
    const q = (c: string) => root.querySelector('.' + c) as HTMLElement;
    const base = q('stick'), knob = q('knob'), zone = q('stickzone');
    const moveKnob = () => { knob.style.transform = `translate(${this.sx * 40}px, ${this.sy * 40}px)`; };
    zone.addEventListener('touchstart', e => {
      this.setTouch(); e.preventDefault(); if (this.stickId !== null) return; const t = e.changedTouches[0];
      this.stickId = t.identifier; this.ox = t.clientX; this.oy = t.clientY; this.sx = this.sy = 0;
      const r = root.getBoundingClientRect(); base.style.left = (this.ox - r.left) + 'px'; base.style.top = (this.oy - r.top) + 'px'; base.classList.add('on'); moveKnob();
    }, { passive: false });
    addEventListener('touchmove', e => {
      for (const t of Array.from(e.changedTouches)) if (t.identifier === this.stickId) {
        let dx = t.clientX - this.ox, dy = t.clientY - this.oy; const R = 56; const d = Math.hypot(dx, dy);
        if (d > R) { this.ox += dx * (1 - R / d); this.oy += dy * (1 - R / d); dx = t.clientX - this.ox; dy = t.clientY - this.oy; const r = root.getBoundingClientRect(); base.style.left = (this.ox - r.left) + 'px'; base.style.top = (this.oy - r.top) + 'px'; }
        this.sx = dx / R; this.sy = dy / R; moveKnob(); e.preventDefault();
      }
    }, { passive: false });
    const end = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) if (t.identifier === this.stickId) { this.stickId = null; this.sx = this.sy = 0; base.classList.remove('on'); moveKnob(); } };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    const btn = (c: string, sem: string) => {
      const b = q(c); if (!b) return;
      b.addEventListener('touchstart', e => { e.preventDefault(); this.setTouch(); this.pressed.add(sem); this.held.add(sem); b.classList.add('down'); }, { passive: false });
      b.addEventListener('touchend', e => { e.preventDefault(); this.held.delete(sem); b.classList.remove('down'); });
      b.addEventListener('mousedown', () => this.pressed.add(sem));
    };
    btn('btnA', 'action'); btn('btnRun', 'run'); btn('btnSwap', 'swap'); btn('btnMenu', 'menu');
    if (matchMedia('(pointer: coarse)').matches) this.setTouch();
  }
  private setTouch() { if (!this.touch) { this.touch = true; document.body.classList.add('touch'); } }

  private pollPad() {
    if (this.pad === null || !navigator.getGamepads) return;
    const gp = navigator.getGamepads()[this.pad]; const now = new Set<string>();
    let px = 0, py = 0;
    if (gp) {
      const b = (i: number) => !!gp.buttons[i]?.pressed;
      px = gp.axes[0] ?? 0; py = gp.axes[1] ?? 0; if (Math.hypot(px, py) < 0.25) px = py = 0;
      if (b(14)) px = -1; if (b(15)) px = 1; if (b(12)) py = -1; if (b(13)) py = 1;
      if (b(0)) now.add('action'); if (b(1)) { now.add('back'); now.add('run'); } if (b(2)) now.add('tool'); if (b(3)) now.add('swap');
      if (b(4)) now.add('prev'); if (b(5)) now.add('next'); if (b(9) || b(8)) now.add('menu');
      if (py < -0.6) now.add('up'); if (py > 0.6) now.add('down'); if (px < -0.6) now.add('left'); if (px > 0.6) now.add('right');
    }
    for (const s of now) if (!this.padHeld.has(s)) this.pressed.add(s);
    this.padHeld = now; this.padX = px; this.padY = py;
  }
  private padX = 0; private padY = 0;

  update() {
    this.pollPad();
    let x = 0, y = 0; const k = this.held;
    if (k.has('left')) x -= 1; if (k.has('right')) x += 1; if (k.has('up')) y -= 1; if (k.has('down')) y += 1;
    if (x || y) { const l = Math.hypot(x, y); this.mx = x / l; this.my = y / l; }
    else if (this.padX || this.padY) { const l = Math.hypot(this.padX, this.padY); const m = Math.min(1, l); this.mx = this.padX / l * m; this.my = this.padY / l * m; }
    else { const l = Math.hypot(this.sx, this.sy); if (l < 0.18) { this.mx = this.my = 0; } else { const m = Math.min(1, l); this.mx = this.sx / l * m; this.my = this.sy / l * m; } }
    if (!this.enabled) { this.mx = this.my = 0; }
  }
  hit(...names: string[]) { for (const n of names) if (this.pressed.has(n)) return true; return false; }
  isHeld(...names: string[]) { for (const n of names) if (this.held.has(n) || this.padHeld.has(n)) return true; return false; }
  action() { return this.hit('action'); }
  endFrame() { this.pressed.clear(); this.wheel = 0; }
  press(k: string) { this.pressed.add(k); }
  pressedList() { return [...this.pressed]; }
}

// Input fed from the network (host side, for the guest's seat)
export class RemoteInput extends Input {
  constructor() { super('none', null, null); }
  feed(mx: number, my: number, run: boolean, pressed: string[]) {
    this.rmx = mx; this.rmy = my; this.rrun = run; for (const p of pressed) this.press(p);
  }
  private rmx = 0; private rmy = 0; private rrun = false;
  override update() { this.mx = this.rmx; this.my = this.rmy; }
  override isHeld(...names: string[]) { return names.includes('run') ? this.rrun : false; }
}
