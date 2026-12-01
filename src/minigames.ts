// Side-view minigames: surf (couple), vôlei (ele), natação (ela).
import type { Game } from './game';
import type { Input } from './input';
import { shade, charSheet } from './art';
import { SurfSession } from './surf';

export type MiniKind = 'surf' | 'volei' | 'nado';
interface Pop { text: string; t: number; x: number; y: number }

export { SPOTS, spotAtX } from './surf';

export class Minigame {
  hud: any = { title: '', score: '', msg: '', hint: '', bar: -1, bar2: -1, info: '', combo: '', notes: '' };
  session: SurfSession | null = null;
  score = 0; t = 0; done = false; pops: Pop[] = [];
  // surf
  phase: string = 'paddle'; wave = 0; waves = 3; size = 1;
  meter = 0; popX = 0; popDir = 1; h = 0.5; v = 1; d = 80; nose = 0; balance = 0; trickCd = 0; combo = 1; rideT = 0; scroll = 0; air = 0;
  spray: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  // volei
  px = 90; ball = { x: 300, y: 60, vx: -90, vy: -60 }; lives = 3; serveT = 1; hitCd = 0;
  // nado
  dist = 0; ring = 1; strokes = 0; spd = 0; perfect = 0;

  constructor(public g: Game, public who: 'ele' | 'ela', public kind: MiniKind, public opt: { spot?: string; board?: 'short' | 'long'; together: boolean }, private onEnd: (score: number) => void) {
    if (kind === 'surf') { this.session = new SurfSession(g, who, opt.spot ?? 'flamengo', opt.board ?? 'long', opt.together, onEnd); this.hud = this.session.hud; }
    if (kind === 'volei') { this.hud.title = `Vôlei de praia · ${g.names.ele} x Léo`; this.hud.hint = 'Mova-se pra baixo da bola e aperte AÇÃO pra rebater'; }
    if (kind === 'nado') { this.hud.title = `Natação no Porto da Barra · ${g.names.ela}`; this.hud.hint = 'Aperte AÇÃO quando o círculo encostar no anel'; }
  }
  pop(text: string, x = 200, y = 60) { this.pops.push({ text, t: 0, x, y }); }
  finish() { if (this.session) { this.session.finishSession(); return; } if (this.done) return; this.done = true; this.phase = 'end'; setTimeout(() => this.onEnd(Math.round(this.score)), 1600); }

  update(dt: number, inp: Input) {
    this.t += dt; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < 1.2);
    for (const s of this.spray) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 200 * dt; } this.spray = this.spray.filter(s => s.t < 0.8);
    if (this.session) { this.session.update(dt, inp); this.phase = this.session.phase; return; }
    if (inp.hit('back', 'menu')) { this.finish(); return; }
    if (this.done) return;
    if (this.kind === 'volei') this.volei(dt, inp); else this.nado(dt, inp);
    this.hud.score = `${Math.round(this.score)} pts`;
  }

  // ---------------------------------------------------------------- SURF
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
    if (this.session) { this.session.render(x, W, H); return; }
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
    if (this.kind === 'volei') this.renderVolei(x); else this.renderNado(x);
    for (const p of this.spray) { x.fillStyle = `rgba(255,255,255,${1 - p.t})`; x.fillRect(p.x, p.y, 2, 2); }
    x.restore();
  }
  private suits: Record<string, ReturnType<typeof charSheet>> = {};
  suit(who: 'ele' | 'ela') { const L = this.g.looks[who]; return this.suits[who] ??= charSheet({ ...L, outfit: L.surfSuit ?? L.outfit, surf: true }); }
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
    const ela = (this.g.looks.ela.surfSuit !== undefined ? this.suit('ela') : this.g.ela.sheet).frames.right[Math.floor(this.t * 6) % 4];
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
