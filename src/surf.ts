// SURF — the heart of the game. Side view, pixel-crisp 400×225 scene.
// Physics: descending the face gives speed, climbing costs speed, pumping in the pocket accelerates.
// Maneuvers: cavada, batida, rasgada, aéreo (+giros), tubo, floater; long: hang five / hang ten, cross-step.
import { charSheet, shade, BOARDS, type CharSheet } from './art';
import type { Game } from './game';
import type { Input } from './input';

export type Mech = 'calm' | 'rocks' | 'tube' | 'current' | 'classic' | 'big';
export const SPOTS: Record<string, { name: string; size: [number, number]; peel: number; mech: Mech; desc: string }> = {
  porto: { name: 'Porto da Barra', size: [0.3, 0.6], peel: 22, mech: 'calm', desc: 'Marolinha lisa: o paraíso do long. Hang ten vale o dobro.' },
  barra: { name: 'Praia da Barra', size: [0.6, 1.3], peel: 50, mech: 'rocks', desc: 'Ponta do Farol: pedras na onda! Desvie com ↑↓.' },
  pedras: { name: 'Pedras do Farol', size: [1.2, 2.2], peel: 72, mech: 'tube', desc: 'Laje pesada e cavada: segure AÇÃO perto da espuma pra entrar no tubo.' },
  pituacu: { name: 'Praia de Pituaçu', size: [0.8, 1.5], peel: 54, mech: 'current', desc: 'Correnteza na remada e seções que fecham: bombeie!' },
  flamengo: { name: 'Praia do Flamengo', size: [1.0, 1.9], peel: 58, mech: 'classic', desc: 'Onda clássica de manobra. Sábado tem campeonato!' },
  ipitanga: { name: 'Ipitanga', size: [1.8, 3.0], peel: 66, mech: 'big', desc: 'Ondas grandes e rajadas de vento. Respeite o mar!' },
};
export function spotAtX(x: number) { return x < 6 ? 'pedras' : x < 18 ? 'barra' : x < 33 ? 'porto' : x < 53 ? 'barra' : x < 95 ? 'pituacu' : x < 120 ? 'flamengo' : 'ipitanga'; }

const W = 400, H = 225, BASE = 192, SX = 210; // screen x where the surfer sits
type Phase = 'set' | 'paddle' | 'drop' | 'ride' | 'air' | 'wipe' | 'done';
interface Pop { text: string; sub: string; t: number; big: boolean }
interface P { x: number; y: number; vx: number; vy: number; t: number; life: number; c: string; s: number }

export class SurfSession {
  hud = { title: '', score: '', msg: '', hint: '', bar: -1, bar2: -1, info: '', combo: '', notes: '', zone: 0.3, pop: '', popSub: '', popId: 0, popBig: false };
  cv = document.createElement('canvas'); x: CanvasRenderingContext2D;
  phase: Phase = 'set'; t = 0; T = 0;
  wave = 0; waves = 3; notes: number[] = []; points = 0; total = 0;
  size = 1; quality: 'liso' | 'mexido' | 'maral' = 'liso'; terral = false; hollow = false;
  // rider
  wx = 0; y = 0.9; v = 40; ang = -0.6; air = { vy: 0, spin: 0, h: 0 }; nose = 0; bal = 0; crouch = 0; tube = 0;
  curl = 0; power = 0; combo = 1; comboT = 0; used: Record<string, number> = {};
  lastAng = 0; turnDir = 0; prevTurn = 0; justTurned = false; minY = 1; maxY = 0; pumpT = 0; meter = 0; popX = 0; popDir = 1;
  rocks: { wx: number; y: number; passed?: boolean }[] = []; evT = 3; section = 0; gust = 0;
  pops: Pop[] = []; parts: P[] = [];
  wipeT = 0; boardFly = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
  sheet: CharSheet; partnerSheet: CharSheet | null; clouds: [number, number, number][] = [];
  long: boolean;

  constructor(public g: Game, public who: 'ele' | 'ela', public spotId: string, board: 'short' | 'long', public together: boolean, private onEnd: (score: number) => void) {
    this.x = this.cv.getContext('2d')!; this.cv.width = W; this.cv.height = H; this.x.imageSmoothingEnabled = false;
    this.long = board === 'long';
    const L = g.looks[who]; this.sheet = charSheet({ ...L, outfit: L.surfSuit ?? L.outfit, surf: true });
    const o = who === 'ele' ? 'ela' : 'ele'; const L2 = g.looks[o];
    this.partnerSheet = together && L2.surfSuit !== undefined ? charSheet({ ...L2, outfit: L2.surfSuit, surf: true }) : null;
    for (let i = 0; i < 6; i++) this.clouds.push([Math.random() * W, 12 + Math.random() * 50, 0.6 + Math.random()]);
    this.hud.title = `${this.spot.name} · ${this.long ? 'Long' : 'Prancinha'}`;
    this.nextWave();
  }
  get spot() { return SPOTS[this.spotId] ?? SPOTS.flamengo; }
  get hpx() { return Math.min(150, 34 + this.size * 40); } // wave height in pixels
  get skill() { return this.g.stats[this.who].saude / 100; }

  nextWave() {
    this.wave++; this.phase = 'set'; this.t = 0; this.points = 0; this.used = {}; this.combo = 1; this.power = 0; this.rocks = []; this.tube = 0;
    const [a, b] = this.spot.size; this.size = Math.round((a + Math.random() * (b - a)) * 10) / 10;
    const h = this.g.hour; const rain = this.g.raining;
    this.terral = h < 10 && !rain; this.quality = this.spot.mech === 'calm' ? 'liso' : rain ? 'mexido' : h < 10 ? 'liso' : h < 15 ? 'mexido' : 'maral';
    this.hollow = (this.terral || this.spot.mech === 'tube') && this.size >= 1;
    const vento = this.terral ? 'terral (onda cavada!)' : this.quality === 'maral' ? 'maral' : 'fraco';
    this.hud.info = `Onda ${this.wave}/${this.waves} · ${this.size.toFixed(1)}m · Mar ${this.quality} · Vento ${vento}`;
    this.hud.msg = 'Série chegando... reme! (aperte AÇÃO no ritmo)'; this.hud.hint = this.spot.desc; this.meter = 0;
  }
  pop(text: string, sub = '', big = false) { this.pops.push({ text, sub, t: 0, big }); if (this.pops.length > 3) this.pops.shift(); this.hud.pop = text; this.hud.popSub = sub; this.hud.popBig = big; this.hud.popId++; }
  spray(x: number, y: number, n: number, dir = -1, c = '#ffffff') { for (let i = 0; i < n; i++) this.parts.push({ x, y, vx: dir * (20 + Math.random() * 90) + (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 110, t: 0, life: 0.5 + Math.random() * 0.6, c, s: Math.random() < 0.3 ? 2 : 1 }); }
  trick(name: string, base: number) {
    const n = this.used[name] ?? 0; this.used[name] = n + 1;
    const variety = Math.pow(0.6, n); const pw = this.power >= 1 ? 2 : 1; const q = this.quality === 'liso' ? 1.2 : this.quality === 'maral' ? 0.9 : 1;
    const pts = Math.round(base * this.combo * variety * pw * q * (0.8 + this.size * 0.25));
    this.points += pts; this.combo = Math.min(4, this.combo + 0.4); this.comboT = 2.2; if (pw > 1) this.power = 0.3; else this.power = Math.min(1, this.power + 0.18);
    this.pop(name.toUpperCase() + '!', `+${pts}${pw > 1 ? ' · POTÊNCIA MÁXIMA' : ''}${n ? ' · repetida' : ''}`, base >= 250);
    this.g.audio.sfx(base >= 250 ? 'heart' : 'splash');
  }
  finishSession() {
    if (this.phase === 'done') return; this.phase = 'done';
    const best = [...this.notes].sort((a, b) => b - a).slice(0, 2); const sum = best.reduce((a, b) => a + b, 0);
    this.hud.msg = `Sessão: ${best.map(n => n.toFixed(1)).join(' + ')} = ${sum.toFixed(1)}`;
    setTimeout(() => this.onEnd(Math.round(sum * 100)), 2200);
  }
  endWave(clean: boolean) {
    const nota = Math.min(10, Math.round(10 * (1 - Math.exp(-this.points / (650 + this.size * 120))) * (clean ? 1 : 0.85) * 10) / 10);
    this.notes.push(nota); this.total += this.points;
    this.hud.notes = this.notes.map((n, i) => `Onda ${i + 1}: ${n.toFixed(1)}`).join('  ·  ');
    this.pop(`NOTA ${nota.toFixed(1)}`, clean ? 'onda completa' : 'caiu', true);
  }
  wipe(why: string) {
    this.phase = 'wipe'; this.wipeT = 0; this.hud.msg = why; this.g.audio.sfx('splash');
    this.boardFly = { x: SX, y: this.screenY(this.y), vx: 60 + Math.random() * 60, vy: -120, r: 0 };
    this.spray(SX, this.screenY(this.y), 30, 1); this.endWave(false);
  }
  screenY(y: number) { return BASE - y * this.faceAt(this.wx) ; }
  // face height (px) at world x relative to the curl
  faceAt(wx: number) { const d = wx - this.curl; if (d < 0) return this.hpx * 0.55; const shoulder = Math.max(0.4, 1 - Math.max(0, d - 90) / 420); return this.hpx * shoulder; }

  update(dt: number, inp: Input) {
    this.t += dt; this.T += dt;
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; } this.parts = this.parts.filter(p => p.t < p.life);
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < 1.6);
    for (const c of this.clouds) { c[0] -= dt * 4 * c[2]; if (c[0] < -40) c[0] = W + 20; }
    if (inp.hit('back', 'menu') && this.phase !== 'done') { this.finishSession(); return; }
    const sk = this.skill;
    if (this.phase === 'set') { if (this.t > 1.2) { this.phase = 'paddle'; this.t = 0; } }
    else if (this.phase === 'paddle') {
      const m = this.spot.mech; const need = 1 + this.size * 0.25;
      this.meter = Math.max(0, this.meter - dt * (m === 'current' ? 0.45 : 0.28));
      if (inp.action()) { this.meter += (this.long ? 0.16 : 0.12) + sk * 0.05; this.g.audio.sfx('splash'); this.spray(SX - 6, BASE - 4, 3, -1); }
      if (m === 'current' && Math.sin(this.T * 2) > 0.5) this.hud.msg = 'Correnteza puxando! Reme mais forte!';
      this.hud.bar = this.meter / need;
      if (this.meter >= need) { this.phase = 'drop'; this.t = 0; this.popX = 0; this.hud.bar = -1; this.hud.msg = 'DROPA! Aperte AÇÃO na faixa verde'; }
      else if (this.t > 5.5) { this.hud.msg = 'A onda passou... a próxima vem aí.'; this.hud.bar = -1; this.notes.push(0); this.hud.notes = this.notes.map((n, i) => `Onda ${i + 1}: ${n.toFixed(1)}`).join('  ·  '); this.afterWave(); }
    } else if (this.phase === 'drop') {
      const sp = (this.long ? 1.0 : 1.5) * (0.8 + this.size * 0.25);
      this.popX += this.popDir * dt * sp; if (this.popX > 1) { this.popX = 1; this.popDir = -1; } if (this.popX < 0) { this.popX = 0; this.popDir = 1; }
      this.hud.bar2 = this.popX; this.hud.zone = ((this.long ? 0.2 : 0.14) - this.size * 0.02 + sk * 0.04) * 2;
      if (inp.action()) {
        this.hud.bar2 = -1; const zone = (this.long ? 0.2 : 0.14) - this.size * 0.02 + sk * 0.04;
        if (Math.abs(this.popX - 0.5) < zone) {
          this.phase = 'ride'; this.t = 0; this.wx = 0; this.curl = -70; this.y = 0.92; this.v = 55; this.ang = -0.9; this.minY = 1; this.maxY = 0;
          this.hud.msg = ''; this.hud.hint = this.long ? '↑↓ linha · segure AÇÃO no pocket = andar até o bico · AÇÃO embaixo = cavada' : '↑↓ linha · AÇÃO no lip = batida · no ombro = rasgada · voe do lip = aéreo (AÇÃO gira) · segure AÇÃO perto da espuma = tubo';
          this.pop('DROP!', this.size >= 2 ? 'que bomba!' : ''); this.spray(SX, this.screenY(0.9), 14, -1);
        } else this.wipe(this.size >= 1.8 ? 'Vaca no drop! Caldo pesado!' : 'Caiu no drop!');
      }
    } else if (this.phase === 'ride') this.ride(dt, inp);
    else if (this.phase === 'air') this.airborne(dt, inp);
    else if (this.phase === 'wipe') {
      this.wipeT += dt; const b = this.boardFly; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 300 * dt; b.r += dt * 9; if (b.y > BASE + 10) { b.y = BASE + 10; b.vy *= -0.3; b.vx *= 0.6; }
      this.curl += this.spot.peel * dt;
      if (this.wipeT > 2) this.afterWave();
    }
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 1; }
    this.hud.combo = this.phase === 'ride' || this.phase === 'air' ? `Combo ×${this.combo.toFixed(1)}` : '';
    this.hud.score = `${this.points} pts`;
    if (this.phase === 'ride' || this.phase === 'air') this.hud.bar = this.power;
  }
  afterWave() { if (this.wave >= this.waves) this.finishSession(); else this.nextWave(); }

  ride(dt: number, inp: Input) {
    const sp = this.spot; const long = this.long; const hp = this.hpx;
    // steering: stick up/down sets the board angle
    const target = -inp.my * (long ? 0.8 : 1);
    this.ang += (target - this.ang) * Math.min(1, dt * (long ? 4 : 7));
    if (this.quality !== 'liso') this.ang += (Math.random() - 0.5) * dt * (this.quality === 'maral' ? 2.2 : 1.2);
    // gravity along the face + drag
    const slope = this.y > 0.05 ? 1 : 0.2;
    this.v += ((this.ang < 0 ? -this.ang * 120 : -this.ang * 50) * slope - this.v * 0.16 + 12) * dt;
    // pumping: changing direction quickly in the middle of the face
    const dirNow = this.ang > 0.2 ? 1 : this.ang < -0.2 ? -1 : 0;
    if (dirNow && dirNow !== this.turnDir) { if (this.turnDir && this.y > 0.25 && this.y < 0.85) this.v += 6 + this.skill * 4; this.prevTurn = this.turnDir; this.turnDir = dirNow; this.justTurned = true; } else this.justTurned = false;
    const vmax = (long ? 95 : 130) * (this.quality === 'mexido' ? 0.92 : 1) * (0.85 + this.size * 0.12);
    this.v = Math.max(18, Math.min(vmax, this.v));
    this.power = Math.min(1, this.power + dt * Math.max(0, this.v - 70) / 300);
    this.y += this.ang * dt * (0.8 + this.v / hp) * 1.5;
    this.wx += this.v * dt;
    // the wave peels
    let peel = sp.peel + (this.section > 0 ? 35 : 0); if (this.section > 0) this.section -= dt;
    this.curl += peel * dt;
    const d = this.wx - this.curl;
    // per-beach events
    this.evT -= dt;
    if (this.evT <= 0) {
      this.evT = 2.5 + Math.random() * 3;
      if (sp.mech === 'rocks') this.rocks.push({ wx: this.wx + 260, y: 0.15 + Math.random() * 0.7 });
      if (sp.mech === 'current' || (sp.mech === 'classic' && Math.random() < 0.35)) { this.section = 1.8; this.pop('SEÇÃO FECHANDO!', 'desça e bombeie'); }
      if (sp.mech === 'big' && Math.random() < 0.6) { this.gust = 0.5; this.y += 0.25; this.pop('RAJADA!', ''); }
    }
    if (this.gust > 0) this.gust -= dt;
    for (const r of this.rocks) if (!r.passed && Math.abs(r.wx - this.wx) < 7) { if (Math.abs(r.y - this.y) < 0.13) { this.wipe('Bateu na pedra!'); return; } r.passed = true; this.trick('Desvio da pedra', 70); }
    // trail spray
    if (Math.random() < dt * this.v * 0.25) this.parts.push({ x: SX - 8, y: this.screenY(this.y) + 2, vx: -this.v * 0.4, vy: -10 - Math.random() * 20, t: 0, life: 0.5, c: '#e8f8ff', s: 1 });
    // maneuvers
    this.minY = Math.min(this.minY, this.y); this.maxY = Math.max(this.maxY, this.y);
    const act = inp.action(); const hold = inp.isHeld('action');
    if (this.justTurned && this.turnDir === 1 && this.prevTurn === -1 && this.minY < 0.3 && this.v > 50) { this.trick('Cavada', 60 + this.v * 0.8); this.spray(SX, this.screenY(this.y), 10, -1); this.minY = 1; }
    if (this.justTurned && this.turnDir === -1 && this.prevTurn === 1 && this.maxY > 0.8 && this.v > 45) { this.trick(this.long ? 'Virada no lip' : 'Re-entrada', 50 + this.v * 0.5); this.maxY = 0; }
    if (long) {
      const pocket = this.y > 0.3 && this.y < 0.75;
      if (hold && pocket) this.nose = Math.min(1, this.nose + dt * 0.7); else this.nose = Math.max(0, this.nose - dt * 1.3);
      if (this.nose > 0.25) { this.bal += ((Math.random() - 0.5) * 3 + inp.mx * -2 + (pocket ? 0 : 1.5)) * dt; this.points += Math.round(dt * (this.nose > 0.9 ? 110 : 45) * (sp.mech === 'calm' ? 2 : 1)); }
      else this.bal *= 1 - dt * 2;
      if (this.nose > 0.92 && !this.used._ten) { this.used._ten = 1; this.trick('Hang ten', 220); }
      else if (this.nose > 0.5 && !this.used._five) { this.used._five = 1; this.trick('Hang five', 120); }
      if (Math.abs(this.bal) > 1) { this.wipe('Perdeu o equilíbrio no bico!'); return; }
      if (act && this.y < 0.3) { this.trick('Cavada de long', 90); this.spray(SX, this.screenY(this.y), 12, -1); }
      if (act && this.y > 0.75) { this.trick('Drop-knee', 110); this.ang = -0.6; }
    } else {
      if (act) {
        if (this.y > 0.8 && this.v > 60) { this.trick('Batida', 140 + this.v); this.ang = -0.9; this.spray(SX + 4, this.screenY(this.y) - 4, 26, 1); this.v *= 0.92; }
        else if (d > 200) { this.trick('Rasgada', 200); this.wx -= 40; this.curl -= 0; this.spray(SX, this.screenY(this.y), 22, 1); this.v *= 0.85; }
        else if (d < 0 + 20 && this.y > 0.5) { this.trick('Floater', 180); this.y = 0.9; }
      }
    }
    // tube: hollow waves, close to the curl, crouched
    if ((this.hollow || sp.mech === 'tube') && d > 0 && d < 34 && this.y > 0.25 && this.y < 0.75 && hold) {
      this.tube += dt; this.crouch = Math.min(1, this.crouch + dt * 4); this.points += Math.round(dt * 160 * this.size);
      if (this.tube > 0.6 && !this.used._tubeMsg) { this.used._tubeMsg = 1; this.pop('NO TUBO!', 'segura!'); }
    } else {
      if (this.tube > 0.8) { this.trick('Tubo', 200 + this.tube * 180); this.spray(SX, this.screenY(this.y), 30, 1, '#e8f8ff'); }
      this.tube = 0; this.crouch = Math.max(0, this.crouch - dt * 3);
    }
    // limits
    if (this.y > 1) {
      if (!long && this.v > 72 && this.ang > 0.4) { this.phase = 'air'; this.air = { vy: this.v * 1.2 * this.ang, spin: 0, h: 0 }; this.y = 1; this.pop('DECOLOU!', 'aperte AÇÃO pra girar'); return; }
      this.y = 1; this.v *= 1 - dt * 2; this.ang = Math.min(this.ang, 0);
      if (long && this.v < 30) { this.wipe('Ficou preso no lip!'); return; }
    }
    if (this.y < 0) { this.y = 0; this.v *= 1 - dt * 1.4; }
    if (d < -6 && sp.mech !== 'calm') { this.wipe('Engolido pela espuma! Caldo!'); return; }
    if (d < -6) this.curl = this.wx - 6;
    if (this.wx > 900 + this.size * 400) { this.trick('Onda completa', 120); this.endWave(true); this.phase = 'wipe'; this.wipeT = 1.2; this.hud.msg = 'Saiu da onda com estilo!'; this.boardFly = { x: -100, y: 0, vx: 0, vy: 0, r: 0 }; }
    this.lastAng = this.ang;
  }
  airborne(dt: number, inp: Input) {
    const a = this.air; a.h += a.vy * dt; a.vy -= 300 * dt; this.wx += this.v * dt; this.curl += this.spot.peel * dt;
    if (inp.action()) a.spin += 180;
    a.spin > 0 && (this.crouch = 1);
    if (a.h <= 0 && a.vy < 0) {
      const landed = inp.my >= -0.2 && a.spin % 360 === 0 || a.spin === 180 || a.spin === 540;
      if (landed) {
        const names: Record<number, string> = { 0: 'Aéreo', 180: 'Aéreo 180', 360: 'Aéreo 360', 540: 'Aéreo 540', 720: 'Aéreo 720' };
        this.trick(names[Math.min(720, a.spin)] ?? 'Aéreo', 250 + a.spin * 0.8); this.phase = 'ride'; this.y = 0.95; this.ang = -0.8; this.spray(SX, this.screenY(0.95), 24, 1);
      } else this.wipe('Não completou o giro! Caiu de costas.');
      this.crouch = 0;
    }
  }

  // ---------------------------------------------------------------- drawing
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
    for (let i = 0; i < 50; i++) { const yy = 124 + (i * 17) % 70; const xx = ((i * 53 - t * (8 + yy * 0.1) - this.wx * 0.15) % (W + 20) + W + 20) % (W + 20) - 10; x.fillRect(xx, yy, 4 + (i % 3) * 2, 1); }
    if (!dusk) { x.fillStyle = 'rgba(255,255,230,.7)'; for (let i = 0; i < 10; i++) { const xx = 300 + Math.sin(t * 2 + i * 3) * 30, yy = 124 + i * 4; x.fillRect(xx, yy, 2, 1); } }
    this.drawWave();
    // particles
    for (const p of this.parts) { x.globalAlpha = Math.max(0, 1 - p.t / p.life); x.fillStyle = p.c; x.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s); }
    x.globalAlpha = 1;
    // copy to the game canvas, integer-ish scale, pixel crisp
    out.imageSmoothingEnabled = false;
    const s = Math.min(OW / W, OH / H); const dw = Math.round(W * s), dh = Math.round(H * s);
    out.fillStyle = '#165488'; out.fillRect(0, 0, OW, OH);
    out.drawImage(this.cv, Math.round((OW - dw) / 2), Math.round((OH - dh) / 2), dw, dh);
  }
  disc(cx: number, cy: number, r: number) { const x = this.x; for (let yy = -r; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); x.fillRect(cx - w, cy + yy, w * 2, 1); } }
  cloud(cx: number, cy: number, s: number, dusk: boolean) {
    const x = this.x; const c = dusk ? '#ffd0b8' : '#ffffff', d = dusk ? '#e8a090' : '#dceef8';
    const blobs: [number, number, number][] = [[0, 4, 7], [8, 0, 9], [18, 3, 8], [26, 6, 6]];
    for (const [bx, by, r] of blobs) { x.fillStyle = d; this.disc(Math.round(cx + bx * s), Math.round(cy + by * s + 2), Math.round(r * s)); }
    for (const [bx, by, r] of blobs) { x.fillStyle = c; this.disc(Math.round(cx + bx * s), Math.round(cy + by * s), Math.round(r * s)); }
  }
  drawWave() {
    const x = this.x; const t = this.T; const hp = this.hpx;
    const riding = this.phase === 'ride' || this.phase === 'air' || this.phase === 'wipe';
    const camX = riding ? this.wx - SX : -SX + (this.phase === 'drop' ? 0 : -40 + this.t * 10);
    const curlSX = riding ? this.curl - camX : -80 + (this.phase === 'drop' ? 60 : this.t * 12);
    const faceCols = ['#7ee0f0', '#5ccfe8', '#3cb8dc', '#2aa0cc', '#2288bc', '#1c72a8', '#185e94'];
    // per column face
    for (let sx = 0; sx < W; sx++) {
      const wx = sx + camX; const d = sx - curlSX;
      let fh: number;
      if (!riding && this.phase !== 'drop') fh = hp * (0.25 + this.t * 0.12) * Math.max(0.3, 1 - Math.abs(sx - 200) / 320);
      else fh = d < 0 ? hp * 0.5 : hp * Math.max(0.4, 1 - Math.max(0, d - 90) / 420);
      fh = Math.min(hp, fh) + Math.sin(wx * 0.05 + t * 2) * (this.quality === 'liso' ? 0.5 : 1.5);
      const top = Math.round(BASE - fh);
      // stepped gradient bands
      const n = faceCols.length;
      for (let i = 0; i < n; i++) { const y0 = Math.round(top + fh * i / n), y1 = Math.round(top + fh * (i + 1) / n); x.fillStyle = faceCols[i]; x.fillRect(sx, y0, 1, y1 - y0 + 1); }
      // texture lines running along the face
      if ((Math.floor(wx * 0.5) + Math.floor(t * 4)) % 9 === 0) { const ly = top + ((wx * 7) % Math.max(4, fh - 4)); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(sx, Math.round(ly), 1, 1); }
      // lip foam
      if (d >= 0 && riding) { x.fillStyle = '#ffffff'; x.fillRect(sx, top - 1, 1, 2); if ((sx + Math.floor(t * 20)) % 5 === 0) x.fillRect(sx, top - 2, 1, 1); x.fillStyle = '#d8f4ff'; x.fillRect(sx, top + 1, 1, 1); }
      else if (!riding) { x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(sx, top, 1, 1); }
    }
    // flat water + whitewater ahead/behind
    x.fillStyle = '#165488'; x.fillRect(0, BASE, W, H - BASE);
    x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 30; i++) { const xx = ((i * 41 - (riding ? this.wx : t * 20) * 0.9) % W + W) % W; x.fillRect(xx, BASE + 4 + (i * 7) % 26, 6, 1); }
    if (riding) {
      // whitewater: a bubbling foam mountain behind the curl
      for (let sx = Math.max(0, Math.floor(curlSX - 260)); sx < Math.min(W, Math.ceil(curlSX)); sx++) {
        const k = 1 - Math.min(1, (curlSX - sx) / 260); const fh = hp * (0.2 + 0.45 * k) + Math.sin(sx * 0.3 + t * 7) * 2 + Math.sin(sx * 0.11 - t * 3) * 3;
        const top = Math.round(BASE - fh);
        x.fillStyle = '#bfe4f4'; x.fillRect(sx, top, 1, BASE - top);
        x.fillStyle = '#e6f6fd'; x.fillRect(sx, top, 1, Math.round(fh * 0.55));
        x.fillStyle = '#ffffff'; x.fillRect(sx, top, 1, 2);
        if ((sx * 7 + Math.floor(t * 12)) % 11 === 0) { x.fillStyle = '#ffffff'; x.fillRect(sx, top - 2 - ((sx + Math.floor(t * 9)) % 4), 2, 2); }
        if ((sx * 13 + Math.floor(t * 15)) % 17 === 0) { x.fillStyle = '#9fd2ea'; x.fillRect(sx, top + 4 + (sx % 9), 2, 1); }
      }
      // the lip: throws forward into a barrel on hollow waves, crumbles otherwise
      const lipTop = BASE - hp; const reach = this.hollow ? hp * 0.5 : hp * 0.18;
      x.fillStyle = '#185e94'; x.beginPath(); x.moveTo(curlSX + 4, lipTop + 4); x.quadraticCurveTo(curlSX - reach * 0.6, lipTop + reach * 0.2, curlSX - reach, BASE - hp * 0.12); x.lineTo(curlSX - reach + 10, BASE - hp * 0.12); x.quadraticCurveTo(curlSX - reach * 0.2, lipTop + hp * 0.35, curlSX + 10, lipTop + hp * 0.45); x.closePath(); x.fill();
      x.fillStyle = '#3cb8dc'; x.beginPath(); x.moveTo(curlSX + 8, lipTop - 1); x.quadraticCurveTo(curlSX - reach * 0.7, lipTop - 2, curlSX - reach, BASE - hp * 0.1); x.lineTo(curlSX - reach + 5, BASE - hp * 0.1); x.quadraticCurveTo(curlSX - reach * 0.45, lipTop + 6, curlSX + 8, lipTop + 7); x.closePath(); x.fill();
      x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.beginPath(); x.moveTo(curlSX + 10, lipTop - 1); x.quadraticCurveTo(curlSX - reach * 0.7, lipTop - 3, curlSX - reach, BASE - hp * 0.1); x.stroke();
      for (let i = 0; i < 14; i++) { const u = i / 14; const px = curlSX + 10 - (reach + 10) * u, py = lipTop - 2 + (BASE - hp * 0.1 - lipTop) * u * u; x.fillStyle = '#ffffff'; x.fillRect(Math.round(px + Math.sin(t * 9 + i) * 2), Math.round(py - 3 - Math.abs(Math.sin(t * 7 + i * 2)) * 4), 2, 2); }
      // explosion where the lip lands
      for (let i = 0; i < 12; i++) { const a = t * 5 + i * 0.7; x.fillStyle = i % 2 ? '#ffffff' : '#e6f6fd'; x.fillRect(Math.round(curlSX - reach + Math.cos(a) * 10), Math.round(BASE - hp * 0.12 - Math.abs(Math.sin(a * 1.3)) * 14), 3, 3); }
      // rocks
      for (const r of this.rocks) { const rx = r.wx - camX, ry = BASE - r.y * this.faceAt(r.wx); if (rx < -20 || rx > W + 20) continue; x.fillStyle = '#3a3630'; x.fillRect(rx - 8, ry - 5, 16, 10); x.fillStyle = '#6a645a'; x.fillRect(rx - 6, ry - 7, 10, 4); x.fillStyle = '#8a8478'; x.fillRect(rx - 4, ry - 7, 4, 2); x.fillStyle = '#ffffff'; x.fillRect(rx - 10, ry + 4, 20, 2); }
    }
    // partner surfing behind on the same wave
    if (this.partnerSheet && riding && this.phase !== 'wipe') { const py = 0.45 + Math.sin(t * 1.2) * 0.25; this.rider(this.partnerSheet, Math.max(curlSX + 30, SX - 70), BASE - py * hp * 0.85, -0.2 + Math.cos(t * 1.2) * 0.3, true, 0, 0, this.who === 'ele' ? 'ela' : 'ele'); }
    // the surfer
    if (this.phase === 'set' || this.phase === 'paddle') this.paddler(SX - 20 + this.meter * 20, BASE - 2 + Math.sin(t * 5) * 1.5);
    else if (this.phase === 'drop') this.rider(this.sheet, SX, BASE - hp * (0.6 + this.popX * 0.1), 0.5, this.long, 0, 0.5, this.who);
    else if (this.phase === 'ride') this.rider(this.sheet, SX, this.screenY(this.y), this.ang * 0.6, this.long, this.nose, this.crouch, this.who);
    else if (this.phase === 'air') this.rider(this.sheet, SX, BASE - hp - this.air.h * 0.6, 0.5 + this.air.spin * Math.PI / 180 * Math.min(1, (performance.now() % 1000) / 1000), this.long, 0, 1, this.who);
    else if (this.phase === 'wipe' && this.boardFly.x > -50) {
      const b = this.boardFly; this.board(b.x, b.y, b.r, this.long, this.who);
      x.strokeStyle = '#1a1a22'; x.lineWidth = 1; x.beginPath(); x.moveTo(b.x - 6, b.y); x.quadraticCurveTo((b.x + SX) / 2, BASE + 10, SX - 4, BASE + 4); x.stroke();
      x.fillStyle = '#ffffff'; for (let i = 0; i < 10; i++) x.fillRect(SX - 10 + Math.random() * 20, BASE - 4 + Math.random() * 8, 2, 2);
      if (this.wipeT > 0.8) { const f = this.sheet.frames.down[0]; x.drawImage(f, 0, 0, f.width, 14, SX - 10, BASE - 10, f.width, 14); }
    }
  }
  // detailed surfboard: rocker, rails, stringer, deck pad, fins, leash plug
  board(cx: number, cy: number, ang: number, long: boolean, who: 'ele' | 'ela') {
    const x = this.x; const L = this.g.looks[who]; const col = BOARDS[(who === 'ele' && long ? L.board2 : L.board) ?? 0];
    const len = long ? 36 : 24; const half = len / 2;
    x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(ang);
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
  rider(sheet: CharSheet, cx: number, cy: number, ang: number, long: boolean, nose: number, crouch: number, who: 'ele' | 'ela') {
    const x = this.x; const half = (long ? 36 : 24) / 2;
    this.board(cx, cy, ang, long, who);
    const fr = sheet.frames.right[crouch > 0.5 ? 4 : 4]; const ch = Math.round(fr.height * (1 - crouch * 0.18));
    const off = long ? nose * (half - 8) : 0;
    x.save(); x.translate(Math.round(cx), Math.round(cy)); x.rotate(ang);
    x.drawImage(fr, 0, 0, fr.width, fr.height, Math.round(-fr.width / 2 - 2 + off), -ch - 1, fr.width, ch);
    // leash from the tail plug to the back ankle
    x.strokeStyle = '#1a1a22'; x.lineWidth = 1; x.beginPath(); x.moveTo(-half + 1, 0); x.quadraticCurveTo(-half - 3, 6, -5 + off, -3); x.stroke();
    x.restore();
    // spray off the rail when carving
    if (this.phase === 'ride' && Math.abs(this.ang) > 0.5 && Math.random() < 0.6) this.parts.push({ x: cx - 6, y: cy, vx: -30 - Math.random() * 40, vy: -40 - Math.random() * 50, t: 0, life: 0.45, c: '#ffffff', s: 1 });
  }
  paddler(cx: number, cy: number) {
    const x = this.x; this.board(cx, cy, 0, this.long, this.who);
    const fr = this.sheet.frames.right[Math.floor(this.T * 6) % 2 ? 1 : 3];
    x.save(); x.translate(Math.round(cx), Math.round(cy) - 3); x.rotate(Math.PI / 2);
    x.drawImage(fr, -fr.width / 2, -fr.height / 2 - 2, fr.width, fr.height); x.restore();
    if (Math.floor(this.T * 4) % 2) { x.fillStyle = '#ffffff'; x.fillRect(cx - 4, cy + 1, 2, 2); x.fillRect(cx + 4, cy + 1, 2, 2); }
  }
}
