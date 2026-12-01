// Salvador coast, west → east: Barra (Farol + Porto), PIB do Brasil, Parque & Praia de Pituaçu, Flamengo/Ipitanga + House de Surf.
import { G, hash, type BuildingDef } from './art';

export const MW = 144, MH = 60;

export type ObjKind = 'tree' | 'palm' | 'rock' | 'weed' | 'bush' | 'lamp' | 'fenceh' | 'fencev' | 'bench' | 'bin' | 'forage'
  | 'farol' | 'umbrella' | 'net' | 'flag' | 'buoy' | 'kiosk' | 'deck' | 'board' | 'sign' | 'boulder' | 'busstop';
export interface Obj { kind: ObjKind; x: number; y: number; hp: number; v: number; item?: string; berries?: boolean; label?: string; spot?: string }
export interface Building { id: string; tx: number; ty: number; def: BuildingDef; door: [number, number]; name: string }
export interface Crop { id: string; age: number; watered: boolean; ripe: boolean; regrowWait: number }

const SHORE: [number, number][] = [[0, 44], [4, 46], [8, 52], [14, 52], [17, 45], [19, 41], [30, 41], [33, 45], [52, 46], [94, 46], [100, 48], [143, 48]];
export function shoreY(x: number) {
  for (let i = 0; i < SHORE.length - 1; i++) { const [x0, y0] = SHORE[i], [x1, y1] = SHORE[i + 1]; if (x >= x0 && x <= x1) return Math.round(y0 + (y1 - y0) * (x - x0) / (x1 - x0) + Math.sin(x * 0.4) * 0.6); }
  return 48;
}
export const AREAS: { name: string; x0: number; x1: number; y0: number; y1: number }[] = [
  { name: 'Farol da Barra', x0: 0, x1: 17, y0: 30, y1: 60 },
  { name: 'Porto da Barra', x0: 17, x1: 33, y0: 28, y1: 60 },
  { name: 'PIB do Brasil', x0: 32, x1: 52, y0: 0, y1: 30 },
  { name: 'Praia da Barra', x0: 33, x1: 53, y0: 30, y1: 60 },
  { name: 'Parque de Pituaçu', x0: 54, x1: 94, y0: 0, y1: 33 },
  { name: 'Praia de Pituaçu', x0: 53, x1: 95, y0: 33, y1: 60 },
  { name: 'Surfistas de Cristo', x0: 96, x1: 116, y0: 18, y1: 40 },
  { name: 'Praia do Flamengo', x0: 95, x1: 120, y0: 40, y1: 60 },
  { name: 'Ipitanga', x0: 120, x1: 144, y0: 0, y1: 60 },
  { name: 'Barra', x0: 0, x1: 32, y0: 0, y1: 30 },
  { name: 'Flamengo', x0: 95, x1: 144, y0: 0, y1: 40 },
];
export function areaName(x: number, y: number) { return AREAS.find(a => x >= a.x0 && x < a.x1 && y >= a.y0 && y < a.y1)?.name ?? 'Salvador'; }
export const CALM = { x0: 19, x1: 31, y0: 41, y1: 46 }; // Porto da Barra: água calma pra nadar
export const QUINTAL = { x0: 99, x1: 113, y0: 32, y1: 37 }; // horta da House de Surf

export class World {
  ground = new Uint8Array(MW * MH);
  wet = new Uint8Array(MW * MH);
  objs = new Map<number, Obj>();
  crops = new Map<number, Crop>();
  blocked = new Uint8Array(MW * MH);
  buildings: Building[] = [];
  lamps: [number, number][] = [];
  dirty = new Set<number>();

  idx(x: number, y: number) { return y * MW + x; }
  inb(x: number, y: number) { return x >= 0 && y >= 0 && x < MW && y < MH; }
  g(x: number, y: number): G { return this.inb(x, y) ? this.ground[this.idx(x, y)] : G.Deep; }
  setG(x: number, y: number, g: G) { if (!this.inb(x, y)) return; this.ground[this.idx(x, y)] = g; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.inb(x + dx, y + dy)) this.dirty.add(this.idx(x + dx, y + dy)); }
  obj(x: number, y: number) { return this.objs.get(this.idx(x, y)); }
  put(kind: ObjKind, x: number, y: number, extra: Partial<Obj> = {}) {
    if (!this.inb(x, y)) return;
    const hp = kind === 'rock' ? 2 : 1;
    this.objs.set(this.idx(x, y), { kind, x, y, hp, v: Math.floor(hash(x, y) * 1000), ...extra });
  }
  solid(x: number, y: number) {
    if (!this.inb(x, y)) return true;
    const g = this.g(x, y); if (g === G.Water || g === G.Deep) return true;
    if (this.blocked[this.idx(x, y)]) return true;
    const o = this.obj(x, y); if (o && !['forage', 'weed'].includes(o.kind)) return true;
    return false;
  }
  fill(x0: number, y0: number, w: number, h: number, g: G) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (this.inb(x, y)) this.ground[this.idx(x, y)] = g; }
  clearObjs(x0: number, y0: number, w: number, h: number) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.objs.delete(this.idx(x, y)); }
  block(x0: number, y0: number, w: number, h: number) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (this.inb(x, y)) this.blocked[this.idx(x, y)] = 1; }
  orlaY(x: number) { return shoreY(x) - 7; }

  generate() {
    const R = (x: number, y: number, s = 0) => hash(x * 3 + s * 101, y * 5 + s * 53);
    this.ground.fill(G.Grass); this.objs.clear(); this.blocked.fill(0); this.buildings = []; this.lamps = [];
    // sea, sand and the calçadão (orla)
    for (let x = 0; x < MW; x++) {
      const s = shoreY(x);
      for (let y = 0; y < MH; y++) {
        const i = this.idx(x, y);
        if (y >= s + 3) this.ground[i] = G.Deep; else if (y >= s) this.ground[i] = G.Water;
        else if (y >= s - 5) this.ground[i] = G.Sand; else if (y >= s - 7) this.ground[i] = G.Calcada;
      }
    }
    // Barra peninsula with the lighthouse fort
    this.fill(6, 44, 10, 6, G.Stone);
    // city streets
    this.fill(0, 26, 54, 2, G.Road); this.fill(94, 24, 50, 2, G.Road);
    for (const x of [10, 24, 41, 96, 118, 134]) for (let y = 0; y < MH; y++) { if (this.g(x, y) === G.Grass || this.g(x, y) === G.Road) { this.ground[this.idx(x, y)] = G.Road; this.ground[this.idx(x + 1, y)] = G.Road; } }
    // Parque de Pituaçu: lake + ciclovia
    for (let y = 2; y < 32; y++) for (let x = 54; x < 94; x++) {
      const d = Math.hypot((x - 74) / 12, (y - 14) / 7) + Math.sin(x * 0.5) * 0.06 + Math.cos(y * 0.7) * 0.06;
      if (d < 1) this.ground[this.idx(x, y)] = d < 0.6 ? G.Deep : G.Water;
      else if (d < 1.28 && d > 1.12) this.ground[this.idx(x, y)] = G.Path;
    }
    this.fill(73, 21, 3, 16, G.Path); this.fill(74, 19, 1, 3, G.Wood); this.fill(73, 18, 3, 1, G.Wood); // deck into the lake
    // PIB plaza
    this.fill(34, 18, 16, 8, G.Stone);
    // buildings
    const B = (id: string, name: string, tx: number, ty: number, def: BuildingDef) => { this.buildings.push({ id, name, tx, ty, def, door: [tx + def.door, ty + def.h - 1] }); this.block(tx, ty, def.w, def.h); };
    B('pib', 'PIB do Brasil', 36, 12, { w: 12, h: 6, wall: '#f2eee4', roof: '#8a3a32', trim: '#ffffff', door: 6, kind: 'chapel' });
    B('house', 'Surfistas de Cristo', 102, 27, { w: 8, h: 4, wall: '#7ac8c8', roof: '#f0a040', trim: '#ffffff', door: 3, kind: 'surf' });
    B('mercado', 'Mercadinho', 120, 19, { w: 6, h: 4, wall: '#f0dcc0', roof: '#3a7a5a', trim: '#fff4e4', door: 2, kind: 'shop' });
    B('acai', 'Açaí da Barra', 20, 30, { w: 5, h: 3, wall: '#e8d0f0', roof: '#6a2a8a', trim: '#ffffff', door: 2, kind: 'cafe' });
    for (const [x, y, c] of [[2, 20, '#e8c8a0'], [14, 19, '#d8e0f0'], [28, 19, '#f0e0a0'], [2, 30, '#f4d8d8'], [14, 30, '#d8f0d8'], [126, 18, '#e0d0f0'], [136, 30, '#f0e4c8'], [112, 18, '#f4d8c0'], [44, 30, '#e8e8d0']] as [number, number, string][]) {
      B('predio', 'Prédio', x, y, { w: 5, h: 5, wall: c, roof: '#7a7a8a', trim: '#ffffff', door: 2, kind: 'tower' });
    }
    // fix doors onto streets
    for (const b of this.buildings) { const [dx, dy] = b.door; for (let y = dy + 1; y < dy + 4 && this.g(dx, y) === G.Grass; y++) this.ground[this.idx(dx, y)] = G.Path; }
    // farol
    this.put('farol', 10, 46); this.block(9, 45, 3, 2);
    // vegetation
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const g = this.g(x, y); if (this.blocked[this.idx(x, y)]) continue;
      const park = x >= 54 && x < 94 && y < 33;
      if (g === G.Grass) {
        const edge = y < 1 || x < 1 || x > MW - 2;
        if (edge || (park && R(x, y, 1) < 0.22) || (!park && R(x, y, 2) < 0.04)) this.put(park && R(x, y, 3) < 0.6 ? 'tree' : 'palm', x, y);
        else if (R(x, y, 4) < 0.03) this.put('bush', x, y, { berries: R(x, y, 5) < 0.3 });
      }
      if (g === G.Sand && R(x, y, 6) < 0.025 && y < shoreY(x) - 2) this.put('palm', x, y);
      if (g === G.Calcada && x % 9 === 4) { this.put('lamp', x, y); this.lamps.push([x, y]); }
    }
    // keep paths/streets clear
    for (const [k, o] of this.objs) { const g = this.ground[k]; if ((g === G.Path || g === G.Road || g === G.Stone || g === G.Wood) && o.kind !== 'farol') this.objs.delete(k); }
    // House de Surf yard + horta
    this.clearObjs(QUINTAL.x0 - 2, 26, QUINTAL.x1 - QUINTAL.x0 + 4, 14);
    for (let x = QUINTAL.x0 - 1; x <= QUINTAL.x1; x++) { this.put('fenceh', x, QUINTAL.y1); if (x === 105 || x === 106) this.objs.delete(this.idx(x, QUINTAL.y1)); }
    for (let x = 105; x <= 106; x++) for (let y = 31; y < this.orlaY(x); y++) this.ground[this.idx(x, y)] = G.Path;
    this.put('bin', 111, 31); this.block(112, 31, 1, 1);
    this.put('board', 100, 31, { label: 'Pranchas' });
    // beach life
    const beach = (x: number, kind: ObjKind, extra: Partial<Obj> = {}) => { const y = shoreY(x) - 3; this.clearObjs(x - 1, y - 1, 3, 3); this.put(kind, x, y, extra); return y; };
    beach(121, 'flag', { spot: 'flamengo', label: 'Pico do Flamengo' });
    beach(136, 'flag', { spot: 'ipitanga', label: 'Pico de Ipitanga' });
    beach(80, 'flag', { spot: 'pituacu', label: 'Pico de Pituaçu' });
    beach(46, 'flag', { spot: 'barra', label: 'Pico da Barra' });
    beach(64, 'net', { label: 'Rede de vôlei' }); beach(38, 'net', { label: 'Rede de vôlei' });
    this.put('sign', 25, 39, { label: 'Natação' }); this.clearObjs(24, 38, 3, 2); this.put('sign', 25, 39, { label: 'Natação' });
    for (let x = CALM.x0; x < CALM.x1; x += 2) this.put('buoy', x, CALM.y1);
    for (let x = 36; x < 140; x += 7) { if (Math.abs(x - 64) < 3 || Math.abs(x - 80) < 3 || Math.abs(x - 121) < 3 || Math.abs(x - 46) < 3 || Math.abs(x - 38) < 3 || (x > 94 && x < 99)) continue; const y = shoreY(x) - 4; if (this.g(x, y) === G.Sand && !this.obj(x, y)) this.put('umbrella', x, y, { v: x }); }
    this.put('kiosk', 60, this.orlaY(60) - 1, { label: 'Acarajé da Cida' }); this.clearObjs(59, this.orlaY(60) - 2, 3, 2); this.put('kiosk', 60, this.orlaY(60) - 1, { label: 'Acarajé da Cida' });
    // date spots (encontros)
    this.put('bench', 14, 43, { spot: 'farol', label: 'Banco do Farol' });
    this.put('deck', 74, 18, { spot: 'lago', label: 'Deck do lago' });
    this.put('bench', 86, 37, { spot: 'pordosol', label: 'Banco da orla' }); this.objs.delete(this.idx(86, 37)); this.put('bench', 86, this.orlaY(86) - 1, { spot: 'pordosol', label: 'Banco da orla' });
    this.put('bench', 42, 24, { spot: 'pib', label: 'Banco da praça' });
    this.put('bench', 62, 6, { spot: 'trilha', label: 'Banco da trilha' }); this.clearObjs(61, 5, 3, 3); this.put('bench', 62, 6, { spot: 'trilha', label: 'Banco da trilha' }); this.fill(61, 7, 3, 1, G.Path);
    // praia das pedras ao lado do Farol (pedido de casamento)
    this.clearObjs(0, 38, 6, 9);
    for (const [x, y] of [[0, 42], [1, 44], [4, 45], [0, 40], [2, 44], [5, 46]] as [number, number][]) if (this.g(x, y) === G.Sand) this.put('boulder', x, y, { v: x * 7 + y });
    // ponto de ônibus da orla do Flamengo
    this.clearObjs(108, 39, 5, 2); this.put('busstop', 110, 40, { label: 'Ponto de ônibus' });
    this.put('lamp', 34, 18); this.put('lamp', 49, 18); this.lamps.push([34, 18], [49, 18]);
  }
  inQuintal(x: number, y: number) { return x >= QUINTAL.x0 && x < QUINTAL.x1 && y >= QUINTAL.y0 && y < QUINTAL.y1; }

  spawnForage(day: number) {
    for (const [k, o] of this.objs) if (o.kind === 'forage') this.objs.delete(k);
    let n = 0;
    for (let i = 0; i < 400 && n < 16; i++) {
      const x = 2 + Math.floor(hash(i, day * 7) * (MW - 4)), y = 2 + Math.floor(hash(day * 3, i) * (MH - 4));
      const g = this.g(x, y); if ((g !== G.Grass && g !== G.Sand) || this.obj(x, y) || this.blocked[this.idx(x, y)] || this.inQuintal(x, y)) continue;
      const item = g === G.Sand ? (hash(x, day) < 0.75 ? 'concha' : 'coco') : (['flor', 'flor', 'amora', 'coco'][Math.floor(hash(x, y + day) * 4)]);
      this.put('forage', x, y, { item }); n++;
    }
  }

  path(sx: number, sy: number, tx: number, ty: number): [number, number][] | null {
    if (sx === tx && sy === ty) return [];
    const prev = new Int32Array(MW * MH).fill(-1); const start = this.idx(sx, sy); const q = [start]; prev[start] = start;
    const goal = this.idx(tx, ty);
    for (let h = 0; h < q.length && h < 9000; h++) {
      const c = q[h]; if (c === goal) break; const cx = c % MW, cy = (c / MW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (!this.inb(nx, ny)) continue; const n = this.idx(nx, ny);
        if (prev[n] !== -1) continue; if (n !== goal && this.solid(nx, ny)) continue; prev[n] = c; q.push(n);
      }
    }
    if (prev[goal] === -1) return null;
    const out: [number, number][] = []; let c = goal; while (c !== start) { out.push([c % MW, (c / MW) | 0]); c = prev[c]; }
    return out.reverse();
  }
}
