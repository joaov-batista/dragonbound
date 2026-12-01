import * as A from './art';
import { G, T, SEASONS, CROPS } from './art';
import type { Game, Actor } from './game';
import { MW, MH, CALM, shoreY } from './world';

type Spr = A.Cv;
// caches shared by every viewport (split screen draws the same world twice)
const shared = { ready: false, ground: A.canvas(MW * T, MH * T), built: false, spr: {} as Record<string, Spr>, crops: {} as Record<string, Spr[]>, icons: {} as Record<string, Spr>, bld: new Map<string, Spr>(), foe: [] as Spr[], boss: [] as Spr[], grain: A.canvas(128, 128) };
export class Renderer {
  view: HTMLCanvasElement; vx: CanvasRenderingContext2D;
  W = 400; H = 225; scale = 3;
  ground = shared.ground; gx = A.ctx2d(shared.ground);
  light = A.canvas(10, 10); lx = A.ctx2d(this.light);
  grain = shared.grain;
  spr = shared.spr; crops = shared.crops; icons = shared.icons; bld = shared.bld;
  foeFrames = shared.foe; bossFrames = shared.boss;

  constructor(view: HTMLCanvasElement, private box: HTMLElement) {
    this.view = view; this.vx = A.ctx2d(view);
    if (!shared.ready) { shared.ready = true; this.initShared(); }
    this.resize(); addEventListener('resize', () => this.resize());
    new ResizeObserver(() => this.resize()).observe(box);
  }
  private initShared() {
    const se = SEASONS[1];
    for (let v = 0; v < 6; v++) { this.spr['tree' + v] = A.tree(se, 0, v); this.spr['palm' + v] = A.palm(v); }
    Object.assign(this.spr, {
      rock: A.rock(false), weed: A.weed(se, 1), bush: A.bush(se, false), bushB: A.bush(se, true), lamp: A.lamp(), fenceh: A.fence(true), fencev: A.fence(false),
      busstop: A.busStop(), bikeS: A.bikeSprite(true), bikeF: A.bikeSprite(false), bench: A.bench(), bin: A.shippingBin(), farol: A.farol(), net: A.net(), flag: A.flag(), buoy: A.buoy(), kiosk: A.kiosk(), sign: A.signPost(), board: A.rack(), deck: A.deckLantern(),
    });
    for (let v = 0; v < 4; v++) { this.spr['umbrella' + v] = A.umbrella(v); this.spr['boulder' + v] = A.boulder(v); }
    const flip = A.canvas(30, 18); const fx = A.ctx2d(flip); fx.translate(30, 0); fx.scale(-1, 1); fx.drawImage(this.spr.bikeS, 0, 0); this.spr.bikeSL = flip;
    for (const c of CROPS) this.crops[c.id] = [0, 1, 2, 3, 4].map(s => A.cropSprite(c, s));
    this.foeFrames.push(A.shadowFoe(false, 0), A.shadowFoe(false, 1)); this.bossFrames.push(A.shadowFoe(true, 0), A.shadowFoe(true, 1));
    const gx = A.ctx2d(this.grain); const d = gx.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } gx.putImageData(d, 0, 0);
  }
  icon(id: string) { return this.icons[id] ??= A.itemIcon(id); }
  resize() {
    const w = this.box.clientWidth || innerWidth, h = this.box.clientHeight || innerHeight; if (w === this.lastW && h === this.lastH) return; this.lastW = w; this.lastH = h; const dpr = Math.min(2, devicePixelRatio || 1);
    this.scale = Math.max(1, Math.round(Math.min(h * dpr / 230, w * dpr / 330)));
    this.W = Math.ceil(w * dpr / this.scale); this.H = Math.ceil(h * dpr / this.scale);
    this.view.width = this.W; this.view.height = this.H; this.view.style.width = w + 'px'; this.view.style.height = h + 'px';
    this.vx = A.ctx2d(this.view); this.light.width = this.W; this.light.height = this.H; this.lx = A.ctx2d(this.light);
  }
  lastW = 0; lastH = 0;
  rebuildGround(g: Game) {
    const w = g.world; const se = SEASONS[1];
    const draw = (i: number) => { const x = i % MW, y = (i / MW) | 0; A.drawGround(this.gx, w.ground[i] as G, x, y, se, !!w.wet[i], (dx, dy) => w.g(x + dx, y + dy)); };
    if (w.dirty.has(-1) || !shared.built) { for (let i = 0; i < MW * MH; i++) draw(i); shared.built = true; }
    else for (const i of w.dirty) if (i >= 0) draw(i);
    w.dirty.clear();
  }

  render(g: Game) {
    const x = this.vx, W = this.W, H = this.H;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    if (g.mini) { x.fillStyle = '#0c1830'; x.fillRect(0, 0, W, H); g.mini.render(x, W, H); this.grade(g, x, true); return; }
    if (!g.ele || !g.started) { x.clearRect(0, 0, W, H); return; }
    if (g.world.dirty.size || !shared.built) this.rebuildGround(g);
    let cx = Math.round(g.cam.x - W / 2), cy = Math.round(g.cam.y - H / 2);
    cx = Math.max(0, Math.min(MW * T - W, cx)); cy = Math.max(0, Math.min(MH * T - H, cy));
    if (g.cam.shake > 0) { cx += Math.round((Math.random() - 0.5) * g.cam.shake * 6); cy += Math.round((Math.random() - 0.5) * g.cam.shake * 6); }
    x.fillStyle = '#2a5f90'; x.fillRect(0, 0, W, H);
    x.drawImage(this.ground, cx, cy, W, H, 0, 0, W, H);
    x.save(); x.translate(-cx, -cy);
    this.water(g, x, cx, cy);
    const tx0 = Math.max(0, Math.floor(cx / T) - 3), tx1 = Math.min(MW - 1, Math.ceil((cx + W) / T) + 3);
    const ty0 = Math.max(0, Math.floor(cy / T) - 2), ty1 = Math.min(MH - 1, Math.ceil((cy + H) / T) + 5);
    const list: { y: number; f: () => void }[] = [];
    const t = g.time; const w = g.world;
    // target cursor
    if (!g.cutscene && !g.mini) { const [ttx, tty] = g.target(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1; x.strokeRect(ttx * T + 0.5, tty * T + 0.5, T - 1, T - 1); }
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const i = w.idx(tx, ty);
      const c = w.crops.get(i);
      if (c) { const def = CROPS.find(d => d.id === c.id)!; const st = c.ripe ? 4 : Math.min(3, Math.floor(c.age / def.days * 4)); const s = this.crops[c.id][st]; list.push({ y: ty * T + 14, f: () => x.drawImage(s, tx * T, ty * T - 8 + (c.ripe ? Math.round(Math.sin(t * 3 + tx) * 0.6) : 0)) }); }
      const o = w.objs.get(i); if (!o) continue;
      const X = tx * T, Y = ty * T; let s: Spr | undefined; let ox = 0, oy = 0, sway = 0, sortY = Y + 14;
      switch (o.kind) {
        case 'tree': s = this.spr['tree' + (o.v % 6)]; ox = -9; oy = -28; sway = 1; break;
        case 'palm': s = this.spr['palm' + (o.v % 6)]; ox = -12; oy = -42; sway = 1; break;
        case 'rock': s = this.spr.rock; oy = 2; break;
        case 'weed': s = this.spr.weed; ox = 1; oy = 4; break;
        case 'bush': s = o.berries ? this.spr.bushB : this.spr.bush; ox = -1; oy = 2; break;
        case 'lamp': s = this.spr.lamp; ox = 3; oy = -16; break;
        case 'fenceh': s = this.spr.fenceh; break; case 'fencev': s = this.spr.fencev; break;
        case 'bench': s = this.spr.bench; ox = -6; oy = 0; break;
        case 'bin': s = this.spr.bin; oy = -4; break;
        case 'farol': s = this.spr.farol; ox = -12; oy = -66; sortY = Y + 30; break;
        case 'umbrella': s = this.spr['umbrella' + (o.v % 4)]; ox = -7; oy = -14; break;
        case 'net': s = this.spr.net; ox = -16; oy = -12; break;
        case 'flag': s = this.spr.flag; ox = 1; oy = -14; break;
        case 'buoy': s = this.spr.buoy; ox = 4; oy = 4 + Math.round(Math.sin(t * 2 + tx)); sortY = Y; break;
        case 'kiosk': s = this.spr.kiosk; ox = -9; oy = -16; break;
        case 'sign': s = this.spr.sign; oy = -4; break;
        case 'boulder': s = this.spr['boulder' + (o.v % 4)]; ox = -3; oy = -2; break;
        case 'busstop': s = this.spr.busstop; ox = -9; oy = -18; break;
        case 'board': s = this.spr.board; ox = -3; oy = -16; break;
        case 'deck': s = this.spr.deck; ox = 3; oy = -6; break;
        case 'forage': { const ic = this.icon(o.item!); list.push({ y: Y + 8, f: () => { x.globalAlpha = 0.95; x.drawImage(ic, X, Y + Math.round(Math.sin(t * 2 + tx) * 1)); x.globalAlpha = 1; } }); continue; }
      }
      if (!s) continue; const sp = s;
      if (sway) {
        list.push({ y: sortY, f: () => {
          this.shadow(x, X + 8, Y + 14, o.kind === 'palm' ? 9 : 8);
          const sw = Math.sin(t * 1.3 + tx * 0.7) * (g.raining ? 1.6 : 0.8); const top = Math.floor(sp.height * 0.55);
          x.drawImage(sp, 0, 0, sp.width, top, X + ox + Math.round(sw), Y + oy, sp.width, top);
          x.drawImage(sp, 0, top, sp.width, sp.height - top, X + ox, Y + oy + top, sp.width, sp.height - top);
        } });
      } else list.push({ y: sortY, f: () => { if (o.kind !== 'buoy' && o.kind !== 'fenceh') this.shadow(x, X + 8 + ox / 2 + sp.width / 4, Y + 14, sp.width / 3); x.drawImage(sp, X + ox, Y + oy); } });
    }
    for (const b of w.buildings) {
      const bx = b.tx * T, by = b.ty * T; if (bx > cx + W + 40 || bx + b.def.w * T < cx - 40 || by > cy + H + 60 || by + b.def.h * T < cy - 120) continue;
      let s = this.bld.get(b.id + b.tx); if (!s) { s = A.building(b.def); this.bld.set(b.id + b.tx, s); }
      const sp = s; list.push({ y: (b.ty + b.def.h) * T - 2, f: () => { x.fillStyle = 'rgba(30,20,40,.25)'; x.fillRect(bx - 2, (b.ty + b.def.h) * T - 3, b.def.w * T + 6, 5); x.drawImage(sp, bx - 4, (b.ty + b.def.h) * T - sp.height + 4); this.sign(x, b.name, b.id, bx + b.def.w * T / 2, (b.ty + b.def.h) * T - sp.height + 4 + (b.def.kind === 'tower' ? 12 : b.def.kind === 'chapel' ? 30 : 33)); } });
    }
    for (const a of [g.ele, g.ela, ...g.npcs]) if (a.visible) list.push({ y: a.y, f: () => this.actor(x, g, a) });
    for (const f of g.foes) list.push({ y: f.y, f: () => this.foe(x, g, f) });
    list.sort((a, b) => a.y - b.y); for (const d of list) d.f();
    // fishing line / bobber
    for (const p of [g.ele, g.ela]) if (p.fishing) { const fi = p.fishing; const bx = fi.tx * T + 8, by = fi.ty * T + 8 + (fi.state === 'bite' ? 2 : Math.sin(t * 3)); x.strokeStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(p.x + (p.dir === 'left' ? -10 : 10), p.y - 22); x.quadraticCurveTo((p.x + bx) / 2, Math.min(p.y, by) - 20, bx, by); x.stroke(); x.fillStyle = '#e8483a'; x.fillRect(bx - 1, by - 1, 3, 3); if (fi.state === 'bite') { x.fillStyle = '#fff'; x.font = 'bold 10px monospace'; x.fillText('!', p.x - 2, p.y - 34); } }
    // particles
    for (const p of g.fx) {
      const a = 1 - p.t / p.life; x.globalAlpha = Math.max(0, a);
      if (p.kind === 'dust') { x.fillStyle = 'rgba(240,230,210,.6)'; x.fillRect(p.x, p.y, 2, 1); }
      else { x.fillStyle = p.c ?? '#fff'; x.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
    }
    x.globalAlpha = 1;
    this.ambient(g, x, cx, cy);
    x.font = 'bold 8px monospace'; x.textAlign = 'center';
    for (const f of g.floaters) { x.globalAlpha = Math.min(1, 2 - f.t * 1.4); x.fillStyle = '#26171c'; x.fillText(f.text, f.x + 1, f.y + 1); x.fillStyle = f.c; x.fillText(f.text, f.x, f.y); }
    x.globalAlpha = 1; x.textAlign = 'left';
    this.lighting(g, x, cx, cy);
    x.restore();
    this.rain(g, x);
    this.grade(g, x, false);
  }

  shadow(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) { x.fillStyle = 'rgba(20,10,30,.22)'; x.beginPath(); x.ellipse(cx, cy, r, r * 0.35, 0, 0, 7); x.fill(); }
  sign(x: CanvasRenderingContext2D, name: string, id: string, cx: number, y: number) {
    if (id === 'predio') return; const label = id === 'pib' ? 'PIB DO BRASIL' : name.toUpperCase();
    x.font = 'bold 7px monospace'; x.textAlign = 'center'; const w = x.measureText(label).width + 6;
    x.fillStyle = id === 'house' ? '#2a6a8a' : '#5a3a20'; x.fillRect(Math.round(cx - w / 2), y - 7, Math.round(w), 9);
    x.fillStyle = '#fff4dc'; x.fillText(label, cx, y); if (id === 'house') { x.fillStyle = '#ffd84a'; x.fillRect(Math.round(cx - w / 2) + 2, y - 4, 1, 4); x.fillRect(Math.round(cx - w / 2) + 1, y - 3, 3, 1); }
    x.textAlign = 'left';
  }
  water(g: Game, x: CanvasRenderingContext2D, cx: number, cy: number) {
    const w = g.world, t = g.time;
    const tx0 = Math.max(0, Math.floor(cx / T)), tx1 = Math.min(MW - 1, Math.ceil((cx + this.W) / T)), ty0 = Math.max(0, Math.floor(cy / T)), ty1 = Math.min(MH - 1, Math.ceil((cy + this.H) / T));
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const gg = w.g(tx, ty); if (gg !== G.Water && gg !== G.Deep) continue;
      const X = tx * T, Y = ty * T; const calm = tx >= CALM.x0 && tx < CALM.x1 && ty >= CALM.y0 && ty < CALM.y1;
      x.fillStyle = calm ? '#4aa8c8' : gg === G.Deep ? (ty > 50 ? '#1f5288' : '#2a6098') : '#3a8ab8'; x.fillRect(X, Y, T, T);
      for (let k = 0; k < 3; k++) { const ph = t * 1.2 + tx * 0.9 + ty * 1.7 + k * 2.1; const wx = ((Math.sin(ph) * 0.5 + 0.5) * 12) | 0; x.fillStyle = 'rgba(190,235,255,.35)'; x.fillRect(X + wx, Y + 3 + k * 5, 4, 1); }
      if (g.fullMoon && g.daylight < 0.5 && ty >= shoreY(tx) && Math.sin(t * 3 + tx * 7.1 + ty * 3.3) > 0.7) { x.fillStyle = 'rgba(255,255,235,.8)'; x.fillRect(X + ((tx * 5 + ty * 3) % 12), Y + ((tx * 3) % 12), 3, 1); }
      // ocean swell lines
      if (ty >= shoreY(tx) && !calm) { const sw = Math.sin(t * 0.9 - ty * 0.9 + tx * 0.12); if (sw > 0.85) { x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(X, Y + 6, T, 2); } }
    }
    // breaking waves on the shore
    for (let tx = tx0; tx <= tx1; tx++) {
      const sy = shoreY(tx); const inCalm = tx >= CALM.x0 && tx < CALM.x1; if (w.g(tx, sy) !== G.Water) continue;
      const ph = (t * 0.5 + tx * 0.03) % 1; const Y = sy * T + (1 - ph) * 10 - 2;
      x.fillStyle = `rgba(255,255,255,${inCalm ? 0.3 : 0.75 * (1 - ph * 0.6)})`; x.fillRect(tx * T, Math.round(Y), T, 2);
      x.fillStyle = `rgba(255,255,255,${0.25 * (1 - ph)})`; x.fillRect(tx * T, Math.round(Y) + 3, T, 3);
      x.fillStyle = 'rgba(80,60,40,.15)'; x.fillRect(tx * T, sy * T - 3, T, 3);
    }
  }
  actor(x: CanvasRenderingContext2D, g: Game, a: Actor) {
    const fr = a.atk > 0 || a.tool.anim > 0 ? 4 : a.moving ? Math.floor(a.anim) % 4 : 0;
    const s = a.sheet.frames[a.dir][fr];
    this.shadow(x, a.x, a.y, 6);
    if (a.hurt > 0 && Math.floor(a.hurt * 20) % 2) x.globalAlpha = 0.4;
    if (a.riding) {
      const side = a.dir === 'left' || a.dir === 'right'; const bk = side ? (a.dir === 'left' ? this.spr.bikeSL : this.spr.bikeS) : this.spr.bikeF;
      x.drawImage(bk, Math.round(a.x - bk.width / 2), Math.round(a.y - bk.height + 3));
    }
    const lift = a.riding || a.garupa ? 5 : 0;
    const inSea = g.world.g(Math.floor(a.x / T), Math.floor((a.y - 2) / T)) === G.Water;
    if (inSea) x.drawImage(s, 0, 0, s.width, s.height - 8, Math.round(a.x - s.width / 2), Math.round(a.y - s.height + 8), s.width, s.height - 8);
    else if (lift) { x.drawImage(s, 0, 0, s.width, s.height - 6, Math.round(a.x - s.width / 2), Math.round(a.y - s.height + 2 - lift), s.width, s.height - 6); }
    else x.drawImage(s, Math.round(a.x - s.width / 2), Math.round(a.y - s.height + 2));
    x.globalAlpha = 1;
    if (a.atk > 0.12) { x.fillStyle = 'rgba(255,240,180,.8)'; const fx = a.x + (a.dir === 'right' ? 12 : a.dir === 'left' ? -14 : -1), fy = a.y - 14 + (a.dir === 'down' ? 8 : a.dir === 'up' ? -10 : 0); x.fillRect(fx, fy, 3, 3); x.fillRect(fx - 2, fy + 1, 7, 1); }
    if (a.tool.anim > 0 && a.tool.id) { const ic = this.icon(a.tool.id); const k = a.tool.anim / 0.28; x.save(); x.translate(a.x + (a.dir === 'left' ? -8 : 8), a.y - 14); x.rotate((a.dir === 'left' ? 1 : -1) * (k * 1.6 - 0.6)); x.drawImage(ic, -4, -12); x.restore(); }
    if ((a === g.player || g.seats.some(s => s.who === a.id)) && !g.cutscene && (a.id === 'ele' || a.id === 'ela')) { x.fillStyle = a.id === 'ele' ? '#5ac8f0' : '#ff8ac8'; x.fillRect(Math.round(a.x) - 1, Math.round(a.y - s.height - 3 + Math.sin(g.time * 4)), 3, 2); }
    if (a.emote) this.emote(x, a.emote.e, a.x, a.y - s.height - 2, a.emote.t);
  }
  emote(x: CanvasRenderingContext2D, e: string, cx: number, cy: number, t: number) {
    const y = Math.round(cy - 10 - Math.max(0, (t - 1.2)) * 20);
    x.fillStyle = '#ffffff'; x.fillRect(cx - 6, y - 5, 12, 11); x.fillRect(cx - 7, y - 4, 14, 9); x.fillRect(cx - 1, y + 6, 3, 2);
    x.fillStyle = '#26171c'; x.fillRect(cx - 7, y - 5, 1, 1); x.fillRect(cx + 6, y - 5, 1, 1);
    const P = (c: string, a: number, b: number, w = 1, h = 1) => { x.fillStyle = c; x.fillRect(cx + a, y + b, w, h); };
    if (e === 'heart') { P('#e8486a', -4, -2, 3, 2); P('#e8486a', 1, -2, 3, 2); P('#e8486a', -4, 0, 8, 2); P('#e8486a', -3, 2, 6, 1); P('#e8486a', -2, 3, 4, 1); P('#ffb0c0', -3, -2); }
    else if (e === 'note') { P('#3a6ab8', 0, -3, 1, 6); P('#3a6ab8', 1, -3, 3, 1); P('#3a6ab8', -2, 2, 3, 2); }
    else if (e === 'surprise') { P('#e8483a', 0, -3, 1, 5); P('#e8483a', 0, 3); }
    else if (e === 'sweat') { P('#5ab0e8', 1, -2, 2, 4); P('#5ab0e8', 0, 0, 1, 2); }
    else if (e === 'angry') { P('#e8483a', -3, -2, 2, 1); P('#e8483a', 2, -2, 2, 1); P('#e8483a', -2, 1, 5, 1); }
    else { P('#26171c', -4, 0); P('#26171c', 0, 0); P('#26171c', 4, 0); }
  }
  foe(x: CanvasRenderingContext2D, g: Game, f: Game['foes'][number]) {
    const fr = (f.boss ? this.bossFrames : this.foeFrames)[Math.floor(f.anim * 4) % 2];
    const a = f.dead ? f.dead / 0.6 : 1; x.globalAlpha = a * (f.hurt > 0 ? 0.6 : 0.92);
    x.fillStyle = 'rgba(60,0,80,.3)'; x.beginPath(); x.ellipse(f.x, f.y, f.boss ? 14 : 7, 3, 0, 0, 7); x.fill();
    const bob = Math.sin(f.anim * 3) * 2;
    x.drawImage(fr, Math.round(f.x - fr.width / 2), Math.round(f.y - fr.height - 2 + bob));
    if (Math.random() < 0.3) g.spawn('wisp', f.x + (Math.random() - 0.5) * 12, f.y - 10, 0, -15, 0.6, '#6a2a8a');
    x.globalAlpha = 1;
    if (!f.dead) {
      x.font = 'bold 7px monospace'; x.textAlign = 'center'; x.fillStyle = '#26171c'; x.fillText(f.name, f.x + 1, f.y - fr.height - 5 + bob); x.fillStyle = f.boss ? '#ffd84a' : '#e8c0ff'; x.fillText(f.name, f.x, f.y - fr.height - 6 + bob); x.textAlign = 'left';
      const bw = f.boss ? 30 : 14; x.fillStyle = '#26171c'; x.fillRect(f.x - bw / 2 - 1, f.y + 3, bw + 2, 3); x.fillStyle = '#e8486a'; x.fillRect(f.x - bw / 2, f.y + 4, bw * Math.max(0, f.hp / f.max), 1);
    }
  }
  ambient(g: Game, x: CanvasRenderingContext2D, cx: number, cy: number) {
    const t = g.time; const night = g.daylight < 0.5;
    // fireflies in the park at night, butterflies by day, gulls over the sea
    for (let i = 0; i < 14; i++) {
      const px = cx + ((i * 97 + Math.sin(t * 0.3 + i) * 40) % this.W + this.W) % this.W, py = cy + ((i * 53 + Math.cos(t * 0.4 + i * 2) * 30) % this.H + this.H) % this.H;
      if (night) { x.fillStyle = `rgba(220,255,140,${0.4 + Math.sin(t * 3 + i) * 0.4})`; x.fillRect(px, py, 1, 1); }
      else if (i < 4) { const fl = Math.sin(t * 12 + i) > 0; x.fillStyle = ['#ffd84a', '#ffffff', '#ff8ac8', '#5ac8f0'][i]; x.fillRect(px, py, fl ? 3 : 1, 2); }
    }
    if (!night) for (let i = 0; i < 3; i++) { const gx = cx + ((t * 20 + i * 150) % (this.W + 40)) - 20, gy = cy + 20 + i * 18 + Math.sin(t + i) * 6; const f = Math.sin(t * 6 + i) > 0; x.fillStyle = '#f4f4f4'; x.fillRect(gx, gy, 2, 1); x.fillRect(gx - 2, gy - (f ? 1 : 0), 2, 1); x.fillRect(gx + 2, gy - (f ? 1 : 0), 2, 1); }
  }
  lighting(g: Game, x: CanvasRenderingContext2D, cx: number, cy: number) {
    const d = g.daylight, h = g.hour; const sunset = h > 16.3 && h < 19.3;
    if (d >= 0.99 && !sunset && !g.raining) return;
    const L = this.lx, W = this.W, H = this.H;
    L.globalCompositeOperation = 'source-over';
    const night = g.fullMoon ? [88, 100, 158] : [52, 62, 120], day = [255, 255, 255], dusk = [255, 196, 150];
    let c = day.map((v, i) => v * d + night[i] * (1 - d));
    if (sunset) { const k = Math.sin((h - 16.3) / 3 * Math.PI); c = c.map((v, i) => v * (1 - k * 0.5) + dusk[i] * k * 0.5); }
    if (g.raining) c = c.map(v => v * 0.82);
    L.fillStyle = `rgb(${c.map(v => v | 0).join(',')})`; L.fillRect(0, 0, W, H);
    if (d < 0.8) {
      L.globalCompositeOperation = 'lighter'; const k = 1 - d;
      const glow = (wx: number, wy: number, r: number, col: string) => { const gx = wx - cx, gy = wy - cy; if (gx < -r || gy < -r || gx > W + r || gy > H + r) return; const gr = L.createRadialGradient(gx, gy, 0, gx, gy, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); L.fillStyle = gr; L.fillRect(gx - r, gy - r, r * 2, r * 2); };
      for (const [lx, ly] of g.world.lamps) glow(lx * T + 8, ly * T - 10, 48, `rgba(255,200,120,${0.75 * k})`);
      for (const b of g.world.buildings) for (let i = 1; i < b.def.w - 1; i += 2) glow(b.tx * T + i * T + 8, (b.ty + 1) * T, 22, `rgba(255,190,110,${0.5 * k})`);
      glow(g.player.x, g.player.y - 10, 40, `rgba(200,200,255,${0.3 * k})`);
      glow(10 * T + 20, 46 * T - 60, 40, `rgba(255,240,170,${0.9 * k})`);
      // farol beam
      const ang = g.time * 0.8; const fx = 10 * T + 20 - cx, fy = 46 * T - 60 - cy;
      const gr = L.createRadialGradient(fx, fy, 0, fx, fy, 260); gr.addColorStop(0, `rgba(255,245,190,${0.55 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      L.fillStyle = gr; L.beginPath(); L.moveTo(fx, fy); L.arc(fx, fy, 260, ang - 0.12, ang + 0.12); L.closePath(); L.fill();
      for (const f of g.foes) if (!f.dead) glow(f.x, f.y - 10, 10, 'rgba(255,60,80,.5)');
    }
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'multiply'; x.drawImage(this.light, 0, 0);
    if (d < 0.8) { // bloom on lamps
      x.globalCompositeOperation = 'lighter'; const k = 1 - d;
      for (const [lx, ly] of g.world.lamps) { const gx = lx * T + 8 - cx, gy = ly * T - 10 - cy; if (gx < -20 || gy < -20 || gx > W + 20 || gy > H + 20) continue; const gr = x.createRadialGradient(gx, gy, 0, gx, gy, 14); gr.addColorStop(0, `rgba(255,220,150,${0.35 * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(gx - 14, gy - 14, 28, 28); }
    }
    x.restore();
  }
  rain(g: Game, x: CanvasRenderingContext2D) {
    if (!g.raining || g.mini) return; const t = g.time;
    x.strokeStyle = 'rgba(190,210,255,.45)'; x.lineWidth = 1; x.beginPath();
    for (let i = 0; i < 120; i++) { const rx = ((i * 73 + t * 60) % (this.W + 40)) - 20, ry = ((i * 151 + t * 260) % (this.H + 20)) - 10; x.moveTo(rx, ry); x.lineTo(rx - 2, ry + 6); }
    x.stroke();
  }
  grade(g: Game, x: CanvasRenderingContext2D, mini: boolean) {
    const W = this.W, H = this.H;
    x.setTransform(1, 0, 0, 1, 0, 0);
    // warm cinematic grade
    x.globalCompositeOperation = 'soft-light'; const gr = x.createLinearGradient(0, 0, 0, H);
    const h = g.hour; const gold = h > 16 && h < 19;
    gr.addColorStop(0, gold ? 'rgba(255,170,90,.45)' : 'rgba(255,220,180,.25)'); gr.addColorStop(1, gold ? 'rgba(120,60,140,.3)' : 'rgba(60,90,140,.2)');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // god rays by day
    if (!mini && g.daylight > 0.9 && !g.raining) {
      x.globalCompositeOperation = 'screen';
      for (let i = 0; i < 3; i++) { const bx = ((i * 170 + g.time * 4) % (W + 200)) - 100; const ry = x.createLinearGradient(bx, 0, bx + 60, H); ry.addColorStop(0, 'rgba(255,245,210,.10)'); ry.addColorStop(1, 'rgba(255,245,210,0)'); x.fillStyle = ry; x.beginPath(); x.moveTo(bx, 0); x.lineTo(bx + 40, 0); x.lineTo(bx + 130, H); x.lineTo(bx + 60, H); x.fill(); }
    }
    // vignette
    x.globalCompositeOperation = 'multiply';
    const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(1, g.flashback ? 'rgba(90,60,40,1)' : 'rgba(70,50,80,1)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    // film grain
    x.globalCompositeOperation = 'overlay'; x.globalAlpha = g.flashback ? 0.16 : 0.06;
    const ox = Math.random() * 128 | 0, oy = Math.random() * 128 | 0; for (let yy = -oy; yy < H; yy += 128) for (let xx = -ox; xx < W; xx += 128) x.drawImage(this.grain, xx, yy);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
}
