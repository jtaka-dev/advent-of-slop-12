// Page entry: canvas, scaling, keyboard and touch input, the game loop.

import { Game } from './game/game';
import { VIEW_W, VIEW_H } from './game/match';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

const canvas = document.createElement('canvas');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
canvas.id = 'game';
app.append(canvas);
const ctx = canvas.getContext('2d');
if (ctx === null) throw new Error('Canvas 2D unavailable');
ctx.imageSmoothingEnabled = false;

const game = new Game(ctx);

// --- keyboard ---

const SWALLOW: Record<string, true> = { ' ': true, ArrowUp: true, ArrowDown: true, ArrowLeft: true, ArrowRight: true };

window.addEventListener('keydown', (e) => {
  if (SWALLOW[e.key]) e.preventDefault();
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  game.wake();
  game.keyDown(key);
});
window.addEventListener('keyup', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  game.keyUp(key);
});
window.addEventListener('blur', () => {
  // Releasing everything avoids a stuck key after alt-tab.
  for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w', 'z', 'x', 'c', 'j', 'k', 'l']) game.keyUp(k);
});

// Canvas taps: confirm on menus, wake the audio.
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.wake();
  game.tap();
});

// --- touch controls ---

const coarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (coarse) {
  document.body.classList.add('touch');
  const mk = (label: string, key: string, cls: string): void => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = cls;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      game.virtualDown(key);
    });
    const up = (e: Event) => {
      e.preventDefault();
      game.virtualUp(key);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    app.append(b);
  };
  mk('◀', 'ArrowLeft', 'tl');
  mk('▶', 'ArrowRight', 'tr');
  mk('▲', 'ArrowUp', 'tu');
  mk('P', 'z', 'tp');
  mk('K', 'x', 'tk');
  mk('SP', 'c', 'ts');
}

// --- deep links for screenshots and demos ---

const params = new URLSearchParams(window.location.search);
if (params.get('shot') === 'select') game.skipToSelect();

// --- loop ---

let last = performance.now();
const frame = (now: number) => {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.draw();
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);