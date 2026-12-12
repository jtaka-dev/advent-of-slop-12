# Arguments to Fists

A pixel arcade fighter for [Advent of AI Slop](https://advent-of-slop.quesma.com) day 12, *Philosophers fighting*.
Ten philosophers from across history argue first and punch later: every match opens as a debate of flying
quote bubbles, and the moment someone's composure runs out they snap and it becomes a fistfight.

Single player: pick a philosopher, win three fights against a ladder of the others (preliminary, semifinal,
the final), with an arcade continue countdown if you lose.

## How it plays

- **Argument phase** — throw arguments (`Z`) as speech bubbles at the other philosopher. Parry an incoming
  argument with `Z` at the last moment to bat it back, or jump over it. When either COMPOSURE bar empties,
  that philosopher snaps: they enter the brawl enraged, while the winner of the debate starts with extra
  special meter.
- **Brawl** — punch, kick, jump, and spend a full SPECIAL meter on a power drawn from the fighter's own
  philosophy. KO them, or win on time.

Controls: arrows/WASD move, `Z`/`J` punch & argue, `X`/`K` kick, `C`/`L` special, `P` pause, `M` mute.
Touch buttons appear on touch devices.

The roster, and what their theory does in a fight:

| Philosopher | Special | Effect |
| --- | --- | --- |
| Socrates | Elenchus | three questions that stun |
| Diogenes | Barrel Roll | a rolling barrel that knocks down |
| Zeno | Paradox | the enemy moves in slow motion |
| Descartes | Cogito | untouchable, and teleports behind you |
| Nietzsche | Will to Power | double damage |
| Kant | Imperative | reflects anything thrown at him |
| Marx | Dialectic | damage rises with every hit |
| Wittgenstein | Silence | the enemy cannot use specials |
| Heraclitus | River | a flooding wave that sweeps them away |
| Schopenhauer | Denial | drains the enemy's special meter |

## Sources

None. There are no external images, sounds, fonts or data: the pixel art is drawn procedurally on a canvas
from a small puppet renderer and a hand-made 3x5 font, and all sound effects and the two music loops are
synthesised with WebAudio at runtime. `public/preview.png` is a screenshot of the finished page.

## How it was made

- Model: `lm-studio/qwen4-35b-a3b:high` (Qwen3 35B-A3B at high effort).
- Agent: omp coding assistant.
- Tokens: not recorded by the harness, so no honest number is given here.

The whole game is vanilla TypeScript on Vite with no dependencies: `src/game/` holds the font, puppet
sprites, roster data, audio synth, effects, fighter state machine, CPU brain, match rules (argument phase,
snap, brawl), the stage backdrop and the arcade shell (title with attract demo, character select, ladder,
continue, victory). Match logic was verified with a headless simulation of full matches and every screen was
smoke-rendered against a stub canvas; the page was then play-tested in a real browser.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```

Publishing to GitHub Pages works as described in [AGENTS.md](AGENTS.md).