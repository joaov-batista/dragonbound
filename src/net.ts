// Online co-op, Stardew-style: the host runs the whole simulation; the guest sends inputs and
// receives authoritative snapshots (actors, stats, inventory, time) plus tile diffs of the world.
// One source of truth = no desync of items, maps or NPCs.
import Peer, { type DataConnection } from 'peerjs';
import { charSheet, G } from './art';
import type { Game, Seat, MiniKind } from './game';
import { Minigame } from './minigames';
import { RemoteInput, type Input } from './input';
import type { GameUI, ShopEntry, UI } from './ui';
import { MW, MH } from './world';

const PREFIX = 'nosdois-salvador-';
// ?peer=host:port points to a self-hosted PeerJS server (used for local testing)
function peerOpts(): any {
  const q = new URLSearchParams(location.search).get('peer'); if (!q) return { debug: 0 };
  const [host, port] = q.split(':'); return { debug: 0, host, port: Number(port || 9000), path: '/', secure: false };
}
export function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }

// ---------------------------------------------------------------- host side
class RemoteUI implements GameUI {
  blocking = 0; lastClose = 0;
  private seq = 0; private wait = new Map<number, (v: any) => void>();
  constructor(private send: (m: any) => void) {}
  private call(fn: string, args: any[], expect: boolean): Promise<any> {
    const id = ++this.seq; this.send({ t: 'ui', id, fn, args });
    if (!expect) return Promise.resolve();
    this.blocking++;
    return new Promise(r => this.wait.set(id, v => { this.blocking = Math.max(0, this.blocking - 1); r(v); }));
  }
  resolve(id: number, v: any) { const f = this.wait.get(id); if (f) { this.wait.delete(id); f(v); } }
  dropAll() { for (const f of this.wait.values()) f(0); this.wait.clear(); }
  say(name: string | null, text: string, italic = false) { return this.call('say', [name, text, italic], true); }
  dismiss() { this.call('dismiss', [], false); }
  choice(text: string, opts: string[]) { return this.call('choice', [text, opts], true); }
  toast(m: string) { this.call('toast', [m], false); }
  areaBanner(n: string) { this.call('areaBanner', [n], false); }
  fade(on: boolean, ms: number) { this.call('fade', [on, ms], false); return new Promise<void>(r => setTimeout(r, ms)); }
  letterbox(on: boolean) { this.call('letterbox', [on], false); }
  flashback(on: boolean) { this.call('flashback', [on], false); }
  chapter(t: string, s: string) { return this.call('chapter', [t, s], true); }
  minigame(on: boolean) { this.call('minigame', [on], false); }
  boss(on: boolean) { this.call('boss', [on], false); }
  startMini(kind: MiniKind, opt: any) { this.call('startMini', [kind, opt], false); }
  daySummary(_g: Game, earned: number, lines: string[]) { return this.call('daySummary', [earned, lines], true); }
  shop(_g: Game, title: string, entries: ShopEntry[]) { this.call('shop', [title, entries], false); }
  lookShop() { this.call('lookShop', [], false); }
  menu() { this.call('menu', [], false); }
  hud() {} nav() {}
}

function tileKey(g: Game, i: number) {
  const w = g.world; const o = w.objs.get(i); const c = w.crops.get(i);
  return w.ground[i] + ',' + w.wet[i] + (o ? JSON.stringify(o) : '') + '|' + (c ? JSON.stringify(c) : '');
}
function tilePacket(g: Game, i: number) { const w = g.world; return [i, w.ground[i], w.wet[i], w.objs.get(i) ?? null, w.crops.get(i) ?? null]; }
function actorState(a: Game['ele']) { return { rd: a.riding, gp: a.garupa, x: Math.round(a.x * 10) / 10, y: Math.round(a.y * 10) / 10, d: a.dir, m: a.moving, an: a.anim, e: a.emote, k: a.atk, h: a.hurt, tl: a.tool, f: a.fishing, v: a.visible }; }

export class HostNet {
  peer: Peer; conn: DataConnection | null = null; seat: Seat | null = null; rui: RemoteUI | null = null;
  private tiles: string[] = []; private tileT = 0; private snapT = 0; private sfxQ: string[] = []; private lastLooks = '';
  constructor(public g: Game, public code: string, onStatus: (s: string) => void) {
    this.peer = new Peer(PREFIX + code, peerOpts());
    this.peer.on('open', () => onStatus('ready'));
    this.peer.on('error', e => onStatus('erro: ' + (e as any).type));
    this.peer.on('connection', c => this.accept(c));
    // record sound effects so the guest hears them too
    const sfx = g.audio.sfx.bind(g.audio);
    g.audio.sfx = (k: any) => { sfx(k); if (this.conn) this.sfxQ.push(k); };
  }
  private send(m: any) { if (this.conn?.open) this.conn.send(m); }
  private accept(c: DataConnection) {
    if (this.conn?.open) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 500); }); return; }
    this.conn = c;
    c.on('open', () => {
      const g = this.g;
      this.rui = new RemoteUI(m => this.send(m));
      this.seat = g.addSeat('ela', new RemoteInput(), this.rui, true);
      g.mode = 'host';
      const a = g.ela; this.seat.cam.x = this.seat.cam.tx = a.x; this.seat.cam.y = this.seat.cam.ty = a.y;
      this.tiles = []; for (let i = 0; i < MW * MH; i++) this.tiles.push(tileKey(g, i));
      const w = g.world;
      this.send({ t: 'init', names: g.names, looks: g.looks, ground: Array.from(w.ground), wet: Array.from(w.wet), objs: [...w.objs.values()], crops: [...w.crops], snap: this.snapshot() });
      g.toastAll(`${g.names.ela} entrou no co-op! ♥`);
    });
    c.on('data', (m: any) => this.onData(m));
    const drop = () => {
      if (this.conn !== c) return; this.conn = null;
      const g = this.g; if (this.seat) { g.seats = g.seats.filter(s => s !== this.seat); this.rui?.dropAll(); g.useSeat(g.seats[0]); }
      this.seat = null; g.mode = 'solo'; g.toastAll('O outro jogador saiu. Você voltou ao modo solo.');
    };
    c.on('close', drop); c.on('error', drop);
  }
  private onData(m: any) {
    const g = this.g; const seat = this.seat; if (!seat) return;
    if (m.t === 'in') (seat.input as RemoteInput).feed(m.mx, m.my, m.run, m.p);
    else if (m.t === 'res') this.rui?.resolve(m.id, m.v);
    else if (m.t === 'cmd') { const prev = g.seat; g.useSeat(seat); g.exec(m.c); g.useSeat(prev); }
  }
  snapshot() {
    const g = this.g; const looks = JSON.stringify(g.looks); const lk = looks !== this.lastLooks ? g.looks : undefined; this.lastLooks = looks;
    const seat = this.seat;
    return {
      t: 's', mi: g.minutes, d: g.day, mo: g.money, lv: g.love, st: g.stats, inv: g.inv, wa: g.water, r: g.raining, b: g.blessed, dt: g.dating, en: g.engaged, ma: g.married,
      se: [...g.seen], cs: g.cutscene, fb: g.flashback, fi: g.fighting, ti: g.time,
      a: [g.ele, g.ela, ...g.npcs].map(actorState),
      f: g.foes.map(f => ({ n: f.name, x: Math.round(f.x), y: Math.round(f.y), hp: f.hp, mx: f.max, b: f.boss, h: f.hurt, an: f.anim, d: f.dead })),
      fl: g.floaters.filter(f => f.t < 0.05), lk, sfx: this.sfxQ.splice(0),
      sel: seat?.sel ?? 0, cam: seat ? { f: seat.cam.follow, x: seat.cam.tx, y: seat.cam.ty } : null,
    };
  }
  tick(dt: number) {
    if (!this.conn?.open || !this.seat) return;
    this.snapT -= dt; if (this.snapT <= 0) { this.snapT = 1 / 15; this.send(this.snapshot()); }
    this.tileT -= dt;
    if (this.tileT <= 0) {
      this.tileT = 0.25; const out: any[] = [];
      for (let i = 0; i < MW * MH; i++) { const k = tileKey(this.g, i); if (k !== this.tiles[i]) { this.tiles[i] = k; out.push(tilePacket(this.g, i)); } }
      if (out.length) this.send({ t: 'tiles', d: out });
    }
  }
}

// ---------------------------------------------------------------- guest side
export class ClientNet {
  peer: Peer; conn: DataConnection | null = null;
  private targets: { x: number; y: number }[] = [];
  private pressed = new Set<string>(); private sendT = 0;
  constructor(public g: Game, public ui: UI, public input: Input, code: string, private onInit: () => void, private onFail: (why: string) => void) {
    this.peer = new Peer(peerOpts());
    this.peer.on('error', e => onFail(String((e as any).type ?? e)));
    this.peer.on('open', () => {
      const c = this.peer.connect(PREFIX + code, { reliable: true }); this.conn = c;
      const timeout = setTimeout(() => { if (!this.g.started) onFail('timeout'); }, 15000);
      c.on('data', (m: any) => { if (m.t === 'init') clearTimeout(timeout); this.onData(m); });
      c.on('close', () => { if (this.g.started) this.ui.info('A conexão com o anfitrião caiu.', 'Voltar ao início').then(() => location.reload()); else onFail('closed'); });
    });
    g.onClientUpdate = dt => this.tick(dt);
    g.sendCmd = c => this.conn?.open && this.conn.send({ t: 'cmd', c });
  }
  private onData(m: any) {
    const g = this.g;
    if (m.t === 'full') { this.onFail('full'); return; }
    if (m.t === 'init') {
      g.names = m.names; g.looks = m.looks; g.world.generate();
      const w = g.world; w.ground.set(m.ground); w.wet.set(m.wet); w.objs.clear(); for (const o of m.objs) w.objs.set(w.idx(o.x, o.y), o); w.crops = new Map(m.crops); w.dirty.add(-1);
      g.spawnActors(); this.applySnap(m.snap, true); g.started = true; this.onInit(); return;
    }
    if (m.t === 's') this.applySnap(m);
    else if (m.t === 'tiles') {
      const w = g.world;
      for (const [i, gr, wet, o, c] of m.d) {
        if (w.ground[i] !== gr || w.wet[i] !== wet) { const x = i % MW, y = (i / MW) | 0; w.ground[i] = gr; w.wet[i] = wet; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.inb(x + dx, y + dy)) w.dirty.add(w.idx(x + dx, y + dy)); }
        if (o) w.objs.set(i, o); else w.objs.delete(i);
        if (c) w.crops.set(i, c); else w.crops.delete(i);
      }
    }
    else if (m.t === 'ui') this.uiCall(m);
  }
  private applySnap(s: any, snap = false) {
    const g = this.g;
    Object.assign(g, { minutes: s.mi, day: s.d, money: s.mo, love: s.lv, stats: s.st, inv: s.inv, water: s.wa, raining: s.r, blessed: s.b, dating: s.dt, engaged: s.en, married: s.ma, cutscene: s.cs, flashback: s.fb, fighting: s.fi });
    g.seen = new Set(s.se);
    if (s.lk) { g.looks = s.lk; g.ele.sheet = charSheet(g.looks.ele); g.ela.sheet = charSheet(g.looks.ela); }
    const actors = [g.ele, g.ela, ...g.npcs];
    s.a.forEach((st: any, i: number) => {
      const a = actors[i]; if (!a) return;
      this.targets[i] = { x: st.x, y: st.y };
      if (snap || Math.hypot(a.x - st.x, a.y - st.y) > 64) { a.x = st.x; a.y = st.y; }
      a.riding = st.rd; a.garupa = st.gp; a.dir = st.d; a.moving = st.m; a.anim = st.an; a.emote = st.e; a.atk = st.k; a.hurt = st.h; a.tool = st.tl; a.fishing = st.f; a.visible = st.v;
    });
    g.foes = s.f.map((f: any) => ({ name: f.n, x: f.x, y: f.y, hp: f.hp, max: f.mx, boss: f.b, hurt: f.h, cool: 0, anim: f.an, kx: 0, ky: 0, dead: f.d }));
    for (const f of s.fl) g.floaters.push({ ...f });
    for (const k of s.sfx ?? []) g.audio.sfx(k);
    const seat = g.seats[0]; seat.sel = s.sel;
    if (s.cam) { seat.cam.follow = s.cam.f; if (!s.cam.f) { seat.cam.tx = s.cam.x; seat.cam.ty = s.cam.y; } }
  }
  private async uiCall(m: any) {
    const ui = this.ui; const g = this.g; const reply = (v: any = 0) => this.conn?.send({ t: 'res', id: m.id, v });
    const a = m.args;
    switch (m.fn) {
      case 'say': await ui.say(a[0], a[1], a[2]); reply(); break;
      case 'choice': reply(await ui.choice(a[0], a[1])); break;
      case 'chapter': await ui.chapter(a[0], a[1]); reply(); break;
      case 'daySummary': await ui.daySummary(g, a[0], a[1]); reply(); break;
      case 'dismiss': ui.dismiss(); break;
      case 'toast': ui.toast(a[0]); break;
      case 'areaBanner': ui.areaBanner(a[0]); break;
      case 'fade': ui.fade(a[0], a[1]); break;
      case 'letterbox': ui.letterbox(a[0]); break;
      case 'flashback': ui.flashback(a[0]); break;
      case 'minigame': ui.minigame(a[0]); break;
      case 'boss': ui.boss(a[0]); break;
      case 'shop': ui.shop(g, a[0], a[1]); break;
      case 'lookShop': ui.lookShop(g); break;
      case 'menu': ui.menu(g); break;
      case 'startMini': {
        const seat = g.seats[0]; const kind = a[0] as MiniKind; const opt = a[1];
        seat.mini = new Minigame(g, seat.who, kind, opt, score => { seat.mini = null; ui.minigame(false); this.conn?.send({ t: 'cmd', c: { c: 'miniDone', kind, score, opt } }); });
        ui.minigame(true); break;
      }
    }
  }
  tick(dt: number) {
    const g = this.g; const seat = g.seats[0]; const inp = this.input;
    // smooth remote movement
    const actors = [g.ele, g.ela, ...g.npcs]; const k = 1 - Math.pow(0.0001, dt);
    actors.forEach((a, i) => { const t = this.targets[i]; if (t) { a.x += (t.x - a.x) * k; a.y += (t.y - a.y) * k; } });
    for (const f of g.foes) if (f.dead) f.dead -= dt;
    g.minutes += dt * (10 / 7) * (g.cutscene ? 0 : 1);
    const free = !this.ui.blocking && !seat.mini;
    if (free && inp.hit('menu')) { this.ui.menu(g); }
    else if (free) for (const p of inp.pressedList()) if (p !== 'menu' && p !== 'swap') this.pressed.add(p);
    this.sendT -= dt;
    if (this.sendT <= 0 && this.conn?.open) {
      this.sendT = 1 / 30;
      this.conn.send({ t: 'in', mx: free ? inp.mx : 0, my: free ? inp.my : 0, run: free && inp.isHeld('run'), p: [...this.pressed] });
      this.pressed.clear();
    }
    if (g.ela && g.world.dirty.size) { /* renderer rebuilds dirty tiles */ }
  }
}
export { G };
