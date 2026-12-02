// SURF — arcade wave riding (direct control). Side view, pixel-crisp 400×225 scene.
// The surfer follows the mouse / stick; the breaking curl chases from the left.
// Climb over the lip to fly and do tricks in the air; land before the trick ends.
import { charSheet, shade, BOARDS, type CharSheet } from './art';
import type { Game } from './game';
import type { Input } from './input';

export type Mech = 'calm' | 'rocks' | 'tube' | 'current' | 'classic' | 'big';
export const SPOTS: Record<string, { name: string; size: [number, number]; curl: number; mech: Mech; desc: string }> = {
  porto: { name: 'Porto da Barra', size: [0.3, 0.6], curl: 2, mech: 'calm', desc: 'Marolinha lisa: a espuma vem devagar. No long, o hang ten vale o dobro.' },
  barra: { name: 'Praia da Barra', size: [0.7, 1.3], curl: 5, mech: 'rocks', desc: 'Ponta do Farol: desvie das pedras que aparecem na onda!' },
  pedras: { name: 'Pedras do Farol', size: [1.3, 2.2], curl: 8, mech: 'tube', desc: 'Laje pesada: espuma rápida, mas o tubo vale o dobro.' },
  pituacu: { name: 'Praia de Pituaçu', size: [0.8, 1.5], curl: 6, mech: 'current', desc: 'Correnteza te puxa pra espuma: fique esperto!' },
  flamengo: { name: 'Praia do Flamengo', size: [1.0, 1.9], curl: 6, mech: 'classic', desc: 'Onda clássica com seções que fecham de repente. Sábado tem campeonato!' },
  ipitanga: { name: 'Ipitanga', size: [1.8, 3.0], curl: 8, mech: 'big', desc: 'Ondas grandes e rajadas de vento que te jogam pro alto!' },
};
export function spotAtX(x: number) { return x < 6 ? 'pedras' : x < 18 ? 'barra' : x < 33 ? 'porto' : x < 53 ? 'barra' : x < 95 ? 'pituacu' : x < 120 ? 'flamengo' : 'ipitanga'; }

const W = 400, H = 225, BASE = 202;
type Phase = 'intro' | 'ride' | 'air' | 'wipe' | 'done';
interface P { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string; s: number }

export class SurfSession {
  hud = { title: '', score: '', msg: '', hint: '', bar: -1, bar2: -1, info: '', combo: '', notes: '', zone: 0.3, pop: '', popSub: '', popId: 0, popBig: false };
  cv = document.createElement('canvas'); x: CanvasRenderingContext2D;
  phase: Phase = 'intro'; t = 0; T = 0; timeLeft = 60;
  lives = 3; points = 0; pf = 0; combo = 1; comboT = 0; used: Record<string, number> = {};
  size = 1; quality: 'liso' | 'mexido' | 'maral' = 'liso'; terral = false;
  sx = 240; sy = 150; vx = 0; vy = 0; tx = 240; ty = 150; ang = 0;
  curlX = 30; curlV = 0; surge = 0; scroll = 0;
  air = { vy: 0, trick: '' as '' | 'spin' | 'flip', tt: 0, rot: 0, list: [] as string[] };
  tube = 0; nose = 0; crouch = 0; carveCd = 0;
  rocks: { x: number; y: number }[] = []; evT = 3;
  parts: P[] = []; wipeT = 0;
  sheet: CharSheet; partnerSheet: CharSheet | null; clouds: [number, number, number][] = [];
  long: boolean; map = { ox: 0, oy: 0, s: 1, el: null as HTMLCanvasElement | null };
  mouse = { x: 0, y: 0, t: -9 };
  private onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !this.map.el) return;
    const r = this.map.el.getBoundingClientRect(); const px = (e.clientX - r.left) * (this.map.el.width / r.width), py = (e.clientY - r.top) * (this.map.el.height / r.height);
    this.mouse = { x: (px - this.map.ox) / this.map.s, y: (py - this.map.oy) / this.map.s, t: this.T };
  };
  private onClick = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.clicked = e.button === 2 ? 2 : 1; };
  private clicked = 0;

  constructor(public g: Game, public who: 'ele' | 'ela', public spotId: string, board: 'short' | 'long', public together: boolean, private onEnd: (score: number) => void) {
    this.x = this.cv.getContext('2d')!; this.cv.width = W; this.cv.height = H; this.x.imageSmoothingEnabled = false;
    this.long = board === 'long';
    const L = g.looks[who]; this.sheet = charSheet({ ...L, outfit: L.surfSuit ?? L.outfit, surf: true });
    const o = who === 'ele' ? 'ela' : 'ele'; const L2 = g.looks[o];
    this.partnerSheet = together && L2.surfSuit !== undefined ? charSheet({ ...L2, outfit: L2.surfSuit, surf: true }) : null;
    for (let i = 0; i < 6; i++) this.clouds.push([Math.random() * W, 12 + Math.random() * 40, 0.6 + Math.random()]);
    const [a, b] = this.spot.size; this.size = Math.round((a + Math.random() * (b - a)) * 10) / 10;
    const h = g.hour; const rain = g.raining;
    this.terral = h < 10 && !rain; this.quality = this.spot.mech === 'calm' ? 'liso' : rain ? 'mexido' : h < 10 ? 'liso' : h < 15 ? 'mexido' : 'maral';
    this.timeLeft = 55 + this.size * 10;
    this.hud.title = `${this.spot.name} · ${this.long ? 'Long' : 'Prancinha'}`;
    this.hud.info = `Onda de ${this.size.toFixed(1)}m · Mar ${this.quality}${this.terral ? ' · Vento terral' : ''}`;
    this.hud.hint = this.spot.desc + (this.long ? '  |  Mouse/↑↓←→: pilotar · AÇÃO: drop-knee · segure F/Shift/»: hang ten' : '  |  Mouse/↑↓←→: pilotar · suba pela crista pra voar · no ar: AÇÃO = 360, F/Shift/» = mortal · na onda: AÇÃO = rasgada, segure F perto da espuma = tubo');
    this.sy = this.ty = this.lipY(this.sx) + 20;
    addEventListener('pointermove', this.onMove); addEventListener('pointerdown', this.onClick);
    this.hud.msg = 'Prepare-se...';
  }
  get spot() { return SPOTS[this.spotId] ?? SPOTS.flamengo; }
  get hpx() { return Math.min(140, 55 + this.size * 32); }
  lipY(x: number) { const d = x - this.curlX; const k = d < 0 ? 0.6 : 1 - 0.42 * Math.min(1, Math.max(0, (d - 30) / 300)); return BASE - this.hpx * k; }
  pop(text: string, sub = '', big = false) { this.hud.pop = text; this.hud.popSub = sub; this.hud.popBig = big; this.hud.popId++; }
  spray(x: number, y: number, n: number, dir = -1, c = '#ffffff') { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: dir * (20 + Math.random() * 90) + (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 110, t: 0, life: 0.5 + Math.random() * 0.6, c, s: Math.random() < 0.3 ? 2 : 1 }); }
  score(name: string, base: number, big = false) {
    const n = this.used[name] ?? 0; this.used[name] = n + 1;
    const pts = Math.round(base * this.combo * Math.pow(0.7, n) * (this.quality === 'liso' ? 1.2 : 1) * (0.8 + this.size * 0.2));
    this.points += pts; this.combo = Math.min(5, this.combo + 0.5); this.comboT = 3;
    this.pop(name.toUpperCase() + '!', `+${pts}${n ? ' · repetida' : ''}`, big); this.g.audio.sfx(big ? 'heart' : 'splash');
  }
  finishSession() {
    if (this.phase === 'done') return; this.phase = 'done';
    removeEventListener('pointermove', this.onMove); removeEventListener('pointerdown', this.onClick);
    this.hud.msg = `Fim da sessão: ${this.points} pontos!`; this.pop(`${this.points} PONTOS`, 'sessão encerrada', true);
    setTimeout(() => this.onEnd(this.points), 2200);
  }
  wipe(why: string) {
    if (this.phase === 'wipe' || this.phase === 'done') return;
    this.phase = 'wipe'; this.wipeT = 0; this.lives--; this.combo = 1; this.tube = 0; this.nose = 0;
    this.pop('CALDO!', why, true); this.g.audio.sfx('splash'); this.spray(this.sx, this.sy, 36, 1);
  }

  update(dt: number, inp: Input) {
    this.t += dt; this.T += dt;
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; } this.parts = this.parts.filter(p => p.t < p.life);
    for (const c of this.clouds) { c[0] -= dt * 4 * c[2]; if (c[0] < -40) c[0] = W + 20; }
    if (this.phase === 'done') return;
    if (inp.hit('back', 'menu')) { this.finishSession(); return; }
    const speed = 90 + this.size * 25; this.scroll += speed * dt;
    // the curl creeps forward; sections make it surge
    const mech = this.spot.mech;
    this.surge = Math.max(0, this.surge - dt);
    const creep = this.spot.curl + this.T * 0.12 + (this.surge > 0 ? 45 : 0);
    if (this.phase !== 'wipe') this.curlX = Math.min(300, this.curlX + creep * dt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 1; }
    this.hud.combo = this.combo > 1 ? `Combo ×${this.combo.toFixed(1)}` : '';
    this.hud.score = `${this.points} pts`;
    this.hud.msg = '❤'.repeat(Math.max(0, this.lives)) + `  ·  ${Math.max(0, Math.ceil(this.timeLeft))}s`;
    if (this.phase === 'intro') { if (this.t > 1.2) { this.phase = 'ride'; this.pop('VAI!', 'pegue a onda'); } return; }
    if (this.phase === 'wipe') {
      this.wipeT += dt; this.curlX = Math.max(30, this.curlX - 60 * dt);
      if (this.wipeT > 1.6) { if (this.lives <= 0) { this.finishSession(); return; } this.phase = 'ride'; this.sx = this.tx = Math.max(this.curlX + 120, 240); this.sy = this.ty = this.lipY(this.sx) + (BASE - this.lipY(this.sx)) * 0.4; this.vx = this.vy = 0; }
      return;
    }
    this.timeLeft -= dt; if (this.timeLeft <= 0) { this.score('Onda completa', 200, true); this.finishSession(); return; }
    // events per beach
    this.evT -= dt;
    if (this.evT <= 0) {
      this.evT = 2.2 + Math.random() * 2.5;
      if (mech === 'rocks') this.rocks.push({ x: W + 10, y: 0.25 + Math.random() * 0.6 });
      if (mech === 'classic' && Math.random() < 0.5) { this.surge = 1.4; this.pop('SEÇÃO!', 'a espuma acelerou'); }
      if (mech === 'big' && Math.random() < 0.6 && this.phase === 'ride') { this.vy -= 160; this.ty -= 40; this.pop('RAJADA!', ''); }
    }
    for (const r of this.rocks) r.x -= speed * 0.55 * dt; this.rocks = this.rocks.filter(r => r.x > -20);
    // --- control: mouse follows directly; stick/keys move the target
    const usingMouse = this.T - this.mouse.t < 1.5 && !inp.mx && !inp.my;
    if (usingMouse) { this.tx = this.mouse.x; this.ty = this.mouse.y; }
    else { this.tx += inp.mx * 240 * dt; this.ty += inp.my * 200 * dt; }
    if (mech === 'current') this.tx -= 22 * dt;
    this.tx = Math.max(this.curlX - 20, Math.min(388, this.tx)); this.ty = Math.max(30, Math.min(BASE - 4, this.ty));
    const a1 = inp.hit('action') || this.clicked === 1; const b1 = inp.hit('tool', 'run') || this.clicked === 2; const bHeld = inp.isHeld('tool', 'run');
    this.clicked = 0;
    if (this.phase === 'ride') {
      const maxV = this.long ? 200 : 270;
      const dx = this.tx - this.sx, dy = this.ty - this.sy;
      const want = Math.hypot(dx, dy); const k = Math.min(1, want / 30);
      const tvx = want > 1 ? dx / want * maxV * k : 0, tvy = want > 1 ? dy / want * maxV * k : 0;
      this.vx += (tvx - this.vx) * Math.min(1, dt * 8); this.vy += (tvy - this.vy) * Math.min(1, dt * 8);
      if (this.quality !== 'liso') this.vy += (Math.random() - 0.5) * (this.quality === 'maral' ? 260 : 140) * dt;
      this.sx += this.vx * dt; this.sy += this.vy * dt;
      const lip = this.lipY(this.sx);
      // launch over the lip
      if (this.sy < lip - 3) {
        if (this.vy < -90 && !this.long) { this.phase = 'air'; this.air = { vy: Math.max(-250, Math.min(-150, this.vy * 0.95)), trick: '', tt: 0, rot: 0, list: [] }; this.spray(this.sx, lip, 20, -1); this.g.audio.sfx('splash'); }
        else { this.sy = lip - 1; if (this.long && this.vy < -90) { this.score('Floater', 60); this.vy = 40; } }
      }
      if (this.sy > BASE - 3) this.sy = BASE - 3;
      this.ang = Math.atan2(this.vy, Math.abs(this.vx) + speed * 0.6) * 0.8;
      // points for riding close to the curl (power zone)
      const d = this.sx - this.curlX; const zone = Math.max(0, Math.min(1, 1 - (d - 20) / 170));
      this.pf += dt * (8 + 40 * zone) * (0.8 + this.size * 0.2); if (this.pf >= 1) { this.points += Math.floor(this.pf); this.pf -= Math.floor(this.pf); }
      this.hud.bar = zone;
      if (Math.random() < dt * 25) this.parts.push({ x: this.sx - 10, y: this.sy + 2, vx: -speed * 0.4, vy: -10 - Math.random() * 25, t: 0, life: 0.45, c: '#e8f8ff', s: 1 });
      // face tricks
      this.carveCd -= dt;
      if (a1 && this.carveCd <= 0) { this.carveCd = 0.45; if (this.long) this.score('Drop-knee', 70); else this.score(this.sy < lip + 12 ? 'Batida' : 'Rasgada', this.sy < lip + 12 ? 110 : 80); this.spray(this.sx, this.sy, 22, 1); }
      if (bHeld) {
        if (this.long) { this.nose = Math.min(1, this.nose + dt * 0.8); this.pf += dt * (this.nose > 0.9 ? 60 : 25) * (mech === 'calm' ? 2 : 1); if (this.nose > 0.9 && !this.used._ten) { this.used._ten = 1; this.score('Hang ten', 220, true); } else if (this.nose > 0.5 && !this.used._five) { this.used._five = 1; this.score('Hang five', 110); } }
        else { this.crouch = 1; if (d < 50) { this.tube += dt; this.pf += dt * 70 * (mech === 'tube' ? 2 : 1); if (this.tube > 0.8 && !this.used._tubeMsg) { this.used._tubeMsg = 1; this.pop('NO TUBO!', 'segura...'); } } }
      } else {
        if (this.tube > 1) this.score('Tubo', 150 + this.tube * 120 * (mech === 'tube' ? 2 : 1), true);
        if (this.nose > 0) { this.nose = Math.max(0, this.nose - dt * 2); if (this.nose === 0) { this.used._ten = 0; this.used._five = 0; } }
        this.tube = 0; this.used._tubeMsg = 0; this.crouch = 0;
      }
      if (b1 && !this.long && d >= 50) this.pop('...', 'o tubo é perto da espuma');
      // hazards
      for (const r of this.rocks) { const ry = this.lipY(r.x) + (BASE - this.lipY(r.x)) * r.y; if (Math.hypot(r.x - this.sx, ry - this.sy) < 10) { this.wipe('bateu na pedra!'); return; } }
      if (this.sx < this.curlX + 4) { this.wipe('a espuma te engoliu!'); return; }
    } else if (this.phase === 'air') {
      const a = this.air; a.vy += 430 * dt; this.sy += a.vy * dt; this.sx += (this.tx - this.sx) * dt * 1.5;
      if (a.trick) { a.tt -= dt; a.rot += dt * (a.trick === 'spin' ? 12.6 : 10.5); if (a.tt <= 0) { a.list.push(a.trick === 'spin' ? '360' : 'Mortal'); a.trick = ''; a.rot = 0; } }
      else if (a1) { a.trick = 'spin'; a.tt = 0.5; } else if (b1) { a.trick = 'flip'; a.tt = 0.6; }
      this.ang = a.vy * 0.002;
      const lip = this.lipY(this.sx);
      if (this.sy >= lip - 1 && a.vy > 0) {
        if (a.trick) { this.wipe('caiu no meio da manobra!'); return; }
        this.phase = 'ride'; this.sy = lip + 2; this.vy = 60; this.ty = this.sy + 20;
        if (a.list.length) { const name = a.list.length > 1 ? `Aéreo ${a.list.join(' + ')}` : `Aéreo ${a.list[0]}`; this.score(name, 140 * a.list.length + (a.list.length > 1 ? 100 : 0), true); }
        else this.score('Aéreo', 70);
        this.spray(this.sx, this.sy, 24, 1);
      }
    }
  }

  render(out: CanvasRenderingContext2D, OW: number, OH: number) {
    const x = this.x; const g = this.g; const t = this.T;
    const h = g.hour; const dusk = h > 16.3 && h < 18.8; const dawn = h < 7.2;
    // sky
    const sky = x.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, dusk ? '#f08a6a' : dawn ? '#f0b0a0' : '#5ab8f0'); sky.addColorStop(1, dusk ? '#ffd890' : dawn ? '#ffe8c0' : '#c8ecff');
    x.fillStyle = sky; x.fillRect(0, 0, W, 130);
    // sun
    const sy = dusk ? 96 : dawn ? 90 : 26; x.fillStyle = 'rgba(255,245,210,.25)'; this.disc(320, sy, 19); x.fillStyle = 'rgba(255,245,210,.35)'; this.disc(320, sy, 15); x.fillStyle = dusk ? '#ffe070' : '#fff8d8'; this.disc(320, sy, 11);
    // clouds
    for (const [cx, cy, sc] of this.clouds) this.cloud(cx, cy, sc, dusk);
    // gulls
    for (let i = 0; i < 3; i++) { const bx = (i * 130 + t * 14) % (W + 40) - 20, by = 40 + i * 12 + Math.sin(t + i) * 4; const f = Math.sin(t * 6 + i) > 0 ? 1 : 0; x.fillStyle = '#ffffff'; x.fillRect(bx, by, 2, 1); x.fillRect(bx - 2, by - f, 2, 1); x.fillRect(bx + 2, by - f, 2, 1); }
    // skyline + farol
    for (let i = 0; i < 32; i++) { const bw = 8 + (i * 37) % 9, bh = 8 + (i * 53) % 26; const bx = i * 13 - 10; x.fillStyle = dusk ? '#8a5a6a' : '#8aa8c4'; x.fillRect(bx, 122 - bh, bw, bh); x.fillStyle = dusk ? '#a87080' : '#a8c0d8'; x.fillRect(bx, 122 - bh, 2, bh); if (dusk) { x.fillStyle = '#ffe080'; for (let k = 0; k < 3; k++) if ((i + k) % 3 === 0) x.fillRect(bx + 3, 124 - bh + k * 6, 2, 2); } }
    x.fillStyle = '#f4f0e8'; x.fillRect(38, 92, 6, 30); x.fillStyle = '#2a2a34'; for (let k = 0; k < 3; k++) x.fillRect(38, 98 + k * 8, 6, 3); x.fillStyle = '#fff2a0'; x.fillRect(38, 87, 6, 5); x.fillStyle = '#2a2a34'; x.fillRect(37, 86, 8, 1);
    // boats
    for (let i = 0; i < 2; i++) { const bx = (i * 220 + t * 3) % (W + 40) - 20; x.fillStyle = '#f4f0e8'; x.fillRect(bx, 121, 10, 2); x.fillStyle = '#e8483a'; x.fillRect(bx + 4, 114, 1, 7); x.fillStyle = '#ffffff'; x.fillRect(bx + 5, 115, 4, 5); }
    // open sea with swell bands (posterized like a farm game)
    const seaCols = ['#2f8ec4', '#2a82b8', '#2476ac', '#1f6aa0', '#1a5e94', '#165488'];
    for (let i = 0; i < 6; i++) { x.fillStyle = seaCols[i]; x.fillRect(0, 122 + i * 12, W, 12); }
    x.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 50; i++) { const yy = 124 + (i * 17) % 70; const xx = ((i * 53 - t * (8 + yy * 0.1) - this.scroll * 0.15) % (W + 20) + W + 20) % (W + 20) - 10; x.fillRect(xx, yy, 4 + (i % 3) * 2, 1); }
    if (!dusk) { x.fillStyle = 'rgba(255,255,230,.7)'; for (let i = 0; i < 10; i++) { const xx = 300 + Math.sin(t * 2 + i * 3) * 30, yy = 124 + i * 4; x.fillRect(xx, yy, 2, 1); } }
    this.drawWave();
    // particles
    for (const p of this.parts) { x.globalAlpha = Math.max(0, 1 - p.t / p.life); x.fillStyle = p.c; x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
    x.globalAlpha = 1;
    // copy to the game canvas, integer-ish scale, pixel crisp
    out.imageSmoothingEnabled = false;
    const s = Math.min(OW / W, OH / H); const dw = Math.round(W * s), dh = Math.round(H * s);
    out.fillStyle = '#165488'; out.fillRect(0, 0, OW, OH);
    const ox = Math.round((OW - dw) / 2), oy = Math.round((OH - dh) / 2); this.map = { ox, oy, s: dw / W, el: out.canvas };
    out.drawImage(this.cv, ox, oy, dw, dh);
  }
  disc(cx: number, cy: number, r: number) { const x = this.x; for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); x.fillRect(cx - w, cy + yy, w * 2, 1); } }
  cloud(cx: number, cy: number, s: number, dusk: boolean) {
    const x = this.x; const c = dusk ? '#ffd0b8' : '#ffffff', d = dusk ? '#e8a090' : '#dceef8';
    const blobs: [number, number, number][] = [[0, 4, 7], [8, 0, 9], [18, 3, 8], [26, 6, 6]];
    for (const [bx, by, r] of blobs) { x.fillStyle = d; this.disc(Math.round(cx + bx * s), Math.round(cy + by * s + 2), Math.round(r * s)); }
    for (const [bx, by, r] of blobs) { x.fillStyle = c; this.disc(Math.round(cx + bx * s), Math.round(cy + by * s), Math.round(r * s)); }
  }
  drawWave() {
    const x = this.x; const t = this.T; const hp = this.hpx; const cX = this.curlX;
    const faceCols = ['#7ee0f0', '#5ccfe8', '#3cb8dc', '#2aa0cc', '#2288bc', '#1c72a8', '#185e94'];
    for (let sx = 0; sx < W; sx++) {
      const top = Math.round(this.lipY(sx) + Math.sin((sx + this.scroll) * 0.05 + t * 2) * (this.quality === 'liso' ? 0.6 : 1.6));
      const fh = BASE - top;
      if (sx >= cX) {
        for (let i = 0; i < faceCols.length; i++) { const y0 = Math.round(top + fh * i / faceCols.length), y1 = Math.round(top + fh * (i + 1) / faceCols.length); x.fillStyle = faceCols[i]; x.fillRect(sx, y0, 1, y1 - y0 + 1); }
        const wxx = sx + this.scroll;
        if ((Math.floor(wxx * 0.5)) % 7 === 0) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(sx, Math.round(top + 4 + ((wxx * 7) % Math.max(4, fh - 8))), 1, 1); }
        x.fillStyle = '#ffffff'; x.fillRect(sx, top - 1, 1, 2); if ((sx + Math.floor(t * 20)) % 5 === 0) x.fillRect(sx, top - 2, 1, 1); x.fillStyle = '#d8f4ff'; x.fillRect(sx, top + 1, 1, 1);
      } else {
        // whitewater mountain behind the curl
        const k = 1 - Math.min(1, (cX - sx) / 220); const wh = hp * (0.25 + 0.4 * k) + Math.sin(sx * 0.3 + t * 7) * 2 + Math.sin(sx * 0.11 - t * 3) * 3;
        const wt = Math.round(BASE - wh);
        x.fillStyle = '#bfe4f4'; x.fillRect(sx, wt, 1, BASE - wt); x.fillStyle = '#e6f6fd'; x.fillRect(sx, wt, 1, Math.round(wh * 0.55)); x.fillStyle = '#ffffff'; x.fillRect(sx, wt, 1, 2);
        if ((sx * 7 + Math.floor(t * 12)) % 11 === 0) x.fillRect(sx, wt - 2 - ((sx + Math.floor(t * 9)) % 4), 2, 2);
      }
    }
    x.fillStyle = '#165488'; x.fillRect(0, BASE, W, H - BASE);
    x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 24; i++) { const xx = ((i * 41 - this.scroll * 0.9) % W + W) % W; x.fillRect(xx, BASE + 4 + (i * 7) % 18, 6, 1); }
    // the curl: the lip rolls over in a spiral tube, with a foam ball at its base
    const lipTop = this.lipY(cX + 2); const hollow = this.terral || this.spot.mech === 'tube';
    const r = hp * (hollow ? 0.4 : 0.32); const ccx = cX - r * 0.1, ccy = lipTop + r;
    const circ = (cx: number, cy: number, rr: number) => { x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill(); };
    x.fillStyle = '#1c72a8'; circ(ccx, ccy, r);                 // inside of the tube
    x.fillStyle = '#145a8a'; circ(ccx + r * 0.22, ccy + r * 0.05, r * 0.68);
    x.fillStyle = '#0f4a76'; circ(ccx + r * 0.38, ccy + r * 0.1, r * 0.38);
    const lw = Math.max(6, r * 0.34);
    x.lineCap = 'round';
    x.strokeStyle = '#2aa0cc'; x.lineWidth = lw + 2; x.beginPath(); x.arc(ccx, ccy, r, -Math.PI / 2, Math.PI * 0.72, true); x.stroke();
    x.strokeStyle = '#5ccfe8'; x.lineWidth = lw; x.beginPath(); x.arc(ccx, ccy, r, -Math.PI / 2, Math.PI * 0.72, true); x.stroke();
    x.strokeStyle = '#9fe8f4'; x.lineWidth = Math.max(2, lw * 0.3); x.beginPath(); x.arc(ccx, ccy, r - lw * 0.25, -Math.PI / 2, Math.PI * 0.8, true); x.stroke();
    x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.beginPath(); x.arc(ccx, ccy, r + lw / 2, -Math.PI / 2, Math.PI * 0.75, true); x.stroke();
    x.lineCap = 'butt';
    // foam spitting from the lip tip
    const tipA = Math.PI * 0.72; const tx2 = ccx + Math.cos(tipA) * r, ty2 = ccy + Math.sin(tipA) * r;
    for (let i = 0; i < 10; i++) { const a = t * 6 + i; x.fillStyle = i % 2 ? '#ffffff' : '#e6f6fd'; x.fillRect(Math.round(tx2 + Math.cos(a) * 5), Math.round(ty2 + Math.sin(a * 1.3) * 4), 2, 2); }
    // foam ball where the lip lands, merging with the whitewater
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI + t * 0.8; const rr = r * (0.55 + 0.15 * Math.sin(t * 5 + i));
      const fx = ccx - r * 0.35 + Math.cos(a) * rr, fy = BASE - Math.abs(Math.sin(a)) * rr * 0.7;
      x.fillStyle = i % 3 ? '#ffffff' : '#d8f0fb'; circ(fx, fy, 3 + (i % 3));
    }
    x.fillStyle = '#e6f6fd'; x.fillRect(Math.round(ccx - r * 1.1), BASE - 4, Math.round(r * 1.6), 4);
    // rocks
    for (const r of this.rocks) { const ry = this.lipY(r.x) + (BASE - this.lipY(r.x)) * r.y; x.fillStyle = '#3a3630'; x.fillRect(r.x - 8, ry - 5, 16, 10); x.fillStyle = '#6a645a'; x.fillRect(r.x - 6, ry - 7, 10, 4); x.fillStyle = '#8a8478'; x.fillRect(r.x - 4, ry - 7, 4, 2); x.fillStyle = '#ffffff'; x.fillRect(r.x - 10, ry + 4, 20, 2); }
    // partner riding alongside
    if (this.partnerSheet && this.phase !== 'done') { const px = Math.min(380, Math.max(cX + 60, this.sx + 60 + Math.sin(t * 0.7) * 30)); const py = this.lipY(px) + (BASE - this.lipY(px)) * (0.45 + Math.sin(t * 1.3) * 0.25); this.rider(this.partnerSheet, px, py, Math.cos(t * 1.3) * 0.3, true, 0, 0, this.who === 'ele' ? 'ela' : 'ele'); }
    // the surfer
    if (this.phase === 'wipe') {
      const b = this.wipeT; this.board(this.sx + b * 50, this.sy - 20 + b * b * 40, b * 8, this.long, this.who);
      x.fillStyle = '#ffffff'; for (let i = 0; i < 10; i++) x.fillRect(this.sx - 10 + Math.random() * 20, this.sy - 4 + Math.random() * 8, 2, 2);
    } else {
      const flip = this.phase === 'air' && this.air.trick === 'flip';
      const rot = this.phase === 'air' ? (flip ? this.air.rot : 0) : 0;
      const squash = this.phase === 'air' && this.air.trick === 'spin' ? Math.cos(this.air.rot) : 1;
      this.rider(this.sheet, this.sx, this.sy, this.ang + rot, this.long, this.nose, this.crouch, this.who, squash);
    }
    // target marker (where you are steering)
    if (this.phase === 'ride' && this.T - this.mouse.t < 1.5) { x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(Math.round(this.tx) - 1, Math.round(this.ty), 3, 1); x.fillRect(Math.round(this.tx), Math.round(this.ty) - 1, 1, 3); }
  }
  boardAt(cx: number, cy: number, long: boolean, who: 'ele' | 'ela') {
    const x = this.x; const L = this.g.looks[who]; const col = BOARDS[(who === 'ele' && long ? L.board2 : L.board) ?? 0];
    const len = long ? 36 : 24; const half = len / 2;
    x.save(); x.translate(cx, cy);
    // fins under the tail
    x.fillStyle = '#26171c';
    if (long) { x.beginPath(); x.moveTo(-half + 3, 2); x.lineTo(-half + 9, 2); x.lineTo(-half + 4, 8); x.fill(); x.fillStyle = '#5a6a7a'; x.beginPath(); x.moveTo(-half + 4, 2); x.lineTo(-half + 8, 2); x.lineTo(-half + 5, 6); x.fill(); }
    else for (const fx of [-half + 2, -half + 6]) { x.fillStyle = '#26171c'; x.beginPath(); x.moveTo(fx, 2); x.lineTo(fx + 4, 2); x.lineTo(fx + 1, 6); x.fill(); x.fillStyle = '#e8e0d0'; x.fillRect(fx + 1, 3, 2, 1); }
    // outline + body with rocker (nose lifts)
    const shape = (ox: number, oy: number, grow: number, c: string) => {
      x.fillStyle = c; x.beginPath();
      x.moveTo(-half - grow + ox, -1 + oy);
      x.quadraticCurveTo(0 + ox, -3 - grow + oy, half - (long ? 4 : 2) + ox, -2 - grow + oy);
      x.quadraticCurveTo(half + grow + 1 + ox, -3 + oy, half + grow + ox, -4 - grow + oy);
      x.lineTo(half - 2 + ox, 1 + grow + oy);
      x.quadraticCurveTo(0 + ox, 2 + grow + oy, -half - grow + ox, 2 + grow + oy);
      x.closePath(); x.fill();
    };
    shape(0, 0, 1, '#26171c'); shape(0, 0, 0, col);
    x.fillStyle = shade(col, 0.35); x.fillRect(-half + 2, -2, len - 6, 1); // rail highlight
    x.fillStyle = shade(col, -0.3); x.fillRect(-half + 1, 1, len - 4, 1);  // bottom rail
    x.fillStyle = shade(col, -0.45); x.fillRect(-half + 3, -1, len - 8, 1); // stringer
    if (!long) { x.fillStyle = '#2a2a34'; x.fillRect(-half + 1, -2, 6, 2); x.fillStyle = '#4a4a54'; x.fillRect(-half + 2, -2, 1, 1); x.fillRect(-half + 4, -2, 1, 1); } // traction pad
    else { x.fillStyle = shade(col, 0.15); x.fillRect(-4, -2, 8, 1); x.fillStyle = '#e8483a'; x.fillRect(half - 9, -2, 2, 1); } // logo + nose stripe
    x.fillStyle = '#2a2a34'; x.fillRect(-half + 1, 0, 1, 1); // leash plug
    x.restore();
  }
  rider(sheet: CharSheet, cx: number, cy: number, ang: number, long: boolean, nose: number, crouch: number, who: 'ele' | 'ela', squash = 1) {
    const x = this.x; const half = (long ? 36 : 24) / 2;
    x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(ang); x.scale(squash || 0.15, 1);
    this.boardAt(0, 0, long, who);
    const fr = sheet.frames.right[4]; const ch = Math.round(fr.height * (1 - crouch * 0.18));
    const off = long ? nose * (half - 8) : 0;
    x.drawImage(fr, 0, 0, fr.width, fr.height, Math.round(-fr.width / 2 - 2 + off), -ch - 1, fr.width, ch);
    x.strokeStyle = '#1a1a22'; x.lineWidth = 1; x.beginPath(); x.moveTo(-half + 1, 0); x.quadraticCurveTo(-half - 3, 6, -5 + off, -3); x.stroke();
    x.restore();
  }
  board(cx: number, cy: number, ang: number, long: boolean, who: 'ele' | 'ela') { const x = this.x; x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(ang); this.boardAt(0, 0, long, who); x.restore(); }
}
