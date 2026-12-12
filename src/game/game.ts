// The arcade shell: title (with attract demo), character select, the three-fight
// ladder, continue countdown and the victory screen.

import { FIGHTERS, pick, type FighterDef } from './fighters';
import { Match, VIEW_W, VIEW_H } from './match';
import { GameAudio } from './audio';
import { drawText, wrapText } from './font';
import { drawStage } from './stage';
import { drawPortrait, type Pose } from './sprites';
import { NO_INPUT, type InputFrame } from './fighter';

export type GameState = 'title' | 'select' | 'vs' | 'fight' | 'gameover' | 'victory';

const STAGE_LABELS = ['PRELIMINARY', 'SEMIFINAL', 'THE FINAL'];

const CONFIRM_KEYS = ['Enter', ' '];

function idlePose(t: number): Pose {
  const b = Math.sin(t * 3);
  return { facing: 1, crouch: 0.05 + b * 0.03, lean: 2, headTilt: 0, fa: [12, 18 + b * 3], ba: [-10, 14], fl: [8, 10], bl: [-8, 8], lying: false };
}

export class Game {
  state: GameState = 'title';
  private ctx: CanvasRenderingContext2D;
  private audio = new GameAudio();
  private t = 0;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private virtual = new Set<string>();

  private selIdx = 0;
  private playerDef: FighterDef | null = null;
  private opponents: FighterDef[] = [];
  private stageIdx = 0;
  private match: Match | null = null;
  private attract: Match | null = null;
  private stateT = 0;
  private paused = false;
  private continueT = 9;
  private lastCount = 10;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
    this.attract = this.makeAttract();
  }

  // --- input plumbing (main.ts feeds these) ---

  keyDown(key: string): void {
    if (!this.keys.has(key)) this.pressed.add(key);
    this.keys.add(key);
  }

  keyUp(key: string): void {
    this.keys.delete(key);
  }

  // Virtual (touch) buttons map onto the same pseudo-keys.
  virtualDown(key: string): void {
    this.audio.ensure();
    if (!this.virtual.has(key)) this.pressed.add(key);
    this.virtual.add(key);
  }

  virtualUp(key: string): void {
    this.virtual.delete(key);
  }

  tap(): void {
    this.audio.ensure();
    this.pressed.add('Enter');
  }

  // Called from the first user gesture so music can start.
  wake(): void {
    this.audio.ensure();
    this.syncMusic();
  }

  // Deep link (?shot=select) used for the store screenshot.
  skipToSelect(): void {
    this.state = 'select';
    this.stateT = 0;
    this.selIdx = 0;
  }

  private held(key: string): boolean {
    return this.keys.has(key) || this.virtual.has(key);
  }

  private pressedKey(key: string): boolean {
    return this.pressed.has(key);
  }

  private playerInput(): InputFrame {
    return {
      left: this.held('ArrowLeft') || this.held('a'),
      right: this.held('ArrowRight') || this.held('d'),
      up: this.pressedKey('ArrowUp') || this.pressedKey('w'),
      punch: this.pressedKey('z') || this.pressedKey('j'),
      kick: this.pressedKey('x') || this.pressedKey('k'),
      special: this.pressedKey('c') || this.pressedKey('l'),
    };
  }

  private confirming(): boolean {
    return CONFIRM_KEYS.some((k) => this.pressedKey(k)) || this.pressedKey('z');
  }

  // --- flow ---

  private makeAttract(): Match {
    const a = pick(FIGHTERS);
    let b = pick(FIGHTERS);
    while (b.id === a.id) b = pick(FIGHTERS);
    return new Match(
      { playerDef: a, enemyDef: b, stageIdx: 1, stageLabel: 'EXHIBITION', isDemo: true, onResult: () => {} },
      this.audio,
    );
  }

  private startLadder(def: FighterDef): void {
    this.playerDef = def;
    const pool = FIGHTERS.filter((f) => f.id !== def.id);
    this.opponents = [];
    while (this.opponents.length < 3) {
      const f = pick(pool);
      if (!this.opponents.includes(f)) this.opponents.push(f);
    }
    this.stageIdx = 0;
    this.state = 'vs';
    this.stateT = 0;
    this.audio.sfx('confirm');
    this.syncMusic();
  }

  private startFight(): void {
    if (this.playerDef === null) return;
    this.match = new Match(
      {
        playerDef: this.playerDef,
        enemyDef: this.opponents[this.stageIdx]!,
        stageIdx: this.stageIdx,
        stageLabel: STAGE_LABELS[this.stageIdx]!,
        isDemo: false,
        onResult: (won) => this.handleResult(won),
      },
      this.audio,
    );
    this.state = 'fight';
    this.stateT = 0;
    this.paused = false;
    this.syncMusic();
  }

  private handleResult(won: boolean): void {
    if (won) {
      this.stageIdx++;
      if (this.stageIdx >= 3) {
        this.state = 'victory';
        this.stateT = 0;
        this.match = null;
      } else {
        this.state = 'vs';
        this.stateT = 0;
        this.match = null;
      }
    } else {
      this.state = 'gameover';
      this.stateT = 0;
      this.continueT = 9;
      this.lastCount = 10;
      this.match = null;
    }
    this.syncMusic();
  }

  private toTitle(): void {
    this.state = 'title';
    this.stateT = 0;
    this.match = null;
    this.playerDef = null;
    this.attract = this.makeAttract();
    this.syncMusic();
  }

  private syncMusic(): void {
    const want = this.state === 'fight' || this.state === 'vs' ? 'fight' : 'menu';
    this.audio.startMusic(want);
  }

  // --- update ---

  update(dt: number): void {
    this.t += dt;
    this.stateT += dt;

    switch (this.state) {
      case 'title':
        this.updateTitle(dt);
        break;
      case 'select':
        this.updateSelect();
        break;
      case 'vs':
        if (this.stateT > 2.4 || this.confirming()) this.startFight();
        break;
      case 'fight':
        this.updateFight(dt);
        break;
      case 'gameover':
        this.updateGameover(dt);
        break;
      case 'victory':
        if (this.stateT > 1 && this.confirming()) this.toTitle();
        break;
    }

    if (this.pressedKey('m')) {
      const muted = this.audio.toggleMute();
      if (!muted) this.audio.sfx('blip');
    }

    this.pressed.clear();
  }

  private updateTitle(dt: number): void {
    this.attract?.update(dt, NO_INPUT);
    if (this.attract !== null && this.attract.finished) this.attract = this.makeAttract();
    if (this.confirming()) {
      this.state = 'select';
      this.stateT = 0;
      this.selIdx = 0;
      this.audio.sfx('confirm');
      this.syncMusic();
    }
  }

  private updateSelect(): void {
    const cols = 5;
    let idx = this.selIdx;
    if (this.pressedKey('ArrowRight') || this.pressedKey('d')) idx = (idx + 1) % FIGHTERS.length;
    if (this.pressedKey('ArrowLeft') || this.pressedKey('a')) idx = (idx + FIGHTERS.length - 1) % FIGHTERS.length;
    if (this.pressedKey('ArrowDown') || this.pressedKey('s')) idx = (idx + cols) % FIGHTERS.length;
    if (this.pressedKey('ArrowUp') || this.pressedKey('w')) idx = (idx + FIGHTERS.length - cols) % FIGHTERS.length;
    if (idx !== this.selIdx) this.audio.sfx('blip');
    this.selIdx = idx;
    if (this.confirming()) this.startLadder(FIGHTERS[this.selIdx]!);
    if (this.pressedKey('Escape')) this.toTitle();
  }

  private updateFight(dt: number): void {
    if (this.pressedKey('Escape')) {
      this.toTitle();
      return;
    }
    if (this.pressedKey('p')) {
      this.paused = !this.paused;
      this.audio.sfx('blip');
    }
    if (this.paused) return;
    this.match?.update(dt, this.playerInput());
  }

  private updateGameover(dt: number): void {
    this.continueT -= dt;
    const n = Math.ceil(this.continueT);
    if (n < this.lastCount && n >= 0) {
      this.lastCount = n;
      if (n > 0) this.audio.sfx('count');
    }
    if (this.confirming()) {
      this.startFight();
      return;
    }
    if (this.pressedKey('Escape') || this.continueT <= 0) this.toTitle();
  }

  // --- draw ---

  draw(): void {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    switch (this.state) {
      case 'title':
        this.drawTitle(ctx);
        break;
      case 'select':
        this.drawSelect(ctx);
        break;
      case 'vs':
        this.drawVs(ctx);
        break;
      case 'fight':
        this.match?.draw(ctx);
        if (this.paused) this.drawPause(ctx);
        break;
      case 'gameover':
        this.drawGameover(ctx);
        break;
      case 'victory':
        this.drawVictory(ctx);
        break;
    }
  }

  private dim(ctx: CanvasRenderingContext2D, a: number): void {
    ctx.fillStyle = `rgba(10,8,14,${a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  private drawTitle(ctx: CanvasRenderingContext2D): void {
    this.attract?.draw(ctx, { banner: false });
    this.dim(ctx, 0.66);
    const blink = Math.floor(this.t * 2) % 2 === 0;

    drawText(ctx, 'ARGUMENTS', VIEW_W / 2, 44, { color: '#f8e070', scale: 4, shadow: '#5a1a1a', align: 'center' });
    drawText(ctx, 'TO FISTS', VIEW_W / 2, 74, { color: '#f4f0e6', scale: 4, shadow: '#241a12', align: 'center' });
    ctx.fillStyle = '#a03028';
    ctx.fillRect(VIEW_W / 2 - 80, 98, 160, 2);
    drawText(ctx, 'TEN PHILOSOPHERS. THREE FIGHTS. ZERO CHILL.', VIEW_W / 2, 108, { color: '#c8c0b0', align: 'center' });

    if (blink) drawText(ctx, 'PRESS ENTER OR TAP TO FIGHT', VIEW_W / 2, 140, { color: '#68d8f8', scale: 2, shadow: '#241a12', align: 'center' });

    drawText(ctx, 'EVERY MATCH STARTS WITH ARGUMENTS -', VIEW_W / 2, 180, { color: '#f4f0e6', align: 'center' });
    drawText(ctx, 'WHEN SOMEONE SNAPS, IT GETS PHYSICAL', VIEW_W / 2, 190, { color: '#f4f0e6', align: 'center' });
    drawText(ctx, 'ARROWS MOVE - Z ARGUE/PUNCH - X KICK - C SPECIAL', VIEW_W / 2, 212, { color: '#a89f88', align: 'center' });
    drawText(ctx, 'M MUTES', VIEW_W / 2, 222, { color: '#a89f88', align: 'center' });
    drawText(ctx, 'AN ADVENT OF AI SLOP ENTRY', VIEW_W / 2, 252, { color: '#6a6258', align: 'center' });
  }

  private drawSelect(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#120e18';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#1c1626';
    for (let i = 0; i < 24; i++) {
      const sx = (i * 97 + 13) % VIEW_W;
      const sy = (i * 61 + 29) % VIEW_H;
      ctx.fillRect(sx, sy, 1, 1);
    }

    drawText(ctx, 'CHOOSE YOUR PHILOSOPHER', VIEW_W / 2, 8, { color: '#f8e070', scale: 2, shadow: '#241a12', align: 'center' });

    const cw = 54;
    const ch = 84;
    const gap = 4;
    const x0 = 8;
    const y0 = 26;
    for (let i = 0; i < FIGHTERS.length; i++) {
      const def = FIGHTERS[i]!;
      const col = i % 5;
      const row = Math.floor(i / 5);
      const cx = x0 + col * (cw + gap);
      const cy = y0 + row * (ch + gap);
      const sel = i === this.selIdx;
      ctx.fillStyle = sel ? '#2a2438' : '#1c1620';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillStyle = '#0e0a12';
      ctx.fillRect(cx, cy + ch - 6, cw, 6);
      ctx.fillStyle = sel && Math.floor(this.t * 4) % 2 === 0 ? '#f8e070' : sel ? '#a89040' : '#4a4258';
      ctx.fillRect(cx, cy, cw, 1);
      ctx.fillRect(cx, cy + ch - 1, cw, 1);
      ctx.fillRect(cx, cy, 1, ch);
      ctx.fillRect(cx + cw - 1, cy, 1, ch);
      const scale = sel ? 1.35 : 1.15;
      drawPortrait(ctx, def, cx + cw / 2, cy + ch - 8, scale, idlePose(this.t + i));
    }

    // Detail panel.
    const def = FIGHTERS[this.selIdx]!;
    const px = 300;
    const pw = 172;
    ctx.fillStyle = '#1c1620';
    ctx.fillRect(px, 26, pw, 208);
    ctx.fillStyle = '#4a4258';
    ctx.fillRect(px, 26, pw, 1);
    ctx.fillRect(px, 233, pw, 1);
    ctx.fillRect(px, 26, 1, 208);
    ctx.fillRect(px + pw - 1, 26, 1, 208);

    drawText(ctx, def.name, px + 8, 34, { color: '#f8e070', scale: 2, shadow: '#241a12' });
    drawText(ctx, def.epithet, px + 8, 50, { color: '#f4f0e6' });
    drawText(ctx, def.era, px + 8, 60, { color: '#a89f88' });
    ctx.fillStyle = '#4a4258';
    ctx.fillRect(px + 8, 70, pw - 16, 1);
    drawText(ctx, 'SPECIAL: ' + def.special.name, px + 8, 76, { color: '#68d8f8' });
    wrapText(def.special.desc, 34, 4).forEach((l, i) => drawText(ctx, l, px + 8, 86 + i * 8, { color: '#c8c0b0' }));

    const stats: [string, number][] = [
      ['POWER', def.stats.power],
      ['SPEED', def.stats.speed],
      ['COMPOSURE', def.stats.composure],
    ];
    stats.forEach(([label, v], i) => {
      const y = 130 + i * 12;
      drawText(ctx, label, px + 8, y, { color: '#a89f88' });
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = p < v ? '#e05840' : '#3a3244';
        ctx.fillRect(px + 66 + p * 9, y, 7, 5);
      }
    });

    ctx.fillStyle = '#4a4258';
    ctx.fillRect(px + 8, 172, pw - 16, 1);
    drawText(ctx, 'FAMOUS WORDS:', px + 8, 178, { color: '#a89f88' });
    wrapText('"' + def.quotes[0]! + '"', 36, 3).forEach((l, i) => drawText(ctx, l, px + 8, 188 + i * 8, { color: '#f4f0e6' }));

    drawText(ctx, 'ARROWS SELECT - ENTER FIGHTS - ESC BACK', VIEW_W / 2, 252, { color: '#a89f88', align: 'center' });
  }

  private drawVs(ctx: CanvasRenderingContext2D): void {
    drawStage(ctx, VIEW_W, VIEW_H, Math.min(this.stageIdx, 3), this.t, 236);
    this.dim(ctx, 0.55);
    const p = this.playerDef;
    const e = this.opponents[this.stageIdx];
    if (p === null || e === undefined) return;

    drawText(ctx, 'FIGHT ' + (this.stageIdx + 1) + ' OF 3', VIEW_W / 2, 30, { color: '#f4f0e6', scale: 2, shadow: '#241a12', align: 'center' });
    drawText(ctx, STAGE_LABELS[this.stageIdx]!, VIEW_W / 2, 48, { color: '#68d8f8', align: 'center' });

    const poseP = idlePose(this.t);
    const poseE = { ...idlePose(this.t + 1.3), facing: -1 as const };
    drawPortrait(ctx, p, 110, 200, 2, poseP);
    drawPortrait(ctx, e, 370, 200, 2, poseE);
    drawText(ctx, p.name, 110, 210, { color: '#f8e070', align: 'center' });
    drawText(ctx, e.name, 370, 210, { color: '#e05840', align: 'center' });
    drawText(ctx, 'VS', VIEW_W / 2, 120, { color: '#f8e070', scale: 4, shadow: '#5a1a1a', align: 'center' });
    if (Math.floor(this.t * 3) % 2 === 0) drawText(ctx, 'GET READY TO ARGUE', VIEW_W / 2, 244, { color: '#c8c0b0', align: 'center' });
  }

  private drawPause(ctx: CanvasRenderingContext2D): void {
    this.dim(ctx, 0.6);
    drawText(ctx, 'PAUSED', VIEW_W / 2, 110, { color: '#f8e070', scale: 3, shadow: '#241a12', align: 'center' });
    drawText(ctx, 'P RESUMES - ESC QUITS', VIEW_W / 2, 145, { color: '#f4f0e6', align: 'center' });
  }

  private drawGameover(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#0a0810';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const blink = Math.floor(this.t * 3) % 2 === 0;
    drawText(ctx, 'CONTINUE?', VIEW_W / 2, 60, { color: blink ? '#e05840' : '#a03028', scale: 3, shadow: '#241a12', align: 'center' });
    const n = Math.max(0, Math.ceil(this.continueT));
    drawText(ctx, '' + n, VIEW_W / 2, 100, { color: '#f8e070', scale: 5, shadow: '#5a1a1a', align: 'center' });
    drawText(ctx, 'PRESS ENTER TO KEEP FIGHTING', VIEW_W / 2, 170, { color: '#f4f0e6', align: 'center' });
    drawText(ctx, 'OR WAIT FOR THE TITLE SCREEN', VIEW_W / 2, 182, { color: '#a89f88', align: 'center' });
  }

  private drawVictory(ctx: CanvasRenderingContext2D): void {
    drawStage(ctx, VIEW_W, VIEW_H, 3, this.t, 236);
    this.dim(ctx, 0.5);
    const def = this.playerDef;
    if (def === null) return;

    drawText(ctx, 'THE AGORA CROWNED YOU', VIEW_W / 2, 26, { color: '#f8e070', scale: 2, shadow: '#241a12', align: 'center' });
    const winPose: Pose = { ...idlePose(this.t), fa: [176, 4], lean: -4, headTilt: -8 };
    drawPortrait(ctx, def, VIEW_W / 2, 170, 2.6, winPose);
    drawText(ctx, def.name, VIEW_W / 2, 182, { color: '#f4f0e6', align: 'center' });
    wrapText('"' + def.winQuote + '"', 40, 2).forEach((l, i) => drawText(ctx, l, VIEW_W / 2, 200 + i * 9, { color: '#68d8f8', align: 'center' }));
    drawText(ctx, 'ALL THREE OPPONENTS DEFEATED WITH LOGIC AND FISTS', VIEW_W / 2, 228, { color: '#c8c0b0', align: 'center' });
    if (Math.floor(this.t * 2) % 2 === 0) drawText(ctx, 'PRESS ENTER', VIEW_W / 2, 248, { color: '#f8e070', align: 'center' });
  }
}