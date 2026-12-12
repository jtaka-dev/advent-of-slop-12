// Particles, screen shake, flashes, floating text and hit-stop.

import { drawText } from './font';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
  scale: number;
}

export class FX {
  private particles: Particle[] = [];
  private texts: FloatText[] = [];
  shakeT = 0;
  shakeMag = 0;
  flashA = 0;
  flashColor = '#ffffff';
  hitstop = 0;

  reset(): void {
    this.particles = [];
    this.texts = [];
    this.shakeT = 0;
    this.flashA = 0;
    this.hitstop = 0;
  }

  burst(x: number, y: number, color: string, n: number, speed = 90, gravity = 260, size = 2): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.3,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        size: 1 + Math.floor(Math.random() * size),
        color,
        gravity,
      });
    }
  }

  drip(x: number, y: number, color: string, n = 6): void {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: (Math.random() - 0.5) * 30,
        vy: -20 - Math.random() * 40,
        life: 0.4 + Math.random() * 0.3,
        maxLife: 0.7,
        size: 1,
        color,
        gravity: 300,
      });
    }
  }

  text(text: string, x: number, y: number, color = '#ffffff', scale = 1): void {
    this.texts.push({ text, x, y, life: 0.9, color, scale });
  }

  shake(mag: number, dur: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  flash(alpha: number, color = '#ffffff'): void {
    this.flashA = Math.max(this.flashA, alpha);
    this.flashColor = color;
  }

  stop(dur: number): void {
    this.hitstop = Math.max(this.hitstop, dur);
  }

  update(dt: number): void {
    if (this.hitstop > 0) this.hitstop -= dt;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) this.shakeMag = 0;
    }
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 2.4);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.life -= dt;
      t.y -= 22 * dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
  }

  // Applies the shake offset; call inside save/restore.
  applyShake(ctx: CanvasRenderingContext2D): void {
    if (this.shakeT > 0 && this.shakeMag > 0) {
      ctx.translate(Math.round((Math.random() - 0.5) * 2 * this.shakeMag), Math.round((Math.random() - 0.5) * 2 * this.shakeMag));
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.min(1, p.life / (p.maxLife * 0.5));
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    for (const t of this.texts) {
      const blink = t.life < 0.25 && Math.floor(t.life * 20) % 2 === 0;
      if (blink) continue;
      drawText(ctx, t.text, Math.round(t.x), Math.round(t.y), { color: t.color, scale: t.scale, shadow: '#000000', align: 'center' });
    }
  }

  drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashA <= 0) return;
    ctx.globalAlpha = Math.min(1, this.flashA);
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}