// The arena: an agora at four times of day, with a crowd of listening philosophers.

export interface StagePalette {
  sky: [string, string, string, string];
  hills: string;
  column: string;
  columnDark: string;
  floor: string;
  floorLine: string;
  floorDark: string;
  sun: string;
  night: boolean;
}

export const STAGES: StagePalette[] = [
  { sky: ['#7ec8e8', '#9ad4ec', '#b8e0f0', '#d8eef8'], hills: '#8aa86a', column: '#d8cfb8', columnDark: '#a89f88', floor: '#c8b898', floorLine: '#a89878', floorDark: '#8a7a5c', sun: '#f8e878', night: false },
  { sky: ['#5aa8e0', '#78bcE8', '#98cef0', '#c0e4f8'], hills: '#7a9c5e', column: '#e8e0cc', columnDark: '#b8ae94', floor: '#d0c0a0', floorLine: '#b0a080', floorDark: '#907f60', sun: '#fff8b0', night: false },
  { sky: ['#e88a5a', '#e8a868', '#d88a78', '#9a6a8a'], hills: '#6a5a52', column: '#c8a890', columnDark: '#98785f', floor: '#b09070', floorLine: '#8f7355', floorDark: '#705840', sun: '#f8d048', night: false },
  { sky: ['#141830', '#1c2440', '#283052', '#343c60'], hills: '#2a3040', column: '#8a8a9a', columnDark: '#5f5f70', floor: '#6a6478', floorLine: '#524c60', floorDark: '#3c3848', sun: '#e8e8f8', night: true },
];

const CROWD_COLORS = ['#a05840', '#5878a0', '#789858', '#a08850', '#885878', '#588880', '#987858', '#686880'];

// Deterministic pseudo-random in 0..1 from an integer seed.
function rnd(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawStage(ctx: CanvasRenderingContext2D, w: number, h: number, variant: number, t: number, floorY: number): void {
  const p = STAGES[variant % STAGES.length]!;

  // Sky bands.
  const bandH = Math.floor((floorY - 60) / 4);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = p.sky[i]!;
    ctx.fillRect(0, i * bandH, w, bandH + 1);
  }
  ctx.fillStyle = p.sky[3]!;
  ctx.fillRect(0, 4 * bandH, w, floorY - 4 * bandH);

  // Stars at night.
  if (p.night) {
    ctx.fillStyle = '#e8e8f8';
    for (let i = 0; i < 40; i++) {
      const sx = Math.floor(rnd(i) * w);
      const sy = Math.floor(rnd(i + 99) * (floorY - 90));
      if (Math.floor(t * 2 + i) % 7 !== 0) ctx.fillRect(sx, sy, 1, 1);
    }
  }

  // Sun or moon.
  const sunX = Math.floor(w * 0.78);
  const sunY = 34;
  ctx.fillStyle = p.sun;
  ctx.fillRect(sunX - 5, sunY - 4, 10, 8);
  ctx.fillRect(sunX - 4, sunY - 5, 8, 10);
  ctx.fillRect(sunX - 6, sunY - 2, 12, 4);

  // Clouds (day) drift slowly.
  if (!p.night) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 3; i++) {
      const cx = Math.floor(((t * (4 + i * 2) + i * 190) % (w + 90)) - 45);
      const cy = 22 + i * 17;
      ctx.fillRect(cx, cy, 26, 4);
      ctx.fillRect(cx + 4, cy - 3, 16, 3);
      ctx.fillRect(cx + 8, cy + 4, 12, 2);
    }
  }

  // Distant hills.
  ctx.fillStyle = p.hills;
  for (let x = 0; x < w; x += 4) {
    const hh = 10 + Math.sin(x * 0.02 + variant) * 6 + Math.sin(x * 0.05) * 3;
    ctx.fillRect(x, floorY - 96 - hh, 4, Math.floor(hh) + 12);
  }

  // Colonnade.
  const topY = floorY - 118;
  ctx.fillStyle = p.columnDark;
  ctx.fillRect(0, topY - 8, w, 8); // entablature
  ctx.fillStyle = p.column;
  ctx.fillRect(0, topY - 10, w, 3);
  const gap = 44;
  for (let x = 14; x < w; x += gap) {
    ctx.fillStyle = p.column;
    ctx.fillRect(x, topY, 10, 96);
    ctx.fillStyle = p.columnDark;
    ctx.fillRect(x + 8, topY, 2, 96);
    ctx.fillRect(x - 2, topY, 14, 4);
    ctx.fillRect(x - 2, topY + 92, 14, 4);
    ctx.fillStyle = p.column;
    ctx.fillRect(x + 1, topY + 6, 2, 84);
  }

  // Crowd: two rows of bobbing heads with the occasional sign.
  for (let row = 0; row < 2; row++) {
    const ry = floorY - 24 + row * 7;
    for (let i = 0; i < 34; i++) {
      const seed = row * 57 + i * 13 + variant * 7;
      const cx = 4 + i * 14 + Math.floor(rnd(seed) * 5);
      const bob = Math.floor(Math.sin(t * 2.2 + rnd(seed + 3) * 6.28) * 1.5);
      ctx.fillStyle = CROWD_COLORS[Math.floor(rnd(seed + 1) * CROWD_COLORS.length)]!;
      ctx.fillRect(cx, ry + bob, 4, 6); // body
      ctx.fillStyle = rnd(seed + 2) > 0.5 ? '#a8764e' : '#c09068';
      ctx.fillRect(cx, ry - 4 + bob, 4, 4); // head, touching the body
      if (rnd(seed + 5) > 0.85) {
        // Raised blank sign on a stick.
        ctx.fillStyle = '#c98d5e';
        ctx.fillRect(cx + 4, ry - 6 + bob, 1, 4);
        ctx.fillStyle = '#d8d2c0';
        ctx.fillRect(cx + 2, ry - 12 + bob, 8, 6);
      }
    }
  }

  // Floor.
  ctx.fillStyle = p.floor;
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = p.floorLine;
  ctx.fillRect(0, floorY, w, 1);
  for (let y = floorY + 8; y < h; y += 12) {
    ctx.fillRect(0, y, w, 1);
  }
  for (let y = floorY; y < h; y += 12) {
    const off = (y - floorY) % 24 === 0 ? 0 : 16;
    for (let x = off; x < w; x += 32) {
      ctx.fillRect(x, y, 1, 12);
    }
  }
  ctx.fillStyle = p.floorDark;
  ctx.fillRect(0, h - 6, w, 6);
  // A few cracks.
  ctx.fillStyle = p.floorLine;
  for (let i = 0; i < 6; i++) {
    const cx = Math.floor(rnd(i + 40) * w);
    const cy = floorY + 6 + Math.floor(rnd(i + 80) * (h - floorY - 14));
    ctx.fillRect(cx, cy, 4, 1);
    ctx.fillRect(cx + 4, cy + 1, 2, 1);
  }
}