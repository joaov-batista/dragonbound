import { CROPS, G, T, charSheet, type CharLook, type CharSheet, type Dir } from './art';
import { Audio } from './audio';
import type { Input } from './input';
export type Mode = 'solo' | 'split' | 'host' | 'client';
export interface Cam { x: number; y: number; tx: number; ty: number; follow: boolean; shake: number }
export interface Seat { who: 'ele' | 'ela'; input: Input; ui: GameUI; sel: number; cam: Cam; mini: Minigame | null; remote: boolean; ready: boolean; area: string; inMini: boolean }
import { MEMORIES, PLACES, LINES, GIFTS, INTRO, FOES, HAIR_OPTIONS, type Look, type Step, type Memory } from './story';
import { World, areaName, CALM, type Crop, type Obj } from './world';
import { Minigame, spotAtX, SPOTS, type MiniKind } from './minigames';
export type { MiniKind };
import type { GameUI } from './ui';

export const ITEM_NAMES: Record<string, string> = {
  enxada: 'Enxada', regador: 'Regador', vara: 'Vara de pesca',
  alface: 'Alface', tomate: 'Tomate', morango: 'Morango', girassol: 'Girassol', rosa: 'Rosa', amora: 'Amora', peixe: 'Peixe',
  concha: 'Concha', coco: 'Água de coco', flor: 'Flor', chocolate: 'Chocolate', acai: 'Açaí', acaraje: 'Acarajé', mato: 'Mato', pedra: 'Pedra',
  anel: 'Aliança', cafe: 'Café', bike: 'Bicicleta', colar: 'Colar de prancha',
};
for (const c of CROPS) ITEM_NAMES['semente_' + c.id] = 'Sementes de ' + c.name.toLowerCase();
export const SELL: Record<string, number> = { amora: 15, peixe: 60, concha: 12, coco: 8, flor: 10, mato: 1, pedra: 2 };
for (const c of CROPS) SELL[c.id] = c.sell;
// energia, saúde
export const EDIBLE: Record<string, [number, number]> = { acai: [35, 1], acaraje: [45, -1], coco: [15, 1], amora: [10, 0], morango: [20, 1], tomate: [12, 1], alface: [10, 1], peixe: [30, 1], chocolate: [20, -1] };
export const TOOLS = ['enxada', 'regador', 'vara', 'bike'];
export const WEEKDAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

export interface Slot { id: string; n: number }
export interface Actor {
  id: 'ele' | 'ela' | string; name: string; x: number; y: number; dir: Dir; sheet: CharSheet; anim: number; moving: boolean;
  path: [number, number][]; speed: number; emote: { e: string; t: number } | null; visible: boolean; goal: string;
  atk: number; hurt: number;
  tool: { anim: number; id: string; tx: number; ty: number }; riding?: boolean; garupa?: boolean;
  fishing: { t: number; bite: number; state: 'wait' | 'bite'; tx: number; ty: number } | null;
}
export interface Stats { hp: number; energy: number; saude: number; gifted: boolean; talked: boolean }
export interface Foe { name: string; x: number; y: number; hp: number; max: number; boss: boolean; hurt: number; cool: number; anim: number; kx: number; ky: number; dead: number }

export class Game {
  world = new World();
  audio = new Audio();
  mode: Mode = 'solo'; seats: Seat[] = []; seat!: Seat;
  sendCmd: ((c: any) => void) | null = null; onClientUpdate: ((dt: number) => void) | null = null;
  names = { ele: '', ela: '' };
  looks: { ele: Look; ela: Look } = {} as any;
  ele!: Actor; ela!: Actor; npcs: Actor[] = [];
  stats: Record<'ele' | 'ela', Stats> = { ele: { hp: 100, energy: 100, saude: 50, gifted: false, talked: false }, ela: { hp: 100, energy: 100, saude: 50, gifted: false, talked: false } };
  day = 1; minutes = 420; money = 200; water = 40;
  inv: (Slot | null)[] = new Array(12).fill(null);
  love = 0; seen = new Set<string>(); dating = false; bikeLove = 0; bikeT = 0; engaged = false; married = false; dates = new Set<string>(); blessed = 0;
  surfBest: Record<string, number> = {}; surfedTogether = false;
  shipped: Slot[] = []; raining = false; rainTomorrow = false;
  time = 0; paused = false; cutscene = false; flashback = false; fighting = false;
  foes: Foe[] = []; spawnT = 0;
  fx: { kind: string; x: number; y: number; vx: number; vy: number; t: number; life: number; c?: string }[] = [];
  floaters: { text: string; x: number; y: number; t: number; c: string }[] = [];
  trail: [number, number][] = [];
  started = false; netCode = '';
  onWorldChange: () => void = () => {};

  constructor() {}
  addSeat(who: 'ele' | 'ela', input: Input, ui: GameUI, remote = false) {
    const s: Seat = { who, input, ui, sel: 0, cam: { x: 0, y: 0, tx: 0, ty: 0, follow: true, shake: 0 }, mini: null, remote, ready: false, area: '', inMini: false };
    this.seats.push(s); if (!this.seat) this.seat = s; return s;
  }
  useSeat(s: Seat) { this.seat = s; }
  seatOf(who: string) { return this.seats.find(s => s.who === who); }
  get input() { return this.seat.input; }
  get ui() { return this.seat.ui; }
  get cam() { return this.seat.cam; }
  get sel() { return this.seat.sel; } set sel(v: number) { this.seat.sel = v; }
  get active() { return this.seat.who; } set active(v: 'ele' | 'ela') { this.seat.who = v; }
  get mini() { return this.seat?.mini ?? null; }
  get coop() { return this.mode !== 'solo'; }
  get toolAnim() { return this.player.tool.anim; } set toolAnim(v: number) { this.player.tool.anim = v; }
  get toolId() { return this.player.tool.id; } set toolId(v: string) { this.player.tool.id = v; }
  get toolTarget(): [number, number] { return [this.player.tool.tx, this.player.tool.ty]; } set toolTarget(v: [number, number]) { this.player.tool.tx = v[0]; this.player.tool.ty = v[1]; }
  get fishing() { return this.player.fishing; } set fishing(v: Actor['fishing']) { this.player.fishing = v; }
  all<T>(f: (ui: GameUI) => T) { return this.seats.map(s => f(s.ui)); }
  toastAll(m: string) { this.all(u => u.toast(m)); }
  async sayAll(name: string | null, text: string, italic = false) {
    if (this.seats.length === 1) return this.ui.say(name, text, italic);
    await Promise.race(this.all(u => u.say(name, text, italic))); this.all(u => u.dismiss());
  }
  async fadeAll(on: boolean, ms: number) { await Promise.all(this.all(u => u.fade(on, ms))); }

  get player() { return this.active === 'ele' ? this.ele : this.ela; }
  get partner() { return this.active === 'ele' ? this.ela : this.ele; }
  get me() { return this.stats[this.active]; }
  get hearts() { return Math.floor(this.love / 100); }
  get weekday() { return WEEKDAYS[(this.day - 1) % 7]; }
  get hour() { return this.minutes / 60; }
  maxHp(who: 'ele' | 'ela') { return 70 + Math.round(this.stats[who].saude * 0.6); }
  maxEnergy(who: 'ele' | 'ela') { return 70 + Math.round(this.stats[who].saude * 0.6); }
  get daylight() { const h = this.hour; if (h < 5) return 0.12; if (h < 6.5) return 0.12 + (h - 5) / 1.5 * 0.88; if (h < 17) return 1; if (h < 19.5) return 1 - (h - 17) / 2.5 * 0.88; return 0.12; }
  get fullMoon() { return this.day % 10 === 0; }
  get daysToFullMoon() { return (10 - this.day % 10) % 10; }
  get night() { return this.hour >= 19 || this.hour < 5; }
  together() { return Math.hypot(this.ele.x - this.ela.x, this.ele.y - this.ela.y) < 60; }

  // ------------------------------------------------------------ setup
  makeActor(id: string, name: string, look: CharLook, tx: number, ty: number): Actor {
    return { id, name, x: tx * T + 8, y: ty * T + 12, dir: 'down', sheet: charSheet(look), anim: 0, moving: false, path: [], speed: 40, emote: null, visible: true, goal: '', atk: 0, hurt: 0, tool: { anim: 0, id: '', tx: 0, ty: 0 }, fishing: null };
  }
  newGame(names: { ele: string; ela: string }, looks: { ele: Look; ela: Look }) {
    this.names = names; this.looks = looks;
    this.world.generate(); this.world.spawnForage(1);
    this.inv = [{ id: 'bike', n: 1 }, { id: 'enxada', n: 1 }, { id: 'regador', n: 1 }, { id: 'vara', n: 1 }, { id: 'semente_alface', n: 10 }, { id: 'acai', n: 2 }, null, null, null, null, null, null];
    this.spawnActors();
  }
  spawnActors() {
    this.ele = this.makeActor('ele', this.names.ele, this.looks.ele, 105, 32); this.ele.speed = 76;
    this.ela = this.makeActor('ela', this.names.ela, this.looks.ela, 106, 32); this.ela.speed = 76;
    this.npcs = [
      this.makeActor('cida', 'Dona Cida', { skin: 4, hair: 0, hairStyle: 2, outfit: 4, dress: true, apron: '#ffffff' }, 61, 0),
      this.makeActor('pastor', 'Pastor', { skin: 3, hair: 0, hairStyle: 0, outfit: 0, beard: true }, 42, 19),
      this.makeActor('leo', 'Léo Surfista', { skin: 2, hair: 3, hairStyle: 1, outfit: 1 }, 116, 40),
      this.makeActor('seu', 'Seu Raimundo', { skin: 1, hair: 5, hairStyle: 0, outfit: 2, old: true }, 123, 24),
    ];
    this.npcs[0].y = (this.world.orlaY(61) - 1) * T + 12; this.npcs[0].x = 62 * T + 8;
    for (const n of this.npcs) n.speed = 30;
    for (const s of this.seats) { const a = s.who === 'ele' ? this.ele : this.ela; s.cam.x = s.cam.tx = a.x; s.cam.y = s.cam.ty = a.y; }
  }

  // ------------------------------------------------------------ inventory
  add(id: string, n = 1) {
    for (const s of this.inv) if (s && s.id === id) { s.n += n; return true; }
    const i = this.inv.indexOf(null); if (i < 0) { this.ui.toast('Mochila cheia!'); return false; }
    this.inv[i] = { id, n }; return true;
  }
  count(id: string) { return this.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0); }
  take(id: string, n = 1) { for (let i = 0; i < this.inv.length; i++) { const s = this.inv[i]; if (s && s.id === id) { s.n -= n; if (s.n <= 0) this.inv[i] = null; return true; } } return false; }
  get held() { return this.inv[this.sel]; }

  // ------------------------------------------------------------ loop
  update(dt: number) {
    this.time += dt;
    for (const st of this.seats) st.input.update();
    if (this.mode === 'client') { this.onClientUpdate?.(dt); this.updateFx(dt); for (const st of this.seats) { this.useSeat(st); if (st.mini) st.mini.update(dt, st.input); this.camera(dt); st.ui.nav(st.input); st.ui.hud(this, st); } this.audio.mood = this.flashback ? 'memory' : this.daylight < 0.5 ? 'night' : 'day'; this.audio.update(this.raining); return; }
    const soloBlocked = this.mode === 'solo' && this.seat.ui.blocking > 0;
    for (const st of this.seats) { this.useSeat(st); st.ui.nav(st.input); }
    if (this.paused || soloBlocked) { this.audio.update(this.raining); for (const st of this.seats) { this.useSeat(st); if (st.mini) st.mini.update(dt, st.input); st.ui.hud(this, st); } return; }
    const sim = !this.cutscene || this.fighting;
    if (sim && !this.fighting && !this.seats.every(s => s.mini || s.inMini)) this.minutes += dt * (10 / 7);
    if (sim && this.fullMoon && this.minutes >= 18 * 60 && !this.moonToast) { this.moonToast = true; this.toastAll('🌕 Hoje é noite de lua cheia!'); }
    if (sim && this.minutes >= 26 * 60) { this.useSeat(this.seats[0]); this.passOut('Vocês ficaram acordados até tarde demais e desmaiaram de cansaço...'); return; }
    for (const st of this.seats) {
      this.useSeat(st);
      if (st.mini) { st.mini.update(dt, st.input); continue; }
      if (st.inMini) continue;
      if (sim && st.ui.blocking === 0) this.controls(dt);
      if (this.player.tool.anim > 0) this.player.tool.anim -= dt;
      if (this.player.fishing) this.updateFishing(dt);
    }
    this.useSeat(this.seats[0]);
    if (sim) { if (!this.fighting) this.checkMemories(); if (this.mode === 'solo' && !this.ela.garupa) this.follow(dt); }
    this.updateBike(dt);
    for (const a of [this.ele, this.ela, ...this.npcs]) this.stepActor(a, dt);
    if (!this.cutscene) this.schedules();
    this.updateFoes(dt);
    this.updateFx(dt);
    for (const st of this.seats) {
      this.useSeat(st); this.camera(dt);
      const [tx, ty] = this.tileOf(this.player); const a = areaName(tx, ty);
      if (a !== st.area && !this.cutscene) { st.area = a; st.ui.areaBanner(a); }
      st.ui.hud(this, st);
    }
    this.useSeat(this.seats[0]);
    this.audio.mood = this.flashback ? 'memory' : this.daylight < 0.5 ? 'night' : 'day';
    this.audio.update(this.raining);
  }
  camera(dt: number) {
    const c = this.cam;
    if (c.follow) { c.tx = this.player.x; c.ty = this.player.y - 8; }
    const k = 1 - Math.pow(0.002, dt); c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
    c.shake = Math.max(0, c.shake - dt * 3);
  }
  shake(v: number) { for (const s of this.seats) s.cam.shake = Math.max(s.cam.shake, v); }
  // camera moves for cutscenes go to every seat
  camAll(f: (c: Cam) => void) { for (const s of this.seats) f(s.cam); }

  controls(dt: number) {
    const inp = this.input, p = this.player;
    if (inp.hit('menu')) { this.ui.menu(this); return; }
    if (inp.hit('swap') && this.mode === 'solo') { this.swap(); return; }
    for (let i = 0; i < 10; i++) if (inp.hit('slot' + i)) this.select(i);
    if (inp.wheel) this.select((this.sel + inp.wheel + 12) % 12);
    if (inp.hit('next')) this.select((this.sel + 1) % 12);
    if (inp.hit('prev')) this.select((this.sel + 11) % 12);
    if (this.fishing) { if (inp.action() || inp.hit('tool')) this.reelIn(); return; }
    const busy = this.toolAnim > 0 || p.atk > 0.1;
    const run = inp.isHeld('run') && this.me.energy > 0 ? 1.5 : 1;
    if (!busy && (inp.mx || inp.my)) {
      if (p.garupa) { p.moving = false; return; }
      const sp = p.speed * run * (p.riding ? 1.8 : 1) * dt; this.moveActor(p, inp.mx * sp, inp.my * sp);
      if (Math.abs(inp.mx) > Math.abs(inp.my) + 0.1) p.dir = inp.mx > 0 ? 'right' : 'left'; else if (Math.abs(inp.my) > 0.1) p.dir = inp.my > 0 ? 'down' : 'up';
      p.moving = true; p.anim += dt * 8 * run;
      if (run > 1) this.me.energy = Math.max(0, this.me.energy - dt * 0.6);
      if (Math.random() < dt * 4 * run) this.spawn('dust', p.x + (Math.random() - 0.5) * 6, p.y, 0, -4, 0.4);
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last[0] - p.x, last[1] - p.y) > 4) { this.trail.push([p.x, p.y]); if (this.trail.length > 40) this.trail.shift(); }
    } else { p.moving = false; }
    if (busy || performance.now() - this.ui.lastClose < 250) return;
    if (inp.action()) this.smartAction();
    else if (inp.hit('tool')) this.useHeld();
  }
  select(i: number) { if (i !== this.sel) { this.sel = i; this.audio.sfx('ui'); if (this.mode === 'client') this.sendCmd?.({ c: 'select', i }); } }
  swap() {
    this.active = this.active === 'ele' ? 'ela' : 'ele'; this.trail = [];
    this.partner.moving = false; this.partner.path = [];
    this.audio.sfx('ui'); this.ui.toast(`Agora você joga com ${this.names[this.active]}`);
    this.player.emote = { e: 'note', t: 0.8 };
  }
  // the partner walks behind you (party-style)
  follow(dt: number) {
    const q = this.partner, p = this.player; if (q.path.length) return;
    const d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d > 200) { q.x = p.x - 10; q.y = p.y; return; }
    // fight next to you
    const foe = this.nearestFoe(q.x, q.y, 120);
    let gx: number, gy: number;
    if (foe) { gx = foe.x + (q.x < foe.x ? -12 : 12); gy = foe.y; }
    else { const tr = this.trail.length > 6 ? this.trail[this.trail.length - 6] : [p.x - 14, p.y + 2]; gx = tr[0]; gy = tr[1]; }
    const dx = gx - q.x, dy = gy - q.y, dd = Math.hypot(dx, dy);
    if (dd > (foe ? 4 : 18)) {
      const sp = Math.min(dd, q.speed * (dd > 50 ? 1.5 : 1) * dt); this.moveActor(q, dx / dd * sp, dy / dd * sp);
      q.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); q.moving = true; q.anim += dt * 8;
    } else q.moving = false;
    if (foe && q.atk <= 0 && Math.hypot(foe.x - q.x, foe.y - q.y) < 22) { q.dir = foe.x > q.x ? 'right' : 'left'; this.punch(q, this.active === 'ele' ? 'ela' : 'ele'); }
  }

  moveActor(a: Actor, dx: number, dy: number) {
    const hw = 5, top = -5;
    const free = (x: number, y: number) => {
      for (const [cx, cy] of [[x - hw, y + top], [x + hw, y + top], [x - hw, y], [x + hw, y]]) if (this.world.solid(Math.floor(cx / T), Math.floor(cy / T))) return false;
      if (a === this.player) for (const n of this.npcs) if (n.visible && Math.abs(n.x - x) < 9 && Math.abs(n.y - y) < 6) return false;
      return true;
    };
    if (free(a.x + dx, a.y)) a.x += dx; else if (Math.abs(dx) > Math.abs(dy)) { for (const s of [1, -1]) if (free(a.x + dx * 0.5, a.y + s * Math.abs(dx))) { a.y += s * Math.abs(dx) * 0.7; break; } }
    if (free(a.x, a.y + dy)) a.y += dy; else if (Math.abs(dy) > Math.abs(dx)) { for (const s of [1, -1]) if (free(a.x + s * Math.abs(dy), a.y + dy * 0.5)) { a.x += s * Math.abs(dy) * 0.7; break; } }
  }
  stepActor(a: Actor, dt: number) {
    if (a.emote) { a.emote.t -= dt; if (a.emote.t <= 0) a.emote = null; }
    if (a.atk > 0) a.atk -= dt; if (a.hurt > 0) a.hurt -= dt;
    if (!a.path.length) { if (a !== this.player && a !== this.partner) a.moving = false; return; }
    const [tx, ty] = a.path[0]; const gx = tx * T + 8, gy = ty * T + 12;
    const dx = gx - a.x, dy = gy - a.y; const d = Math.hypot(dx, dy); const s = (this.cutscene ? 44 : a.speed) * dt;
    if (d <= s) { a.x = gx; a.y = gy; a.path.shift(); }
    else { a.x += dx / d * s; a.y += dy / d * s; a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    a.moving = true; a.anim += dt * 7;
  }
  tileOf(a: { x: number; y: number }): [number, number] { return [Math.floor(a.x / T), Math.floor((a.y - 4) / T)]; }
  target(): [number, number] {
    const [tx, ty] = this.tileOf(this.player); const d = this.player.dir;
    return [tx + (d === 'right' ? 1 : d === 'left' ? -1 : 0), ty + (d === 'down' ? 1 : d === 'up' ? -1 : 0)];
  }
  goTo(a: Actor, tx: number, ty: number) { const [sx, sy] = this.tileOf(a); a.path = this.world.path(sx, sy, tx, ty) ?? [[tx, ty]]; }

  schedules() {
    const h = this.hour; const w = this.world;
    const plan = (a: Actor, spot: [number, number], tag: string) => { if (a.goal !== tag) { a.goal = tag; this.goTo(a, spot[0], spot[1]); } };
    const [cida, pastor, leo, seu] = this.npcs;
    plan(cida, h >= 14 && h < 21 ? [62, w.orlaY(62) - 1] : [58, 27], 'c' + (h >= 14 && h < 21 ? 1 : 0));
    plan(pastor, h < 19 ? [42, 19] : [38, 23], 'p' + (h < 19 ? 0 : 1));
    plan(leo, h < 17 ? [116, 41] : [108, 38], 'l' + (h < 17 ? 0 : 1));
    plan(seu, h < 18 ? [123, 24] : [119, 26], 's' + (h < 18 ? 0 : 1));
    for (const n of this.npcs) if (!n.path.length && Math.hypot(n.x - this.player.x, n.y - this.player.y) < 26) {
      const dx = this.player.x - n.x, dy = this.player.y - n.y; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
  }

  // ------------------------------------------------------------ combat
  nearestFoe(x: number, y: number, r: number) { let best: Foe | null = null, bd = r; for (const f of this.foes) { if (f.dead) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } } return best; }
  punch(a: Actor, who: 'ele' | 'ela') {
    a.atk = 0.3; this.audio.sfx('chop');
    const reach = 22; const fx = a.x + (a.dir === 'right' ? 10 : a.dir === 'left' ? -10 : 0), fy = a.y - 6 + (a.dir === 'down' ? 8 : a.dir === 'up' ? -10 : 0);
    let hit = false;
    for (const f of this.foes) {
      if (f.dead || Math.hypot(f.x - fx, f.y - 8 - fy) > reach) continue;
      const dmg = Math.round((10 + this.stats[who].saude / 10) * (this.blessed > 0 ? 1.5 : 1) * (0.85 + Math.random() * 0.3));
      f.hp -= dmg; f.hurt = 0.2; const d = Math.max(1, Math.hypot(f.x - a.x, f.y - a.y)); f.kx = (f.x - a.x) / d * 140; f.ky = (f.y - a.y) / d * 140;
      this.floaters.push({ text: String(dmg), x: f.x, y: f.y - 24, t: 0, c: '#ffe066' }); hit = true;
      for (let i = 0; i < 6; i++) this.spawn('spark', f.x, f.y - 10, (Math.random() - 0.5) * 120, -Math.random() * 80, 0.35, '#ffe9a8');
      if (f.hp <= 0) this.killFoe(f);
    }
    if (hit) { this.shake(0.25); this.audio.sfx('rock'); }
  }
  killFoe(f: Foe) {
    f.dead = 0.6; this.audio.sfx('heart');
    for (let i = 0; i < 16; i++) this.spawn('spark', f.x, f.y - 10, (Math.random() - 0.5) * 160, -Math.random() * 120, 0.8, '#fff6d0');
    const coins = f.boss ? 300 : 15 + Math.floor(Math.random() * 10); this.money += coins;
    this.floaters.push({ text: `${f.name} vencida! +${coins}g`, x: f.x, y: f.y - 30, t: 0, c: '#fff' });
    if (this.together()) this.addLove(3);
  }
  updateFoes(dt: number) {
    // spawn tentações at night outside safe places
    const [tx, ty] = this.tileOf(this.player); const area = areaName(tx, ty);
    const safe = area === 'PIB do Brasil' || area === 'Surfistas de Cristo' || this.cutscene;
    if (this.night && !safe && !this.mini) {
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.foes.filter(f => !f.dead).length < 3) {
        this.spawnT = 6 + Math.random() * 6;
        for (let k = 0; k < 20; k++) {
          const a = Math.random() * Math.PI * 2, r = 150 + Math.random() * 60; const x = this.player.x + Math.cos(a) * r, y = this.player.y + Math.sin(a) * r;
          if (!this.world.solid(Math.floor(x / T), Math.floor(y / T))) { this.addFoe(FOES[Math.floor(Math.random() * FOES.length)], x, y, false); break; }
        }
      }
    }
    if (!this.night && !this.fighting) for (const f of this.foes) if (!f.dead) { f.dead = 0.6; }
    for (const f of this.foes) {
      f.anim += dt; if (f.hurt > 0) f.hurt -= dt; if (f.cool > 0) f.cool -= dt;
      if (f.dead) { f.dead -= dt; continue; }
      const nx = f.x + f.kx * dt, ny = f.y + f.ky * dt; f.kx *= Math.pow(0.02, dt); f.ky *= Math.pow(0.02, dt);
      if (!this.world.solid(Math.floor(nx / T), Math.floor((ny - 4) / T))) { f.x = nx; f.y = ny; }
      if (this.cutscene && !this.fighting) continue;
      // chase whichever of the couple is closer
      const tgt = Math.hypot(this.ele.x - f.x, this.ele.y - f.y) < Math.hypot(this.ela.x - f.x, this.ela.y - f.y) ? this.ele : this.ela;
      const dx = tgt.x - f.x, dy = tgt.y - f.y, d = Math.hypot(dx, dy);
      if (d > 300) { f.dead = 0.6; continue; }
      const sp = (f.boss ? 34 : 30) * dt;
      if (d > 12 && f.hurt <= 0) { const mx = f.x + dx / d * sp, my = f.y + dy / d * sp; if (!this.world.solid(Math.floor(mx / T), Math.floor((my - 4) / T))) { f.x = mx; f.y = my; } }
      if (d < (f.boss ? 20 : 14) && f.cool <= 0 && f.hurt <= 0) {
        f.cool = f.boss ? 1.0 : 1.2; const who = tgt === this.ele ? 'ele' : 'ela';
        const dmg = (f.boss ? 14 : 7) * (this.blessed > 0 ? 0.6 : 1); this.stats[who].hp -= dmg; tgt.hurt = 0.3; this.shake(0.4); this.audio.sfx('fail');
        this.floaters.push({ text: '-' + Math.round(dmg), x: tgt.x, y: tgt.y - 26, t: 0, c: '#ff6a6a' });
        const kd = Math.max(1, d); this.moveActor(tgt, dx / kd * 8, dy / kd * 8);
        if (this.stats[who].hp <= 0) { this.stats[who].hp = 0; this.knockedOut(who); return; }
      }
    }
    this.foes = this.foes.filter(f => !f.dead || f.dead > 0);
  }
  addFoe(name: string, x: number, y: number, boss: boolean) { const max = boss ? 320 : 30 + Math.floor(Math.random() * 15); this.foes.push({ name, x, y, hp: max, max, boss, hurt: 0, cool: 1, anim: Math.random() * 3, kx: 0, ky: 0, dead: 0 }); }
  knockedOut(who: 'ele' | 'ela') {
    if (this.fighting) { // boss fight: get back up and try again
      this.stats.ele.hp = this.maxHp('ele'); this.stats.ela.hp = this.maxHp('ela');
      this.ui.toast(`${this.names[who]} caiu, mas levantou de novo! Não desistam!`);
      for (const f of this.foes) if (f.boss) f.hp = Math.min(f.max, f.hp + 60);
      return;
    }
    this.foes = [];
    this.passOut(`${this.names[who]} foi derrubado(a) pelas tentações da noite... Vocês acordam em casa, cuidados um pelo outro.`);
  }

  // ------------------------------------------------------------ actions
  npcAt(tx: number, ty: number) {
    const cx = tx * T + 8, cy = ty * T + 10;
    return [this.partner, ...this.npcs].find(n => n.visible && Math.abs(n.x - cx) < 13 && Math.abs(n.y - cy) < 13);
  }
  async smartAction() {
    const p = this.player;
    const foe = this.nearestFoe(p.x, p.y - 4, 26);
    if (foe) { p.dir = Math.abs(foe.x - p.x) > Math.abs(foe.y - p.y) ? (foe.x > p.x ? 'right' : 'left') : (foe.y > p.y ? 'down' : 'up'); return this.punch(p, this.active); }
    const [tx, ty] = this.target(); const w = this.world; const held = this.held;
    const npc = this.npcAt(tx, ty);
    if (npc === this.ele && this.active === 'ela' && this.ele.riding) return this.toggleBike();
    if (this.ela.garupa && this.active === 'ela') return this.toggleBike();
    if (npc) return npc === this.partner ? this.interactPartner() : this.interactNpc(npc);
    const b = w.buildings.find(b => b.door[0] === tx && (b.door[1] === ty || b.door[1] === ty - 1));
    if (b) return this.enterBuilding(b.id);
    const o = w.obj(tx, ty) ?? this.objNear(tx, ty);
    if (o) {
      if (o.kind === 'bin') return this.ship();
      if (o.kind === 'forage') { if (this.add(o.item!)) { w.objs.delete(w.idx(o.x, o.y)); this.audio.sfx('pick'); this.floatText('+' + ITEM_NAMES[o.item!], o.x, o.y); this.onWorldChange(); } return; }
      if (o.kind === 'bush' && o.berries) { if (this.add('amora', 2)) { o.berries = false; this.audio.sfx('pick'); this.floatText('+2 Amora', o.x, o.y); this.onWorldChange(); } return; }
      if (o.kind === 'flag') return this.startSurf(o.spot!);
      if (o.kind === 'net') return this.startMini('volei');
      if (o.kind === 'sign' && o.label === 'Natação') return this.startMini('nado');
      if (o.kind === 'kiosk') { const h = this.hour; if (h < 14 || h >= 21) return this.ui.say(null, 'O tabuleiro da Dona Cida abre às 14h.'); return this.ui.shop(this, 'Acarajé da Cida', [{ id: 'acaraje', price: 15, desc: '+45 energia (mas pesa: −1 saúde)' }, { id: 'coco', price: 8, desc: 'Água de coco gelada. +15 energia' }]); }
      if ((o.kind === 'bench' || o.kind === 'deck') && o.spot) return this.date(o);
      if (o.kind === 'farol') return this.ui.say(null, 'O Farol da Barra. Todo fim de tarde a cidade inteira aplaude o pôr do sol daqui.');
      if (o.kind === 'board') return this.ui.say(null, `Rack de pranchas da Surfistas de Cristo.\n${this.names.ele}: prancinha e long. ${this.names.ela}: long.\nUse as bandeiras de pico nas praias para surfar.`);
      if (o.kind === 'umbrella') return this.ui.say(null, 'Uma barraca de praia. Cheiro de protetor solar e mar.');
      if (o.kind === 'buoy') return;
    }
    const crop = w.crops.get(w.idx(tx, ty));
    if (crop?.ripe) return this.harvest(tx, ty, crop);
    // surf from any beach: stand on the sand facing the sea
    const here = this.tileOf(this.player); const gt = w.g(tx, ty);
    if ((gt === G.Water || gt === G.Deep) && w.g(here[0], here[1]) === G.Sand && !(held && (held.id === 'vara' || held.id === 'regador'))) return this.startSurf(spotAtX(tx));
    if (o?.kind === 'weed') { w.objs.delete(w.idx(tx, ty)); this.add('mato'); this.audio.sfx('pick'); this.onWorldChange(); return; }
    if (held && EDIBLE[held.id] && !held.id.startsWith('semente_') && !(w.g(tx, ty) === G.Soil)) return this.eat(held.id);
    this.useHeld();
  }
  objNear(tx: number, ty: number) { // big props are easier to hit from any side
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]]) { const o = this.world.obj(tx + dx, ty + dy); if (o && ['flag', 'net', 'kiosk', 'farol', 'bench', 'deck', 'sign', 'bin', 'board'].includes(o.kind)) return o; }
    return undefined;
  }
  useHeld() {
    const held = this.held; if (!held) return;
    const [tx, ty] = this.target(); const w = this.world; const id = held.id;
    const o = w.obj(tx, ty); const g = w.g(tx, ty); const i = w.idx(tx, ty);
    const cost = (n: number) => { if (this.me.energy < n) { this.ui.toast(`${this.names[this.active]} está sem energia. Comam algo ou durmam.`); this.audio.sfx('fail'); return false; } this.me.energy -= n; return true; };
    const swing = () => { this.toolAnim = 0.28; this.toolId = id; this.toolTarget = [tx, ty]; };
    if (id === 'bike') { this.toggleBike(); return; }
    if (id === 'enxada') {
      swing();
      if (!w.inQuintal(tx, ty)) { this.audio.sfx('hoe'); this.ui.toast('A horta fica no quintal da Surfistas de Cristo.'); return; }
      if (!cost(2)) return;
      if (g === G.Grass && !o) { w.setG(tx, ty, G.Soil); this.audio.sfx('hoe'); this.burst(tx, ty, '#8a5e3c', 6); this.onWorldChange(); }
      else if (g === G.Soil && !w.crops.get(i)) { w.setG(tx, ty, G.Grass); w.wet[i] = 0; this.onWorldChange(); this.audio.sfx('hoe'); }
    } else if (id === 'regador') {
      if (g === G.Water || g === G.Deep) { swing(); this.water = 40; this.audio.sfx('splash'); this.ui.toast('Regador cheio!'); return; }
      if (this.water <= 0) { this.ui.toast('Regador vazio: encha na água.'); this.audio.sfx('fail'); return; }
      swing(); if (!cost(1)) return; this.water--; this.audio.sfx('water');
      for (let k = 0; k < 6; k++) this.spawn('drop', tx * T + 4 + Math.random() * 8, ty * T + 4, (Math.random() - 0.5) * 20, 10, 0.4, '#8ad0ff');
      if (g === G.Soil && !w.wet[i]) { w.wet[i] = 1; w.dirty.add(i); const c = w.crops.get(i); if (c) c.watered = true; this.onWorldChange(); }
    } else if (id === 'vara') {
      if (g === G.Water || g === G.Deep) { if (!cost(3)) return; this.fishing = { t: 0, bite: 1.2 + Math.random() * 3, state: 'wait', tx, ty }; this.toolId = id; this.toolTarget = [tx, ty]; this.audio.sfx('splash'); this.ui.toast('Esperando o peixe morder... (aperte quando aparecer !)'); }
      else this.ui.toast('Fique de frente pra água para pescar.');
    } else if (id.startsWith('semente_')) {
      if (g === G.Soil && !w.crops.get(i) && !o) { w.crops.set(i, { id: id.slice(8), age: 0, watered: !!w.wet[i], ripe: false, regrowWait: 0 }); this.take(id); this.audio.sfx('plant'); this.onWorldChange(); }
      else this.ui.toast(g === G.Soil ? 'Já tem algo plantado aí.' : 'Prepare a terra do quintal com a enxada primeiro.');
    } else if (EDIBLE[id]) this.eat(id);
  }
  toggleBike() {
    const me = this.player;
    if (this.active !== 'ele') { // Kessia: sobe/desce da garupa
      if (this.ela.garupa) { this.ela.garupa = false; this.ui.toast('Desceu da garupa.'); }
      else if (this.ele.riding && Math.hypot(this.ele.x - this.ela.x, this.ele.y - this.ela.y) < 40) { this.ela.garupa = true; this.audio.sfx('pick'); this.ui.toast('Na garupa! ♥'); }
      else this.ui.toast(`A bike é do ${this.names.ele}. Chegue perto quando ele estiver pedalando e use a bike pra subir na garupa.`);
      return;
    }
    me.riding = !me.riding; this.audio.sfx('pick');
    if (me.riding) {
      if (this.mode === 'solo' && this.together()) { this.ela.garupa = true; this.ui.toast(`${this.names.ela} subiu na garupa! ♥`); }
      else this.ui.toast('Pedalando! (use a bike de novo pra descer)');
    } else { if (this.ela.garupa) { this.ela.garupa = false; this.ela.x = this.ele.x - 12; } this.ui.toast('Desceu da bike.'); }
  }
  // garupa: Kessia rides behind João
  updateBike(dt: number) {
    const e = this.ele, a = this.ela;
    if (!e.riding) { if (a.garupa) a.garupa = false; return; }
    if (a.garupa) {
      const off = e.dir === 'right' ? [-7, 0] : e.dir === 'left' ? [7, 0] : e.dir === 'down' ? [0, -6] : [0, 6];
      a.x = e.x + off[0]; a.y = e.y + off[1] - (e.dir === 'up' ? 0 : 0.1); a.dir = e.dir; a.moving = false; a.path = [];
      if (e.moving) { this.bikeT += dt; if (this.bikeT > 8 && this.bikeLove < 40) { this.bikeT = 0; this.bikeLove += 4; this.addLove(4); this.ele.emote = { e: 'heart', t: 1 }; } }
    }
  }
  harvest(tx: number, ty: number, c: Crop) {
    const def = CROPS.find(d => d.id === c.id)!; const w = this.world; const n = def.id === 'morango' ? 2 : 1;
    if (!this.add(def.id, n)) return;
    this.audio.sfx('pick'); this.floatText('+' + n + ' ' + def.name, tx, ty); this.burst(tx, ty, def.color, 8);
    if (def.regrow) { c.ripe = false; c.age = def.days - def.regrow; } else w.crops.delete(w.idx(tx, ty));
    this.onWorldChange();
  }
  eat(id: string) {
    const [e, s] = EDIBLE[id]; const st = this.me; const mx = this.maxEnergy(this.active);
    if (st.energy >= mx && st.hp >= this.maxHp(this.active)) { this.ui.toast('Sem fome agora.'); return; }
    this.take(id); st.energy = Math.min(mx, st.energy + e); st.hp = Math.min(this.maxHp(this.active), st.hp + e / 2); st.saude = Math.max(0, Math.min(100, st.saude + s)); this.audio.sfx('pick');
    this.ui.toast(`${this.names[this.active]} comeu ${ITEM_NAMES[id].toLowerCase()}: +${e} energia${s ? (s > 0 ? ', +saúde' : ', −saúde') : ''}`);
  }
  ship() {
    const h = this.held;
    if (!h || SELL[h.id] === undefined) { this.ui.say(null, 'Caixa de vendas da Surfistas de Cristo. O que vocês colocarem aqui é vendido durante a noite.' + (this.shipped.length ? `\nHoje: ${this.shipped.reduce((a, s) => a + s.n * SELL[s.id], 0)}g` : '')); return; }
    this.shipped.push({ ...h }); this.inv[this.sel] = null; this.audio.sfx('coin'); this.ui.toast(`Vendido: ${h.n}× ${ITEM_NAMES[h.id]}`);
  }

  async interactPartner() {
    const from = this.active, to: 'ele' | 'ela' = from === 'ele' ? 'ela' : 'ele'; const st = this.stats[from]; const h = this.held; const name = this.names[to];
    const giftable = h && !TOOLS.includes(h.id) && !h.id.startsWith('semente_');
    this.partner.dir = this.player.x > this.partner.x ? 'right' : 'left';
    if (giftable && h.id === 'anel') { this.ui.say(name, this.hearts >= 8 ? 'Por que você tá escondendo a mão aí atrás? (Dica: às 16h, na praia das pedras ao lado do Farol da Barra.)' : 'Que aliança linda! É pra alguém especial?'); return; }
    if (giftable && !st.gifted) {
      const id = h!.id; this.take(id); st.gifted = true; const pref = GIFTS[to];
      let pts = 20, line = 'Obrigado(a), amor!', emo: any = 'note';
      if (pref.loves.includes(id)) { pts = 70; line = `${ITEM_NAMES[id]}?! Você me conhece demais! ♥`; emo = 'heart'; }
      else if (pref.likes.includes(id)) { pts = 40; line = `Ah, ${ITEM_NAMES[id].toLowerCase()}! Adorei.`; }
      else if (pref.dislikes.includes(id)) { pts = -15; line = 'Hm... valeu? Hehe.'; emo = 'sweat'; }
      this.addLove(pts); this.partner.emote = { e: emo, t: 1.6 }; this.audio.sfx(pts > 40 ? 'heart' : 'talk');
      await this.ui.say(name, line); return;
    }
    if (giftable && st.gifted) { await this.ui.say(name, 'Você já me deu um presente hoje. Guarda pra amanhã!'); return; }
    const tier = this.dating || this.engaged || this.married ? 'dating' : this.hearts >= 3 ? 'friends' : 'early'; const pool = LINES[to][tier]; const line = pool[(this.day + (st.talked ? 1 : 0) + (from === 'ele' ? 0 : 2)) % pool.length];
    if (!st.talked) { st.talked = true; this.addLove(10); this.partner.emote = { e: 'heart', t: 1.2 }; }
    this.audio.sfx('talk'); await this.ui.say(name, line);
  }
  async interactNpc(n: { id: string; name: string }) {
    const sun = this.weekday === 'Domingo';
    const lines: Record<string, string[]> = {
      cida: ['Acarajé quente ou frio, meu filho? Aqui é quente!', 'Vocês dois são um casal abençoado, viu?', 'Depois das 14h o tabuleiro tá aberto!'],
      pastor: [sun ? 'Culto de domingo de manhã! Entrem, a casa é de vocês.' : 'Domingo tem culto às 9h. Vocês vêm?', '"O amor tudo sofre, tudo crê, tudo espera, tudo suporta."', 'Quando a noite cair, lembrem: a luz vence a escuridão.'],
      leo: ['O Flamengo tá clássico hoje! Ipitanga quebra ainda maior.', 'Prancinha é pra manobra; long é pra estilo. Bora!', 'Sábado tem campeonato no Flamengo, valendo grana!'],
      seu: ['O Mercadinho tem semente, flor e chocolate. Pra namorada, chocolate nunca falha!', 'Na minha época eu pegava onda de madeirite!', 'Cuidado à noite no parque, viu? Coisa ruim anda solta.'],
    };
    const l = lines[n.id] ?? ['Oi!']; this.audio.sfx('talk'); await this.ui.say(n.name, l[(this.day + Math.floor(this.time / 5)) % l.length]);
  }
  addLove(p: number) {
    const before = this.hearts; const cap = this.engaged || this.married ? 1000 : this.dating ? 899 : 699;
    this.love = Math.max(0, Math.min(cap, this.love + p));
    if (this.hearts > before) { this.ui.toast(`♥ Amor: ${this.hearts} corações`); this.audio.sfx('heart'); }
  }
  async date(o: Obj) {
    const seat = this.seat;
    if (!this.together()) { this.ui.say(null, `${o.label}. Lugar perfeito pra um encontro... chamem ${this.names[this.active === 'ele' ? 'ela' : 'ele']} pra vir junto.`); return; }
    if (this.dates.has(o.spot!)) { this.ui.say(null, 'Vocês já tiveram um encontro aqui hoje. Que tal outro lugar?'); return; }
    const scenes: Record<string, [string, string, string]> = {
      farol: ['O sol desce atrás do mar e a Barra inteira aplaude.', 'ela', 'Eu aplaudiria todo pôr do sol do seu lado.'],
      lago: ['O lago do parque reflete as árvores. Uma garça passa voando.', 'ele', 'Aqui o barulho da cidade some. Só fica você.'],
      pordosol: ['As ondas de Pituaçu quebram devagar. Cheiro de maresia e acarajé.', 'ela', 'Promete que a gente vai envelhecer vendo esse mar?'],
      pib: ['O sino da PIB toca. Vocês fazem uma oração juntos.', 'ele', 'Obrigado, Deus, por ela. Cuida da gente.'],
      trilha: ['A trilha do parque é sombra e canto de passarinho.', 'ela', 'Sabe o que eu mais gosto em você? Tudo.'],
    };
    const [text, who, line] = scenes[o.spot!] ?? ['Um momento só de vocês.', 'ela', 'Te amo.'];
    this.dates.add(o.spot!);
    this.cutscene = true; this.all(u => u.letterbox(true));
    this.ele.dir = 'up'; this.ela.dir = 'up';
    await this.sayAll(null, text, true);
    this.audio.sfx('talk'); await this.sayAll(this.names[who as 'ele' | 'ela'], line);
    this.ele.emote = { e: 'heart', t: 1.5 }; this.ela.emote = { e: 'heart', t: 1.5 }; this.audio.sfx('heart');
    this.addLove(40); for (const w of ['ele', 'ela'] as const) this.stats[w].energy = Math.min(this.maxEnergy(w), this.stats[w].energy + 10);
    await this.wait(1.2); this.all(u => u.letterbox(false)); this.cutscene = false;
    this.useSeat(seat); this.toastAll('Encontro! +amor');
  }

  async enterBuilding(id: string) {
    const h = this.hour; const seat = this.seat;
    if (id === 'house') {
      const c = await this.ui.choice('Surfistas de Cristo', ['Dormir', 'Loja (pranchas, roupas, cabelos)', 'Sair']);
      this.useSeat(seat);
      if (c === 1) { this.ui.lookShop(this); return; }
      if (c === 0) {
        if (this.mode === 'solo') { if (!this.together()) { this.ui.say(null, 'Melhor esperar os dois chegarem em casa.'); return; } await this.sleep(false); return; }
        seat.ready = true;
        if (this.seats.every(s => s.ready)) await this.sleep(false);
        else { this.ui.toast('Esperando o outro jogador ir dormir também...'); for (const s of this.seats) if (!s.ready) s.ui.toast(`${this.names[seat.who]} quer dormir. Venham pra Surfistas de Cristo!`); }
      }
    } else if (id === 'mercado') {
      if (h < 7 || h >= 21) { this.ui.say(null, 'Mercadinho fechado. Abre das 7h às 21h.'); return; }
      this.ui.shop(this, 'Mercadinho do Seu Raimundo', [
        ...CROPS.map(c => ({ id: 'semente_' + c.id, price: c.seedPrice, desc: `${c.days} dias · vende por ${c.sell}g${c.regrow ? ' · rebrota' : ''}` })),
        { id: 'chocolate', price: 30, desc: 'Presente certeiro.' }, { id: 'flor', price: 25, desc: 'Um buquê simples e lindo.' },
        ...(this.engaged || this.married || this.count('anel') ? [] : [{ id: 'anel', price: 1500, desc: this.dating && this.hearts >= 8 ? 'Para a pessoa da sua vida.' : 'Precisa estar namorando e ter 8 corações', locked: !this.dating || this.hearts < 8 }]),
      ]);
    } else if (id === 'acai') {
      if (h < 9 || h >= 22) { this.ui.say(null, 'O Açaí da Barra abre das 9h às 22h.'); return; }
      this.ui.shop(this, 'Açaí da Barra', [{ id: 'acai', price: 25, desc: '+35 energia, +saúde. Ela ama!' }, { id: 'coco', price: 8, desc: '+15 energia' }]);
    } else if (id === 'pib') {
      if (this.weekday === 'Domingo' && h >= 8 && h < 12) {
        if (!this.together()) { this.ui.say(null, 'Culto de domingo! Venham os dois.'); return; }
        await this.culto();
      } else {
        const st = this.stats; st.ele.hp = this.maxHp('ele'); st.ela.hp = this.maxHp('ela');
        await this.ui.say(null, 'Vocês entram e oram em silêncio por um tempo. A paz volta ao coração. (Vida restaurada)\nCulto: domingo, 9h.', true);
      }
    } else this.ui.say(null, 'Um prédio residencial. Não é a casa de vocês.');
  }
  async culto() {
    this.paused = true; await this.fadeAll(true, 700);
    await Promise.race(this.all(u => u.chapter('Culto de domingo', 'PIB do Brasil')));
    await this.sayAll('Pastor', '"Acima de tudo, porém, revistam-se do amor, que é o elo perfeito." Colossenses 3:14', true);
    this.minutes = 12 * 60; this.blessed = 7; this.addLove(50);
    for (const w of ['ele', 'ela'] as const) { this.stats[w].hp = this.maxHp(w); this.stats[w].energy = this.maxEnergy(w); }
    await this.fadeAll(false, 700); this.paused = false;
    this.toastAll('Abençoados! A semana toda: mais força contra a imoralidade.');
  }

  // ------------------------------------------------------------ Surfistas de Cristo: loja de visual
  lookOptions(who: 'ele' | 'ela') {
    const L = this.looks[who];
    const outfits = ['Lycra azul', 'Camiseta verde', 'Camiseta vermelha', 'Rosa', 'Amarela', 'Roxa', 'Camiseta Surfistas de Cristo', 'Preta', 'Lycra turquesa', 'Laranja'];
    const boards = ['Branca', 'Coral', 'Azul', 'Amarela', 'Rosa', 'Verde', 'Preta', 'Madeira'];
    return {
      hair: HAIR_OPTIONS[who].map(h => ({ v: h, name: ['Corte social', 'Longo', 'Coque', 'Liso curto', 'Tranças'][h], price: 60, on: L.hairStyle === h })),
      outfit: outfits.map((n, i) => ({ v: i, name: n, price: 80, on: L.outfit === i })),
      board: boards.map((n, i) => ({ v: i, name: (who === 'ele' ? 'Prancinha ' : 'Long ') + n.toLowerCase(), price: 150, on: (L.board ?? 0) === i })),
      board2: who === 'ele' ? boards.map((n, i) => ({ v: i, name: 'Long ' + n.toLowerCase(), price: 150, on: (L.board2 ?? 0) === i })) : [],
      dress: who === 'ela' ? [{ v: 1, name: 'Vestido', price: 0, on: !!L.dress }, { v: 0, name: 'Short', price: 0, on: !L.dress }] : [],
      surf: [[0, 'azul'], [7, 'preta'], [8, 'turquesa'], [3, 'rosa'], [9, 'laranja'], [1, 'verde']].map(([v, n]) => ({ v: v as number, name: (who === 'ele' ? 'Lycra + bermuda ' : 'Lycra + biquíni ') + n, price: L.surfSuit === undefined ? 100 : 40, on: L.surfSuit === v })),
    };
  }
  // every UI purchase goes through here so co-op guests are validated by the host
  cmd(c: any) { if (this.mode === 'client') { this.sendCmd?.(c); return; } this.exec(c); }
  exec(c: any) {
    if (c.c === 'buy') { if (this.money < c.price) { this.audio.sfx('fail'); this.ui.toast('Dinheiro insuficiente.'); return; } if (this.add(c.id)) { this.money -= c.price; this.audio.sfx('coin'); } }
    else if (c.c === 'sell') { const s = this.inv[c.i]; if (s && SELL[s.id] !== undefined) { this.money += SELL[s.id]; s.n--; if (s.n <= 0) this.inv[c.i] = null; this.audio.sfx('coin'); } }
    else if (c.c === 'look') this.buyLook(c.who, c.kind, c.v, c.price);
    else if (c.c === 'select') this.sel = c.i;
    else if (c.c === 'miniDone') { this.seat.inMini = false; this.endMini(c.kind, c.score, c.opt); }
    else if (c.c === 'save') this.save();
  }
  buyLook(who: 'ele' | 'ela', kind: 'hair' | 'outfit' | 'board' | 'board2' | 'dress' | 'surf', v: number, price: number) {
    if (this.money < price) { this.audio.sfx('fail'); this.ui.toast('Dinheiro insuficiente.'); return false; }
    this.money -= price; const L = this.looks[who];
    if (kind === 'hair') L.hairStyle = v; else if (kind === 'outfit') L.outfit = v; else if (kind === 'board') L.board = v; else if (kind === 'board2') L.board2 = v; else if (kind === 'surf') L.surfSuit = v; else L.dress = !!v;
    const a = who === 'ele' ? this.ele : this.ela; a.sheet = charSheet(L);
    this.audio.sfx('coin'); this.save(); return true;
  }

  // ------------------------------------------------------------ minigames
  startSurf(spot: string) {
    if (this.hour < 5.5 || this.hour > 18.5) { this.ui.say(null, 'Tá escuro demais pra surfar. Volte de manhã!'); return; }
    if (this.me.energy < 15) { this.ui.toast('Sem energia pra remar. Comam algo!'); return; }
    if (this.looks[this.active].surfSuit === undefined) { this.ui.say(null, `${this.names[this.active]} precisa de roupa de surf pra entrar na água! Compre na loja da Surfistas de Cristo (entre na casa → Loja → Roupa de surf).`); return; }
    const seat = this.seat;
    const opts = this.active === 'ele' ? ['Prancinha', 'Long', 'Cancelar'] : ['Long', 'Cancelar'];
    const sp = SPOTS[spot] ?? SPOTS.flamengo;
    this.ui.choice(`${sp.name}\n${sp.desc}\n\n${this.names[this.active]} vai surfar. Qual prancha?${this.weekday === 'Sábado' && spot === 'flamengo' ? '\n🏆 Hoje tem campeonato!' : ''}`, opts).then(c => {
      const board = opts[c]; if (!board || board === 'Cancelar') return;
      this.useSeat(seat); this.startMini('surf', { spot, board: board === 'Prancinha' ? 'short' : 'long' });
    });
  }
  startMini(kind: MiniKind, opt: { spot?: string; board?: 'short' | 'long' } = {}) {
    if (kind === 'volei' && this.active !== 'ele') { this.ui.say(null, `Vôlei é com o ${this.names.ele}!${this.mode === 'solo' ? ' Troque de personagem (botão ⇄ ou X).' : ''}`); return; }
    if (kind === 'nado' && this.active !== 'ela') { this.ui.say(null, `A natação é da ${this.names.ela}!${this.mode === 'solo' ? ' Troque de personagem (botão ⇄ ou X).' : ''}`); return; }
    if (kind !== 'surf' && this.me.energy < 15) { this.ui.toast('Sem energia. Comam algo!'); return; }
    if (this.night && kind !== 'nado') { this.ui.say(null, 'Já escureceu. Melhor amanhã!'); return; }
    const seat = this.seat; const o = { ...opt, together: this.together() };
    if (seat.remote) { seat.inMini = true; seat.ui.startMini(kind, o); return; }
    seat.mini = new Minigame(this, seat.who, kind, o, score => { this.useSeat(seat); seat.mini = null; seat.ui.minigame(false); this.endMini(kind, score, o); });
    seat.ui.minigame(true);
  }
  async endMini(kind: MiniKind, score: number, opt: { spot?: string; board?: string; together?: boolean }) {
    const st = this.me; const who = this.names[this.active]; const together = !!opt.together;
    this.seat.inMini = false;
    st.energy = Math.max(0, st.energy - 15); if (this.mode === 'solo') this.minutes += 60;
    const gain = Math.min(10, 3 + Math.floor(score / 300)); st.saude = Math.min(100, st.saude + gain);
    let msg = '';
    if (kind === 'surf') {
      const key = opt.spot + '-' + opt.board; const best = this.surfBest[key] ?? 0; if (score > best) this.surfBest[key] = score;
      msg = `${who} surfou: ${score} pontos${score > best ? ' (recorde!)' : ''}. +${gain} saúde.`;
      if (together && !this.surfedTogether && this.looks[this.active === 'ele' ? 'ela' : 'ele'].surfSuit !== undefined) { this.surfedTogether = true; this.addLove(35); const o = this.active === 'ele' ? 'ela' : 'ele'; this.stats[o].saude = Math.min(100, this.stats[o].saude + gain); msg += ` Surf a dois! +amor, ${this.names[o]} também ganhou saúde.`; }
      if (this.weekday === 'Sábado' && opt.spot === 'flamengo') { const prize = Math.round(score / 10); this.money += prize; msg += ` Prêmio do campeonato: ${prize}g!`; }
    } else if (kind === 'volei') msg = `Vôlei: ${score} pontos. +${gain} saúde pro ${who}.`;
    else msg = `Natação: ${score} pontos. +${gain} saúde pra ${who}.`;
    this.ui.say(null, msg);
  }

  // ------------------------------------------------------------ fishing
  updateFishing(dt: number) {
    const f = this.fishing!; f.t += dt;
    if (f.state === 'wait' && f.t >= f.bite) { f.state = 'bite'; f.t = 0; this.player.emote = { e: 'surprise', t: 0.7 }; this.audio.sfx('splash'); this.seat.cam.shake = 0.2; }
    else if (f.state === 'bite' && f.t > 0.8) { this.fishing = null; this.ui.toast('O peixe escapou...'); }
  }
  reelIn() {
    const f = this.fishing!; this.fishing = null;
    if (f.state === 'bite') { this.add('peixe'); this.audio.sfx('pick'); this.ui.toast('Pegou um peixe!'); this.burst(f.tx, f.ty, '#8ad0ff', 10); }
    else this.ui.toast('Puxou cedo demais!');
  }

  // ------------------------------------------------------------ day cycle
  sleeping = false; moonToast = false;
  async passOut(text: string) {
    if (this.sleeping) return;
    this.cutscene = true; this.foes = []; await this.sayAll(null, text); this.cutscene = false; this.money = Math.round(this.money * 0.9); await this.sleep(true);
  }
  async sleep(passedOut: boolean) {
    if (this.sleeping) return; this.sleeping = true;
    this.paused = true; this.fighting = false; this.foes = []; await this.fadeAll(true, 900);
    for (const s of this.seats) { s.ready = false; s.mini = null; s.inMini = false; s.ui.minigame(false); }
    const earned = this.shipped.reduce((a, s) => a + s.n * SELL[s.id], 0); this.money += earned;
    const lines = this.shipped.map(s => `${s.n}× ${ITEM_NAMES[s.id]}: ${s.n * SELL[s.id]}g`); this.shipped = [];
    const w = this.world;
    for (const [i, c] of w.crops) { const def = CROPS.find(d => d.id === c.id)!; if (w.wet[i] || this.raining) { c.age++; if (c.age >= def.days) c.ripe = true; } }
    this.raining = this.rainTomorrow; this.rainTomorrow = Math.random() < 0.15;
    for (let i = 0; i < w.wet.length; i++) w.wet[i] = this.raining && w.ground[i] === G.Soil ? 1 : 0;
    for (const o of w.objs.values()) if (o.kind === 'bush' && !o.berries && Math.random() < 0.3) o.berries = true;
    this.day++; w.spawnForage(this.day); if (this.blessed > 0) this.blessed--;
    this.minutes = 420; this.water = 40; this.dates.clear(); this.surfedTogether = false; this.bikeLove = 0; this.moonToast = false; this.ele.riding = false; this.ela.garupa = false;
    for (const k of ['ele', 'ela'] as const) { const s = this.stats[k]; s.saude = Math.max(0, s.saude - 2); s.hp = this.maxHp(k); s.energy = Math.round(this.maxEnergy(k) * (passedOut ? 0.6 : 1)); s.gifted = s.talked = false; }
    this.ele.x = 105 * T + 8; this.ele.y = 32 * T + 12; this.ela.x = 106 * T + 8; this.ela.y = 32 * T + 12; this.ele.dir = this.ela.dir = 'down'; this.trail = [];
    for (const a of [this.ele, this.ela]) { a.fishing = null; a.tool.anim = 0; a.path = []; }
    for (const s of this.seats) { const a = s.who === 'ele' ? this.ele : this.ela; s.cam.x = s.cam.tx = a.x; s.cam.y = s.cam.ty = a.y; }
    for (const a of this.npcs) { a.goal = ''; a.path = []; }
    w.dirty.add(-1); this.onWorldChange();
    this.save();
    await Promise.all(this.all(u => u.daySummary(this, earned, lines)));
    this.paused = false; this.sleeping = false; await this.fadeAll(false, 900);
    if (this.raining) this.toastAll('Chovendo: a horta se rega sozinha.');
    if (this.weekday === 'Domingo') this.toastAll('Hoje é domingo: culto na PIB às 9h!');
    if (this.weekday === 'Sábado') this.toastAll('Sábado: campeonato de surf no Flamengo!');
  }

  // ------------------------------------------------------------ story
  checkMemories() {
    const h = this.hour;
    if (!this.together()) return;
    for (const m of MEMORIES) {
      if (!this.memoryAvailable(m)) continue;
      if (m.night && !(h >= 19 || h < 4)) continue;
      if (!m.night && (h < 6.5 || h > 22)) continue;
      if (m.morning && h >= 10) continue;
      if (m.fullmoon && !this.fullMoon) continue;
      if (m.at16 && !(h >= 16 && h < 17)) continue;
      const pl = PLACES[m.where]; const inside = (a: Actor) => { const [tx, ty] = this.tileOf(a); return tx >= pl.x && ty >= pl.y && tx < pl.x + pl.w && ty < pl.y + pl.h; };
      if (!inside(this.ele) && !inside(this.ela)) continue;
      this.playMemory(m); return;
    }
  }
  memoryAvailable(m: Memory) {
    if (this.seen.has(m.id) || this.hearts < m.love) return false;
    if (m.id === 'luta') return this.dating;
    if (m.id === 'pedido') return !!this.count('anel') && this.dating && !this.engaged; if (m.id === 'casamento') return this.engaged; return true;
  }
  async playMemory(m: Memory, replay = false) {
    if (this.cutscene) return;
    this.cutscene = true; this.camAll(c => c.follow = false); for (const a of [this.ele, this.ela]) { a.fishing = null; a.tool.anim = 0; a.riding = false; a.garupa = false; } this.foes = [];
    for (const s of this.seats) { s.mini = null; s.ui.minigame(false); }
    const saved = { ex: this.ele.x, ey: this.ele.y, ax: this.ela.x, ay: this.ela.y, min: this.minutes };
    await this.fadeAll(true, 700);
    this.all(u => { u.letterbox(true); u.flashback(m.flashback); }); this.flashback = m.flashback;
    const place = (a: Actor, [x, y]: [number, number]) => { a.x = x * T + 8; a.y = y * T + 12; a.path = []; a.moving = false; };
    place(this.ele, m.stage.ele); place(this.ela, m.stage.ela);
    const mx = (m.stage.ele[0] + m.stage.ela[0]) / 2 * T + 8, my = (m.stage.ele[1] + m.stage.ela[1]) / 2 * T + 4;
    this.camAll(c => { c.x = c.tx = mx; c.y = c.ty = my; });
    if (m.sunset) this.minutes = 17.6 * 60;
    if (m.id === 'atrasada') { const l = this.npcs.find(n => n.id === 'leo'); if (l) { place(l, [115, 44]); l.dir = 'right'; l.goal = 'aula'; } }
    await this.fadeAll(false, 900);
    await this.runSteps(m.steps);
    await this.fadeAll(true, 900);
    this.all(u => { u.letterbox(false); u.flashback(false); }); this.flashback = false;
    if (!replay) {
      this.seen.add(m.id);
      if (m.id === 'presente') { this.looks.ele.necklace = true; this.looks.ela.necklace = true; this.ele.sheet = charSheet(this.looks.ele); this.toastAll('Os dois agora usam colar de prancha ♥'); }
      if (m.id === 'namoro') { this.dating = true; this.toastAll('Vocês estão namorando! ♥'); }
      if (m.id === 'pedido') { this.take('anel'); this.engaged = true; this.toastAll('Vocês estão noivos! ♥'); }
      if (m.id === 'casamento') { this.married = true; this.toastAll('Casados! ♥ A Surfistas de Cristo é o lar de vocês.'); }
      if (!['pedido', 'casamento', 'namoro'].includes(m.id)) this.addLove(30);
      this.save();
    } else { this.ele.x = saved.ex; this.ele.y = saved.ey; this.ela.x = saved.ax; this.ela.y = saved.ay; this.minutes = saved.min; }
    for (const s of this.seats) { const a = s.who === 'ele' ? this.ele : this.ela; s.cam.follow = true; s.cam.x = a.x; s.cam.y = a.y; }
    this.trail = [];
    await this.fadeAll(false, 700);
    if (!replay) this.toastAll('Memória guardada no álbum ♥');
    this.cutscene = false;
  }
  actor(id: string): Actor { return id === 'ele' ? this.ele : id === 'ela' ? this.ela : this.npcs.find(n => n.id === id) ?? this.ela; }
  fill(t: string) { return t.replaceAll('{ele}', this.names.ele).replaceAll('{ela}', this.names.ela); }
  async runSteps(steps: Step[]) {
    for (const s of steps) {
      if ('say' in s) { const a = this.actor(s.say); this.audio.sfx('talk'); await this.sayAll(a.name, this.fill(s.t)); }
      else if ('think' in s) await this.sayAll(null, this.fill(s.think), true);
      else if ('move' in s) { const a = this.actor(s.move); this.goTo(a, s.to[0], s.to[1]); await this.until(() => !a.path.length, 8); }
      else if ('face' in s) this.actor(s.face).dir = s.dir;
      else if ('emote' in s) { this.actor(s.emote).emote = { e: s.e, t: 1.5 }; if (s.e === 'heart') this.audio.sfx('heart'); await this.wait(1.0); }
      else if ('cam' in s) { this.camAll(c => { c.tx = s.cam[0] * T + 8; c.ty = s.cam[1] * T + 8; }); await this.wait(1.2); }
      else if ('wait' in s) await this.wait(s.wait);
      else if ('title' in s) await Promise.race(this.all(u => u.chapter(s.title, s.sub ?? '')));
      else if ('boss' in s) await this.bossFight();
    }
  }
  async bossFight() {
    this.all(u => { u.letterbox(false); u.flashback(false); }); this.flashback = false;
    const cx = (this.ele.x + this.ela.x) / 2, cy = this.ele.y;
    this.addFoe('Imoralidade', cx, cy - 70, true); this.addFoe('Mentira', cx - 60, cy - 30, false); this.addFoe('Vaidade', cx + 60, cy - 30, false);
    this.camAll(c => c.follow = true); this.fighting = true; this.toastAll('Derrotem a Imoralidade! Aperte AÇÃO perto dela para golpear.');
    this.all(u => u.boss(true));
    await this.until(() => !this.foes.some(f => f.boss && !f.dead), 600);
    this.all(u => u.boss(false));
    for (const f of this.foes) f.dead = 0.6;
    this.fighting = false; this.camAll(c => c.follow = false); this.all(u => u.letterbox(true));
    this.stats.ele.hp = this.maxHp('ele'); this.stats.ela.hp = this.maxHp('ela');
    this.camAll(c => { c.tx = (this.ele.x + this.ela.x) / 2; c.ty = this.ele.y; }); await this.wait(1);
  }
  wait(sec: number) { return new Promise<void>(r => setTimeout(r, sec * 1000)); }
  until(fn: () => boolean, maxSec: number) { return new Promise<void>(r => { const t0 = performance.now(); const tick = () => { if (fn() || performance.now() - t0 > maxSec * 1000) r(); else setTimeout(tick, 50); }; tick(); }); }
  async intro() {
    this.cutscene = true; this.camAll(c => { c.follow = false; c.x = c.tx = 106 * T; c.y = c.ty = 34 * T; }); this.all(u => u.letterbox(true));
    this.ele.x = 105 * T + 8; this.ele.y = 33 * T + 12; this.ela.x = 111 * T + 8; this.ela.y = 34 * T + 12;
    await this.fadeAll(false, 1600);
    await this.runSteps(INTRO);
    this.camAll(c => c.follow = true); this.all(u => u.letterbox(false)); this.cutscene = false;
    this.toastAll('Dica: conversem todo dia, deem presentes e passeiem de bike. A história avança com os corações ♥');
  }

  // ------------------------------------------------------------ fx
  spawn(kind: string, x: number, y: number, vx: number, vy: number, life: number, c?: string) { if (this.fx.length < 500) this.fx.push({ kind, x, y, vx, vy, t: 0, life, c }); }
  burst(tx: number, ty: number, c: string, n: number) { for (let i = 0; i < n; i++) this.spawn('chip', tx * T + 8, ty * T + 8, (Math.random() - 0.5) * 60, -30 - Math.random() * 40, 0.6, c); }
  floatText(text: string, tx: number, ty: number) { this.floaters.push({ text, x: tx * T + 8, y: ty * T, t: 0, c: '#fff' }); }
  updateFx(dt: number) {
    for (const p of this.fx) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'chip' || p.kind === 'drop') p.vy += 160 * dt; }
    this.fx = this.fx.filter(p => p.t < p.life);
    for (const f of this.floaters) { f.t += dt; f.y -= 14 * dt; } this.floaters = this.floaters.filter(f => f.t < 1.4);
  }

  // ------------------------------------------------------------ save
  save() {
    if (this.mode === 'client') return;
    const w = this.world;
    const soil: number[] = []; for (let i = 0; i < w.ground.length; i++) if (w.ground[i] === G.Soil) soil.push(i);
    const data = {
      v: 2, names: this.names, looks: this.looks, day: this.day, money: this.money, inv: this.inv, love: this.love, seen: [...this.seen], stats: this.stats,
      dating: this.dating, engaged: this.engaged, married: this.married, raining: this.raining, rainTomorrow: this.rainTomorrow, blessed: this.blessed, surfBest: this.surfBest,
      soil, wet: soil.filter(i => w.wet[i]), crops: [...w.crops], objs: [...w.objs.values()],
    };
    try { localStorage.setItem('nosdois-save', JSON.stringify(data)); } catch { /* private mode */ }
  }
  static hasSave() { try { const d = JSON.parse(localStorage.getItem('nosdois-save') ?? 'null'); return d?.v === 2; } catch { return false; } }
  load() {
    let d: any; try { d = JSON.parse(localStorage.getItem('nosdois-save') ?? ''); } catch { return false; }
    if (!d || d.v !== 2) return false;
    this.names = d.names; this.looks = d.looks; this.world.generate();
    const w = this.world; w.objs.clear(); for (const o of d.objs) w.objs.set(w.idx(o.x, o.y), o);
    for (const i of d.soil) w.ground[i] = G.Soil; for (const i of d.wet) w.wet[i] = 1;
    w.crops = new Map(d.crops);
    Object.assign(this, { day: d.day, money: d.money, inv: d.inv, love: d.love, dating: !!d.dating, engaged: d.engaged, married: d.married, raining: d.raining, rainTomorrow: d.rainTomorrow, stats: d.stats, blessed: d.blessed ?? 0, surfBest: d.surfBest ?? {} });
    this.seen = new Set(d.seen);
    this.spawnActors();
    return true;
  }
}
export { CALM };
