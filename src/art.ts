// Procedural pixel art: every sprite is painted in code at startup.
import type { Look } from './story';

export type Cv = HTMLCanvasElement;
export function canvas(w: number, h: number): Cv {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
export function ctx2d(c: Cv) { const x = c.getContext('2d')!; x.imageSmoothingEnabled = false; return x; }

let seed = 1;
export function srand(s: number) { seed = s >>> 0 || 1; }
export function rnd() { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }
export function hash(x: number, y: number) { let h = (x * 374761393 + y * 668265263) >>> 0; h = ((h ^ (h >> 13)) * 1274126177) >>> 0; return (h ^ (h >> 16)) / 4294967296; }

const OUT = '#26171c';

// adds a 1px dark outline around opaque pixels
export function outline(c: Cv, col = OUT) {
  const x = ctx2d(c); const { width: w, height: h } = c;
  const d = x.getImageData(0, 0, w, h); const a = d.data; const src = new Uint8ClampedArray(a);
  const [r, g, b] = hex(col);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4; if (src[k + 3] > 0) continue;
    const n = (i > 0 && src[k - 1] > 0) || (i < w - 1 && src[k + 7] > 0) || (j > 0 && src[k - w * 4 + 3] > 0) || (j < h - 1 && src[k + w * 4 + 3] > 0);
    if (n) { a[k] = r; a[k + 1] = g; a[k + 2] = b; a[k + 3] = 255; }
  }
  x.putImageData(d, 0, 0); return c;
}
export function hex(c: string): [number, number, number] { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export function shade(c: string, f: number) {
  const [r, g, b] = hex(c); const m = (v: number) => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
  return '#' + ((1 << 24) | (m(r) << 16) | (m(g) << 8) | m(b)).toString(16).slice(1);
}

// ---------------------------------------------------------------- characters
export const SKIN = ['#f7d7bd', '#eab792', '#c98d64', '#8a5636', '#5a3622'];
export const HAIR = ['#2b1b16', '#5c3621', '#8f4f26', '#dba64e', '#b8432c', '#ece3d3'];
export const OUTFIT = ['#3f6fb0', '#3d8a5a', '#b84a4a', '#d97aa0', '#e0b04a', '#7b5ab0', '#f4f0e8', '#2a2a34', '#2aa8a8', '#f08a3a'];
export const BOARDS = ['#f0f0f0', '#ff7a5a', '#5ac8f0', '#ffd84a', '#ff8ac8', '#7ad87a', '#2a2a34', '#c8a070'];
export const HAIR_NAMES = ['Corte social', 'Longo', 'Coque', 'Liso curto', 'Tranças'];
export const PANTS = ['#2f3550', '#4a3a2c', '#3a2e3e', '#5a4632', '#2f3550', '#3a3a44'];
export interface CharLook extends Look { dress?: boolean; apron?: string; beard?: boolean; old?: boolean; surf?: boolean }

export type Dir = 'down' | 'up' | 'left' | 'right';
export const CW = 20, CH = 32;

function px(x: CanvasRenderingContext2D, c: string, X: number, Y: number, w = 1, h = 1) { x.fillStyle = c; x.fillRect(X, Y, w, h); }

// Rounder, Stardew-proportioned characters (20×32): round head with shading, real eyes, ears, hair volume.
// frame: 0 stand, 1 step A, 2 stand, 3 step B, 4 = tool/punch pose
function drawChar(x: CanvasRenderingContext2D, _ox: number, dir: Dir, frame: number, L: CharLook) {
  const skin = SKIN[L.skin % SKIN.length], hair = HAIR[L.hair % HAIR.length], shirt = OUTFIT[L.outfit % OUTFIT.length];
  const pants = PANTS[L.outfit % PANTS.length];
  const skinD = shade(skin, -0.16), skinL = shade(skin, 0.12), hairD = shade(hair, -0.35), hairL = shade(hair, 0.3), shirtD = shade(shirt, -0.25), shirtL = shade(shirt, 0.2);
  const step = frame === 1 ? 1 : frame === 3 ? -1 : 0; const bob = step !== 0 ? 1 : 0; const tool = frame === 4;
  const P = (c: string, X: number, Y: number, w = 1, h = 1) => px(x, c, X, Y + bob, w, h);
  const ell = (cx: number, cy: number, rx: number, ry: number, f: (X: number, Y: number, nx: number, ny: number) => string | null) => {
    for (let Y = Math.floor(cy - ry); Y <= Math.ceil(cy + ry); Y++) for (let X = Math.floor(cx - rx); X <= Math.ceil(cx + rx); X++) {
      const nx = (X + 0.5 - cx) / rx, ny = (Y + 0.5 - cy) / ry; if (nx * nx + ny * ny <= 1) { const c = f(X, Y, nx, ny); if (c) P(c, X, Y); }
    }
  };
  const side = dir === 'left' || dir === 'right';
  const st = L.old ? -1 : L.hairStyle % 5; // 0 social · 1 longo · 2 coque · 3 liso curto · 4 tranças
  const braid = (X: number, Y: number, len: number) => { for (let i = 0; i < len; i++) P(i % 3 === 2 ? hairD : hair, X, Y + i); P('#f0c040', X, Y + len); };
  // --- long hair / braids behind the body (drawn first)
  if (dir === 'up' || !side) {
    if (st === 1) { P(hair, 4, 10, 12, 12); P(hairD, 4, 21, 12, 1); }
    if (st === 4 && dir === 'up') for (let i = 0; i < 7; i++) braid(4 + i * 2, 11, 11 + (i % 2) * 2);
  }
  if (side && st === 4) { braid(5, 10, 13); braid(6, 11, 12); braid(7, 10, 11); }
  if (side && st === 1) P(hair, 5, 10, 5, 12);
  // --- legs (slim)
  const surf = !!L.surf; const sleeve = surf ? shirt : shirtD;
  if (L.dress && !surf) {
    for (let r = 0; r < 7; r++) P(r === 6 ? shirtD : shirt, 7 - (r >> 2), 21 + r, 6 + (r >> 2) * 2, 1);
    P(shirtL, 7, 21, 1, 5);
    if (!side) { P(skin, 8, 28, 1, 2 - Math.max(0, step)); P(skin, 11, 28, 1, 2 - Math.max(0, -step)); P('#5a3a2a', 8, 30 - Math.max(0, step), 2, 1); P('#5a3a2a', 10, 30 - Math.max(0, -step), 2, 1); }
    else { P(skin, 9 + step, 28, 1, 2); P(skinD, 10 - step, 28, 1, 2); P('#5a3a2a', 9 + step, 30, 2, 1); P('#5a3a2a', 10 - step, 30, 2, 1); }
  } else {
    const shortsH = surf ? (L.dress ? 1 : 3) : 6; const legC = surf ? skin : pants; const shoe = surf ? skinD : '#4a2e22';
    const bottom = surf ? (L.dress ? '#e8486a' : shade(shirt, -0.35)) : pants;
    if (!side) {
      P(legC, 7, 23, 3, 6 - Math.max(0, step)); P(legC, 10, 23, 3, 6 - Math.max(0, -step));
      P(bottom, 7, 23, 6, shortsH); if (!surf) P(shade(pants, -0.25), 9, 24, 2, 4); else P(shade(skin, -0.12), 10, 23 + shortsH, 1, 5 - shortsH);
      P(shoe, 7, 29 - Math.max(0, step), 3, 2); P(shoe, 10, 29 - Math.max(0, -step), 3, 2);
      if (!surf) { P('#7a5040', 7, 29 - Math.max(0, step), 1, 1); P('#7a5040', 10, 29 - Math.max(0, -step), 1, 1); }
    } else {
      P(surf ? skinD : shade(pants, -0.2), 8 - step * 2, 23, 3, 6); P(legC, 8 + step * 2, 23, 3, 6);
      P(bottom, 7, 23, 5, shortsH);
      P(shoe, 8 - step * 2, 29, 4, 2); P(shoe, 8 + step * 2, 29, 4, 2);
    }
  }
  // --- torso with rounded shoulders (slim)
  const tb = L.dress && !surf ? 21 : 23;
  P(shirt, 7, 16, 6, 1); P(shirt, 6, 17, 8, tb - 17); P(shirtL, 7, 17, 1, tb - 18); P(shirtD, 13, 17, 1, tb - 17); P(shirtD, 6, tb - 1, 8, 1);
  if (!side && dir === 'down') { P(skin, 9, 16, 2, 1); P(shirtD, 8, 17, 1, 1); P(shirtD, 11, 17, 1, 1); }
  if (surf) { P(shirtL, 7, 18, 6, 1); P('#ffffff', 9, 20, 2, 1); } // lycra stripe
  if (L.apron && !surf) { P(L.apron, 8, 19, 4, 4); P(shade(L.apron, -0.15), 8, 22, 4, 1); }
  if (L.outfit === 6 && !surf) { P('#ffd84a', 9, 19, 2, 3); P('#ffd84a', 8, 20, 4, 1); } // Surfistas de Cristo tee: little cross
  if (L.necklace && dir === 'down') { P('#2a1a1a', 8, 16, 1, 1); P('#2a1a1a', 11, 16, 1, 1); P('#2a1a1a', 9, 17, 2, 1); P('#f4f4f4', 9, 18, 2, 3); P('#5ac8f0', 9, 19, 2, 1); } // colar de prancha
  // --- arms (thin; lycra has long sleeves)
  const sw = side ? 0 : step; const armLen = surf ? 6 : 4;
  if (!side) {
    if (tool) { P(sleeve, 5, 17, 1, 3); P(sleeve, 14, 17, 1, 3); P(skin, 7, 20, 2, 2); P(skin, 11, 20, 2, 2); }
    else { P(skinD, 4, 17 + sw, 2, 7); P(sleeve, 4, 17 + sw, 2, armLen); P(skin, 4, 21 + sw + (surf ? 2 : 0), 1, surf ? 1 : 2); P(skinD, 14, 17 - sw, 2, 7); P(sleeve, 14, 17 - sw, 2, armLen); P(skin, 15, 21 - sw + (surf ? 2 : 0), 1, surf ? 1 : 2); }
  } else {
    if (tool) { P(sleeve, 10, 17, 5, 2); P(skin, 15, 17, 2, 2); }
    else { P(skin, 9 + step, 17, 2, 7); P(sleeve, 9 + step, 17, 2, armLen); }
  }
  // --- neck + round head
  P(skinD, 9, 14, 2, 2);
  const hcx = side ? 10.5 : 10, hcy = 9, hr = 6.3;
  ell(hcx, hcy, hr, hr * 0.98, (_X, _Y, nx, ny) => nx > 0.55 || ny > 0.62 ? skinD : nx < -0.35 && ny < -0.2 ? skinL : skin);
  // ears
  if (!side) { P(skin, 3, 9, 1, 2); P(skinD, 16, 9, 1, 2); } else P(skinD, dir === 'right' ? 7 : 7, 9, 2, 2);
  // face
  if (dir === 'down') {
    P('#2a1a1a', 6, 9, 2, 3); P('#2a1a1a', 12, 9, 2, 3); P('#ffffff', 6, 9); P('#ffffff', 12, 9); P('#5a3a2a', 7, 11); P('#5a3a2a', 13, 11);
    P('#ef8a8a', 5, 12, 2, 1); P('#ef8a8a', 13, 12, 2, 1);
    P(shade(skin, -0.35), 9, 13, 2, 1);
    if (L.beard) { P(hair, 5, 12, 10, 3); P(skin, 8, 13, 4, 1); P(hairD, 6, 14, 8, 1); }
  } else if (side) {
    P('#2a1a1a', 13, 9, 2, 3); P('#ffffff', 14, 9); P('#ef8a8a', 13, 12, 2, 1); P(skin, 17, 10, 1, 2); P(shade(skin, -0.35), 14, 13, 2, 1);
    if (L.beard) { P(hair, 10, 12, 7, 3); }
  }
  // --- hair (front layer)
  if (st === -1) { // grisalho, careca no topo
    P('#d8d2c8', 3, 6, 3, 6); P('#d8d2c8', 14, 6, 3, 6); P('#ece6dc', 4, 5, 2, 2); P('#ece6dc', 14, 5, 2, 2); P(shade(skin, 0.2), 8, 4, 3, 1);
  } else if (dir === 'up') {
    ell(hcx, hcy - 0.5, 7, 7, (_X, _Y, nx, ny) => (nx < -0.3 && ny < -0.3) ? hairL : ny > 0.6 ? hairD : hair);
    if (st === 0) { P(hairD, 5, 14, 10, 1); P(skinD, 6, 14, 8, 1); }
    if (st === 2) { ell(10, 2, 3, 2.5, (_X, _Y, nx) => nx < -0.2 ? hairL : hair); }
    if (st === 4) for (let i = 0; i < 6; i++) P(hairD, 5 + i * 2, 3, 1, 11);
  } else if (!side) {
    // cap over the top of the head
    const capBottom = st === 3 ? 7 : st === 0 ? 6 : 6;
    ell(10, 7.5, 7.2, 6.4, (X, Y, nx, ny) => {
      if (Y > capBottom && Math.abs(nx) < 0.7) return null;           // forehead
      if (Y > 11 && st !== 3 && st !== 1) return null;                  // sideburns stop at ears
      return nx < -0.25 && ny < -0.35 ? hairL : ny > 0.3 ? hairD : hair;
    });
    if (st === 0) { P(hair, 6, 6, 4, 1); P(hair, 11, 6, 3, 1); P(hairD, 10, 3, 1, 3); P(hairL, 6, 3, 3, 1); P(hair, 4, 7, 1, 4); P(hair, 15, 7, 1, 4); }
    if (st === 3) { // liso curto: franja reta + laterais até o queixo
      P(hair, 5, 6, 10, 2); P(hairD, 5, 7, 10, 1); P(hair, 3, 7, 3, 9); P(hair, 14, 7, 3, 9); P(hairD, 3, 15, 3, 1); P(hairD, 14, 15, 3, 1); P(hairL, 4, 8, 1, 6);
    }
    if (st === 1) { P(hair, 5, 6, 10, 1); P(hair, 3, 7, 2, 12); P(hair, 15, 7, 2, 12); P(hairD, 3, 18, 2, 1); P(hairD, 15, 18, 2, 1); }
    if (st === 2) { P(hair, 5, 6, 10, 1); ell(10, 1.5, 3, 2.5, (_X, _Y, nx) => nx < -0.2 ? hairL : hair); }
    if (st === 4) { // tranças: cornrows + tranças caindo dos dois lados
      for (let i = 0; i < 5; i++) P(hairD, 6 + i * 2, 2, 1, 5);
      P(hair, 5, 6, 10, 1);
      braid(3, 8, 12); braid(4, 9, 13); braid(15, 9, 13); braid(16, 8, 12); braid(2, 10, 9); braid(17, 10, 9);
    }
  } else {
    // side view: hair covers back half of the head
    ell(hcx - 0.5, 7.5, 7, 6.2, (X, Y, nx, ny) => {
      if (Y > 6 && X > 11) return null; if (Y > 11 && X > 8 && st !== 3) return null;
      return ny < -0.4 && nx > -0.2 ? hairL : nx < -0.5 ? hairD : hair;
    });
    if (st === 0) { P(hair, 12, 5, 4, 1); P(hairL, 13, 4, 2, 1); }
    if (st === 3) { P(hair, 4, 7, 6, 9); P(hair, 12, 5, 5, 2); P(hairD, 4, 15, 6, 1); }
    if (st === 4) { for (let i = 0; i < 4; i++) P(hairD, 7 + i * 2, 2, 1, 5); }
    if (st === 2) ell(4.5, 5, 2.5, 2.5, (_X, _Y, nx) => nx < 0 ? hairL : hair);
  }
}
export interface CharSheet { frames: Record<Dir, Cv[]> }
export function charSheet(L: CharLook): CharSheet {
  const frames = {} as Record<Dir, Cv[]>;
  for (const d of ['down', 'up', 'right'] as Dir[]) {
    frames[d] = [];
    for (let f = 0; f < 5; f++) {
      const c = canvas(CW + 2, CH + 2); const x = ctx2d(c);
      x.save(); x.translate(1, 1); drawChar(x, 0, d, f, L); x.restore();
      frames[d].push(outline(c));
    }
  }
  frames.left = frames.right.map(f => { const c = canvas(f.width, f.height); const x = ctx2d(c); x.translate(f.width, 0); x.scale(-1, 1); x.drawImage(f, 0, 0); return c; });
  return { frames };
}

// ---------------------------------------------------------------- items
export const ITEM_COLORS: Record<string, string> = {
  nabo: '#e9e2f0', batata: '#c79a5a', morango: '#e0384a', girassol: '#f4c430', rosa: '#d8264a',
  alface: '#7fc458', tomate: '#e04a30', concha: '#f4d8c8', coco: '#6a8a3a', flor: '#ff8ab0', chocolate: '#6a3a20', acai: '#4a1a5a', acaraje: '#d88a30',
  amora: '#5a2a6a', peixe: '#6aa0c8', cafe: '#6a4028', madeira: '#9a6a3a', pedra: '#8a8a92', mato: '#5f8f3a', anel: '#f2d16b',
};
export function itemIcon(id: string): Cv {
  const c = canvas(16, 16); const x = ctx2d(c);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  const wood = '#8a5a32', steel = '#b9c2cc';
  if (id === 'enxada') { P(wood, 3, 11, 1, 1); for (let i = 0; i < 9; i++) P(wood, 3 + i, 12 - i); P(steel, 10, 2, 4, 2); P(shade(steel, -0.3), 12, 4, 2, 2); }
  else if (id === 'regador') { P('#4f8fb8', 3, 6, 8, 7); P('#6fb0d8', 4, 7, 3, 2); P('#4f8fb8', 11, 7, 3, 1); P('#4f8fb8', 13, 5, 2, 2); P('#2f5f80', 5, 3, 4, 1); P('#2f5f80', 4, 4, 1, 2); P('#2f5f80', 9, 4, 1, 2); }
  else if (id === 'machado') { for (let i = 0; i < 10; i++) P(wood, 3 + i, 13 - i); P(steel, 9, 2, 3, 5); P(shade(steel, 0.3), 9, 2, 1, 5); }
  else if (id === 'picareta') { for (let i = 0; i < 10; i++) P(wood, 3 + i, 13 - i); P(steel, 6, 3, 9, 2); P(steel, 5, 4, 1, 2); P(steel, 14, 4, 1, 3); }
  else if (id === 'vara') { for (let i = 0; i < 12; i++) P(wood, 2 + i, 14 - i); P('#e8e8e8', 13, 3, 1, 9); P('#d84a4a', 12, 11, 2, 2); }
  else if (id.startsWith('semente_')) {
    const crop = id.slice(8); P('#c8a870', 4, 4, 8, 10); P('#a88850', 4, 12, 8, 2); P('#a88850', 5, 3, 6, 1); P('#7a5a30', 6, 2, 4, 1);
    P(ITEM_COLORS[crop] ?? '#fff', 6, 7, 4, 3); P('#3d8a3a', 7, 6, 2, 1);
  }
  else if (id === 'alface') { P('#5fae4a', 3, 5, 10, 8); P('#7fc458', 4, 4, 8, 4); P('#a8e070', 6, 6, 4, 2); P('#3d8a3a', 7, 8, 2, 5); }
  else if (id === 'tomate') { P('#e04a30', 3, 5, 10, 8); P('#e04a30', 4, 4, 8, 10); P('#ff8a70', 5, 6, 2, 2); P('#3d8a3a', 6, 2, 4, 2); P('#3d8a3a', 7, 1, 2, 1); }
  else if (id === 'concha') { for (let i = 0; i < 5; i++) P(i % 2 ? '#f4d8c8' : '#e8b8a8', 3 + i * 2, 5 + Math.abs(2 - i), 2, 8 - Math.abs(2 - i)); P('#d89888', 6, 12, 4, 2); }
  else if (id === 'coco') { P('#5a7a30', 3, 4, 10, 10); P('#7a9a40', 4, 5, 4, 3); P('#3a5a20', 4, 12, 8, 2); P('#e8e0c0', 9, 3, 3, 1); P('#ffffff', 10, 1, 1, 3); }
  else if (id === 'flor') { P('#3d8a3a', 7, 8, 2, 7); for (const [a, b] of [[4, 3], [9, 3], [4, 7], [9, 7], [6, 1]]) P('#ff8ab0', a, b, 3, 3); P('#ffe066', 7, 5, 2, 2); }
  else if (id === 'chocolate') { P('#6a3a20', 3, 3, 10, 11); P('#8a5030', 4, 4, 4, 4); P('#8a5030', 9, 4, 3, 4); P('#8a5030', 4, 9, 4, 4); P('#c83040', 3, 9, 10, 2); }
  else if (id === 'acai') { P('#e8e0f0', 3, 6, 10, 8); P('#4a1a5a', 3, 4, 10, 4); P('#f0d050', 5, 3, 2, 2); P('#ffffff', 9, 3, 2, 2); P('#d03040', 7, 2, 2, 2); P('#c0b8d0', 4, 13, 8, 1); }
  else if (id === 'acaraje') { P('#d88a30', 2, 6, 12, 7); P('#f0b050', 3, 6, 6, 2); P('#e85a30', 4, 8, 8, 2); P('#f0e070', 5, 9, 2, 1); P('#7ab040', 9, 8, 2, 1); }
  else if (id === 'bike') { x.strokeStyle = '#26171c'; x.lineWidth = 1; for (const cx of [4, 12]) { x.beginPath(); x.arc(cx, 11, 3, 0, 7); x.stroke(); } P('#e8483a', 4, 8, 8, 1); P('#e8483a', 7, 8, 1, 4); P('#e8483a', 11, 6, 1, 5); P('#3a3a44', 6, 6, 3, 1); P('#3a3a44', 10, 5, 3, 1); }
  else if (id === 'colar') { P('#2a1a1a', 4, 2, 1, 6); P('#2a1a1a', 11, 2, 1, 6); P('#2a1a1a', 5, 8, 6, 1); P('#f4f4f4', 7, 9, 2, 6); P('#5ac8f0', 7, 11, 2, 1); }
  else if (id === 'nabo') { P('#3d8a3a', 6, 1, 1, 4); P('#5fae4a', 8, 1, 2, 4); P('#e9e2f0', 4, 5, 8, 7); P('#b65fa0', 4, 5, 8, 2); P('#e9e2f0', 7, 12, 2, 2); }
  else if (id === 'batata') { P('#c79a5a', 3, 5, 10, 7); P('#c79a5a', 4, 4, 8, 9); P('#a77a3a', 6, 7, 1, 1); P('#a77a3a', 10, 9, 1, 1); P('#e0bc80', 5, 5, 3, 1); }
  else if (id === 'morango') { P('#3d8a3a', 5, 2, 6, 2); P('#e0384a', 4, 4, 8, 6); P('#e0384a', 5, 10, 6, 2); P('#e0384a', 7, 12, 2, 1); P('#ffe680', 6, 6); P('#ffe680', 9, 7); P('#ffe680', 7, 9); P('#ff8090', 5, 5, 2, 1); }
  else if (id === 'girassol') { P('#3d8a3a', 7, 9, 2, 6); for (const [a, b] of [[4, 2], [9, 2], [2, 5], [11, 5], [4, 9], [9, 9]]) P('#f4c430', a, b, 3, 3); P('#6a3a18', 5, 4, 6, 5); }
  else if (id === 'rosa') { P('#3d8a3a', 7, 8, 2, 7); P('#3d8a3a', 9, 10, 2, 1); P('#d8264a', 5, 2, 6, 6); P('#ff6080', 6, 3, 2, 2); P('#a01830', 8, 5, 2, 2); }
  else if (id === 'amora') { for (const [a, b] of [[5, 5], [8, 5], [6, 8], [9, 8], [7, 11]]) { P('#5a2a6a', a, b, 3, 3); P('#9a5aaa', a, b); } P('#3d8a3a', 7, 2, 2, 3); }
  else if (id === 'peixe') { P('#6aa0c8', 3, 6, 9, 5); P('#6aa0c8', 12, 5, 2, 7); P('#a8d0e8', 4, 9, 7, 1); P(OUT, 5, 7); P('#4a80a8', 7, 5, 3, 1); }
  else if (id === 'cafe') { P('#f0ece4', 4, 6, 7, 7); P('#f0ece4', 11, 8, 2, 3); P('#6a4028', 5, 6, 5, 1); P('#cfc8bc', 4, 12, 7, 1); P('#d0d0d0', 6, 2, 1, 3); P('#d0d0d0', 8, 1, 1, 3); }
  else if (id === 'madeira') { P('#9a6a3a', 2, 6, 12, 5); P('#c8945a', 2, 6, 2, 5); P('#7a4a22', 5, 8, 8, 1); P('#9a6a3a', 4, 3, 10, 3); P('#c8945a', 12, 3, 2, 3); }
  else if (id === 'pedra') { P('#8a8a92', 3, 6, 10, 7); P('#8a8a92', 5, 4, 6, 2); P('#b0b0b8', 5, 5, 3, 2); P('#606068', 4, 12, 9, 1); }
  else if (id === 'mato') { for (let i = 0; i < 5; i++) P(i % 2 ? '#5f8f3a' : '#7faf4a', 3 + i * 2, 4 + (i % 3), 1, 10 - (i % 3)); }
  else if (id === 'anel') { P('#f2d16b', 4, 6, 8, 8); P('#00000000', 6, 8, 4, 4); x.clearRect(6, 8, 4, 4); P('#bfe8ff', 6, 2, 4, 4); P('#ffffff', 7, 3); }
  return outline(c);
}

// ---------------------------------------------------------------- crops
export interface CropDef { id: string; name: string; days: number; seedPrice: number; sell: number; color: string; regrow?: number; tall?: boolean }
export const CROPS: CropDef[] = [
  { id: 'alface', name: 'Alface', days: 4, seedPrice: 20, sell: 45, color: '#7fc458' },
  { id: 'tomate', name: 'Tomate', days: 6, seedPrice: 40, sell: 90, color: '#e04a30' },
  { id: 'morango', name: 'Morango', days: 8, seedPrice: 70, sell: 60, color: '#e0384a', regrow: 3 },
  { id: 'girassol', name: 'Girassol', days: 7, seedPrice: 60, sell: 150, color: '#f4c430', tall: true },
  { id: 'rosa', name: 'Rosa', days: 5, seedPrice: 50, sell: 110, color: '#d8264a' },
];
export function cropSprite(def: CropDef, stage: number): Cv { // stage 0..4 (4 = ripe)
  const c = canvas(16, 24); const x = ctx2d(c);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  const g = '#4f9a3a', gL = '#7fc458', gD = '#2f6a2a';
  if (stage === 0) { P('#5a3a22', 6, 18, 1, 1); P('#5a3a22', 9, 19); P(gL, 7, 17); return c; }
  if (stage === 1) { P(g, 7, 15, 2, 4); P(gL, 5, 14, 2, 2); P(gL, 9, 14, 2, 2); return outline(c); }
  if (def.tall) {
    const h = stage === 2 ? 8 : stage === 3 ? 13 : 17;
    P(g, 7, 20 - h, 2, h); P(gL, 4, 20 - h * 0.5, 3, 2); P(gL, 9, 20 - h * 0.7, 3, 2); P(gD, 9, 20 - h * 0.3, 3, 2);
    if (stage === 4) { const y = 20 - h - 4; for (const [a, b] of [[4, 0], [9, 0], [3, 3], [10, 3], [4, 6], [9, 6]]) P(def.color, a, y + b, 3, 3); P('#6a3a18', 6, y + 2, 4, 4); }
    else if (stage === 3) P(shade(def.color, -0.3), 6, 20 - h - 2, 4, 3);
    return outline(c);
  }
  const s = stage === 2 ? 0.7 : 1;
  const bushW = Math.round(10 * s), top = stage === 2 ? 13 : 10;
  P(gD, 8 - bushW / 2, top + 3, bushW, 20 - top - 2); P(g, 8 - bushW / 2 + 1, top + 1, bushW - 2, 20 - top - 2); P(gL, 6, top, 2, 3); P(gL, 9, top + 1, 2, 2);
  if (stage === 4) {
    if (def.id === 'alface') { P('#a8e070', 4, top + 2, 8, 6); P('#7fc458', 5, top + 4, 6, 4); }
    else if (def.id === 'rosa') { for (const [a, b] of [[4, 9], [9, 11], [6, 14]]) { P(def.color, a, b, 3, 3); P('#ff7090', a, b); } }
    else { for (const [a, b] of [[4, 13], [10, 12], [7, 16]]) { P(def.color, a, b, 2, 3); P('#ffe680', a, b + 1); } }
  }
  return outline(c);
}

// ---------------------------------------------------------------- tiles
export const T = 16;
export enum G { Grass, Path, Soil, Sand, Stone, Wood, Water, Deep, Floor, Calcada, Road }
export interface Season { grass: string; grass2: string; leaf: string; leaf2: string; flower: string[] }
export const SEASONS: Season[] = [
  { grass: '#6aa84f', grass2: '#7dbb5a', leaf: '#4f9a3f', leaf2: '#8acb6a', flower: ['#ffd6e8', '#fff2a8', '#ffffff', '#c8a8ff'] }, // primavera
  { grass: '#5c9e44', grass2: '#6fb24f', leaf: '#3f8a35', leaf2: '#6fba52', flower: ['#ffe066', '#ff8a5c', '#ffffff', '#6ec2ff'] }, // verão
  { grass: '#a89a48', grass2: '#bba455', leaf: '#c8602a', leaf2: '#e8a040', flower: ['#ff9a40', '#e05a3a', '#f4d060', '#ffffff'] }, // outono
  { grass: '#cfd8e0', grass2: '#e2e8ee', leaf: '#5a7a6a', leaf2: '#e8f0f4', flower: ['#ffffff', '#cfe8ff', '#ffffff', '#ffd0d8'] }, // inverno
];

export function drawGround(x: CanvasRenderingContext2D, g: G, tx: number, ty: number, se: Season, wet: boolean, nb: (dx: number, dy: number) => G) {
  const X = tx * T, Y = ty * T; const h = (i: number) => hash(tx * 31 + i, ty * 17 + i * 7);
  const P = (c: string, a: number, b: number, w = 1, hh = 1) => { x.fillStyle = c; x.fillRect(X + a, Y + b, w, hh); };
  if (g === G.Grass) {
    P(se.grass, 0, 0, T, T);
    const dark = shade(se.grass, -0.16), light = se.grass2;
    for (let i = 0; i < 3; i++) { // little grass tufts
      const a = 1 + Math.floor(h(i) * 12), b = 2 + Math.floor(h(i + 9) * 11);
      P(dark, a, b + 1); P(dark, a + 2, b + 1); P(dark, a + 1, b + 2); P(light, a, b); P(light, a + 2, b);
    }
    if (h(30) < 0.35) P(light, Math.floor(h(31) * 14), Math.floor(h(32) * 14), 2, 1);
    if (h(40) < 0.1) { const a = 2 + Math.floor(h(41) * 10), b = 2 + Math.floor(h(42) * 10); P(se.flower[Math.floor(h(43) * 4)], a, b, 2, 2); P('#ffe680', a, b); }
    return;
  }
  const base: Record<number, [string, string]> = {
    [G.Path]: ['#c9a676', '#b8925f'], [G.Soil]: wet ? ['#5a3a26', '#4a2e1e'] : ['#8a5e3c', '#74492c'], [G.Sand]: ['#ead6a2', '#dcc488'],
    [G.Stone]: ['#b8b0a4', '#a09888'], [G.Wood]: ['#a8743e', '#8a5a2c'], [G.Floor]: ['#c29262', '#a87a4e'], [G.Water]: ['#3f86b8', '#3a7aa8'], [G.Deep]: ['#2a5f90', '#285a88'], [G.Calcada]: ['#efe8da', '#2c2a30'], [G.Road]: ['#55545c', '#4a4950'],
  };
  const [c1, c2] = base[g]; P(c1, 0, 0, T, T);
  if (g === G.Stone) { for (let r = 0; r < 4; r++) { const off = r % 2 ? 4 : 0; for (let k = 0; k < 3; k++) { P(c2, (off + k * 8) % 16, r * 4, 1, 4); } P(c2, 0, r * 4 + 3, 16, 1); P(shade(c1, 0.12), 1 + (h(r) * 12 | 0), r * 4, 3, 1); } }
  else if (g === G.Wood) { for (let r = 0; r < 4; r++) { P(c2, 0, r * 4 + 3, 16, 1); P(shade(c1, 0.15), 0, r * 4, 16, 1); P('#5a3a1c', (r * 5 + 3) % 16, r * 4 + 1); } }
  else if (g === G.Floor) { for (let r = 0; r < 4; r++) P(c2, 0, r * 4 + 3, 16, 1); }
  else if (g === G.Soil) { for (let r = 0; r < 4; r++) { P(c2, 1, r * 4 + 2, 14, 1); P(shade(c1, 0.12), 1, r * 4 + 1, 14, 1); } }
  else if (g === G.Water || g === G.Deep) { /* animated separately */ }
  else if (g === G.Calcada) { // calçadão de pedra portuguesa em ondas
    for (let i = 0; i < 16; i++) { const yy = Math.round(8 + Math.sin((tx * 16 + i) / 16 * Math.PI * 2) * 4); P(c2, i, yy - 1, 1, 3); P('#d8d0c0', i, (yy + 8) % 16); }
  }
  else if (g === G.Road) { for (let i = 0; i < 5; i++) P(c2, Math.floor(h(i) * 15), Math.floor(h(i + 5) * 15), 2, 1); if ((tx + ty) % 3 === 0) P('#d8c050', 7, 7, 2, 2); }
  else for (let i = 0; i < 6; i++) P(c2, Math.floor(h(i) * 15), Math.floor(h(i + 5) * 15), 2, 1);
  // soft organic borders against grass
  const grassy = (dx: number, dy: number) => nb(dx, dy) === G.Grass;
  const tuft = (a: number, b: number) => P(h(a * 3 + b) < 0.5 ? se.grass : se.grass2, a, b);
  if (g !== G.Water && g !== G.Deep) {
    for (let i = 0; i < 16; i++) {
      if (grassy(0, -1)) { tuft(i, 0); if (h(i + 50) < 0.5) tuft(i, 1); }
      if (grassy(0, 1)) { tuft(i, 15); if (h(i + 60) < 0.4) tuft(i, 14); }
      if (grassy(-1, 0)) { tuft(0, i); if (h(i + 70) < 0.5) tuft(1, i); }
      if (grassy(1, 0)) { tuft(15, i); if (h(i + 80) < 0.4) tuft(14, i); }
    }
  } else {
    // shore: darker wet band
    const land = (dx: number, dy: number) => { const n = nb(dx, dy); return n !== G.Water && n !== G.Deep && n !== G.Wood; };
    if (land(0, -1)) P('#2f6a8a', 0, 0, 16, 2);
  }
}

// ---------------------------------------------------------------- props
export function tree(se: Season, kind: number, variant: number): Cv {
  const c = canvas(34, 44); const x = ctx2d(c); srand(variant * 977 + kind * 13 + 7);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  P('#6a4428', 15, 28, 5, 14); P('#8a5a34', 15, 28, 2, 14); P('#4a2e1c', 19, 30, 1, 12); P('#6a4428', 13, 40, 9, 2);
  if (kind === 1) { // pine
    for (let r = 0; r < 4; r++) { const w = 10 + r * 6, y = 2 + r * 8; P(se === SEASONS[3] ? '#4a6a5a' : '#2f6a44', 17 - w / 2, y + 4, w, 8); P(se === SEASONS[3] ? '#eef4f8' : '#3f8a54', 17 - w / 2 + 2, y + 3, w - 6, 3); }
    return outline(c);
  }
  const blobs = 7 + Math.floor(rnd() * 3);
  for (let i = 0; i < blobs; i++) { const bx = 6 + rnd() * 22, by = 6 + rnd() * 18, r = 6 + rnd() * 4; x.fillStyle = shade(se.leaf, -0.15); x.beginPath(); x.arc(bx, by + 2, r, 0, 7); x.fill(); }
  for (let i = 0; i < blobs; i++) { const bx = 7 + rnd() * 20, by = 5 + rnd() * 15, r = 5 + rnd() * 4; x.fillStyle = se.leaf; x.beginPath(); x.arc(bx, by, r, 0, 7); x.fill(); }
  for (let i = 0; i < 14; i++) { const bx = 8 + rnd() * 16, by = 4 + rnd() * 10; P(se.leaf2, bx | 0, by | 0, 2, 2); }
  if (variant % 4 === 0 && se === SEASONS[1]) for (let i = 0; i < 4; i++) P('#e04a3a', (8 + rnd() * 18) | 0, (8 + rnd() * 14) | 0, 2, 2);
  if (variant % 3 === 0 && se === SEASONS[0]) for (let i = 0; i < 6; i++) P('#ffc0d8', (8 + rnd() * 18) | 0, (6 + rnd() * 14) | 0, 2, 2);
  // crisp the anti-aliased arcs
  const d = x.getImageData(0, 0, 34, 44); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0; x.putImageData(d, 0, 0);
  return outline(c);
}
export function bush(se: Season, berries: boolean): Cv {
  const c = canvas(18, 14); const x = ctx2d(c);
  x.fillStyle = shade(se.leaf, -0.1); x.fillRect(2, 4, 14, 9); x.fillRect(4, 2, 10, 2);
  x.fillStyle = se.leaf2; x.fillRect(4, 4, 3, 2); x.fillRect(10, 5, 3, 2);
  if (berries) { x.fillStyle = '#6a2a8a'; for (const [a, b] of [[5, 8], [11, 7], [8, 10], [13, 10]]) x.fillRect(a, b, 2, 2); }
  return outline(c);
}
export function rock(big: boolean): Cv {
  const c = canvas(16, 14); const x = ctx2d(c);
  const w = big ? 14 : 10, h = big ? 11 : 7, ox = (16 - w) / 2, oy = 13 - h;
  x.fillStyle = '#8a8a92'; x.fillRect(ox, oy + 2, w, h - 2); x.fillRect(ox + 2, oy, w - 4, 2);
  x.fillStyle = '#b4b4bc'; x.fillRect(ox + 2, oy + 1, w / 2, 2); x.fillStyle = '#62626a'; x.fillRect(ox, oy + h - 2, w, 2);
  return outline(c);
}
export function weed(se: Season, v: number): Cv {
  const c = canvas(14, 12); const x = ctx2d(c);
  for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? se.leaf : shade(se.leaf, -0.2); const hh = 5 + ((i * 7 + v) % 5); x.fillRect(2 + i * 2, 12 - hh, 2, hh); }
  return outline(c);
}
export function twig(): Cv {
  const c = canvas(14, 8); const x = ctx2d(c); x.fillStyle = '#7a4e2a';
  for (let i = 0; i < 10; i++) x.fillRect(2 + i, 5 - (i >> 2), 1, 2); x.fillRect(7, 2, 1, 2); x.fillRect(5, 6, 3, 1);
  return outline(c);
}
export function stump(): Cv { const c = canvas(16, 12); const x = ctx2d(c); x.fillStyle = '#6a4428'; x.fillRect(3, 4, 10, 7); x.fillStyle = '#c8a070'; x.fillRect(3, 3, 10, 3); x.fillStyle = '#a07848'; x.fillRect(6, 4, 4, 1); return outline(c); }
export function lamp(): Cv {
  const c = canvas(10, 30); const x = ctx2d(c);
  x.fillStyle = '#2f3038'; x.fillRect(4, 6, 2, 23); x.fillRect(2, 27, 6, 2); x.fillRect(2, 2, 6, 1); x.fillRect(3, 1, 4, 1);
  x.fillStyle = '#ffe9a8'; x.fillRect(3, 3, 4, 4); x.fillStyle = '#2f3038'; x.fillRect(2, 7, 6, 1);
  return outline(c);
}
export function fence(h: boolean): Cv {
  const c = canvas(16, 16); const x = ctx2d(c); x.fillStyle = '#a07040';
  if (h) { x.fillRect(0, 6, 16, 2); x.fillRect(0, 10, 16, 2); x.fillRect(2, 3, 3, 12); x.fillRect(11, 3, 3, 12); x.fillStyle = '#c89a60'; x.fillRect(2, 3, 3, 1); x.fillRect(11, 3, 3, 1); }
  else { x.fillRect(6, 0, 3, 16); x.fillStyle = '#c89a60'; x.fillRect(6, 0, 1, 16); }
  return outline(c);
}
export function bench(): Cv { const c = canvas(28, 16); const x = ctx2d(c); x.fillStyle = '#9a6434'; x.fillRect(1, 3, 26, 3); x.fillRect(1, 8, 26, 3); x.fillStyle = '#3a3036'; x.fillRect(3, 11, 2, 4); x.fillRect(23, 11, 2, 4); x.fillStyle = '#c08a50'; x.fillRect(1, 8, 26, 1); return outline(c); }
export function fountain(): Cv {
  const c = canvas(36, 30); const x = ctx2d(c);
  x.fillStyle = '#a8a094'; x.fillRect(1, 12, 34, 14); x.fillStyle = '#c8c0b4'; x.fillRect(1, 12, 34, 3);
  x.fillStyle = '#4a8ec0'; x.fillRect(4, 15, 28, 8); x.fillStyle = '#8ac8f0'; x.fillRect(6, 16, 8, 1); x.fillRect(20, 19, 6, 1);
  x.fillStyle = '#a8a094'; x.fillRect(15, 4, 6, 12); x.fillStyle = '#c8c0b4'; x.fillRect(12, 4, 12, 3);
  return outline(c);
}
export function shippingBin(): Cv {
  const c = canvas(30, 20); const x = ctx2d(c);
  x.fillStyle = '#8a5a30'; x.fillRect(1, 6, 28, 13); x.fillStyle = '#b07a44'; for (let i = 0; i < 4; i++) x.fillRect(1, 7 + i * 3, 28, 1);
  x.fillStyle = '#6a4224'; x.fillRect(0, 3, 30, 4); x.fillStyle = '#d8b040'; x.fillRect(13, 9, 4, 3);
  return outline(c);
}
export function bigTree(): Cv {
  const c = canvas(64, 70); const x = ctx2d(c); srand(4242);
  x.fillStyle = '#5a3a24'; x.fillRect(27, 40, 10, 28); x.fillRect(22, 64, 20, 4); x.fillStyle = '#7a5434'; x.fillRect(28, 40, 3, 28);
  for (let i = 0; i < 16; i++) { x.fillStyle = '#b84a6a'; x.beginPath(); x.arc(8 + rnd() * 48, 10 + rnd() * 30, 8 + rnd() * 6, 0, 7); x.fill(); }
  for (let i = 0; i < 14; i++) { x.fillStyle = '#e07a9a'; x.beginPath(); x.arc(10 + rnd() * 44, 8 + rnd() * 26, 6 + rnd() * 5, 0, 7); x.fill(); }
  for (let i = 0; i < 30; i++) { x.fillStyle = '#ffc8d8'; x.fillRect(10 + rnd() * 44 | 0, 6 + rnd() * 26 | 0, 2, 2); }
  x.fillStyle = '#d8b090'; x.fillRect(30, 50, 4, 4); // carved heart spot
  x.fillStyle = '#c0304a'; x.fillRect(30, 51, 1, 1); x.fillRect(33, 51, 1, 1); x.fillRect(30, 52, 4, 1); x.fillRect(31, 53, 2, 1);
  const d = x.getImageData(0, 0, 64, 70); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 100 ? 255 : 0; x.putImageData(d, 0, 0);
  return outline(c);
}

// ---------------------------------------------------------------- buildings
export interface BuildingDef { w: number; h: number; wall: string; roof: string; trim: string; door: number; sign?: string; kind: 'house' | 'shop' | 'cafe' | 'chapel' | 'cottage' | 'surf' | 'tower' }
export function building(b: BuildingDef): Cv {
  const W = b.w * T, wallH = b.h * T + (b.kind === 'tower' ? 24 : 0), roofH = b.kind === 'chapel' ? 40 : b.kind === 'tower' ? 8 : 30;
  const c = canvas(W + 8, wallH + roofH + 8); const x = ctx2d(c);
  const ox = 4, wy = roofH + 4;
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  // walls
  P(b.wall, ox, wy, W, wallH); for (let i = 0; i < wallH; i += 4) P(shade(b.wall, -0.08), ox, wy + i, W, 1);
  P(shade(b.wall, -0.25), ox, wy + wallH - 3, W, 3);
  // windows (lit at night separately)
  const winY = wy + 8; const doorX = ox + b.door * T;
  if (b.kind === 'tower') { for (let r = 0; r < 4; r++) for (let i = 0; i < b.w; i++) { const wx = ox + i * T + 3, wy2 = wy + 4 + r * 18; if (r === 3 && Math.abs(wx - doorX) < 12) continue; P(b.trim, wx - 1, wy2 - 1, 12, 11); P('#3a5a7a', wx, wy2, 10, 9); P('#7aa8c8', wx + 1, wy2 + 1, 3, 2); P(shade(b.wall, -0.15), wx - 1, wy2 + 10, 12, 2); } }
  if (b.kind === 'chapel') for (let i = 0; i < b.w; i += 2) { const cx = ox + i * T + 6; if (Math.abs(cx - doorX - 8) < 14) continue; P('#ffffff', cx, wy + 2, 5, wallH - 4); P('#d8d0c0', cx + 4, wy + 2, 1, wallH - 4); P('#e8e0d0', cx - 1, wy, 7, 3); }
  for (let i = 0; i < b.w && b.kind !== 'tower'; i++) {
    const wx = ox + i * T + 3; if (Math.abs(wx - doorX) < 12) continue; if (i === 0 && b.w > 3) continue; if (i === b.w - 1 && b.w > 3) continue;
    P(b.trim, wx - 1, winY - 1, 12, 11); P('#3a5a7a', wx, winY, 10, 9); P('#7aa8c8', wx + 1, winY + 1, 3, 2); P(b.trim, wx + 4, winY, 1, 9); P(b.trim, wx, winY + 4, 10, 1);
    P(shade(b.trim, -0.2), wx - 1, winY + 10, 12, 2);
    if (b.kind !== 'chapel') { P('#d8445a', wx, winY + 12, 2, 2); P('#f0d050', wx + 4, winY + 12, 2, 2); P('#4f9a3a', wx - 1, winY + 13, 12, 1); }
  }
  // door
  P(shade(b.trim, -0.3), doorX + 2, wy + wallH - 22, 13, 22); P('#7a4a28', doorX + 3, wy + wallH - 21, 11, 21); P('#5a3418', doorX + 8, wy + wallH - 21, 1, 21); P('#f0d050', doorX + 11, wy + wallH - 11, 1, 2);
  // roof
  const rc = b.roof, rd = shade(rc, -0.25), rl = shade(rc, 0.2);
  if (b.kind === 'chapel') {
    for (let r = 0; r < roofH; r++) { const inset = Math.round((roofH - r) * 0.55); P(r % 4 === 3 ? rd : rc, ox - 3 + inset, 4 + r, W + 6 - inset * 2, 1); }
    P('#d8d0c0', ox + W / 2 - 5, 0, 10, 22); P('#f0d050', ox + W / 2 - 1, -0, 2, 8); P('#f0d050', ox + W / 2 - 3, 2, 6, 2);
    P('#8ab8e0', ox + W / 2 - 3, 10, 6, 8); P('#e06080', ox + W / 2 - 1, 12, 2, 2);
  } else if (b.kind === 'tower') {
    P(shade(b.wall, -0.3), ox - 2, 2, W + 4, roofH + 2); P(shade(b.wall, 0.2), ox - 2, 2, W + 4, 2); P('#8a8a9a', ox + 6, 0, 6, 4);
  } else {
    for (let r = 0; r < roofH; r++) { const inset = Math.round((roofH - r) * 0.18); P(r % 5 === 4 ? rd : rc, ox - 4 + inset, 4 + r, W + 8 - inset * 2, 1); }
    for (let i = 0; i < W + 8; i += 6) for (let r = 0; r < roofH; r += 5) P(rl, ox - 4 + i + ((r / 5) % 2) * 3, 5 + r, 2, 1);
    P(rd, ox - 4, roofH + 2, W + 8, 3);
    if (b.kind === 'house' || b.kind === 'cottage') { P('#7a6a6a', ox + W - 22, 0, 8, 12); P('#9a8a8a', ox + W - 22, 0, 8, 2); }
  }
  // awning / sign
  if (b.kind === 'surf') { // pranchas encostadas na parede
    const cols = ['#ff7a5a', '#ffd84a', '#5ac8f0', '#f0f0f0', '#ff8ac8'];
    for (let i = 0; i < 5; i++) { const bx = ox + W - 40 + i * 7; P(cols[i], bx, wy + wallH - 30, 5, 28); P(shade(cols[i], -0.3), bx + 2, wy + wallH - 30, 1, 28); P('#ffffff', bx + 1, wy + wallH - 29, 1, 4); }
    P('#2a6a8a', ox + 6, wy - 12, 44, 10); P('#ffffff', ox + 7, wy - 11, 42, 8);
  }
  if (b.kind === 'shop' || b.kind === 'cafe' || b.kind === 'surf') {
    const aw = b.kind === 'shop' ? ['#c84a3a', '#f0e8d8'] : b.kind === 'surf' ? ['#f0a040', '#ffffff'] : ['#6a2a8a', '#f0e8d8'];
    for (let i = 0; i < W; i += 4) P(aw[(i / 4) % 2], ox + i, wy - 2, 4, 6);
    if (b.kind !== 'surf') { P('#5a3a20', ox + W / 2 - 18, wy - 14, 36, 10); P('#f0d8a0', ox + W / 2 - 17, wy - 13, 34, 8); }
  }
  return outline(c);
}

// ---------------------------------------------------------------- Salvador props
export function palm(v: number): Cv {
  const c = canvas(40, 56); const x = ctx2d(c);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  const lean = (v % 3) - 1;
  for (let i = 0; i < 36; i++) { const xx = 18 + Math.round(lean * i * 0.12 - lean * 4); P(i % 4 === 0 ? '#8a6a44' : '#a8845a', xx, 54 - i, 4, 1); P('#6a4e30', xx + 3, 54 - i); }
  const tx = 20 + Math.round(-lean * 4 + lean * 36 * 0.12), ty = 18;
  const leaves: [number, number][] = [[-16, 6], [-12, -6], [0, -10], [12, -6], [16, 6], [-7, 10], [7, 10]];
  for (const [dx, dy] of leaves) { const n = 14; for (let k = 0; k <= n; k++) { const t = k / n; const lx = tx + dx * t, ly = ty + dy * t + Math.sin(t * 3) * 2 * Math.sign(dy + 0.1) + t * t * 4; P(k % 3 ? '#3f8a3a' : '#5fae4a', Math.round(lx), Math.round(ly), 2, 2); if (k % 2) P('#2f6a2a', Math.round(lx), Math.round(ly) + 2); } }
  P('#5a6a24', tx - 2, ty, 3, 3); P('#6a7a2a', tx + 1, ty + 1, 3, 3);
  return outline(c);
}
export function farol(): Cv {
  const c = canvas(40, 84); const x = ctx2d(c);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  P('#d8c8a8', 0, 66, 40, 18); P('#b8a888', 0, 80, 40, 4); for (let i = 0; i < 40; i += 6) P('#e8dcc0', i, 64, 4, 3);
  for (let y = 14; y < 66; y++) { const w = 10 + Math.round((y - 14) * 0.12); const band = Math.floor((y - 14) / 9) % 2; P(band ? '#2a2a34' : '#f4f0e8', 20 - w / 2, y, w, 1); P(band ? '#1a1a22' : '#d8d4cc', 20 + w / 2 - 2, y, 2, 1); }
  P('#2a2a34', 12, 12, 16, 3); P('#fff2a0', 15, 4, 10, 8); P('#2a2a34', 14, 3, 12, 1); P('#2a2a34', 17, 0, 6, 3); P('#2a2a34', 19, 4, 1, 8);
  return outline(c);
}
export function umbrella(v: number): Cv {
  const c = canvas(30, 30); const x = ctx2d(c);
  const cols = [['#e8483a', '#ffffff'], ['#3a8ae0', '#ffe066'], ['#f0a040', '#ffffff'], ['#3aa86a', '#ffffff']][v % 4];
  x.fillStyle = '#e8e0d0'; x.fillRect(14, 8, 2, 20);
  for (let r = 0; r < 8; r++) { const w = 6 + r * 3; for (let i = 0; i < w; i++) { x.fillStyle = cols[Math.floor((i - w / 2 + 40) / 4) % 2]; x.fillRect(15 - w / 2 + i, 2 + r, 1, 1); } }
  x.fillStyle = '#5a8ac8'; x.fillRect(2, 22, 10, 3); x.fillStyle = '#e8e0d0'; x.fillRect(2, 25, 1, 3); x.fillRect(11, 25, 1, 3); x.fillRect(2, 20, 2, 2);
  return outline(c);
}
export function net(): Cv {
  const c = canvas(48, 26); const x = ctx2d(c);
  x.fillStyle = '#e8e0d0'; x.fillRect(1, 2, 2, 24); x.fillRect(45, 2, 2, 24);
  x.fillStyle = '#ffffff'; x.fillRect(3, 3, 42, 1); x.fillRect(3, 11, 42, 1);
  x.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 3; i < 45; i += 3) x.fillRect(i, 4, 1, 7); for (let j = 5; j < 11; j += 3) x.fillRect(3, j, 42, 1);
  x.fillStyle = '#ffd84a'; x.fillRect(18, 22, 5, 3); x.fillStyle = '#3a8ae0'; x.fillRect(20, 22, 2, 3);
  return outline(c);
}
export function flag(): Cv { const c = canvas(14, 28); const x = ctx2d(c); x.fillStyle = '#e8e0d0'; x.fillRect(2, 2, 2, 25); x.fillStyle = '#e8483a'; x.fillRect(4, 2, 9, 7); x.fillStyle = '#ffe066'; x.fillRect(4, 5, 9, 1); x.fillStyle = '#5ac8f0'; x.fillRect(5, 10, 3, 14); x.fillStyle = '#ffffff'; x.fillRect(6, 11, 1, 3); return outline(c); }
export function buoy(): Cv { const c = canvas(8, 8); const x = ctx2d(c); x.fillStyle = '#ff6a2a'; x.fillRect(1, 1, 6, 5); x.fillStyle = '#ffffff'; x.fillRect(1, 3, 6, 1); return outline(c); }
export function kiosk(): Cv {
  const c = canvas(34, 30); const x = ctx2d(c);
  x.fillStyle = '#f4f0e8'; x.fillRect(2, 14, 30, 14); x.fillStyle = '#c8402a'; x.fillRect(2, 14, 30, 3);
  for (let i = 0; i < 32; i += 4) { x.fillStyle = (i / 4) % 2 ? '#ffffff' : '#e8483a'; x.fillRect(1 + i, 4, 4, 7); }
  x.fillStyle = '#8a5a30'; x.fillRect(3, 11, 2, 4); x.fillRect(29, 11, 2, 4);
  x.fillStyle = '#d88a30'; x.fillRect(8, 11, 6, 3); x.fillStyle = '#e85a30'; x.fillRect(16, 11, 5, 3); x.fillStyle = '#5a3a20'; x.fillRect(23, 10, 5, 4);
  return outline(c);
}
export function signPost(): Cv { const c = canvas(16, 18); const x = ctx2d(c); x.fillStyle = '#8a5a30'; x.fillRect(7, 8, 2, 10); x.fillStyle = '#c8945a'; x.fillRect(1, 1, 14, 8); x.fillStyle = '#5ac8f0'; x.fillRect(3, 4, 10, 2); return outline(c); }
export function rack(): Cv { const c = canvas(22, 30); const x = ctx2d(c); const cols = ['#ff7a5a', '#5ac8f0', '#f0f0f0']; for (let i = 0; i < 3; i++) { x.fillStyle = cols[i]; x.fillRect(2 + i * 7, 2 + i, 5, 26 - i); x.fillStyle = '#ffffff'; x.fillRect(3 + i * 7, 3 + i, 1, 5); } x.fillStyle = '#8a5a30'; x.fillRect(0, 20, 22, 2); return outline(c); }
export function deckLantern(): Cv { const c = canvas(10, 20); const x = ctx2d(c); x.fillStyle = '#5a3a20'; x.fillRect(4, 6, 2, 14); x.fillStyle = '#ffe9a8'; x.fillRect(2, 1, 6, 5); x.fillStyle = '#e8486a'; x.fillRect(4, 2, 2, 2); return outline(c); }
export function shadowFoe(boss: boolean, frame: number): Cv {
  const s = boss ? 2 : 1; const c = canvas(18 * s, 22 * s); const x = ctx2d(c);
  x.save(); x.scale(s, s);
  const wob = frame % 2;
  x.fillStyle = '#2a1238'; x.fillRect(3, 4, 12, 14); x.fillRect(5, 2, 8, 2); x.fillRect(2 + wob, 18, 3, 3); x.fillRect(8, 18, 2, 3 - wob); x.fillRect(13 - wob, 18, 3, 3);
  x.fillStyle = '#4a2268'; x.fillRect(5, 4, 4, 3); x.fillRect(1, 8 + wob, 2, 6); x.fillRect(15, 8 - wob + 1, 2, 6);
  x.fillStyle = '#ff3a4a'; x.fillRect(6, 8, 2, 2); x.fillRect(11, 8, 2, 2); x.fillStyle = '#ffd0d0'; x.fillRect(6, 8, 1, 1); x.fillRect(11, 8, 1, 1);
  x.fillStyle = '#1a0a24'; x.fillRect(7, 13, 5, 1 + wob);
  if (boss) { x.fillStyle = '#d8a030'; x.fillRect(4, 0, 2, 3); x.fillRect(8, 0, 2, 2); x.fillRect(12, 0, 2, 3); }
  x.restore();
  return outline(c, '#0a0410');
}

export function boulder(v: number): Cv {
  const c = canvas(22, 18); const x = ctx2d(c); srand(v + 3);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  P('#7a746c', 2, 6, 18, 11); P('#7a746c', 4, 3, 14, 3); P('#7a746c', 6, 1, 9, 2);
  P('#a49c90', 5, 3, 7, 3); P('#a49c90', 4, 6, 5, 4); P('#8e877c', 12, 6, 5, 5); P('#5a554e', 2, 14, 18, 3); P('#4a7a4a', 8, 1, 3, 1);
  for (let i = 0; i < 5; i++) P('#5a554e', 4 + Math.floor(rnd() * 14), 6 + Math.floor(rnd() * 8), 2, 1);
  return outline(c);
}
export function busStop(): Cv {
  const c = canvas(34, 34); const x = ctx2d(c);
  const P = (col: string, X: number, Y: number, w = 1, h = 1) => px(x, col, X, Y, w, h);
  P('#3a3a44', 2, 8, 2, 24); P('#3a3a44', 28, 8, 2, 24); P('#2a6a8a', 0, 4, 32, 5); P('#4a9aba', 0, 4, 32, 1);
  P('rgba(180,220,240,.5)', 4, 9, 24, 12); P('#8a5a30', 5, 23, 22, 3); P('#6a4224', 6, 26, 2, 5); P('#6a4224', 24, 26, 2, 5);
  P('#f0d050', 30, 0, 4, 10); P('#2a2a34', 31, 2, 2, 1); P('#2a2a34', 31, 5, 2, 3);
  return outline(c);
}
export function bikeSprite(side: boolean): Cv {
  if (side) {
    const c = canvas(30, 18); const x = ctx2d(c); x.strokeStyle = '#26171c'; x.lineWidth = 2;
    for (const cx of [7, 23]) { x.beginPath(); x.arc(cx, 12, 5, 0, 7); x.stroke(); }
    x.fillStyle = '#9a9aa4'; x.fillRect(6, 11, 2, 2); x.fillRect(22, 11, 2, 2);
    x.fillStyle = '#e8483a'; x.fillRect(8, 7, 13, 2); x.fillRect(13, 7, 2, 6); x.fillRect(20, 4, 2, 8); x.fillRect(7, 8, 2, 4);
    x.fillStyle = '#3a3a44'; x.fillRect(5, 5, 6, 2); x.fillRect(19, 3, 5, 2); x.fillStyle = '#6a4224'; x.fillRect(2, 7, 7, 1);
    return c;
  }
  const c = canvas(10, 22); const x = ctx2d(c);
  x.fillStyle = '#26171c'; x.fillRect(4, 0, 3, 7); x.fillRect(4, 15, 3, 7); x.fillStyle = '#e8483a'; x.fillRect(4, 5, 2, 12); x.fillStyle = '#3a3a44'; x.fillRect(0, 4, 10, 2);
  return c;
}
