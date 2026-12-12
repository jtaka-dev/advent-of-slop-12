// Pixel puppet renderer: every philosopher is drawn from the same little body
// machine (limbs as thick pixel lines), told apart by colors, hair, beards and
// the things they carry.

import type { FighterDef } from './fighters';

export interface Pose {
  facing: 1 | -1;
  crouch: number; // 0..1
  lean: number; // degrees, positive leans forward
  headTilt: number;
  fa: [number, number]; // front arm: [shoulder, elbow relative] degrees, 0 = down, 90 = forward, 180 = up
  ba: [number, number];
  fl: [number, number]; // front leg: [hip, knee relative]
  bl: [number, number];
  lying: boolean; // KO'd on the floor
}

export interface DrawOpts {
  flash?: boolean; // whole body white (hit flash)
  tint?: string; // mix all colors toward this (slow, silence, rage)
  tintAmt?: number;
  alpha?: number;
  t?: number; // seconds, for idle wisps (pipe smoke)
}

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
export function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexRgb(a);
  const [br, bg, bb] = hexRgb(b);
  return rgbHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}
export function shadeHex(h: string, amt: number): string {
  const [r, g, b] = hexRgb(h);
  return amt >= 0 ? rgbHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt) : rgbHex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
}

function thickLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  ctx.fillStyle = color;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  const hw = w >> 1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ctx.fillRect(Math.round(x0 + dx * t) - hw, Math.round(y0 + dy * t) - hw, w, w);
  }
}

function dirX(a: number, facing: number): number {
  return Math.sin((a * Math.PI) / 180) * facing;
}
function dirY(a: number): number {
  return Math.cos((a * Math.PI) / 180);
}

interface Pal {
  skin: string;
  skinDark: string;
  tunic: string;
  tunicDark: string;
  hair: string;
  beard: string;
  accent: string;
  outline: string;
}

function makePal(def: FighterDef, opts: DrawOpts): Pal {
  const c = def.colors;
  let p: Pal = { ...c };
  const tint = opts.tint;
  const tintAmt = opts.tintAmt ?? 0;
  if (tint !== undefined && tintAmt > 0) {
    const m = (x: string) => mixHex(x, tint, tintAmt);
    p = { skin: m(c.skin), skinDark: m(c.skinDark), tunic: m(c.tunic), tunicDark: m(c.tunicDark), hair: m(c.hair), beard: m(c.beard), accent: m(c.accent), outline: m(c.outline) };
  }
  if (opts.flash) {
    p = { skin: '#ffffff', skinDark: '#e8e8e8', tunic: '#ffffff', tunicDark: '#e8e8e8', hair: '#ffffff', beard: '#f4f4f4', accent: '#ffffff', outline: '#c8c8c8' };
  }
  return p;
}

// One limb: two segments, drawn outlined then filled. Returns the end point.
function limb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  a1: number,
  a2: number,
  l1: number,
  l2: number,
  facing: number,
  w: number,
  colOut: string,
  colFill: string,
): [number, number] {
  const jx = x0 + dirX(a1, facing) * l1;
  const jy = y0 + dirY(a1) * l1;
  const ex = jx + dirX(a1 + a2, facing) * l2;
  const ey = jy + dirY(a1 + a2) * l2;
  thickLine(ctx, x0, y0, jx, jy, w + 2, colOut);
  thickLine(ctx, jx, jy, ex, ey, w + 2, colOut);
  thickLine(ctx, x0, y0, jx, jy, w, colFill);
  thickLine(ctx, jx, jy, ex, ey, w, colFill);
  return [Math.round(ex), Math.round(ey)];
}

export function drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y) - 1, Math.round(w), 2);
  ctx.fillRect(Math.round(x - w / 2) + 2, Math.round(y) + 1, Math.round(w) - 4, 1);
}

// Draws a fighter with feet at (x, y) in canvas pixels.
export function drawFighter(ctx: CanvasRenderingContext2D, def: FighterDef, x: number, y: number, pose: Pose, opts: DrawOpts = {}): void {
  const p = makePal(def, opts);
  const f = pose.facing;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  if (pose.lying) {
    drawLying(ctx, def, p, x, y, opts);
    ctx.restore();
    return;
  }

  const hipX = x;
  const hipY = y - 18 + pose.crouch * 5;
  const lr = (pose.lean * Math.PI) / 180;
  const shX = hipX + Math.sin(lr) * 14 * f;
  const shY = hipY - Math.cos(lr) * 14;
  const hr = ((pose.lean + pose.headTilt) * Math.PI) / 180;
  const hdX = shX + Math.sin(hr) * 8 * f;
  const hdY = shY - Math.cos(hr) * 8;

  // Barrel on the back first (Diogenes).
  if (def.look.accessory === 'barrel') {
    const bx = Math.round(hipX - 7 * f);
    const by = Math.round(hipY - 10);
    ctx.fillStyle = p.outline;
    ctx.fillRect(bx - 5, by - 1, 10, 13);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(bx - 4, by, 8, 11);
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(bx - 4 + Math.round(f > 0 ? 1 : 5), by, 1, 11);
    ctx.fillRect(bx - 4, by + 2, 8, 1);
    ctx.fillRect(bx - 4, by + 8, 8, 1);
  }

  // Back arm.
  const [bhx, bhy] = limb(ctx, Math.round(shX - 1 * f), Math.round(shY + 1), pose.ba[0], pose.ba[1], 7, 7, f, 2, p.outline, p.skinDark);
  // sleeve
  {
    const a1 = (pose.ba[0] * Math.PI) / 180;
    const jx = shX - 1 * f + Math.sin(a1) * 7 * f;
    const jy = shY + 1 + Math.cos(a1) * 7;
    thickLine(ctx, Math.round(shX - 1 * f), Math.round(shY + 1), Math.round(jx), Math.round(jy), 2, p.tunicDark);
  }
  if (def.look.accessory === 'hammer') {
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(bhx, bhy - 1, 1, 6);
    ctx.fillStyle = p.outline;
    ctx.fillRect(bhx - 3, bhy - 4, 7, 4);
    ctx.fillStyle = '#9a9aa4';
    ctx.fillRect(bhx - 2, bhy - 3, 5, 2);
  }

  // Back leg.
  limb(ctx, Math.round(hipX - 1 * f), Math.round(hipY), pose.bl[0], pose.bl[1], 8, 8, f, 2, p.outline, p.skinDark);
  {
    const a1 = (pose.bl[0] * Math.PI) / 180;
    const a2 = ((pose.bl[0] + pose.bl[1]) * Math.PI) / 180;
    const fx = hipX - 1 * f + Math.sin(a1) * 8 * f + Math.sin(a2) * 8 * f;
    const fy = hipY + Math.cos(a1) * 8 + Math.cos(a2) * 8;
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 3, 2);
  }

  // Torso.
  thickLine(ctx, Math.round(hipX), Math.round(hipY), Math.round(shX), Math.round(shY), 10, p.outline);
  thickLine(ctx, Math.round(hipX), Math.round(hipY), Math.round(shX), Math.round(shY), 8, p.tunic);
  // belt
  ctx.fillStyle = p.accent;
  ctx.fillRect(Math.round(hipX) - 4, Math.round(hipY) - 2, 8, 1);
  if (def.look.accessory === 'watch') {
    ctx.fillStyle = p.accent;
    ctx.fillRect(Math.round(hipX) + 2 * f, Math.round(hipY) - 5, 2, 2);
  }

  // Front leg.
  const [ffx, ffy] = limb(ctx, Math.round(hipX + 1 * f), Math.round(hipY), pose.fl[0], pose.fl[1], 8, 8, f, 2, p.outline, p.skin);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(ffx - 1, ffy - 1, 3, 2);

  // Tunic skirt over the hips.
  ctx.fillStyle = p.outline;
  for (let r = 0; r < 4; r++) ctx.fillRect(Math.round(hipX) - 5 - r, Math.round(hipY) - 1 + r, 10 + 2 * r, 1);
  ctx.fillStyle = p.tunic;
  for (let r = 0; r < 3; r++) ctx.fillRect(Math.round(hipX) - 4 - r, Math.round(hipY) - 1 + r, 8 + 2 * r, 1);
  ctx.fillStyle = p.tunicDark;
  ctx.fillRect(Math.round(hipX) + (f > 0 ? 2 : -4), Math.round(hipY), 2, 3);

  // Head.
  const hx = Math.round(hdX);
  const hy = Math.round(hdY);
  ctx.fillStyle = p.outline;
  ctx.fillRect(hx - 5, hy - 5, 11, 10);
  ctx.fillStyle = p.skin;
  ctx.fillRect(hx - 4, hy - 4, 9, 8);
  ctx.fillStyle = p.skinDark; // nose
  ctx.fillRect(hx + (f > 0 ? 4 : -5), hy - 1, 1, 2);
  // eye + brow + mouth
  ctx.fillStyle = p.outline;
  ctx.fillRect(hx + 2 * f, hy - 2, 1, 1);
  ctx.fillRect(hx + 1 * f, hy - 3, 2, 1);
  ctx.fillRect(hx + 2 * f, hy + 2, 1, 1);

  drawHair(ctx, def, p, hx, hy, f);
  drawBeard(ctx, def, p, hx, hy, f);

  if (def.look.accessory === 'pipe') {
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(f > 0 ? hx + 3 : hx - 5, hy + 2, 2, 1);
    ctx.fillRect(f > 0 ? hx + 4 : hx - 5, hy + 1, 1, 1);
    if (opts.t !== undefined) {
      ctx.fillStyle = 'rgba(200,200,200,0.7)';
      const s = Math.sin(opts.t * 2);
      ctx.fillRect(hx + (f > 0 ? 5 : -6), hy - 2 + Math.round(s), 1, 1);
      ctx.fillRect(hx + (f > 0 ? 6 : -7), hy - 5 + Math.round(-s), 1, 1);
    }
  }

  // Front arm (last: always on top).
  const [fhx, fhy] = limb(ctx, Math.round(shX + 1 * f), Math.round(shY + 1), pose.fa[0], pose.fa[1], 7, 7, f, 2, p.outline, p.skin);
  {
    const a1 = (pose.fa[0] * Math.PI) / 180;
    const jx = shX + 1 * f + Math.sin(a1) * 7 * f;
    const jy = shY + 1 + Math.cos(a1) * 7;
    thickLine(ctx, Math.round(shX + 1 * f), Math.round(shY + 1), Math.round(jx), Math.round(jy), 2, p.tunic);
  }
  ctx.fillStyle = p.skin;
  ctx.fillRect(fhx - 1, fhy - 1, 2, 2);
  ctx.fillStyle = p.outline;
  ctx.fillRect(bhx - 1, bhy - 1, 2, 2); // back hand peeking

  switch (def.look.accessory) {
    case 'candle':
      ctx.fillStyle = '#e8e2d0';
      ctx.fillRect(fhx - 1, fhy - 5, 2, 4);
      ctx.fillStyle = '#f0a030';
      ctx.fillRect(fhx - 1, fhy - 7, 2, 2);
      ctx.fillStyle = '#f8e070';
      ctx.fillRect(fhx, fhy - 7, 1, 1);
      break;
    case 'book':
      ctx.fillStyle = p.outline;
      ctx.fillRect(fhx - 2, fhy - 3, 5, 6);
      ctx.fillStyle = '#a03028';
      ctx.fillRect(fhx - 1, fhy - 2, 3, 4);
      ctx.fillStyle = '#e8e2d0';
      ctx.fillRect(fhx + (f > 0 ? 2 : -2), fhy - 2, 1, 4);
      break;
    case 'cane':
      ctx.fillStyle = p.outline;
      ctx.fillRect(fhx, fhy - 1, 1, 9);
      ctx.fillStyle = p.accent;
      ctx.fillRect(fhx - 1, fhy - 2, 3, 2);
      break;
    default:
      break;
  }

  ctx.restore();
}

function drawHair(ctx: CanvasRenderingContext2D, def: FighterDef, p: Pal, hx: number, hy: number, f: number): void {
  const back = hx - 4 * f;
  switch (def.look.hair) {
    case 'bald':
      ctx.fillStyle = shadeHex(p.skin, 0.25);
      ctx.fillRect(hx - 1, hy - 4, 2, 1);
      break;
    case 'short':
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 4, hy - 5, 9, 2);
      ctx.fillRect(hx - 4, hy - 3, 1, 2);
      ctx.fillRect(hx + 3, hy - 3, 1, 2);
      break;
    case 'slick':
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 4, hy - 5, 9, 2);
      ctx.fillRect(hx - 4, hy - 3, 1, 3);
      ctx.fillStyle = shadeHex(p.hair, -0.4);
      ctx.fillRect(hx + 2 * f, hy - 5, 1, 2);
      break;
    case 'long':
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 4, hy - 5, 9, 2);
      ctx.fillRect(back - (f > 0 ? 1 : 0), hy - 4, 2, 10);
      ctx.fillRect(hx - 2, hy - 6, 5, 1);
      break;
    case 'wild':
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 5, hy - 6, 11, 3);
      ctx.fillRect(back - (f > 0 ? 1 : 0), hy - 4, 2, 6);
      ctx.fillRect(hx - 4, hy - 8, 1, 2);
      ctx.fillRect(hx - 1, hy - 9, 1, 3);
      ctx.fillRect(hx + 2, hy - 8, 1, 2);
      ctx.fillRect(hx + 4, hy - 7, 1, 1);
      break;
    case 'curly':
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 4, hy - 5, 9, 2);
      ctx.fillRect(hx - 3, hy - 6, 2, 1);
      ctx.fillRect(hx, hy - 7, 2, 2);
      ctx.fillRect(hx + 3, hy - 6, 2, 1);
      ctx.fillRect(back - (f > 0 ? 1 : 0), hy - 3, 1, 3);
      break;
    case 'hood':
      ctx.fillStyle = p.tunicDark;
      ctx.fillRect(hx - 5, hy - 6, 11, 3);
      ctx.fillRect(back - (f > 0 ? 1 : 0), hy - 4, 3, 9);
      ctx.fillStyle = p.hair;
      ctx.fillRect(hx - 2 * f, hy - 3, 3, 1); // fringe at the forehead
      break;
  }
}

function drawBeard(ctx: CanvasRenderingContext2D, def: FighterDef, p: Pal, hx: number, hy: number, f: number): void {
  if (def.look.beard === 'none') return;
  ctx.fillStyle = p.beard;
  const cx = hx + 2 * f;
  switch (def.look.beard) {
    case 'mustache':
      ctx.fillRect(cx - 2, hy + 1, 4, 1);
      break;
    case 'goatee':
      ctx.fillRect(cx - 1, hy + 2, 3, 3);
      break;
    case 'full':
      ctx.fillRect(hx - 3, hy + 1, 7, 2);
      ctx.fillRect(cx - 2, hy + 3, 5, 3);
      ctx.fillRect(hx - 4 * f, hy, 1, 3);
      break;
    case 'majestic':
      ctx.fillRect(hx - 4, hy + 1, 9, 2);
      ctx.fillRect(cx - 3, hy + 3, 7, 4);
      ctx.fillRect(hx - 5 * f, hy - 1, 1, 4);
      ctx.fillRect(hx + 4 * f, hy, 1, 3);
      break;
  }
}

// KO'd body on the floor.
function drawLying(ctx: CanvasRenderingContext2D, def: FighterDef, p: Pal, x: number, y: number, _opts: DrawOpts): void {
  const hipX = x + 8;
  const hipY = y - 5;
  const shX = x - 6;
  const shY = y - 6;
  const hdX = x - 13;
  const hdY = y - 7;
  // legs
  limb(ctx, hipX, hipY, -80, 60, 8, 8, 1, 2, p.outline, p.skinDark);
  limb(ctx, hipX, hipY - 1, -100, 90, 8, 8, 1, 2, p.outline, p.skin);
  // torso
  thickLine(ctx, hipX, hipY, shX, shY, 10, p.outline);
  thickLine(ctx, hipX, hipY, shX, shY, 8, p.tunic);
  ctx.fillStyle = p.accent;
  ctx.fillRect(hipX - 4, hipY - 2, 8, 1);
  // head
  ctx.fillStyle = p.outline;
  ctx.fillRect(hdX - 5, hdY - 4, 10, 9);
  ctx.fillStyle = p.skin;
  ctx.fillRect(hdX - 4, hdY - 3, 8, 7);
  ctx.fillStyle = p.outline; // X eye
  ctx.fillRect(hdX + 1, hdY - 1, 1, 1);
  ctx.fillRect(hdX + 3, hdY - 1, 1, 1);
  ctx.fillRect(hdX + 2, hdY, 1, 1);
  drawHair(ctx, def, p, hdX + 1, hdY, 1);
  // arm
  limb(ctx, shX, shY, 120, 30, 7, 7, 1, 2, p.outline, p.skinDark);
}

// Portrait for the select screen: the fighter idling, scaled up.
export function drawPortrait(ctx: CanvasRenderingContext2D, def: FighterDef, x: number, y: number, scale: number, pose: Pose, opts: DrawOpts = {}): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  drawFighter(ctx, def, 0, 0, pose, opts);
  ctx.restore();
}