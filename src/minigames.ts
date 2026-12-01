// Side-view minigames: surf (couple), vôlei (ele), natação (ela).
import type { Game } from './game';
import type { Input } from './input';
import { shade, BOARDS } from './art';

export type MiniKind = 'surf' | 'volei' | 'nado';
interface Pop { text: string; t: number; x: number; y: number }

// Each beach surfs differently
export type Mech = 'calm' | 'rocks' | 'tube' | 'current' | 'classic' | 'big';
export const SPOTS: Record<string, { name: string; size: number; curl: number; mech: Mech; desc: string }> = {
  porto: { name: 'Porto da Barra', size: 1, curl: 12, mech: 'calm', desc: 'Marolinha calma: perfeita pro long. Hang ten vale o dobro e a espuma não te pega.' },
  barra: { name: 'Praia da Barra', size: 2, curl: 40, mech: 'rocks', desc: 'Ponta do Farol: desvie das pedras na onda (↑↓). Cada pedra passada dá pontos.' },
  pedras: { name: 'Pedras do Farol', size: 3, curl: 58, mech: 'tube', desc: 'Laje pesada e tubular: fique PERTO da espuma pra pontuar no tubo, sem deixar ela te engolir.' },
  pituacu: { name: 'Praia de Pituaçu', size: 2, curl: 40, mech: 'current', desc: 'Correnteza puxando na remada e seções que fecham: desça a onda pra ganhar velocidade!' },
  flamengo: { name: 'Praia do Flamengo', size: 3, curl: 48, mech: 'classic', desc: 'Onda clássica de manobra. Sábado tem campeonato!' },
  ipitanga: { name: 'Ipitanga', size: 4, curl: 54, mech: 'big', desc: 'Ondas grandes: remada difícil, rajadas de vento, pontos em dobro.' },
};
export function spotAtX(x: number) { return x < 6 ? 'pedras' : x < 18 ? 'barra' : x < 33 ? 'porto' : x < 53 ? 'barra' : x < 95 ? 'pituacu' : x < 120 ? 'flamengo' : 'ipitanga'; }

export class Minigame {
  hud = { title: '', score: '', msg: '', hint: '', bar: -1, bar2: -1 };
  score = 0; t = 0; done = false; pops: Pop[] = [];
  // surf
  phase: 'paddle' | 'pop' | 'ride' | 'wipe' | 'end' = 'paddle'; wave = 0; waves = 3; size = 1;
  meter = 0; popX = 0; popDir = 1; h = 0.5; v = 1; d = 80; nose = 0; balance = 0; trickCd = 0; combo = 1; rideT = 0; scroll = 0; air = 0;
  spray: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  // volei
  px = 90; ball = { x: 300, y: 60, vx: -90, vy: -60 }; lives = 3; serveT = 1; hitCd = 0;
  // nado
  spot = SPOTS.flamengo; rocks: { x: number; h: number; hit?: boolean }[] = []; ev = 0; evT = 0; drift = 0;
  dist = 0; ring = 1; strokes = 0; spd = 0; perfect = 0;

  constructor(public g: Game, public who: 'ele' | 'ela', public kind: MiniKind, public opt: { spot?: string; board?: 'short' | 'long'; together: boolean }, private onEnd: (score: number) => void) {
    if (kind === 'surf') { this.spot = SPOTS[opt.spot ?? 'flamengo'] ?? SPOTS.flamengo; this.size = this.spot.size; this.hud.title = `${this.spot.name} · ${opt.board === 'short' ? 'Prancinha' : 'Long'}`; this.startWave(); }
    if (kind === 'volei') { this.hud.title = `Vôlei de praia · ${g.names.ele} x Léo`; this.hud.hint = 'Mova-se pra baixo da bola e aperte AÇÃO pra rebater'; }
    if (kind === 'nado') { this.hud.title = `Natação no Porto da Barra · ${g.names.ela}`; this.hud.hint = 'Aperte AÇÃO quando o círculo encostar no anel'; }
  }
  pop(text: string, x = 200, y = 60) { this.pops.push({ text, t: 0, x, y }); }
  finish() { if (this.done) return; this.done = true; this.phase = 'end'; setTimeout(() => this.onEnd(Math.round(this.score)), 1600); }

  update(dt: number, inp: Input) {
    this.t += dt; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < 1.2);
    for (const s of this.spray) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 200 * dt; } this.spray = this.spray.filter(s => s.t < 0.8);
    if (inp.hit('back', 'menu')) { this.finish(); return; }
    if (this.done) return;
    if (this.kind === 'surf') this.surf(dt, inp); else if (this.kind === 'volei') this.volei(dt, inp); else this.nado(dt, inp);
    this.hud.score = `${Math.round(this.score)} pts`;
  }

  // ---------------------------------------------------------------- SURF
  startWave() { this.phase = 'paddle'; this.meter = 0; this.t = 0; this.h = 0.45; this.v = 1; this.d = 90; this.nose = 0; this.balance = 0; this.rideT = 0; this.combo = 1; this.air = 0; this.wave++; this.rocks = []; this.ev = 0; this.evT = 2 + Math.random() * 3; this.drift = 0; this.hud.msg = `Onda ${this.wave}/${this.waves}: reme! (aperte AÇÃO várias vezes)`; this.hud.hint = this.spot.desc; }
  surf(dt: number, inp: Input) {
    const long = this.opt.board === 'long'; const sk = this.g.stats[this.who].saude / 100;
    if (this.phase === 'paddle') {
      const m = this.spot.mech; const decay = m === 'current' ? 0.4 : m === 'big' ? 0.3 : m === 'calm' ? 0.15 : 0.25; const gain = (m === 'big' ? 0.075 : m === 'calm' ? 0.16 : 0.11) + sk * 0.04;
      this.meter = Math.max(0, this.meter - dt * decay); if (inp.action()) { this.meter += gain; this.g.audio.sfx('splash'); }
      if (m === 'current') { this.drift += dt; if (Math.sin(this.drift * 2) > 0.6) this.hud.msg = 'A correnteza tá puxando! Reme mais forte!'; }
      this.hud.bar = this.meter;
      if (this.meter >= 1) { this.phase = 'pop'; this.popX = 0; this.t = 0; this.hud.msg = 'Fique de pé! Aperte AÇÃO na faixa verde'; }
      else if (this.t > 5) { this.hud.msg = 'A onda passou...'; this.phase = 'wipe'; this.t = 0; }
    } else if (this.phase === 'pop') {
      this.popX += this.popDir * dt * (long ? 1.1 : 1.6); if (this.popX > 1) { this.popX = 1; this.popDir = -1; } if (this.popX < 0) { this.popX = 0; this.popDir = 1; }
      this.hud.bar = -1; this.hud.bar2 = this.popX;
      if (inp.action()) {
        const zone = long ? 0.2 : 0.13; this.hud.bar2 = -1;
        if (Math.abs(this.popX - 0.5) < zone) { this.phase = 'ride'; this.t = 0; this.pop('DE PÉ!'); this.hud.msg = ''; this.hud.hint = long ? '↑↓ no pocket · SEGURE AÇÃO pra andar até o bico (hang ten)' : '↑↓ desce e sobe a onda · AÇÃO no lip = batida · no topo = aéreo'; this.g.audio.sfx('pick'); }
        else { this.hud.msg = 'Caiu no drop! Vaca!'; this.phase = 'wipe'; this.t = 0; this.g.audio.sfx('splash'); }
      }
    } else if (this.phase === 'ride') {
      this.rideT += dt; const mech = this.spot.mech; let curl = this.spot.curl;
      // per-beach events
      this.evT -= dt;
      if (this.evT <= 0) {
        this.evT = 2.5 + Math.random() * 3;
        if (mech === 'rocks') this.rocks.push({ x: 440, h: 0.15 + Math.random() * 0.75 });
        if (mech === 'current') { this.ev = 2; this.pop('SEÇÃO FECHANDO! DESÇA!', 220, 50); }
        if (mech === 'big') { this.ev = 0.6; this.h += 0.35; this.pop('RAJADA!', 220, 50); }
      }
      if (this.ev > 0) { this.ev -= dt; if (mech === 'current') curl += 25; }
      for (const r of this.rocks) { r.x -= (this.v + 30) * dt; if (!r.hit && Math.abs(r.x - 260) < 8) { if (Math.abs(r.h - this.h) < 0.14) { this.hud.msg = 'Bateu na pedra! Ai!'; this.phase = 'wipe'; this.t = 0; this.g.audio.sfx('rock'); return; } r.hit = true; const pp = 40 * this.size; this.score += pp; this.pop('DESVIOU! +' + pp, 260, 60); } }
      this.rocks = this.rocks.filter(r => r.x > -40);
      if (mech === 'tube' && this.d > 0 && this.d < 28) { this.score += dt * 160; if (Math.random() < dt * 1.5) this.pop('NO TUBO!', 240, 50); }
      if (mech === 'big') this.score += dt * 10;
      const up = -inp.my; this.h += up * dt * (long ? 0.9 : 1.4);
      // gravity: descending gives speed, climbing costs speed
      this.v += (-up * (long ? 30 : 45) + (0.5 - this.h) * 20) * dt; this.v = Math.max(10, Math.min(long ? 70 : 95, this.v * (1 - dt * 0.15) + dt * 6));
      if (this.air > 0) { this.air -= dt; this.h = 1.1 + Math.sin(this.air * 3) * 0.2; if (this.air <= 0) { this.h = 0.8; this.pop('AÉREO! +' + Math.round(300 * this.combo)); this.score += 300 * this.combo; this.combo += 0.5; } }
      this.d += (this.v - curl) * dt;
      this.scroll += this.v * dt;
      if (Math.random() < dt * 30) this.spray.push({ x: 260, y: this.faceY(this.h) + 4, vx: -40 - Math.random() * 60, vy: -40 - Math.random() * 60, t: 0 });
      this.trickCd -= dt;
      if (long) {
        const pocket = this.h > 0.3 && this.h < 0.7;
        if (inp.isHeld('action')) { this.nose = Math.min(1, this.nose + dt * 0.8); } else this.nose = Math.max(0, this.nose - dt * 1.2);
        if (this.nose > 0.3) {
          this.balance += (Math.random() - 0.5) * dt * 3 + (pocket ? 0 : Math.sign(this.h - 0.5) * dt * 0.8) + inp.mx * dt * 1.5;
          if (pocket) this.score += dt * (this.nose > 0.9 ? 120 : 50) * this.size * (this.spot.mech === 'calm' ? 2 : 1);
          if (this.nose > 0.9 && Math.random() < dt * 1.2) this.pop(this.nose > 0.95 ? 'HANG TEN!' : 'HANG FIVE!', 220, 50);
        } else this.balance *= 1 - dt * 2;
        this.hud.bar = Math.abs(this.balance) > 0.01 ? 0.5 + this.balance / 2 : -1;
        if (Math.abs(this.balance) > 1) { this.hud.msg = 'Perdeu o equilíbrio!'; this.phase = 'wipe'; this.t = 0; this.g.audio.sfx('splash'); return; }
        this.score += dt * 10 * this.size;
      } else {
        this.score += dt * 8 * this.size;
        if (inp.action() && this.trickCd <= 0) {
          this.trickCd = 0.5;
          if (this.h > 0.95) { this.air = 0.9; this.g.audio.sfx('pick'); }
          else if (this.h > 0.7) { const p = Math.round(120 * this.combo * this.size * (this.spot.mech === 'calm' ? 0.5 : 1)); this.score += p; this.combo += 0.3; this.pop('BATIDA! +' + p); for (let i = 0; i < 14; i++) this.spray.push({ x: 260, y: this.faceY(this.h), vx: (Math.random() - 0.2) * 120, vy: -60 - Math.random() * 80, t: 0 }); this.g.audio.sfx('splash'); }
          else if (this.h < 0.35) { const p = Math.round(60 * this.combo); this.score += p; this.pop('CAVADA! +' + p); }
          else this.pop('...');
        }
      }
      if (this.h > 1.06 && this.air <= 0) { if (long) { this.hud.msg = 'Passou do lip! Caiu por trás.'; this.phase = 'wipe'; this.t = 0; return; } this.h = 1.06; }
      if (this.h < 0) { this.h = 0; this.v *= 1 - dt * 2; }
      if (this.d < 0 && this.spot.mech === 'calm') this.d = 10;
      if (this.d < 0) { this.hud.msg = 'Engolido pela espuma! Caldo!'; this.phase = 'wipe'; this.t = 0; this.g.audio.sfx('splash'); return; }
      if (this.rideT > 14 + this.size * 4) { const b = Math.round(100 * this.size); this.score += b; this.pop('ONDA COMPLETA! +' + b); this.hud.msg = 'Saiu da onda com estilo!'; this.phase = 'wipe'; this.t = 0; }
    } else if (this.phase === 'wipe') {
      this.hud.bar = -1; this.hud.bar2 = -1;
      if (this.t > 1.6) { if (this.wave >= this.waves) { this.hud.msg = `Fim da sessão: ${Math.round(this.score)} pontos!`; this.finish(); } else this.startWave(); }
    }
  }
  faceY(h: number) { return 170 - h * (40 + this.size * 15); }

  // ---------------------------------------------------------------- VÔLEI
  volei(dt: number, inp: Input) {
    const b = this.ball; const ground = 180; const speedUp = 1 + this.score * 0.04;
    this.px += inp.mx * dt * (110 + this.g.stats.ele.saude * 0.6); this.px = Math.max(20, Math.min(190, this.px));
    this.hitCd -= dt;
    if (this.serveT > 0) { this.serveT -= dt; b.x = 330; b.y = 100; if (this.serveT <= 0) { b.vx = -(90 + Math.random() * 50) * speedUp; b.vy = -140; } return; }
    b.vy += 160 * dt * speedUp; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x > 200 && b.vx > 0 && b.x > 300 + Math.random() * 20) { b.vx = -(80 + Math.random() * 70) * speedUp; b.vy = -150 - Math.random() * 40; } // Léo devolve
    if (inp.action() && this.hitCd <= 0 && b.x < 205) {
      this.hitCd = 0.35; const dx = b.x - this.px, dy = b.y - (ground - 30);
      if (Math.abs(dx) < 22 && Math.abs(dy) < 30) {
        const spike = b.y < ground - 50 && this.px > 150;
        b.vx = spike ? 260 : 120 + Math.random() * 40; b.vy = spike ? 40 : -170; this.score += spike ? 2 : 1;
        this.pop(spike ? 'CORTADA!' : ['MANCHETE!', 'TOQUE!', 'BOA!'][Math.floor(Math.random() * 3)], this.px, ground - 70); this.g.audio.sfx('rock');
      }
    }
    if (b.y > ground) {
      if (b.x < 200) { this.lives--; this.pop('Caiu!', b.x, ground - 30); this.g.audio.sfx('fail'); if (this.lives <= 0) { this.hud.msg = `Fim de jogo: ${this.score} pontos`; this.finish(); return; } }
      else { this.score += 1; this.pop('PONTO!', b.x, ground - 30); }
      this.serveT = 1;
    }
    this.hud.msg = '❤'.repeat(this.lives);
  }

  // ---------------------------------------------------------------- NATAÇÃO
  nado(dt: number, inp: Input) {
    const total = 100;
    this.ring -= dt * (0.9 + this.strokes * 0.01); if (this.ring < -0.25) { this.ring = 1; this.spd *= 0.6; this.pop('Fora do ritmo', 200, 60); }
    if (inp.action()) {
      const err = Math.abs(this.ring);
      if (err < 0.08) { this.spd += 7; this.perfect++; this.score += 30; this.pop('PERFEITO!', 200, 60); }
      else if (err < 0.2) { this.spd += 4; this.score += 10; this.pop('Boa braçada', 200, 60); }
      else { this.spd *= 0.7; this.pop('Engasgou!', 200, 60); }
      this.ring = 1; this.strokes++; this.g.audio.sfx('splash');
    }
    this.spd = Math.max(0, Math.min(30 + this.g.stats.ela.saude * 0.15, this.spd - dt * 3));
    this.dist += this.spd * dt * 0.35;
    this.hud.bar = this.dist / total; this.hud.msg = `${Math.min(total, Math.round(this.dist))} m de ${total} m · ${this.t.toFixed(1)} s`;
    if (this.dist >= total) { const bonus = Math.max(0, Math.round((60 - this.t) * 15)); this.score += bonus; this.hud.msg = `Chegou! ${this.t.toFixed(1)} s · bônus ${bonus}`; this.finish(); }
    else if (this.t > 90) { this.hud.msg = 'Cansou... fim do treino.'; this.finish(); }
  }

  // ---------------------------------------------------------------- render (internal canvas 400×225 logic)
  render(x: CanvasRenderingContext2D, W: number, H: number) {
    x.save(); const s = Math.min(W / 400, H / 225); x.translate((W - 400 * s) / 2, (H - 225 * s) / 2); x.scale(s, s);
    if (W / s > 400 || H / s > 225) { x.fillStyle = '#000'; }
    const day = this.g.daylight; const sunset = this.g.hour > 16;
    // sky
    const sky = x.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, sunset ? '#e8786a' : day > 0.5 ? '#5ab0e8' : '#1a2a5a'); sky.addColorStop(1, sunset ? '#ffd08a' : day > 0.5 ? '#bfe6ff' : '#3a4a7a');
    x.fillStyle = sky; x.fillRect(-200, 0, 800, 125);
    x.fillStyle = sunset ? '#fff0a0' : '#fffbe0'; x.beginPath(); x.arc(320, sunset ? 100 : 30, 14, 0, 7); x.fill();
    // Salvador skyline + farol
    x.fillStyle = sunset ? '#7a4a5a' : '#6a8aa8';
    for (let i = 0; i < 30; i++) { const bw = 8 + (i * 37) % 10, bh = 10 + (i * 53) % 28; x.fillRect(i * 14 - 20, 118 - bh, bw, bh); }
    x.fillStyle = '#f4f0e8'; x.fillRect(40, 92, 5, 26); x.fillStyle = '#2a2a34'; x.fillRect(40, 98, 5, 3); x.fillRect(40, 106, 5, 3); x.fillStyle = '#fff2a0'; x.fillRect(40, 88, 5, 4);
    // sea
    const sea = x.createLinearGradient(0, 118, 0, 225); sea.addColorStop(0, '#2a7ab0'); sea.addColorStop(1, '#0f3f6a');
    x.fillStyle = sea; x.fillRect(-200, 118, 800, 120);
    for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(((i * 47 - this.scroll * 0.3) % 440 + 440) % 440 - 20, 122 + (i * 13) % 90, 8, 1); }
    if (this.kind === 'surf') this.renderSurf(x); else if (this.kind === 'volei') this.renderVolei(x); else this.renderNado(x);
    for (const p of this.spray) { x.fillStyle = `rgba(255,255,255,${1 - p.t})`; x.fillRect(p.x, p.y, 2, 2); }
    x.restore();
  }
  private surfer(x: CanvasRenderingContext2D, who: 'ele' | 'ela', cx: number, cy: number, ang: number, lying: boolean, long: boolean) {
    const a = who === 'ele' ? this.g.ele : this.g.ela; const fr = a.sheet.frames.right[lying ? 0 : 4];
    x.save(); x.translate(cx, cy); x.rotate(ang);
    const bl = long ? 30 : 18; const L = this.g.looks[who]; x.fillStyle = BOARDS[(who === 'ele' && long ? L.board2 : L.board) ?? 0]; x.fillRect(-bl / 2, -2, bl, 3); x.fillStyle = '#26171c'; x.fillRect(-bl / 2, 1, bl, 1);
    if (lying) { x.rotate(Math.PI / 2); x.drawImage(fr, -fr.width / 2 - 4, -fr.height + 8); }
    else x.drawImage(fr, -fr.width / 2 + (long ? this.nose * 10 : 0), -fr.height + 1);
    x.restore();
  }
  private renderSurf(x: CanvasRenderingContext2D) {
    const base = 175, H = 40 + this.size * 15, lipX = 260;
    // wave face
    const face = x.createLinearGradient(0, base - H, 0, base);
    face.addColorStop(0, '#7ad8e0'); face.addColorStop(0.5, '#2a90b8'); face.addColorStop(1, '#1a5a8a');
    const riding = this.phase === 'ride' || this.phase === 'wipe';
    const curlX = riding ? Math.max(-40, 260 - this.d * 1.2) : -60;
    x.fillStyle = face; x.beginPath(); x.moveTo(-40, base + 10);
    for (let i = -40; i <= 440; i += 4) { const k = Math.exp(-Math.pow((i - 230) / 220, 2)); x.lineTo(i, base - H * (0.15 + 0.85 * k) + Math.sin(i * 0.05 + this.t * 2) * 2); }
    x.lineTo(440, base + 10); x.closePath(); x.fill();
    // face texture lines scrolling with speed
    x.fillStyle = 'rgba(255,255,255,.3)';
    for (let i = 0; i < 30; i++) { const lx = ((i * 31 - this.scroll) % 420 + 420) % 420 - 10; const ly = base - 6 - (i % 6) * H / 7; x.fillRect(lx, ly, 10, 1); }
    // lip foam
    x.fillStyle = '#ffffff'; for (let i = -40; i < 440; i += 3) { const k = Math.exp(-Math.pow((i - 230) / 220, 2)); if (k > 0.5) x.fillRect(i, base - H * (0.15 + 0.85 * k) - 1 + Math.sin(i + this.t * 9), 3, 2); }
    // white water (the curl chasing you)
    if (riding) {
      x.fillStyle = '#f4fbff'; for (let i = 0; i < 80; i++) { const fx = curlX - Math.random() * 200, fy = base - Math.random() * H * 1.1; x.globalAlpha = 0.5 + Math.random() * 0.5; x.fillRect(fx, fy, 3 + Math.random() * 4, 3); }
      x.globalAlpha = 1; x.fillStyle = '#e8f6ff'; x.beginPath(); x.arc(curlX, base - H * 0.6, H * 0.45, 0, 7); x.fill();
    }
    for (const r of this.rocks) { const ry = this.faceY(r.h); x.fillStyle = '#4a4640'; x.fillRect(r.x - 7, ry - 5, 14, 9); x.fillStyle = '#7a746c'; x.fillRect(r.x - 5, ry - 6, 8, 4); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(r.x - 9, ry + 3, 18, 2); }
    if (this.spot.mech === 'tube' && riding) { x.fillStyle = 'rgba(20,80,120,.35)'; x.beginPath(); x.ellipse(curlX + 40, base - H * 0.55, 90, H * 0.6, 0, -Math.PI / 2, Math.PI / 2); x.fill(); }
    // flat water in front
    x.fillStyle = '#1a5a8a'; x.fillRect(-40, base + 8, 480, 60);
    const long = this.opt.board === 'long'; const who = this.who;
    if (this.opt.together && riding) { const ph = Math.max(0.2, Math.min(0.9, this.h - 0.15)); this.surfer(x, who === 'ele' ? 'ela' : 'ele', lipX - 50, this.faceY(ph) + 2, -0.2, false, true); }
    if (this.phase === 'paddle' || this.phase === 'pop') {
      const bob = Math.sin(this.t * 4) * 2; const wx = this.phase === 'pop' ? 230 : 180 + this.meter * 40;
      this.surfer(x, who, wx, base - (this.phase === 'pop' ? H * 0.6 : 10) + bob, this.phase === 'pop' ? 0.3 : 0, this.phase === 'paddle', long);
    } else if (this.phase === 'ride') {
      const slope = (-0.5 + this.h) * 0.6; this.surfer(x, who, lipX, this.faceY(Math.min(this.h, 1.3)) + 2, -0.25 + slope * 0.3 - (this.air > 0 ? this.air * 2 : 0), false, long);
    }
    this.drawPops(x);
  }
  private renderVolei(x: CanvasRenderingContext2D) {
    const ground = 180;
    x.fillStyle = '#ead6a2'; x.fillRect(-200, 150, 800, 100); x.fillStyle = '#dcc488'; for (let i = 0; i < 60; i++) x.fillRect((i * 37) % 400, 155 + (i * 23) % 60, 3, 1);
    x.fillStyle = '#e8e0d0'; x.fillRect(199, 110, 2, 70); x.fillStyle = 'rgba(255,255,255,.7)'; for (let j = 112; j < 134; j += 3) x.fillRect(200 - 1, j, 2, 1); x.fillRect(196, 110, 8, 2);
    const ele = this.g.ele.sheet.frames.right[this.hitCd > 0.15 ? 4 : Math.floor(this.t * 6) % 4]; x.drawImage(ele, this.px - 9, ground - 25);
    const leo = this.g.npcs.find(n => n.id === 'leo')!.sheet.frames.left[Math.floor(this.t * 5) % 4]; x.drawImage(leo, Math.max(260, Math.min(340, this.ball.x)) - 9, ground - 25);
    x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(this.ball.x, ground, 5, 2, 0, 0, 7); x.fill();
    x.fillStyle = '#ffd84a'; x.beginPath(); x.arc(this.ball.x, this.ball.y, 4, 0, 7); x.fill(); x.fillStyle = '#3a8ae0'; x.fillRect(this.ball.x - 1, this.ball.y - 4, 2, 8);
    this.drawPops(x);
  }
  private renderNado(x: CanvasRenderingContext2D) {
    const prog = Math.min(1, this.dist / 100);
    x.fillStyle = '#ead6a2'; x.fillRect(-200, 118, 800, 6);
    for (let i = 0; i < 12; i++) { const bx = ((i * 50 - this.dist * 8) % 600 + 600) % 600 - 100; x.fillStyle = '#ff6a2a'; x.fillRect(bx, 150, 5, 4); }
    const ela = this.g.ela.sheet.frames.right[Math.floor(this.t * 6) % 4];
    x.save(); x.translate(120 + prog * 160, 160); x.rotate(Math.PI / 2 * 0.9);
    x.drawImage(ela, -9, -14); x.restore();
    x.fillStyle = 'rgba(30,110,160,.55)'; x.fillRect(-200, 162, 800, 70);
    // rhythm ring
    const cx = 200, cy = 70; x.strokeStyle = '#ffffff'; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 14, 0, 7); x.stroke();
    x.strokeStyle = Math.abs(this.ring) < 0.08 ? '#7aff9a' : '#ffd84a'; x.beginPath(); x.arc(cx, cy, Math.max(1, 14 + this.ring * 40), 0, 7); x.stroke();
    if (Math.random() < 0.5) this.spray.push({ x: 120 + prog * 160 + 8, y: 160, vx: -30 - Math.random() * 30, vy: -30 - Math.random() * 30, t: 0.3 });
    this.drawPops(x);
  }
  private drawPops(x: CanvasRenderingContext2D) {
    for (const p of this.pops) {
      x.globalAlpha = Math.max(0, 1 - p.t / 1.2); x.font = 'bold 10px monospace'; x.textAlign = 'center';
      x.fillStyle = '#26171c'; x.fillText(p.text, p.x + 1, p.y - p.t * 20 + 1); x.fillStyle = shade('#ffe066', 0.2); x.fillText(p.text, p.x, p.y - p.t * 20);
    }
    x.globalAlpha = 1;
  }
}
