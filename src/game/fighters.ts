// The roster: ten philosophers, each with a special power born from their ideas.

export type HairStyle = 'bald' | 'short' | 'long' | 'wild' | 'curly' | 'slick' | 'hood';
export type BeardStyle = 'none' | 'mustache' | 'goatee' | 'full' | 'majestic';
export type Accessory = 'none' | 'candle' | 'hammer' | 'watch' | 'book' | 'pipe' | 'barrel' | 'cane';

export type SpecialKind =
  | 'elenchus' // Socrates: stunning questions
  | 'barrel' // Diogenes: rolling barrel
  | 'paradox' // Zeno: slows the enemy
  | 'cogito' // Descartes: phases out, teleports behind
  | 'will' // Nietzsche: double damage
  | 'imperative' // Kant: reflects projectiles
  | 'dialectic' // Marx: damage rises with every hit
  | 'silence' // Wittgenstein: enemy cannot use specials
  | 'river' // Heraclitus: sweeping wave
  | 'denial'; // Schopenhauer: drains the enemy meter

export interface FighterDef {
  id: string;
  name: string;
  epithet: string;
  era: string;
  colors: {
    skin: string;
    skinDark: string;
    tunic: string;
    tunicDark: string;
    hair: string;
    beard: string;
    accent: string;
    outline: string;
  };
  look: { hair: HairStyle; beard: BeardStyle; accessory: Accessory };
  // 1..5, shown on the select screen and folded into the stats below.
  stats: { power: number; speed: number; composure: number };
  special: { name: string; desc: string; kind: SpecialKind };
  quotes: string[]; // arguments thrown during the debate phase, capitals, <= 40 chars
  winQuote: string;
}

export const FIGHTERS: FighterDef[] = [
  {
    id: 'socrates',
    name: 'SOCRATES',
    epithet: 'THE GADFLY OF ATHENS',
    era: 'ATHENS, C. 470-399 BC',
    colors: { skin: '#c98d5e', skinDark: '#9c6a44', tunic: '#d8cfb8', tunicDark: '#a89f88', hair: '#b9b3a6', beard: '#c9c3b6', accent: '#8a5a2b', outline: '#241a12' },
    look: { hair: 'bald', beard: 'full', accessory: 'none' },
    stats: { power: 2, speed: 3, composure: 5 },
    special: { name: 'ELENCHUS', desc: 'THREE SEARCHING QUESTIONS THAT STUN THE FOOLISH.', kind: 'elenchus' },
    quotes: [
      'I KNOW THAT I KNOW NOTHING!',
      'IS VIRTUE TEACHABLE? ANSWER ME!',
      'BY DOG, THAT IS A GOOD QUESTION!',
      'THE UNEXAMINED PUNCH IS NOT WORTH THROWING',
      'I AM WISER BECAUSE I DOUBT YOU',
      'KNOWEST THYSELF, THEN KNOWEST THOU LOSEST',
    ],
    winQuote: 'THE UNEXAMINED VICTORY IS NOT WORTH HAVING',
  },
  {
    id: 'diogenes',
    name: 'DIOGENES',
    epithet: 'THE CYNIC',
    era: 'SINOPE, C. 412-323 BC',
    colors: { skin: '#b97f52', skinDark: '#8d5e3c', tunic: '#7a6a4f', tunicDark: '#57492f', hair: '#6e5a3a', beard: '#7d6845', accent: '#a5713a', outline: '#20160e' },
    look: { hair: 'long', beard: 'full', accessory: 'barrel' },
    stats: { power: 4, speed: 4, composure: 2 },
    special: { name: 'BARREL ROLL', desc: 'HIS BARREL ROLLS INTO THE FOE AND KNOCKS THEM FLAT.', kind: 'barrel' },
    quotes: [
      'CITIZEN OF THE WORLD, HEIR OF YOUR JAW',
      'EVEN IN A BARREL I HIT HARDER THAN YOU',
      "PLATO'S FORM OF A PUNCH IS A LIE",
      'SEEK AN HONEST MAN. OR A BLOCKING ARM',
      'ALEXANDER, STEP OUT OF MY SUNSHINE',
      'THE DOG BITES MORE THAN YOUR PHILOSOPHY',
    ],
    winQuote: 'THE BARREL ROLLS FOR NO ONE',
  },
  {
    id: 'zeno',
    name: 'ZENO',
    epithet: 'THE PARADOXER',
    era: 'ELEA, C. 490-430 BC',
    colors: { skin: '#c98d5e', skinDark: '#9c6a44', tunic: '#7d9c8a', tunicDark: '#587466', hair: '#4a3a2c', beard: '#5a4632', accent: '#c9b458', outline: '#241a12' },
    look: { hair: 'curly', beard: 'full', accessory: 'none' },
    stats: { power: 2, speed: 5, composure: 4 },
    special: { name: 'PARADOX', desc: 'TIME ITSELF CRAWLS FOR THE ENEMY. THE ARROW NEVER ARRIVES.', kind: 'paradox' },
    quotes: [
      "YOU CAN NEVER CATCH ME. I'M HALF THERE",
      'THE ARROW NEVER REACHES YOU',
      'THIS SENTENCE IS FALSE - LIKE YOUR GUARD',
      'HALF A PUNCH CANNOT HURT ANYONE',
      'AND STILL, THERE IS NO MOTION HERE',
      'THE TORTOISE OUTCLASSES YOU, EASILY',
    ],
    winQuote: 'SWIFTNESS ITSELF IS AN ILLUSION',
  },
  {
    id: 'descartes',
    name: 'DESCARTES',
    epithet: 'THE DOUBTER',
    era: 'LA HAYE, 1596-1650',
    colors: { skin: '#e0b08c', skinDark: '#b3835f', tunic: '#5a6a9c', tunicDark: '#3f4c74', hair: '#8a6a3f', beard: '#8a6a3f', accent: '#d8cfb8', outline: '#1c1620' },
    look: { hair: 'long', beard: 'mustache', accessory: 'candle' },
    stats: { power: 3, speed: 3, composure: 3 },
    special: { name: 'COGITO', desc: 'I THINK, THEREFORE I AM UNREACHABLE: PHASES THROUGH ALL.', kind: 'cogito' },
    quotes: [
      'I THINK, THEREFORE I HIT',
      'DREAMS OR WAKING - EITHER WAY, YOU LOSE',
      'CLEAR AND DISTINCT: YOU ARE WRONG',
      'AN EVIL DEMON MADE ME DO IT',
      'DOUBT EVERYTHING - EXCEPT THIS KICK',
      'I AM A THINKING REED - AND A FIGHTER',
    ],
    winQuote: 'COGITO ERGO SUM. STILL STANDING',
  },
  {
    id: 'nietzsche',
    name: 'NIETZSCHE',
    epithet: 'THE UBERMENSCH',
    era: 'ROCKEN, 1844-1900',
    colors: { skin: '#d8a878', skinDark: '#a87c52', tunic: '#7c3030', tunicDark: '#571f1f', hair: '#5a4632', beard: '#4a3826', accent: '#e0b84c', outline: '#20120c' },
    look: { hair: 'wild', beard: 'mustache', accessory: 'hammer' },
    stats: { power: 5, speed: 3, composure: 2 },
    special: { name: 'WILL TO POWER', desc: 'DOUBLES DAMAGE FOR A WHILE. BEHOLD, THE UBERMENSCH!', kind: 'will' },
    quotes: [
      'GOD IS DEAD! WE KILLED HIM WITH LOGIC',
      'WHAT DOES NOT KILL ME MAKES ME STRONGER',
      'BEHOLD, THE UBERMENSCH PUNCHES',
      'THAT MORALITY OF SLAVES! YOU FLINCH',
      'THE OLD TABLETS ARE BROKEN. SO IS YOUR GUARD',
      'TO LIVE IS TO WILL. TO WILL IS TO WIN',
    ],
    winQuote: 'WHO HAS A WHY CAN BEAR ANY FIST',
  },
  {
    id: 'kant',
    name: 'KANT',
    epithet: 'THE DUTY-BOUND',
    era: 'KONIGSBERG, 1724-1804',
    colors: { skin: '#e0b490', skinDark: '#b3865f', tunic: '#3c4a6a', tunicDark: '#2a3450', hair: '#9a948a', beard: '#9a948a', accent: '#d8cfb8', outline: '#181420' },
    look: { hair: 'slick', beard: 'none', accessory: 'watch' },
    stats: { power: 3, speed: 2, composure: 5 },
    special: { name: 'IMPERATIVE', desc: 'A GOLDEN BARRIER REFLECTS EVERYTHING THROWN AT HIM.', kind: 'imperative' },
    quotes: [
      'PUNCH AS IF IT WERE UNIVERSAL LAW',
      'DUTY DEMANDS: BLOCK THIS',
      'YOU ARE MERELY A MEANS TO MY VICTORY',
      'THE STARRY HEAVEN ABOVE, THE LAW WITHIN',
      'TIME IS FORMALLY CORRECT. YOU ARE LATE',
      'I OWE IT TO MYSELF: THIS KICK',
    ],
    winQuote: 'DUTY FULFILLED. PUNCTUALLY',
  },
  {
    id: 'marx',
    name: 'MARX',
    epithet: 'THE TRIBUNE',
    era: 'TRIER, 1818-1883',
    colors: { skin: '#d8a878', skinDark: '#a87c52', tunic: '#4a3a30', tunicDark: '#332720', hair: '#5a4028', beard: '#5a4028', accent: '#a03028', outline: '#1c120c' },
    look: { hair: 'short', beard: 'majestic', accessory: 'book' },
    stats: { power: 4, speed: 3, composure: 3 },
    special: { name: 'DIALECTIC', desc: 'EVERY BLOW BUILDS ON THE LAST. DAMAGE RISES WITH EACH HIT.', kind: 'dialectic' },
    quotes: [
      'WORKERS OF THE AGORA, UNITE!',
      'HISTORY IS CLASS STRUGGLE. THIS IS ONE',
      'SEIZE THE MEANS OF PRODUCTION: YOUR FACE',
      'FROM EACH ACCORDING TO CAPACITY!',
      'RELIGION IS THE SIGH OF YOUR JAW',
      'PHILOSOPHERS INTERPRETED. I PUNCH',
    ],
    winQuote: 'A SPECTRE IS HAUNTING THE AGORA - MINE',
  },
  {
    id: 'wittgenstein',
    name: 'WITTGENSTEIN',
    epithet: 'THE QUIET ONE',
    era: 'VIENNA, 1889-1951',
    colors: { skin: '#e0b490', skinDark: '#b3865f', tunic: '#5c6a58', tunicDark: '#414c3e', hair: '#4a3a2c', beard: 'none', accent: '#8a5a2b', outline: '#1a1a14' },
    look: { hair: 'slick', beard: 'none', accessory: 'pipe' },
    stats: { power: 2, speed: 4, composure: 4 },
    special: { name: 'SILENCE', desc: 'WHEREOF ONE CANNOT SPEAK: THE FOE CANNOT USE SPECIALS.', kind: 'silence' },
    quotes: [
      'WHEREOF ONE CANNOT SPEAK, DUCK',
      "MY LANGUAGE'S LIMITS ARE YOUR JAW",
      "A PUNCH'S MEANING IS ITS USE IN COMBAT",
      'YES, DEAR COLLEAGUE - THAT IS BEING HIT',
      'WHAT CAN BE SHOWN, CAN BE SHOWN. DUCK',
      'THROW NOT WHAT CANNOT BE THROWN',
    ],
    winQuote: 'WHAT CAN BE WON, CAN BE WON. I DID',
  },
  {
    id: 'heraclitus',
    name: 'HERACLITUS',
    epithet: 'THE OBSCURE',
    era: 'EPHESUS, C. 535-475 BC',
    colors: { skin: '#c98d5e', skinDark: '#9c6a44', tunic: '#3c6a8a', tunicDark: '#2a4c66', hair: '#3c3228', beard: '#4a3c2e', accent: '#6ab0d8', outline: '#141a20' },
    look: { hair: 'hood', beard: 'full', accessory: 'none' },
    stats: { power: 3, speed: 4, composure: 3 },
    special: { name: 'RIVER', desc: 'SENDS A FLOODING WAVE THAT SWEEPS THE FOE AWAY.', kind: 'river' },
    quotes: [
      'YOU CANNOT PUNCH THE SAME FIST TWICE',
      'EVERYTHING FLOWS - INCLUDING YOUR DEFEAT',
      'NATURE LOVES TO HIDE - MY KICK DOES TOO',
      'THE UNSEEN LOGOS FAVORS MY JAB',
      'NO MAN DUCKS THE SAME RIVER TWICE',
      'ALL IS FLOW. YOUR GUARD IS FLOWING',
    ],
    winQuote: 'I WASHED THE AGORA CLEAN. TWICE',
  },
  {
    id: 'schopenhauer',
    name: 'SCHOPENHAUER',
    epithet: 'THE PESSIMIST',
    era: 'DANZIG, 1788-1860',
    colors: { skin: '#e0b490', skinDark: '#b3865f', tunic: '#2c2c34', tunicDark: '#1c1c24', hair: '#6a5a48', beard: 'goatee', accent: '#c9b458', outline: '#14141c' },
    look: { hair: 'slick', beard: 'goatee', accessory: 'cane' },
    stats: { power: 4, speed: 2, composure: 4 },
    special: { name: 'DENIAL', desc: 'DENIES THE FOE WILL TO LIVE: DRAINS THEIR SPECIAL METER.', kind: 'denial' },
    quotes: [
      'LIFE SWINGS LIKE A PENDULUM. DUCK',
      'DENIAL OF THE WILL - INCLUDING YOURS',
      'BEST: NOT TO BE BORN. NEXT: TO WIN',
      'SUFFERING IS THE DEFAULT. THIS IS DATA',
      'MY POODLES BITE HARDER THAN YOU',
      'THIS MATCH IS MEANINGLESS. EXCEPT MY WIN',
    ],
    winQuote: 'SUFFERING AVERTED. FOR NOW',
  },
];

export function fighterById(id: string): FighterDef {
  const f = FIGHTERS.find((x) => x.id === id);
  if (!f) throw new Error('unknown fighter ' + id);
  return f;
}

export function pick<T>(a: readonly T[]): T {
  return a[Math.floor(Math.random() * a.length)]!;
}

// Gameplay numbers derived from the 1..5 display stats.
export function walkSpeed(def: FighterDef): number {
  return 52 + def.stats.speed * 9;
}
export function powerMul(def: FighterDef): number {
  return 0.82 + def.stats.power * 0.075;
}
export function composureMax(def: FighterDef): number {
  return 76 + def.stats.composure * 9;
}