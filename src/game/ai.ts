// The computer opponent: a small decision machine for both the debate and the brawl.

import type { Fighter, InputFrame, Projectile, WorldCtx } from './fighter';
import { NO_INPUT } from './fighter';

export interface Difficulty {
  aggr: number; // chance to attack when in range
  parry: number; // chance to parry an incoming argument
  dodge: number; // chance to jump over projectiles
  specialChance: number;
  hpMul: number;
  dmgMul: number;
  speedMul: number;
  throwMin: number; // debate: seconds between arguments
  throwMax: number;
}

export const DIFFICULTIES: Difficulty[] = [
  { aggr: 0.5, parry: 0.12, dodge: 0.25, specialChance: 0.5, hpMul: 1.0, dmgMul: 0.9, speedMul: 0.95, throwMin: 2.3, throwMax: 3.5 },
  { aggr: 0.68, parry: 0.28, dodge: 0.45, specialChance: 0.72, hpMul: 1.15, dmgMul: 1.0, speedMul: 1.0, throwMin: 1.8, throwMax: 2.8 },
  { aggr: 0.85, parry: 0.45, dodge: 0.65, specialChance: 0.9, hpMul: 1.3, dmgMul: 1.12, speedMul: 1.05, throwMin: 1.4, throwMax: 2.2 },
];

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

export class CpuBrain {
  private diff: Difficulty;
  private thinkT = 0;
  private moveDir = 0;
  private queued: 'punch' | 'kick' | 'special' | null = null;
  private throwT: number;
  private windupT = -1;
  private parryFrame = false;
  private parryPending = false;
  private seen = new WeakSet<Projectile>();
  // True on the frame this brain presses punch intending a parry (not a throw).
  parryPress = false;

  constructor(diff: Difficulty) {
    this.diff = diff;
    this.throwT = rnd(diff.throwMin, diff.throwMax);
  }

  // The debate wind-up tell, for the match to draw: seconds left, or -1.
  windupLeft(): number {
    return this.windupT;
  }

  update(dt: number, self: Fighter, other: Fighter, world: WorldCtx): InputFrame {
    const out: InputFrame = { ...NO_INPUT };
    this.parryPress = false;
    if (world.phase === 'argument') this.debate(dt, self, other, world, out);
    else this.brawl(dt, self, other, world, out);

    // One-frame attack presses.
    if (this.queued !== null) {
      if (this.queued === 'punch') out.punch = true;
      else if (this.queued === 'kick') out.kick = true;
      else out.special = true;
      this.queued = null;
    }
    if (this.parryFrame) {
      out.punch = true;
      this.parryPress = true;
      this.parryFrame = false;
    }
    out.left = this.moveDir < 0;
    out.right = this.moveDir > 0;
    return out;
  }

  private incoming(self: Fighter, world: WorldCtx): Projectile | null {
    let best: Projectile | null = null;
    let bestD = 1e9;
    for (const p of world.projectiles) {
      if (p.dead || p.owner === self || !p.reflectable) continue;
      const toward = (self.x - p.x) * p.vx > 0;
      const d = Math.abs(p.x - self.x);
      if (toward && d < 90 && d < bestD) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  private debate(dt: number, self: Fighter, other: Fighter, world: WorldCtx, out: InputFrame): void {
    void out;
    // Throw schedule with a visible wind-up.
    if (this.windupT >= 0) {
      this.windupT -= dt;
      this.moveDir = 0;
      if (this.windupT <= 0) {
        this.windupT = -1;
        this.queued = 'punch';
        this.throwT = rnd(this.diff.throwMin, this.diff.throwMax);
      }
      return;
    }
    this.throwT -= dt;
    if (this.throwT <= 0 && self.state !== 'hurt' && self.state !== 'stun') {
      this.windupT = rnd(0.65, 0.95);
      return;
    }
    // Parry or dodge incoming arguments.
    const p = this.incoming(self, world);
    if (this.parryPending) {
      if (p === null || Math.abs(p.x - self.x) > 80) this.parryPending = false;
      else if (Math.abs(p.x - self.x) <= 30) {
        this.parryPending = false;
        this.parryFrame = true;
        this.moveDir = 0;
        return;
      }
    }
    if (p !== null && !this.seen.has(p)) {
      this.seen.add(p);
      const d = Math.abs(p.x - self.x);
      if (d < 55 && Math.random() < this.diff.parry) {
        this.parryPending = true; // wait until it is close, then press
        return;
      }
      if (d < 42 && Math.random() < this.diff.dodge * 0.6) {
        out.up = true;
        this.moveDir = 0;
        return;
      }
    }
    // Shuffle around a little.
    this.thinkT -= dt;
    if (this.thinkT <= 0) {
      this.thinkT = rnd(0.4, 0.9);
      const dx = other.x - self.x;
      this.moveDir = Math.abs(dx) > 130 ? Math.sign(dx) : Math.abs(dx) < 70 ? -Math.sign(dx) : Math.random() < 0.4 ? Math.sign(dx) : 0;
    }
  }

  private brawl(dt: number, self: Fighter, other: Fighter, world: WorldCtx, out: InputFrame): void {
    // Dodge projectiles first.
    const p = this.incoming(self, world);
    if (p !== null && !this.seen.has(p) && Math.abs(p.x - self.x) < 55 && Math.random() < this.diff.dodge) {
      this.seen.add(p);
      out.up = true;
      this.moveDir = 0;
      this.thinkT = Math.max(this.thinkT, 0.3);
      return;
    }

    this.thinkT -= dt;
    if (this.thinkT > 0) return;
    this.thinkT = rnd(0.12, 0.26);

    const dx = other.x - self.x;
    const adist = Math.abs(dx);
    const dir = Math.sign(dx);

    // Specials when the meter is full.
    if (self.meterFull && Math.random() < this.diff.specialChance) {
      this.queued = 'special';
      this.moveDir = 0;
      this.thinkT = rnd(0.4, 0.7);
      return;
    }

    if (adist > 46) {
      // Close in, sometimes hopping or hesitating.
      this.moveDir = dir;
      if (Math.random() < 0.1) out.up = true;
      if (adist > 170 && Math.random() < 0.25) this.moveDir = 0;
      // Respect the opponent's swing: back off or jump now and then.
      if (other.state === 'attack' && Math.random() < this.diff.parry * 0.8) {
        this.moveDir = -dir;
        if (Math.random() < 0.5) out.up = true;
      }
      return;
    }

    // In range: attack, or dance.
    const r = Math.random();
    if (r < this.diff.aggr) {
      this.queued = Math.random() < 0.62 ? 'punch' : 'kick';
      this.moveDir = 0;
    } else if (r < this.diff.aggr + 0.2) {
      this.moveDir = -dir; // back off
    } else {
      this.moveDir = 0;
    }
  }
}