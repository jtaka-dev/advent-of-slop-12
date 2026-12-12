// The fighter entity: movement, attack states, buffs and the pose machine.

import type { FighterDef } from './fighters';
import { walkSpeed, powerMul } from './fighters';
import { drawFighter, drawShadow, mixHex, type Pose } from './sprites';
import type { FX } from './fx';
import type { GameAudio } from './audio';

export interface InputFrame {
  left: boolean;
  right: boolean;
  up: boolean;
  punch: boolean;
  kick: boolean;
  special: boolean;
}

export const NO_INPUT: InputFrame = { left: false, right: false, up: false, punch: false, kick: false, special: false };

export type FighterState = 'idle' | 'walk' | 'jump' | 'attack' | 'hurt' | 'down' | 'getup' | 'ko' | 'win' | 'stun' | 'talk' | 'cast';

export type ProjectileKind = 'bubble' | 'question' | 'barrel' | 'wave';

export interface Projectile {
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: Fighter;
  fromArgument: boolean;
  dmg: number; // brawl damage
  argDmg: number; // composure damage
  life: number;
  w: number;
  h: number;
  knock: number;
  knockdown: boolean;
  stun: boolean;
  reflectable: boolean;
  text: string; // the argument carried by a bubble
  t: number;
  dead: boolean;
}

export interface WorldCtx {
  t: number;
  floorY: number;
  fx: FX;
  audio: GameAudio;
  projectiles: Projectile[];
  phase: 'argument' | 'brawl';
  other: Fighter;
  spawnSpecial: (f: Fighter, other: Fighter) => void;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ATTACKS = {
  punch: { windup: 0.09, active: 0.07, recover: 0.16, dmg: 6, reach: 30, kb: 70 },
  kick: { windup: 0.15, active: 0.09, recover: 0.26, dmg: 11, reach: 38, kb: 170 },
} as const;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class Fighter {
  def: FighterDef;
  isPlayer: boolean;
  x: number;
  y = 0; // height above the floor
  vx = 0;
  vy = 0;
  facing: 1 | -1;
  onGround = true;
  state: FighterState = 'idle';
  stateT = 0;
  attackKind: 'punch' | 'kick' | null = null;
  attackHit = false;
  hp = 100;
  hpMax = 100;
  meter = 0;
  composure = 0;
  composureMax = 0;
  walkPhase = 0;
  quoteIdx = 0;

  // buff clocks, in world seconds
  powerUntil = 0; // Nietzsche: double damage
  invulnUntil = 0; // Descartes: untouchable
  reflectUntil = 0; // Kant: reflects projectiles
  silentUntil = 0; // Wittgenstein: no specials
  slowUntil = 0; // Zeno: moves at slowFactor
  slowFactor = 1;
  dialecticStacks = 0; // Marx: rising damage
  dialecticUntil = 0;
  enragedUntil = 0; // snapped in the argument
  weakenUntil = 0; // Schopenhauer: half damage
  stunUntil = 0;
  throwCooldown = 0;
  staggerUntil = 0;
  flashT = 0;
  lyingDown = false;

  dmgMul: number;
  moveSpeed: number;

  constructor(def: FighterDef, isPlayer: boolean, x: number, facing: 1 | -1) {
    this.def = def;
    this.isPlayer = isPlayer;
    this.x = x;
    this.facing = facing;
    this.dmgMul = powerMul(def);
    this.moveSpeed = walkSpeed(def);
    this.composureMax = 0;
  }

  resetForArgument(): void {
    this.composure = this.composureMax;
    this.state = 'idle';
    this.stateT = 0;
    this.lyingDown = false;
    this.vx = 0;
    this.vy = 0;
    this.y = 0;
    this.onGround = true;
  }

  resetForBrawl(): void {
    this.hp = this.hpMax;
    this.state = 'idle';
    this.stateT = 0;
    this.lyingDown = false;
    this.vx = 0;
    this.vy = 0;
    this.y = 0;
    this.onGround = true;
    this.attackKind = null;
    this.attackHit = false;
    this.flashT = 0;
    this.stunUntil = 0;
    this.throwCooldown = 0;
    this.staggerUntil = 0;
  }

  get meterFull(): boolean {
    return this.meter >= 100;
  }

  addMeter(n: number): void {
    this.meter = Math.min(100, this.meter + n);
  }

  // --- attacks ---

  tryAttack(kind: 'punch' | 'kick', world: WorldCtx): boolean {
    if (this.state === 'attack' || this.state === 'hurt' || this.state === 'ko' || this.state === 'down' || this.state === 'stun' || this.state === 'cast' || this.state === 'talk') return false;
    if (world.phase === 'argument') return false;
    this.state = 'attack';
    this.stateT = 0;
    this.attackKind = kind;
    this.attackHit = false;
    world.audio.sfx(kind === 'punch' ? 'blip' : 'throw');
    return true;
  }

  trySpecial(world: WorldCtx): boolean {
    if (this.state === 'ko' || this.state === 'down' || this.state === 'hurt' || this.state === 'stun') return false;
    if (world.phase === 'argument') return false;
    if (!this.meterFull) {
      if (this.isPlayer) world.audio.sfx('deny');
      return false;
    }
    if (world.t < this.silentUntil) {
      if (this.isPlayer) world.audio.sfx('deny');
      return false;
    }
    this.meter = 0;
    this.state = 'cast';
    this.stateT = 0;
    world.audio.sfx('special');
    world.spawnSpecial(this, world.other);
    return true;
  }

  // Throws an argument (debate phase). Returns the quote, or null on cooldown.
  tryThrow(world: WorldCtx): string | null {
    if (world.phase !== 'argument') return null;
    if (this.state === 'ko' || this.state === 'hurt' || this.state === 'stun' || this.state === 'down') return null;
    if (world.t < this.throwCooldown || world.t < this.staggerUntil) return null;
    this.throwCooldown = world.t + 0.62;
    this.state = 'talk';
    this.stateT = 0;
    const quote = this.def.quotes[this.quoteIdx % this.def.quotes.length]!;
    this.quoteIdx++;
    world.audio.sfx('throw');
    world.projectiles.push({
      kind: 'bubble',
      x: this.x + 12 * this.facing,
      y: world.floorY - this.y - 30,
      vx: 150 * this.facing,
      vy: 0,
      owner: this,
      fromArgument: true,
      dmg: 0,
      argDmg: 15,
      life: 4,
      w: 10,
      h: 8,
      knock: 0,
      knockdown: false,
      stun: false,
      reflectable: true,
      text: quote,
      t: 0,
      dead: false,
    });
    return quote;
  }

  // --- receiving ---

  // Returns damage actually dealt (0 when invulnerable).
  takeHit(dmg: number, kbDir: number, opts: { knockdown?: boolean; stun?: boolean; launch?: boolean }, world: WorldCtx): number {
    if (world.t < this.invulnUntil || this.state === 'ko') return 0;
    this.hp = Math.max(0, this.hp - dmg);
    this.addMeter(9);
    this.flashT = 0.12;
    this.dialecticStacks = 0;
    this.dialecticUntil = 0;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.vy = 150;
      this.vx = kbDir * 90;
      this.onGround = false;
      this.lyingDown = false;
      return dmg;
    }
    if (opts.stun) {
      this.state = 'stun';
      this.stateT = 0;
      this.stunUntil = world.t + 0.95;
      this.vx = kbDir * 30;
      return dmg;
    }
    if (opts.knockdown) {
      this.state = 'down';
      this.stateT = 0;
      this.vy = 170;
      this.vx = kbDir * 130;
      this.onGround = false;
      this.lyingDown = false;
      return dmg;
    }
    this.state = 'hurt';
    this.stateT = 0;
    this.vx = kbDir * 95;
    if (opts.launch) {
      this.vy = 130;
      this.onGround = false;
    }
    return dmg;
  }

  // --- per-frame update ---

  update(dt: number, world: WorldCtx, input: InputFrame): void {
    const slowed = world.t < this.slowUntil;
    const sdt = dt * (slowed ? this.slowFactor : 1);
    this.stateT += sdt;
    if (this.flashT > 0) this.flashT -= dt;
    if (this.throwCooldown > 0) this.throwCooldown -= dt;

    const free = this.state === 'idle' || this.state === 'walk' || this.state === 'jump';

    // Face the opponent while free and grounded.
    if (free && this.onGround) this.facing = world.other.x >= this.x ? 1 : -1;

    if (free) {
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const speed = this.moveSpeed * (this.onGround ? 1 : 0.75);
      this.vx = dir * speed;
      if (dir !== 0 && this.onGround) {
        this.state = 'walk';
        this.walkPhase += Math.abs(this.vx) * sdt * 0.11;
      } else if (this.onGround) {
        this.state = 'idle';
      }
      if (input.up && this.onGround) {
        this.vy = 305;
        this.onGround = false;
        this.state = 'jump';
        world.audio.sfx('jump');
      }
      if (!this.onGround) this.state = 'jump';

      if (world.phase === 'argument') {
        if (input.punch) {
          const q = this.tryThrow(world);
          if (q !== null) world.fx.text('!', this.x, world.floorY - this.y - 56, '#ffffff');
        }
      } else {
        if (input.punch) this.tryAttack('punch', world);
        else if (input.kick) this.tryAttack('kick', world);
        else if (input.special) this.trySpecial(world);
      }
    }

    // State machines.
    switch (this.state) {
      case 'attack': {
        const a = ATTACKS[this.attackKind ?? 'punch'];
        if (this.stateT >= a.windup + a.active + a.recover) {
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateT = 0;
          this.attackKind = null;
        }
        break;
      }
      case 'hurt':
        if (this.stateT >= 0.32) {
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateT = 0;
        }
        break;
      case 'down':
        if (this.onGround && !this.lyingDown && this.stateT > 0.1) this.lyingDown = true;
        if (this.lyingDown && this.stateT >= 1.05) {
          this.state = 'getup';
          this.stateT = 0;
          this.invulnUntil = world.t + 0.7;
        }
        break;
      case 'getup':
        if (this.stateT >= 0.4) {
          this.state = 'idle';
          this.stateT = 0;
        }
        break;
      case 'stun':
        if (world.t >= this.stunUntil) {
          this.state = 'idle';
          this.stateT = 0;
        }
        break;
      case 'talk':
        if (this.stateT >= 0.45 && this.onGround) {
          this.state = 'idle';
          this.stateT = 0;
        }
        break;
      case 'cast':
        if (this.stateT >= 0.55) {
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateT = 0;
        }
        break;
      default:
        break;
    }

    // Physics.
    if (!this.onGround || this.state === 'ko' || this.state === 'down') {
      this.vy -= 950 * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        const fell = this.vy < -220;
        this.y = 0;
        this.vy = 0;
        this.onGround = true;
        if (fell && (this.state === 'ko' || this.state === 'down')) world.audio.sfx('land');
        if (this.state === 'jump') this.state = 'idle';
      }
    }
    this.x += this.vx * dt;
    if (this.state === 'hurt' || this.state === 'ko' || this.state === 'down' || this.state === 'stun') {
      this.vx *= Math.max(0, 1 - 6 * dt);
    }
    this.x = Math.max(16, Math.min(464, this.x));
  }

  // --- boxes (canvas coordinates) ---

  hurtbox(floorY: number): Box {
    return { x: this.x - 8, y: floorY - this.y - 44, w: 16, h: 44 };
  }

  attackBox(floorY: number): Box | null {
    if (this.state !== 'attack' || this.attackKind === null || this.attackHit) return null;
    const a = ATTACKS[this.attackKind];
    if (this.stateT < a.windup || this.stateT >= a.windup + a.active) return null;
    const reach = a.reach;
    const x0 = this.facing > 0 ? this.x + 4 : this.x - 4 - reach;
    const yTop = this.attackKind === 'punch' ? floorY - this.y - 40 : floorY - this.y - 36;
    return { x: x0, y: yTop, w: reach, h: this.attackKind === 'punch' ? 24 : 28 };
  }

  // --- damage dealt ---

  outgoingDamage(base: number, world: WorldCtx): number {
    let d = base * this.dmgMul;
    if (world.t < this.powerUntil) d *= 2;
    if (world.t < this.enragedUntil) d *= 1.25;
    if (world.t < this.weakenUntil) d *= 0.5;
    if (world.t < this.dialecticUntil) d *= 1 + 0.5 * this.dialecticStacks;
    return d;
  }

  // --- drawing ---

  currentPose(t: number): Pose {
    const st = this.state;
    const T = this.stateT;
    const base = { facing: this.facing, crouch: 0.05, lean: 2, headTilt: 0, fa: [12, 18] as [number, number], ba: [-10, 14] as [number, number], fl: [0, 0] as [number, number], bl: [0, 0] as [number, number], lying: false };
    switch (st) {
      case 'walk': {
        const s = Math.sin(this.walkPhase);
        return {
          ...base,
          fa: [-18 * s + 10, 16],
          ba: [18 * s + 10, 14],
          fl: [26 * s + 6, 10 + Math.max(0, -s) * 16],
          bl: [-26 * s + 6, 10 + Math.max(0, s) * 16],
          crouch: 0.08,
          lean: 5,
        };
      }
      case 'idle': {
        const b = Math.sin(t * 3 + this.x * 0.1);
        return { ...base, fa: [12, 18 + b * 3], ba: [-10, 14], fl: [8, 10], bl: [-8, 8], crouch: 0.05 + b * 0.03 };
      }
      case 'jump':
        return { ...base, fa: [this.vy > 0 ? 150 : 120, 20], ba: [160, 25], fl: [45, 85], bl: [25, 75], crouch: 0, lean: 3 };
      case 'attack': {
        const a = ATTACKS[this.attackKind ?? 'punch'];
        if (this.attackKind === 'punch') {
          if (T < a.windup) {
            const k = T / a.windup;
            return { ...base, fa: [lerp(20, 40, k), lerp(10, -75, k)], ba: [lerp(-10, -50, k), 20], lean: lerp(2, 6, k) };
          }
          const k = Math.min(1, (T - a.windup) / (a.active + a.recover * 0.5));
          return { ...base, fa: [lerp(40, 95, k), lerp(-75, 0, k)], ba: [-55, -30], lean: lerp(6, 14, k), crouch: 0.1 };
        }
        if (T < a.windup) {
          const k = T / a.windup;
          return { ...base, fl: [lerp(8, 45, k), lerp(10, 95, k)], bl: [-6, 10], fa: [lerp(12, -30, k), 20], ba: [lerp(-10, 50, k), 20], lean: lerp(2, -6, k) };
        }
        const k = Math.min(1, (T - a.windup) / (a.active + a.recover * 0.5));
        return { ...base, fl: [lerp(45, 88, k), lerp(95, 4, k)], bl: [-10, 14], fa: [-45, -20], ba: [65, 30], lean: lerp(-6, -14, k), crouch: 0.02 };
      }
      case 'hurt':
        return { ...base, lean: -16, headTilt: -12, fa: [120, 50], ba: [140, 40], fl: [18, 12], bl: [-12, 18], crouch: 0.12 };
      case 'down':
      case 'ko':
        return { ...base, lying: this.lyingDown || (this.onGround && T > 0.25), fa: [0, 0], ba: [0, 0], fl: [0, 0], bl: [0, 0] };
      case 'getup': {
        const k = 1 - T / 0.4;
        return { ...base, lying: k > 0.5, crouch: 0.4 * k, fa: [30, 40], ba: [-20, 30], fl: [20 * k + 6, 30 * k + 8], bl: [-16 * k + 6, 26 * k + 8] };
      }
      case 'stun':
        return { ...base, lean: Math.sin(t * 9) * 8, headTilt: Math.sin(t * 7) * 12, fa: [6, 8], ba: [-6, 8], fl: [4, 6], bl: [-4, 6], crouch: 0.16 };
      case 'talk': {
        const g = Math.sin(t * 12);
        return { ...base, fa: [70 + 12 * g, 55], ba: [-12, 16], lean: 3, headTilt: 2 };
      }
      case 'cast':
        return { ...base, fa: [125, 25], ba: [105, 35], lean: 10, headTilt: 6, crouch: 0.05 };
      case 'win':
        return { ...base, fa: [176 + Math.sin(t * 6) * 4, 4], ba: [-14, 10], lean: -4, headTilt: -8, crouch: 0 };
      default:
        return base;
    }
  }

  draw(ctx: CanvasRenderingContext2D, world: WorldCtx, t: number): void {
    const floorY = world.floorY;
    // Shadow shrinks with height.
    const sh = Math.max(6, 16 - this.y * 0.12);
    drawShadow(ctx, this.x, floorY + 1, sh);

    let tint: string | undefined;
    let tintAmt = 0;
    if (t < this.slowUntil) {
      tint = '#4a7ad8';
      tintAmt = 0.35;
    } else if (t < this.silentUntil) {
      tint = '#8a8a8a';
      tintAmt = 0.45;
    } else if (t < this.enragedUntil) {
      tint = '#d84a3a';
      tintAmt = 0.18 + 0.1 * Math.sin(t * 14);
    }
    const alpha = t < this.invulnUntil ? 0.45 + 0.2 * Math.sin(t * 22) : 1;

    drawFighter(ctx, this.def, Math.round(this.x), Math.round(floorY - this.y), this.currentPose(t), {
      flash: this.flashT > 0,
      tint,
      tintAmt,
      alpha,
      t,
    });

    // Auras.
    if (t < this.powerUntil) {
      ctx.fillStyle = '#f0a030';
      for (let i = 0; i < 3; i++) {
        const fx = this.x + Math.sin(t * 9 + i * 2.1) * 9;
        const fy = floorY - this.y - 8 - ((t * 40 + i * 13) % 34);
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    }
    if (t < this.reflectUntil) {
      ctx.strokeStyle = mixHex('#e0b84c', '#ffffff', 0.3 + 0.3 * Math.sin(t * 8));
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(this.x) - 12.5, Math.round(floorY - this.y) - 50.5, 25, 51);
    }
    if (this.state === 'stun') {
      ctx.fillStyle = '#f8e070';
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * Math.PI * 2) / 3;
        ctx.fillRect(Math.round(this.x + Math.cos(a) * 9), Math.round(floorY - this.y - 50 + Math.sin(a) * 3), 2, 2);
      }
    }
    if (this.meterFull && world.phase === 'brawl' && this.state !== 'ko') {
      ctx.fillStyle = Math.floor(t * 8) % 2 === 0 ? '#68d8f8' : '#ffffff';
      ctx.fillRect(Math.round(this.x) - 1, Math.round(floorY - this.y) - 54, 2, 3);
    }
  }
}