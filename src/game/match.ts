// A match: intro, the argument (debate) phase, the snap, then the brawl.

import type { FighterDef } from './fighters';
import { composureMax } from './fighters';
import { Fighter, NO_INPUT, type InputFrame, type Projectile, type WorldCtx } from './fighter';
import { CpuBrain, DIFFICULTIES, type Difficulty } from './ai';
import { FX } from './fx';
import type { GameAudio } from './audio';
import { drawStage } from './stage';
import { drawText, wrapText, textWidth } from './font';

export const VIEW_W = 480;
export const VIEW_H = 270;
export const FLOOR_Y = 236;

export interface MatchConfig {
  playerDef: FighterDef;
  enemyDef: FighterDef;
  stageIdx: number; // 0..2 in the ladder
  stageLabel: string;
  isDemo: boolean;
  onResult: (playerWon: boolean) => void;
}

type Phase = 'intro' | 'argue' | 'snap' | 'brawl' | 'ko' | 'result';

interface Banner {
  text: string;
  sub: string;
  t: number;
  dur: number;
  big: boolean;
}

interface TellBubble {
  f: Fighter;
  text: string;
  t: number;
}

const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class Match {
  private cfg: MatchConfig;
  private diff: Difficulty;
  player: Fighter;
  enemy: Fighter;
  private brainE: CpuBrain;
  private brainP: CpuBrain | null;
  private fx = new FX();
  private audio: GameAudio;
  private projectiles: Projectile[] = [];
  private phase: Phase = 'intro';
  private phaseT = 0;
  private t = 0;
  private timer = 60;
  private banner: Banner | null = null;
  private tells: TellBubble[] = [];
  private winner: Fighter | null = null;
  private resultSent = false;
  private hintT = 6;
  private trailP = 100;
  private trailE = 100;
  private worldP: WorldCtx;
  private worldE: WorldCtx;

  constructor(cfg: MatchConfig, audio: GameAudio) {
    this.cfg = cfg;
    this.audio = audio;
    this.diff = DIFFICULTIES[Math.min(cfg.stageIdx, DIFFICULTIES.length - 1)]!;
    this.player = new Fighter(cfg.playerDef, !cfg.isDemo, 130, 1);
    this.enemy = new Fighter(cfg.enemyDef, false, 350, -1);
    if (!cfg.isDemo) {
      this.enemy.hpMax = Math.round(100 * this.diff.hpMul);
      this.enemy.dmgMul *= this.diff.dmgMul;
      this.enemy.moveSpeed *= this.diff.speedMul;
    }
    this.player.composureMax = composureMax(cfg.playerDef);
    this.enemy.composureMax = composureMax(cfg.enemyDef);
    this.player.resetForArgument();
    this.enemy.resetForArgument();
    this.brainE = new CpuBrain(this.diff);
    this.brainP = cfg.isDemo ? new CpuBrain(DIFFICULTIES[1]!) : null;
    this.worldP = {
      t: 0,
      floorY: FLOOR_Y,
      fx: this.fx,
      audio,
      projectiles: this.projectiles,
      phase: 'argument',
      other: this.enemy,
      spawnSpecial: (f, o) => this.spawnSpecial(f, o),
    };
    this.worldE = { ...this.worldP, other: this.player };
    this.showBanner(cfg.stageLabel, cfg.playerDef.name + ' VS ' + cfg.enemyDef.name, 2.0, true);
  }

  get finished(): boolean {
    return this.phase === 'result' && this.resultSent;
  }

  private showBanner(text: string, sub: string, dur: number, big = false): void {
    this.banner = { text, sub, t: 0, dur, big };
  }

  // --- specials ---

  private spawnSpecial(f: Fighter, other: Fighter): void {
    const t = this.t;
    const dir = f.facing;
    switch (f.def.special.kind) {
      case 'elenchus':
        for (let i = 0; i < 3; i++) {
          this.projectiles.push({
            kind: 'question',
            x: f.x + 10 * dir,
            y: FLOOR_Y - f.y - 26 - i * 6,
            vx: dir * (140 + i * 30),
            vy: -30 + i * 30,
            owner: f,
            fromArgument: false,
            dmg: 4,
            argDmg: 0,
            life: 2.2,
            w: 8,
            h: 10,
            knock: 40,
            knockdown: false,
            stun: true,
            reflectable: true,
            text: '?',
            t: 0,
            dead: false,
          });
        }
        this.fx.text('ELENCHUS!', f.x, FLOOR_Y - f.y - 64, '#f8e070');
        break;
      case 'barrel':
        this.projectiles.push({
          kind: 'barrel',
          x: f.x + 12 * dir,
          y: FLOOR_Y - 10,
          vx: dir * 135,
          vy: 0,
          owner: f,
          fromArgument: false,
          dmg: 12,
          argDmg: 0,
          life: 3.5,
          w: 14,
          h: 14,
          knock: 120,
          knockdown: true,
          stun: false,
          reflectable: true,
          text: '',
          t: 0,
          dead: false,
        });
        this.fx.text('BARREL ROLL!', f.x, FLOOR_Y - f.y - 64, '#e0b84c');
        break;
      case 'paradox':
        other.slowUntil = t + 3.5;
        other.slowFactor = 0.35;
        this.fx.burst(other.x, FLOOR_Y - other.y - 24, '#6ab0d8', 18, 70, 40);
        this.fx.text('PARADOX!', f.x, FLOOR_Y - f.y - 64, '#6ab0d8');
        break;
      case 'cogito': {
        this.fx.burst(f.x, FLOOR_Y - f.y - 24, '#e8e2d0', 14, 80, 60);
        const side = other.x >= f.x ? 1 : -1;
        f.x = Math.max(16, Math.min(464, other.x + 36 * side));
        f.facing = other.x >= f.x ? 1 : -1;
        f.invulnUntil = t + 2.2;
        this.fx.burst(f.x, FLOOR_Y - f.y - 24, '#e8e2d0', 14, 80, 60);
        this.fx.text('COGITO ERGO SUM', f.x, FLOOR_Y - f.y - 64, '#e8e2d0');
        break;
      }
      case 'will':
        f.powerUntil = t + 5;
        this.fx.burst(f.x, FLOOR_Y - f.y - 24, '#f0a030', 20, 90, -20);
        this.fx.text('WILL TO POWER!', f.x, FLOOR_Y - f.y - 64, '#f0a030');
        break;
      case 'imperative':
        f.reflectUntil = t + 3.5;
        this.fx.text('IMPERATIVE!', f.x, FLOOR_Y - f.y - 64, '#e0b84c');
        break;
      case 'dialectic':
        f.dialecticUntil = t + 6;
        f.dialecticStacks = 0;
        this.fx.text('DIALECTIC!', f.x, FLOOR_Y - f.y - 64, '#e05840');
        break;
      case 'silence':
        other.takeHit(2 * f.dmgMul, f.facing, {}, this.worldP);
        other.silentUntil = t + 5;
        this.fx.burst(other.x, FLOOR_Y - other.y - 30, '#9a9a9a', 12, 60, 60);
        this.fx.text('SILENCE!', f.x, FLOOR_Y - f.y - 64, '#c8c8c8');
        break;
      case 'river':
        this.projectiles.push({
          kind: 'wave',
          x: f.x + 12 * dir,
          y: FLOOR_Y - 12,
          vx: dir * 115,
          vy: 0,
          owner: f,
          fromArgument: false,
          dmg: 8,
          argDmg: 0,
          life: 4,
          w: 20,
          h: 16,
          knock: 220,
          knockdown: false,
          stun: false,
          reflectable: true,
          text: '',
          t: 0,
          dead: false,
        });
        this.fx.text('PANTA RHEI!', f.x, FLOOR_Y - f.y - 64, '#6ab0d8');
        break;
      case 'denial':
        other.meter = Math.max(0, other.meter - 60);
        other.takeHit(6 * f.dmgMul, f.facing, {}, this.worldP);
        other.weakenUntil = t + 4;
        this.fx.burst(other.x, FLOOR_Y - other.y - 24, '#5a5a6a', 16, 70, 60);
        this.fx.text('DENIAL OF THE WILL', f.x, FLOOR_Y - f.y - 64, '#9a9aa8');
        break;
    }
  }

  // --- update ---

  update(dt: number, playerInput: InputFrame): void {
    this.t += dt;
    this.phaseT += dt;
    this.fx.update(dt);
    this.worldP.t = this.t;
    this.worldE.t = this.t;

    if (this.banner !== null) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    for (const b of this.tells) b.t -= dt;
    this.tells = this.tells.filter((b) => b.t > 0);

    switch (this.phase) {
      case 'intro':
        this.updateIntro(dt, playerInput);
        break;
      case 'argue':
        this.updateArgue(dt, playerInput);
        break;
      case 'snap':
        this.updateSnap(dt);
        break;
      case 'brawl':
        this.updateBrawl(dt, playerInput);
        break;
      case 'ko':
      case 'result':
        this.updateEnd(dt);
        break;
    }

    // Damage trail on the HP bars.
    this.trailP += (this.player.hp - this.trailP) * Math.min(1, dt * 2.5);
    this.trailE += (this.enemy.hp - this.trailE) * Math.min(1, dt * 2.5);
  }

  private updateIntro(dt: number, playerInput: InputFrame): void {
    void dt;
    void playerInput;
    if (this.phaseT > 2.1) {
      this.phase = 'argue';
      this.phaseT = 0;
      this.showBanner('ARGUE!', 'TALK IT OUT - OR IT GETS PHYSICAL', 1.2);
      this.audio.sfx('go');
    }
  }

  private debateInputFor(f: Fighter, human: InputFrame | null, brain: CpuBrain | null): InputFrame {
    if (human !== null) return human;
    if (brain !== null) return brain.update(this.lastDt, f, f === this.player ? this.enemy : this.player, f === this.player ? this.worldP : this.worldE);
    return NO_INPUT;
  }

  private lastDt = 0;

  private updateArgue(dt: number, playerInput: InputFrame): void {
    this.lastDt = dt;
    this.worldP.phase = 'argument';
    this.worldE.phase = 'argument';
    this.hintT -= dt;

    const eInput = this.debateInputFor(this.enemy, null, this.brainE);
    const pInput = this.brainP !== null ? this.debateInputFor(this.player, null, this.brainP) : playerInput;

    // Parry: pressing punch with an argument incoming bats it back.
    let finalP = pInput;
    if (pInput.punch) {
      const threat = this.projectiles.find(
        (p) => !p.dead && p.owner !== this.player && p.reflectable && (this.player.x - p.x) * p.vx > 0 && Math.abs(p.x - this.player.x) < 48 && Math.abs(p.y - (FLOOR_Y - this.player.y - 28)) < 30,
      );
      if (threat !== undefined) {
        threat.vx = -threat.vx * 1.5;
        threat.owner = this.player;
        threat.argDmg = Math.round(threat.argDmg * 1.5);
        this.fx.text('PARRY!', this.player.x, FLOOR_Y - this.player.y - 60, '#68d8f8', 2);
        this.fx.burst(threat.x, threat.y, '#68d8f8', 10, 90, 100);
        this.audio.sfx('parry');
        this.player.addMeter(16);
        finalP = { ...pInput, punch: false };
      }
    }
    // The brain decides to parry; the match resolves it before the punch becomes a throw.
    let finalE = eInput;
    if (eInput.punch && this.brainE.parryPress) {
      const threat = this.projectiles.find(
        (p) => !p.dead && p.owner !== this.enemy && p.reflectable && (this.enemy.x - p.x) * p.vx > 0 && Math.abs(p.x - this.enemy.x) < 48 && Math.abs(p.y - (FLOOR_Y - this.enemy.y - 28)) < 30,
      );
      if (threat !== undefined) {
        threat.vx = -threat.vx * 1.5;
        threat.owner = this.enemy;
        threat.argDmg = Math.round(threat.argDmg * 1.5);
        this.fx.text('PARRY!', this.enemy.x, FLOOR_Y - this.enemy.y - 60, '#68d8f8', 2);
        this.audio.sfx('parry');
        this.enemy.addMeter(16);
        finalE = { ...eInput, punch: false };
      }
    }

    const nBefore = this.projectiles.length;
    this.player.update(dt, this.worldP, finalP);
    this.enemy.update(dt, this.worldE, finalE);
    this.noteNewBubbles(nBefore);
    this.updateProjectiles(dt);

    // Composure checks.
    if (this.player.composure <= 0 || this.enemy.composure <= 0 || this.phaseT > 30) {
      let loser: Fighter;
      if (this.player.composure <= 0 && this.enemy.composure <= 0) loser = this.player.composure <= this.enemy.composure ? this.player : this.enemy;
      else if (this.player.composure <= 0) loser = this.player;
      else if (this.enemy.composure <= 0) loser = this.enemy;
      else loser = this.player.composure <= this.enemy.composure ? this.player : this.enemy;
      this.snap(loser);
    }
  }

  private noteNewBubbles(nBefore: number): void {
    for (let i = nBefore; i < this.projectiles.length; i++) {
      const p = this.projectiles[i]!;
      if (p.kind === 'bubble') this.tells.push({ f: p.owner, text: p.text, t: 1.1 });
    }
  }

  private snap(loser: Fighter): void {
    this.phase = 'snap';
    this.phaseT = 0;
    this.projectiles.length = 0;
    const winner = loser === this.player ? this.enemy : this.player;
    loser.enragedUntil = this.t + 8;
    winner.addMeter(50);
    this.audio.sfx('snap');
    this.fx.shake(6, 0.5);
    this.fx.flash(0.75, '#ffffff');
    this.fx.burst(loser.x, FLOOR_Y - loser.y - 24, '#e05840', 22, 120, 100);
    this.showBanner('SNAP!', loser.def.name + ' LOSES IT - ' + winner.def.name + ' IS READY', 1.5, true);
  }

  private updateSnap(dt: number): void {
    void dt;
    this.player.update(dt, this.worldP, NO_INPUT);
    this.enemy.update(dt, this.worldE, NO_INPUT);
    if (this.phaseT > 1.5) {
      this.phase = 'brawl';
      this.phaseT = 0;
      this.timer = 60;
      this.player.resetForBrawl();
      this.enemy.resetForBrawl();
      this.player.enragedUntil = this.player.composure <= 0 ? this.t + 8 : 0;
      this.enemy.enragedUntil = this.enemy.composure <= 0 ? this.t + 8 : 0;
      this.showBanner('FIGHT!', '', 0.9, true);
      this.audio.sfx('go');
    }
  }

  private updateBrawl(dt: number, playerInput: InputFrame): void {
    this.lastDt = dt;
    this.worldP.phase = 'brawl';
    this.worldE.phase = 'brawl';
    this.timer -= dt;

    const eInput = this.debateInputFor(this.enemy, null, this.brainE);
    const pInput = this.brainP !== null ? this.debateInputFor(this.player, null, this.brainP) : playerInput;

    this.player.update(dt, this.worldP, pInput);
    this.enemy.update(dt, this.worldE, eInput);
    this.updateProjectiles(dt);
    this.melee();

    if (this.player.hp <= 0 || this.enemy.hp <= 0 || this.timer <= 0) {
      let winner: Fighter;
      if (this.player.hp <= 0 && this.enemy.hp <= 0) winner = this.enemy;
      else if (this.player.hp <= 0) winner = this.enemy;
      else if (this.enemy.hp <= 0) winner = this.player;
      else winner = this.player.hp >= this.enemy.hp ? this.player : this.enemy; // ties go to the player
      this.ko(winner, this.timer <= 0 && this.player.hp > 0 && this.enemy.hp > 0);
    }
  }

  private melee(): void {
    const hit = (att: Fighter, def: Fighter) => {
      const box = att.attackBox(FLOOR_Y);
      if (box === null || att.attackHit) return;
      if (!overlaps(box, def.hurtbox(FLOOR_Y))) return;
      att.attackHit = true;
      const kind = att.attackKind ?? 'punch';
      const base = kind === 'punch' ? 6 : 11;
      if (this.t < att.dialecticUntil) att.dialecticStacks = Math.min(4, att.dialecticStacks + 1);
      const dmg = att.outgoingDamage(base, this.worldP);
      const dir = def.x >= att.x ? 1 : -1;
      const dealt = def.takeHit(dmg, dir, { knockdown: kind === 'kick' && Math.random() < 0.35, launch: kind === 'kick' }, this.worldP);
      if (dealt > 0) {
        att.addMeter(14);
        this.audio.sfx(kind === 'punch' ? 'hitP' : 'hitK');
        this.fx.burst(def.x - dir * 6, FLOOR_Y - def.y - 28, '#f8e070', 8, 100, 200);
        this.fx.burst(def.x - dir * 6, FLOOR_Y - def.y - 28, '#ffffff', 4, 60, 200, 1);
        this.fx.stop(kind === 'punch' ? 0.05 : 0.08);
        this.fx.shake(kind === 'punch' ? 2 : 3.5, 0.18);
      }
    };
    hit(this.player, this.enemy);
    hit(this.enemy, this.player);
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (p.dead) continue;
      p.t += dt;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'question') p.vy += 50 * dt;
      if (p.life <= 0 || p.x < -24 || p.x > VIEW_W + 24) {
        p.dead = true;
        continue;
      }
      if (p.kind === 'wave' && Math.random() < 0.5) this.fx.drip(p.x, p.y - 6, '#6ab0d8', 1);
      if (p.kind === 'barrel' && Math.random() < 0.2) this.fx.drip(p.x - 6 * Math.sign(p.vx), FLOOR_Y - 2, '#8a5a2b', 1);

      const target = p.owner === this.player ? this.enemy : this.player;
      if (overlaps({ x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h }, target.hurtbox(FLOOR_Y))) {
        // Kant's imperative reflects anything reflectable.
        if (p.reflectable && this.t < target.reflectUntil) {
          p.vx = -p.vx * 1.3;
          p.owner = target;
          p.argDmg = Math.round(p.argDmg * 1.25);
          this.fx.text('REFLECTED!', target.x, FLOOR_Y - target.y - 60, '#e0b84c');
          this.audio.sfx('parry');
          this.fx.burst(p.x, p.y, '#e0b84c', 8, 80, 100);
          continue;
        }
        p.dead = true;
        if (p.fromArgument && this.phase === 'argue') {
          target.composure = Math.max(0, target.composure - p.argDmg);
          target.staggerUntil = this.t + 0.35;
          target.flashT = 0.1;
          this.audio.sfx('pop');
          this.fx.burst(p.x, p.y, '#ffffff', 10, 80, 150);
          this.fx.text('-' + p.argDmg, target.x, FLOOR_Y - target.y - 56, '#e05840');
          p.owner.addMeter(10);
        } else if (!p.fromArgument) {
          const dir = target.x >= p.owner.x ? 1 : -1;
          const dmg = p.owner.outgoingDamage(p.dmg, this.worldP);
          const dealt = target.takeHit(dmg, dir, { knockdown: p.knockdown, stun: p.stun, launch: p.kind === 'wave' }, this.worldP);
          if (dealt > 0) {
            p.owner.addMeter(12);
            this.audio.sfx(p.stun ? 'stun' : 'hitK');
            this.fx.burst(p.x, p.y, p.kind === 'wave' ? '#6ab0d8' : p.kind === 'barrel' ? '#8a5a2b' : '#f8e070', 12, 100, 200);
            this.fx.stop(0.07);
            this.fx.shake(3, 0.2);
          }
        }
      }
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i]!.dead) this.projectiles.splice(i, 1);
    }
  }

  private ko(winner: Fighter, byTime: boolean): void {
    this.phase = 'ko';
    this.phaseT = 0;
    this.projectiles.length = 0;
    this.winner = winner;
    this.audio.sfx(byTime ? 'go' : 'ko');
    this.fx.stop(0.3);
    this.fx.shake(5, 0.4);
    this.fx.flash(0.5, '#ffffff');
    this.showBanner(byTime ? 'TIME!' : 'K.O.!', winner.def.name + ' TAKES IT', 1.6, true);
  }

  private updateEnd(dt: number): void {
    const loser = this.winner === this.player ? this.enemy : this.player;
    if (this.phase === 'ko' && this.phaseT > 1.0 && this.winner !== null && this.winner.state !== 'ko') {
      this.winner.state = 'win';
      this.winner.stateT = 0;
    }
    this.player.update(dt, this.worldP, NO_INPUT);
    this.enemy.update(dt, this.worldE, NO_INPUT);
    this.updateProjectiles(dt);
    if (this.phase === 'ko' && this.phaseT > 2.2) {
      this.phase = 'result';
      this.phaseT = 0;
      const playerWon = this.winner === this.player;
      this.showBanner(playerWon ? 'YOU WIN!' : 'YOU LOSE', this.winner?.def.winQuote ?? '', 2.2);
      this.audio.sfx(playerWon ? 'win' : 'lose');
    }
    if (this.phase === 'result' && this.phaseT > 1.0 && !this.resultSent) {
      this.resultSent = true;
      this.cfg.onResult(this.winner === this.player);
    }
    void loser;
  }

  // --- drawing ---

  draw(ctx: CanvasRenderingContext2D, opts: { banner?: boolean } = {}): void {
    ctx.save();
    this.fx.applyShake(ctx);
    drawStage(ctx, VIEW_W, VIEW_H, this.cfg.isDemo ? 1 : Math.min(this.cfg.stageIdx, 3), this.t, FLOOR_Y);

    // Fighters: the one being hit-flash draws on top.
    const order = this.player.flashT > this.enemy.flashT ? [this.enemy, this.player] : [this.player, this.enemy];
    for (const f of order) f.draw(ctx, f === this.player ? this.worldP : this.worldE, this.t);

    this.drawProjectiles(ctx);
    this.fx.draw(ctx);
    ctx.restore();

    this.drawHud(ctx);
    for (const b of this.tells) this.drawTellBubble(ctx, b);
    if (this.banner !== null && opts.banner !== false) this.drawBanner(ctx);
    this.fx.drawFlash(ctx, VIEW_W, VIEW_H);
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.projectiles) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      switch (p.kind) {
        case 'bubble': {
          const label = p.text.split(' ')[0]!.slice(0, 10);
          const w = textWidth(label) + 6;
          ctx.fillStyle = '#241a12';
          ctx.fillRect(x - w / 2 - 1, y - 7, w + 2, 12);
          ctx.fillStyle = '#f4f0e6';
          ctx.fillRect(x - w / 2, y - 6, w, 10);
          ctx.fillRect(x - 2, y + 4, 3, 2);
          drawText(ctx, label, x, y - 3, { color: '#241a12', align: 'center' });
          break;
        }
        case 'question':
          drawText(ctx, '?', x, y - 5, { color: p.owner.def.colors.accent === '#8a5a2b' ? '#f8e070' : '#f8e070', scale: 2, shadow: '#241a12', align: 'center' });
          break;
        case 'barrel': {
          ctx.fillStyle = '#241a12';
          ctx.fillRect(x - 8, y - 8, 16, 16);
          ctx.fillStyle = '#8a5a2b';
          ctx.fillRect(x - 7, y - 7, 14, 14);
          ctx.fillStyle = '#5a3a1a';
          ctx.fillRect(x - 7, y - 4, 14, 2);
          ctx.fillRect(x - 7, y + 2, 14, 2);
          const roll = Math.floor(p.t * 10) % 2;
          ctx.fillRect(x - 3 + roll * 4, y - 7, 1, 14);
          break;
        }
        case 'wave': {
          ctx.fillStyle = '#3c7aa8';
          ctx.fillRect(x - 10, y - 2, 20, 8);
          ctx.fillStyle = '#6ab0d8';
          ctx.fillRect(x - 10, y - 6, 16, 6);
          ctx.fillRect(x - 6 + (Math.floor(p.t * 12) % 2) * 4, y - 9, 6, 4);
          ctx.fillStyle = '#c8e8f8';
          ctx.fillRect(x - 8, y - 6, 4, 2);
          break;
        }
      }
    }
  }

  private drawTellBubble(ctx: CanvasRenderingContext2D, b: TellBubble): void {
    const lines = wrapText(b.text, 24, 3);
    let w = 0;
    for (const l of lines) w = Math.max(w, textWidth(l));
    w += 8;
    const h = lines.length * 7 + 6;
    const fx = Math.round(b.f.x);
    const fy = Math.round(FLOOR_Y - b.f.y) - 52 - h;
    const x = Math.max(2, Math.min(VIEW_W - w - 2, fx - Math.floor(w / 2)));
    ctx.fillStyle = '#241a12';
    ctx.fillRect(x - 1, fy - 1, w + 2, h + 2);
    ctx.fillStyle = '#f4f0e6';
    ctx.fillRect(x, fy, w, h);
    // Tail toward the head.
    const tx = Math.max(x + 3, Math.min(x + w - 6, fx - 2));
    ctx.fillRect(tx, fy + h, 4, 3);
    ctx.fillStyle = '#241a12';
    ctx.fillRect(tx + 1, fy + h + 3, 2, 1);
    lines.forEach((l, i) => drawText(ctx, l, x + 4, fy + 3 + i * 7, { color: '#241a12' }));
  }

  private drawBanner(ctx: CanvasRenderingContext2D): void {
    const b = this.banner!;
    const fade = b.t > b.dur - 0.25 ? Math.max(0, (b.dur - b.t) / 0.25) : 1;
    if (fade <= 0) return;
    ctx.globalAlpha = fade;
    const y = b.big ? 96 : 110;
    const scale = b.big ? 3 : 2;
    // Backing strip.
    const w = textWidth(b.text, scale) + 24;
    ctx.fillStyle = 'rgba(20,14,10,0.72)';
    ctx.fillRect(Math.round(VIEW_W / 2 - w / 2), y - 8, w, b.sub === '' ? 5 * scale + 16 : 5 * scale + 26);
    drawText(ctx, b.text, VIEW_W / 2, y, { color: '#f8e070', scale, shadow: '#241a12', align: 'center' });
    if (b.sub !== '') drawText(ctx, b.sub, VIEW_W / 2, y + 5 * scale + 8, { color: '#f4f0e6', align: 'center' });
    ctx.globalAlpha = 1;
  }

  private drawHud(ctx: CanvasRenderingContext2D): void {
    const argue = this.phase === 'argue' || this.phase === 'intro' || this.phase === 'snap';
    const barW = 168;
    const barH = 9;

    const drawBar = (f: Fighter, x: number, rightAlign: boolean, trail: number) => {
      drawText(ctx, f.def.name, rightAlign ? x + barW : x, 6, { color: '#f4f0e6', shadow: '#241a12', align: rightAlign ? 'right' : 'left' });
      const y = 13;
      ctx.fillStyle = '#241a12';
      ctx.fillRect(x - 1, y - 1, barW + 2, barH + 2);
      ctx.fillStyle = '#5a1a1a';
      ctx.fillRect(x, y, barW, barH);
      if (argue) {
        const pct = Math.max(0, f.composure / f.composureMax);
        const w = Math.round(barW * pct);
        ctx.fillStyle = pct < 0.3 && Math.floor(this.t * 6) % 2 === 0 ? '#f8e070' : '#58a8d8';
        if (rightAlign) ctx.fillRect(x + barW - w, y, w, barH);
        else ctx.fillRect(x, y, w, barH);
      } else {
        const pct = Math.max(0, f.hp / f.hpMax);
        const trailPct = Math.max(0, Math.min(1, trail / f.hpMax));
        const w = Math.round(barW * pct);
        const tw = Math.round(barW * trailPct);
        ctx.fillStyle = '#f4f0e6';
        if (rightAlign) ctx.fillRect(x + barW - tw, y, tw, barH);
        else ctx.fillRect(x, y, tw, barH);
        ctx.fillStyle = pct > 0.5 ? '#58c858' : pct > 0.25 ? '#e8c840' : '#e05840';
        if (rightAlign) ctx.fillRect(x + barW - w, y, w, barH);
        else ctx.fillRect(x, y, w, barH);
      }
      // Meter.
      const my = y + barH + 3;
      const mw = 96;
      const mx = rightAlign ? x + barW - mw : x;
      ctx.fillStyle = '#241a12';
      ctx.fillRect(mx - 1, my - 1, mw + 2, 5);
      ctx.fillStyle = '#1a2a4a';
      ctx.fillRect(mx, my, mw, 3);
      const mfill = Math.round(mw * (f.meter / 100));
      const full = f.meterFull;
      ctx.fillStyle = full && Math.floor(this.t * 8) % 2 === 0 ? '#ffffff' : '#68d8f8';
      if (rightAlign) ctx.fillRect(mx + mw - mfill, my, mfill, 3);
      else ctx.fillRect(mx, my, mfill, 3);
      if (full) drawText(ctx, 'SP', rightAlign ? mx + mw : mx, my - 1, { color: '#68d8f8', align: rightAlign ? 'right' : 'left' });
    };

    drawBar(this.player, 8, false, this.trailP);
    drawBar(this.enemy, VIEW_W - 8 - barW, true, this.trailE);

    // Center: timer or phase word.
    if (this.phase === 'brawl' || this.phase === 'ko' || this.phase === 'result') {
      const secs = Math.max(0, Math.ceil(this.timer));
      const s = secs < 10 ? '0' + secs : '' + secs;
      drawText(ctx, s, VIEW_W / 2, 8, { color: secs <= 10 && Math.floor(this.t * 2) % 2 === 0 ? '#e05840' : '#f4f0e6', scale: 2, shadow: '#241a12', align: 'center' });
    } else {
      drawText(ctx, argue ? 'COMPOSURE' : '', VIEW_W / 2, 10, { color: '#58a8d8', shadow: '#241a12', align: 'center' });
    }

    // Debate hint.
    if (this.phase === 'argue' && this.hintT > 0 && this.brainP === null) {
      drawText(ctx, 'Z: THROW AN ARGUMENT', VIEW_W / 2, VIEW_H - 26, { color: '#f4f0e6', shadow: '#241a12', align: 'center' });
      drawText(ctx, 'PARRY WITH Z - JUMP TO DODGE', VIEW_W / 2, VIEW_H - 18, { color: '#f4f0e6', shadow: '#241a12', align: 'center' });
    }
  }
}