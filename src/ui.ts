// HTML overlay UI, one instance per player seat (split screen = two roots).
// Stardew-like look: wood frames, parchment boxes, portraits in dialogue.
import { itemIcon, charSheet, SKIN, HAIR, OUTFIT, HAIR_NAMES, BOARDS } from './art';
import type { Game, Seat, MiniKind } from './game';
import { ITEM_NAMES, EDIBLE, SELL, TOOLS } from './game';
import type { Input } from './input';
import { MEMORIES, TITLE, SUBTITLE, HAIR_OPTIONS, type Look } from './story';

const el = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const iconCache = new Map<string, string>();
export function iconUrl(id: string) { let u = iconCache.get(id); if (!u) { u = itemIcon(id).toDataURL(); iconCache.set(id, u); } return u; }
const portraitCache = new Map<string, string>();
export function portraitUrl(look: Look) {
  const key = JSON.stringify(look); let u = portraitCache.get(key);
  if (!u) { const s = charSheet(look).frames.down[0]; const c = document.createElement('canvas'); c.width = 20; c.height = 19; c.getContext('2d')!.drawImage(s, -1, 0); u = c.toDataURL(); portraitCache.set(key, u); }
  return u;
}

export interface ShopEntry { id: string; price: number; desc: string; locked?: boolean }
export interface GameUI {
  blocking: number; lastClose: number;
  say(name: string | null, text: string, italic?: boolean): Promise<void>;
  dismiss(): void;
  choice(text: string, opts: string[]): Promise<number>;
  toast(msg: string): void; areaBanner(name: string): void;
  fade(on: boolean, ms: number): Promise<void>; letterbox(on: boolean): void; flashback(on: boolean): void; chapter(t: string, s: string): Promise<void>;
  minigame(on: boolean): void; boss(on: boolean): void; startMini(kind: MiniKind, opt: any): void;
  daySummary(g: Game, earned: number, lines: string[]): Promise<void>;
  shop(g: Game, title: string, entries: ShopEntry[]): void; lookShop(g: Game): void; menu(g: Game): void;
  hud(g: Game, seat: Seat): void; nav(input: Input): void;
}

const TEMPLATE = `
<canvas class="view"></canvas>
<div class="hud">
  <div class="tl"><div class="clock wood"></div><div class="money wood"></div></div>
  <div class="party">
    <div class="pp p-ele"><img alt=""><div><span class="name"></span><div class="bar"><i class="hp"></i></div><div class="bar"><i class="en"></i></div><small class="sa"></small></div></div>
    <div class="pp p-ela"><img alt=""><div><span class="name"></span><div class="bar"><i class="hp"></i></div><div class="bar"><i class="en"></i></div><small class="sa"></small></div></div>
    <div class="love"></div>
  </div>
  <button class="btnMenu round">☰</button>
  <div class="bottom"><div class="held"></div><div class="hotbar wood"></div></div>
</div>
<div class="stickzone"></div><div class="stick"><div class="knob"></div></div>
<div class="touchbtns"><button class="btnSwap round">⇄</button><button class="btnRun round">»</button><button class="btnA">Ação</button></div>
<div class="minihud"><b class="mtitle"></b><div class="minfo"></div><span class="mscore"></span><div class="mcombo"></div><div class="mmsg"></div><div class="mtrick"><b></b><small></small></div><div class="mnotes"></div><div class="mbar bar"><i></i></div><div class="mpop"><i class="zone"></i><i class="cursor"></i></div><small class="mhint"></small><button class="mquit round">✕</button></div>
<div class="bossbar"><i></i><span>IMORALIDADE</span></div>
<div class="toasts"></div>
<div class="area"></div>
<div class="dialog"><div class="dtext"></div><div class="dport"><img alt=""><b class="dname"></b></div><span class="more">▼</span></div>
<div class="lb lb-top"></div><div class="lb lb-bot"></div>
<div class="chapter"></div>
<div class="fade"></div>`;

interface ModalEntry { card: HTMLElement; focus: number; onClose: null | (() => void); close: () => void }

export class UI implements GameUI {
  blocking = 0; lastClose = 0; onClosed: () => void = () => {};
  root: HTMLElement; view: HTMLCanvasElement;
  private advance: (() => void) | null = null;
  private dismissFn: (() => void) | null = null;
  private hotbarKey = '';
  private modals: ModalEntry[] = [];
  private game: Game | null = null;
  private quit: () => void = () => {};

  constructor(root: HTMLElement) {
    this.root = root; root.classList.add('seat'); root.innerHTML = TEMPLATE;
    this.view = this.q('view') as HTMLCanvasElement;
    this.q('dialog').addEventListener('pointerdown', e => { e.preventDefault(); this.advance?.(); });
    this.q('btnA').addEventListener('touchstart', () => this.advance?.());
    this.q('btnMenu').addEventListener('click', () => { if (this.game && !this.blocking) this.menu(this.game); });
    this.q('mquit').addEventListener('pointerdown', e => { e.preventDefault(); this.quit(); });
  }
  q(c: string) { return this.root.querySelector('.' + c) as HTMLElement; }
  close() { this.blocking = Math.max(0, this.blocking - 1); this.lastClose = performance.now(); this.onClosed(); }
  setQuit(f: () => void) { this.quit = f; }

  // keyboard / gamepad navigation for this seat
  nav(input: Input) {
    if (this.advance) { if (input.hit('action', 'tool', 'back')) this.advance(); return; }
    const m = this.modals[this.modals.length - 1]; if (!m) return;
    const btns = Array.from(m.card.querySelectorAll('button:not(.x), input')).filter(b => (b as HTMLElement).offsetParent !== null) as HTMLElement[]; if (!btns.length) return;
    let f = Math.min(m.focus, btns.length - 1);
    if (input.hit('down', 'right', 'next')) f = (f + 1) % btns.length;
    if (input.hit('up', 'left', 'prev')) f = (f - 1 + btns.length) % btns.length;
    if (f !== m.focus || !btns[f].classList.contains('focus')) { btns.forEach(b => b.classList.remove('focus')); btns[f].classList.add('focus'); btns[f].scrollIntoView({ block: 'nearest' }); m.focus = f; }
    if (input.hit('action')) { const b = btns[f]; if (b instanceof HTMLInputElement) b.focus(); else b.click(); }
    else if (input.hit('back') || (input.hit('menu') && m.onClose)) { m.close(); m.onClose?.(); }
  }

  // ---------------------------------------------------------------- dialogue
  say(name: string | null, text: string, italic = false): Promise<void> {
    return new Promise(res => {
      this.dismiss();
      this.blocking++;
      const box = this.q('dialog'); box.classList.add('on'); box.classList.toggle('narr', italic || !name);
      const g = this.game; const who = g && name ? (name === g.names.ele ? 'ele' : name === g.names.ela ? 'ela' : null) : null;
      const npc = g && name && !who ? g.npcs.find(n => n.name === name) : null;
      const port = this.q('dport'); port.style.display = name ? '' : 'none';
      const img = port.querySelector('img') as HTMLImageElement;
      const src = who && g ? portraitUrl(g.looks[who]) : npc ? this.npcPortrait(npc.sheet.frames.down[0]) : '';
      img.style.display = src ? '' : 'none'; if (src) img.src = src;
      this.q('dname').textContent = name ?? '';
      const body = this.q('dtext'); body.textContent = ''; let i = 0; let full = false;
      const tick = setInterval(() => { i += 2; body.textContent = text.slice(0, i); if (i >= text.length) { clearInterval(tick); full = true; } }, 22);
      const finish = () => { clearInterval(tick); this.advance = null; this.dismissFn = null; box.classList.remove('on'); this.close(); res(); };
      this.advance = () => { if (!full) { clearInterval(tick); body.textContent = text; full = true; return; } finish(); };
      this.dismissFn = finish;
    });
  }
  private npcCache = new Map<HTMLCanvasElement, string>();
  private npcPortrait(c: HTMLCanvasElement) { let u = this.npcCache.get(c); if (!u) { const k = document.createElement('canvas'); k.width = 20; k.height = 19; k.getContext('2d')!.drawImage(c, -1, 0); u = k.toDataURL(); this.npcCache.set(c, u); } return u; }
  dismiss() { this.dismissFn?.(); }
  choice(text: string, opts: string[]): Promise<number> {
    return new Promise(res => {
      const m = this.modal(esc(text).replace(/\n/g, '<br>'));
      const row = el('div', 'choices col'); m.body.appendChild(row);
      let done = false; const pick = (i: number) => { if (done) return; done = true; m.close(); res(i); };
      opts.forEach((o, i) => { const b = el('button', 'btn', esc(o)); b.onclick = () => pick(i); row.appendChild(b); });
      m.setOnClose(() => { if (!done) { done = true; res(opts.length - 1); } });
    });
  }
  modal(title: string, wide = false) {
    const wrap = el('div', 'modal' + (wide ? ' wide' : '')); const card = el('div', 'card');
    const head = el('div', 'mhead', `<span>${title}</span>`); const x = el('button', 'x', '✕'); head.appendChild(x);
    const body = el('div', 'mbody'); card.append(head, body); wrap.appendChild(card); this.root.appendChild(wrap);
    const entry: ModalEntry = { card, focus: 0, onClose: null, close: () => {} };
    entry.close = () => { if (!wrap.isConnected) return; wrap.remove(); this.modals = this.modals.filter(m => m !== entry); this.close(); };
    x.onclick = () => { entry.close(); entry.onClose?.(); };
    wrap.addEventListener('pointerdown', e => { if (e.target === wrap && entry.onClose) { entry.close(); entry.onClose(); } });
    this.modals.push(entry); this.blocking++;
    entry.onClose = () => {};
    return { body, card, close: entry.close, setOnClose: (f: (() => void) | null) => { entry.onClose = f; } };
  }
  toast(msg: string) {
    const box = this.q('toasts'); const t = el('div', 'toast', esc(msg)); box.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200);
    while (box.children.length > 4) box.firstChild!.remove();
  }
  areaBanner(name: string) { const b = this.q('area'); b.textContent = name; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }

  // ---------------------------------------------------------------- cinematic
  fade(on: boolean, ms: number) { const f = this.q('fade'); f.style.transitionDuration = ms + 'ms'; f.classList.toggle('on', on); return new Promise<void>(r => setTimeout(r, ms)); }
  letterbox(on: boolean) { this.root.classList.toggle('cine', on); }
  flashback(on: boolean) { this.root.classList.toggle('memory', on); }
  chapter(title: string, sub: string) {
    const c = this.q('chapter'); c.innerHTML = `<div><small>${esc(title)}</small><b>${esc(sub)}</b></div>`; c.classList.add('on');
    return new Promise<void>(r => setTimeout(() => { c.classList.remove('on'); setTimeout(r, 700); }, 2600));
  }
  minigame(on: boolean) { this.root.classList.toggle('mini', on); }
  boss(on: boolean) { this.root.classList.toggle('bossfight', on); }
  startMini() { /* local seats create the minigame directly */ }

  // ---------------------------------------------------------------- HUD
  hud(g: Game, seat: Seat) {
    this.game = g; if (!this.root.classList.contains('live')) this.root.classList.add('live');
    const h = Math.floor(g.minutes / 60) % 24, m = Math.floor(g.minutes % 60 / 10) * 10;
    const clock = `<b>${g.weekday}</b> · Dia ${g.day}<br><span class="big">${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}</span> ${g.raining ? '🌧' : g.daylight < 0.5 ? (g.fullMoon ? '🌕' : '🌙') : '☀️'}`;
    const ck = this.q('clock'); if (ck.dataset.v !== clock) { ck.dataset.v = clock; ck.innerHTML = clock; }
    this.q('money').textContent = g.money + 'g';
    let hearts = ''; for (let i = 0; i < 10; i++) hearts += `<i class="${i < g.hearts ? 'f' : ''}">♥</i>`;
    hearts += g.blessed ? ' <span class="bless" title="Abençoados">✝</span>' : '';
    const lv = this.q('love'); if (lv.dataset.v !== hearts) { lv.dataset.v = hearts; lv.innerHTML = hearts; }
    for (const who of ['ele', 'ela'] as const) {
      const st = g.stats[who]; const p = this.q('p-' + who);
      p.classList.toggle('active', seat.who === who);
      const img = p.querySelector('img') as HTMLImageElement; const src = portraitUrl(g.looks[who]); if (img.getAttribute('src') !== src) img.src = src;
      (p.querySelector('.name') as HTMLElement).textContent = g.names[who];
      (p.querySelector('.hp') as HTMLElement).style.width = Math.max(0, st.hp / g.maxHp(who) * 100) + '%';
      (p.querySelector('.en') as HTMLElement).style.width = Math.max(0, st.energy / g.maxEnergy(who) * 100) + '%';
      (p.querySelector('.sa') as HTMLElement).textContent = 'Saúde ' + Math.round(st.saude);
    }
    const key = seat.sel + '|' + g.inv.map(s => s ? s.id + s.n : '-').join(',') + g.water;
    if (key !== this.hotbarKey) {
      this.hotbarKey = key; const hb = this.q('hotbar'); hb.innerHTML = '';
      g.inv.forEach((s, i) => {
        const d = el('div', 'slot' + (i === seat.sel ? ' sel' : ''));
        if (s) { d.innerHTML = `<img src="${iconUrl(s.id)}">${s.n > 1 ? `<span>${s.n}</span>` : ''}`; d.title = ITEM_NAMES[s.id]; }
        d.onpointerdown = e => { e.preventDefault(); g.useSeat(seat); g.select(i); };
        hb.appendChild(d);
      });
      const s = g.inv[seat.sel]; this.q('held').textContent = s ? ITEM_NAMES[s.id] + (s.id === 'regador' ? ` (${g.water})` : '') : '';
    }
    let label = 'Ação';
    if (!g.cutscene && !seat.mini) {
      const p = g.player; const foe = g.nearestFoe(p.x, p.y - 4, 26);
      if (foe) label = 'Soco'; else {
        const [tx, ty] = g.target(); const n = g.npcAt(tx, ty); const o = g.world.obj(tx, ty) ?? g.objNear(tx, ty); const held = g.inv[seat.sel];
        if (n) label = n === g.partner && held && !TOOLS.includes(held.id) && !held.id.startsWith('semente_') ? 'Presente' : 'Falar';
        else if (g.world.buildings.some(b => b.door[0] === tx && (b.door[1] === ty || b.door[1] === ty - 1))) label = 'Entrar';
        else if (o?.kind === 'flag' || ((g.world.g(tx, ty) === 6 || g.world.g(tx, ty) === 7) && g.world.g(...g.tileOf(p)) === 3 && !(held && (held.id === 'vara' || held.id === 'regador')))) label = 'Surfar'; else if (o?.kind === 'net') label = 'Vôlei'; else if (o?.kind === 'sign') label = 'Nadar';
        else if (o?.kind === 'bench' || o?.kind === 'deck') label = 'Encontro'; else if (o?.kind === 'forage' || (o?.kind === 'bush' && o.berries)) label = 'Pegar';
        else if (o?.kind === 'kiosk') label = 'Comprar'; else if (g.world.crops.get(g.world.idx(tx, ty))?.ripe) label = 'Colher';
        else if (held?.id === 'bike') label = seat.who === 'ele' ? (g.ele.riding ? 'Descer' : 'Pedalar') : (g.ela.garupa ? 'Descer' : 'Garupa');
        else if (held) label = TOOLS.includes(held.id) || held.id.startsWith('semente_') ? 'Usar' : EDIBLE[held.id] ? 'Comer' : 'Ação';
      }
      if (p.fishing) label = 'Puxar';
    }
    if (seat.mini) label = seat.mini.kind === 'surf' ? (seat.mini.phase === 'paddle' ? 'Remar' : 'Manobra') : seat.mini.kind === 'volei' ? 'Rebater' : 'Braçada';
    const a = this.q('btnA'); if (a.dataset.l !== label) { a.dataset.l = label; a.textContent = label; }
    if (seat.mini) {
      const hd = seat.mini.hud; this.q('mtitle').textContent = hd.title; this.q('mscore').textContent = hd.score; this.q('mmsg').textContent = hd.msg; this.q('mhint').textContent = hd.hint;
      const b1 = this.q('mbar'); b1.style.display = hd.bar >= 0 ? '' : 'none'; (b1.firstChild as HTMLElement).style.width = Math.min(100, hd.bar * 100) + '%';
      const b2 = this.q('mpop'); b2.style.display = hd.bar2 >= 0 ? '' : 'none'; (b2.querySelector('.cursor') as HTMLElement).style.left = hd.bar2 * 100 + '%';
      const zone = b2.querySelector('.zone') as HTMLElement; const zw = Math.max(8, Math.min(60, (hd.zone ?? 0.3) * 100)); zone.style.left = (50 - zw / 2) + '%'; zone.style.width = zw + '%';
      this.q('minfo').textContent = hd.info ?? ''; this.q('mcombo').textContent = hd.combo ?? ''; this.q('mnotes').textContent = hd.notes ?? '';
      b1.classList.toggle('power', seat.mini.kind === 'surf' && (seat.mini.phase === 'ride' || seat.mini.phase === 'air'));
      const tr = this.q('mtrick'); if (hd.popId && tr.dataset.id !== String(hd.popId)) { tr.dataset.id = String(hd.popId); (tr.firstChild as HTMLElement).textContent = hd.pop; (tr.lastChild as HTMLElement).textContent = hd.popSub; tr.classList.toggle('big', !!hd.popBig); tr.classList.remove('on'); void tr.offsetWidth; tr.classList.add('on'); }
    }
    const boss = g.foes.find(f => f.boss && !f.dead); if (boss) (this.q('bossbar').firstElementChild as HTMLElement).style.width = boss.hp / boss.max * 100 + '%';
  }

  // ---------------------------------------------------------------- shops & menus
  shop(g: Game, title: string, entries: ShopEntry[]) {
    const m = this.modal(esc(title), true); const seat = g.seat;
    const render = () => {
      if (!m.card.isConnected) return;
      m.body.innerHTML = `<div class="wallet">Carteira: <b>${g.money}g</b></div>`;
      const list = el('div', 'list'); m.body.appendChild(list);
      for (const e of entries) {
        const r = el('button', 'row' + (e.locked ? ' locked' : ''), `<img src="${iconUrl(e.id)}"><div><b>${ITEM_NAMES[e.id]}</b><small>${esc(e.desc)}</small></div><span class="price">${e.price}g</span>`);
        r.onclick = () => { if (e.locked) { g.audio.sfx('fail'); return; } g.useSeat(seat); g.cmd({ c: 'buy', id: e.id, price: e.price }); setTimeout(render, 180); };
        list.appendChild(r);
      }
      const sell = g.inv.map((s, i) => [s, i] as const).filter(([s]) => s && SELL[s.id] !== undefined);
      if (sell.length) {
        m.body.appendChild(el('h4', '', 'Vender'));
        const sl = el('div', 'list'); m.body.appendChild(sl);
        for (const [s, i] of sell) { const r = el('button', 'row', `<img src="${iconUrl(s!.id)}"><div><b>${ITEM_NAMES[s!.id]} ×${s!.n}</b><small>${SELL[s!.id]}g cada</small></div><span class="price">+${SELL[s!.id]}g</span>`); r.onclick = () => { g.useSeat(seat); g.cmd({ c: 'sell', i }); setTimeout(render, 180); }; sl.appendChild(r); }
      }
    };
    render();
  }
  lookShop(g: Game) {
    const m = this.modal('Loja Surfistas de Cristo ✝', true); const seat = g.seat;
    let who: 'ele' | 'ela' = seat.who; let tab: 'hair' | 'outfit' | 'board' | 'board2' | 'dress' | 'surf' = g.looks[seat.who].surfSuit === undefined ? 'surf' : 'board';
    const render = () => {
      if (!m.card.isConnected) return;
      const opts = g.lookOptions(who);
      m.body.innerHTML = `<div class="wallet">Carteira: <b>${g.money}g</b></div>`;
      const tabs = el('div', 'tabs');
      for (const w of ['ele', 'ela'] as const) { const b = el('button', 'tab' + (w === who ? ' on' : ''), `<img src="${portraitUrl(g.looks[w])}"> ${esc(g.names[w])}`); b.onclick = () => { who = w; if (w === 'ela' && tab === 'board2') tab = 'board'; render(); }; tabs.appendChild(b); }
      m.body.appendChild(tabs);
      const cats = el('div', 'tabs');
      const names: Record<string, string> = { surf: 'Roupa de surf', board: who === 'ele' ? 'Prancinha' : 'Long', board2: 'Long', outfit: 'Roupas', hair: 'Cabelos', dress: 'Estilo' };
      for (const k of ['surf', 'board', 'board2', 'outfit', 'hair', 'dress'] as const) { if (!opts[k].length) continue; const b = el('button', 'tab' + (k === tab ? ' on' : ''), names[k]); b.onclick = () => { tab = k; render(); }; cats.appendChild(b); }
      m.body.appendChild(cats);
      const list = el('div', 'grid'); m.body.appendChild(list);
      for (const o of opts[tab]) {
        const sw = tab === 'outfit' || tab === 'surf' ? `<i class="sw" style="background:${OUTFIT[o.v]}"></i>` : tab.startsWith('board') ? `<i class="sw board" style="background:${BOARDS[o.v]}"></i>` : '';
        const b = el('button', 'row' + (o.on ? ' owned' : ''), `${sw}<div><b>${esc(o.name)}</b><small>${o.on ? 'Usando' : o.price ? o.price + 'g' : 'Grátis'}</small></div>`);
        b.onclick = () => { if (o.on) return; g.useSeat(seat); g.cmd({ c: 'look', who, kind: tab, v: o.v, price: o.price }); setTimeout(render, 220); };
        list.appendChild(b);
      }
    };
    render();
  }
  menu(g: Game) {
    const m = this.modal('Menu', true); const seat = g.seat;
    const st = (w: 'ele' | 'ela') => { const s = g.stats[w]; return `<div class="stat"><img src="${portraitUrl(g.looks[w])}"><div><b>${esc(g.names[w])}</b><small>Saúde ${Math.round(s.saude)}/100 · Vida ${Math.round(s.hp)}/${g.maxHp(w)} · Energia ${Math.round(s.energy)}/${g.maxEnergy(w)}</small><small>${w === 'ele' ? 'Surf (prancinha e long) · Vôlei' : 'Surf (long) · Natação'}</small></div></div>`; };
    m.body.innerHTML = `${g.netCode ? `<div class="code">Código do co-op: <b>${g.netCode}</b></div>` : ''}<h4>O casal</h4>${st('ele')}${st('ela')}<p class="small">Amor: ${g.hearts}/10 corações${g.dating && !g.engaged ? ' · Namorando' : ''}${g.engaged ? ' · Noivos' : ''}${g.married ? ' · Casados' : ''}. A saúde cai um pouco todo dia: surfem, joguem vôlei, nadem e comam bem. ${g.fullMoon ? '🌕 Hoje é lua cheia!' : `🌕 Próxima lua cheia em ${g.daysToFullMoon} dia(s).`}</p>`;
    m.body.appendChild(el('h4', '', 'Álbum de memórias'));
    const al = el('div', 'list'); m.body.appendChild(al);
    for (const mem of MEMORIES) {
      const seen = g.seen.has(mem.id);
      const r = el('button', 'row' + (seen ? '' : ' locked'), `<span class="mem">${seen ? '♥' : '?'}</span><div><b>${esc(seen ? mem.title : '???')}</b><small>${esc(seen ? (g.mode === 'client' ? 'Memória guardada' : 'Toque para reviver') : mem.hint)}</small></div>`);
      r.onclick = () => { if (!seen || g.mode === 'client') return; m.close(); g.useSeat(seat); g.playMemory(mem, true); };
      al.appendChild(r);
    }
    m.body.appendChild(el('h4', '', 'Como jogar'));
    m.body.appendChild(el('div', 'small', `<p><b>Mover:</b> WASD/setas, analógico ou direcional na tela. <b>Correr:</b> Shift, B ou ».<br><b>Ação:</b> Espaço/E, botão A ou botão grande. Ela muda sozinha: falar, presentear, surfar, socar, colher...<br><b>Ferramenta:</b> F, ou X no controle. <b>Itens:</b> 1-9, Q, LB/RB ou toque na barra.<br>${g.mode === 'solo' ? '<b>Trocar personagem:</b> X ou ⇄ (o outro segue você).<br>' : ''}<b>Surf:</b> em TODAS as praias: fique na areia de frente pro mar (ou use as bandeiras). Cada praia tem um jeito: Porto (calma), Barra (pedras), Pedras do Farol (tubo), Pituaçu (correnteza), Flamengo (manobras), Ipitanga (ondas grandes). <b>Vôlei</b> (só ${esc(g.names.ele)}): redes na areia. <b>Natação</b> (só ${esc(g.names.ela)}): placa no Porto da Barra.<br><b>Encontros:</b> bancos do Farol, da orla, da praça da PIB, deck do lago e trilha do parque.<br><b>À noite</b> as tentações saem às ruas: fiquem juntos e lutem! Domingo de manhã tem culto na PIB.</p>`));
    const row = el('div', 'choices'); m.body.appendChild(row);
    if (g.mode !== 'client') { const save = el('button', 'btn', 'Salvar'); save.onclick = () => { g.save(); this.toast('Jogo salvo!'); }; row.append(save); }
    const mute = el('button', 'btn', g.audio.muted ? 'Ligar som' : 'Desligar som'); mute.onclick = () => { g.audio.setMute(!g.audio.muted); mute.textContent = g.audio.muted ? 'Ligar som' : 'Desligar som'; };
    const fs = el('button', 'btn', 'Tela cheia'); fs.onclick = () => { document.documentElement.requestFullscreen?.().catch(() => {}); };
    row.append(mute, fs);
  }
  daySummary(g: Game, earned: number, lines: string[]) {
    return new Promise<void>(res => {
      const m = this.modal(`Fim do dia ${g.day - 1}`);
      m.body.innerHTML = `${lines.length ? `<div class="list small">${lines.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : '<p class="small">Nada vendido hoje.</p>'}<p>Total: <b>${earned}g</b> · Carteira: <b>${g.money}g</b></p><p class="small">Amanhã: ${g.weekday}${g.raining ? ' · chuva' : ''}</p>`;
      const b = el('button', 'btn', 'Bom dia! ☀️'); b.onclick = () => { m.close(); res(); }; m.body.appendChild(b); m.setOnClose(res);
    });
  }

  // ---------------------------------------------------------------- title & creator
  title(opts: [string, string][]): Promise<string> {
    return new Promise(res => {
      this.root.classList.add('titlebg');
      const m = this.modal(`<div class="logo"><h1>${esc(TITLE)}</h1><p>${esc(SUBTITLE)}</p></div>`); m.card.classList.add('titlecard');
      (m.card.querySelector('.x') as HTMLElement).style.display = 'none'; m.setOnClose(null);
      const row = el('div', 'choices col'); m.body.appendChild(row);
      for (const [k, l] of opts) { const b = el('button', 'btn big', esc(l)); b.onclick = () => { m.close(); this.root.classList.remove('titlebg'); res(k); }; row.appendChild(b); }
    });
  }
  ask(text: string, placeholder: string): Promise<string | null> {
    return new Promise(res => {
      const m = this.modal(esc(text)); const inp = el('input', 'codein') as HTMLInputElement; inp.placeholder = placeholder; inp.maxLength = 8; inp.autocapitalize = 'characters';
      m.body.appendChild(inp); const row = el('div', 'choices'); m.body.appendChild(row);
      let done = false;
      const ok = el('button', 'btn', 'Entrar'); ok.onclick = () => { if (done) return; done = true; m.close(); res(inp.value.trim().toUpperCase()); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok.click(); });
      row.appendChild(ok); m.setOnClose(() => { if (!done) { done = true; res(null); } }); setTimeout(() => inp.focus(), 50);
    });
  }
  info(html: string, button = 'Ok'): Promise<void> {
    return new Promise(res => { const m = this.modal(html); const b = el('button', 'btn', esc(button)); b.onclick = () => { m.close(); res(); }; m.body.appendChild(b); m.setOnClose(() => res()); });
  }
  status(html: string) { const m = this.modal(html); m.setOnClose(null); (m.card.querySelector('.x') as HTMLElement).style.display = 'none'; return m; }
  creator(names: { ele: string; ela: string }, looks: { ele: Look; ela: Look }): Promise<void> {
    return new Promise(res => {
      const m = this.modal('Quem são vocês?', true); (m.card.querySelector('.x') as HTMLElement).style.display = 'none'; m.setOnClose(null);
      const render = () => {
        m.body.innerHTML = ''; const cols = el('div', 'cols'); m.body.appendChild(cols);
        for (const who of ['ele', 'ela'] as const) {
          const L = looks[who]; const col = el('div', 'col');
          const cv = document.createElement('canvas'); cv.width = 22; cv.height = 34; cv.className = 'preview';
          cv.getContext('2d')!.drawImage(charSheet(L).frames.down[0], 0, 0);
          const inp = el('input') as HTMLInputElement; inp.value = names[who]; inp.maxLength = 14; inp.oninput = () => { names[who] = inp.value || (who === 'ele' ? 'Ele' : 'Ela'); };
          col.append(cv, inp);
          const pick = (label: string, arr: string[], key: 'skin' | 'hair' | 'outfit') => {
            const r = el('div', 'pick', `<small>${label}</small>`); arr.forEach((c, i) => { const s = el('button', 'sw' + (L[key] === i ? ' on' : '')); s.style.background = c; s.onclick = () => { L[key] = i; render(); }; r.appendChild(s); }); col.appendChild(r);
          };
          pick('Pele', SKIN, 'skin'); pick('Cor do cabelo', HAIR, 'hair'); pick('Roupa', OUTFIT, 'outfit');
          const hr = el('div', 'pick', '<small>Cabelo</small>');
          for (const h of HAIR_OPTIONS[who]) { const b = el('button', 'tab' + (L.hairStyle === h ? ' on' : ''), HAIR_NAMES[h]); b.onclick = () => { L.hairStyle = h; render(); }; hr.appendChild(b); }
          col.appendChild(hr); cols.appendChild(col);
        }
        const go = el('button', 'btn big', 'Começar nossa história ♥'); go.onclick = () => { m.close(); res(); }; m.body.appendChild(go);
      };
      render();
    });
  }
}
