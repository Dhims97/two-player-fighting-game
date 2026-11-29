// Ember Clash — every tuning number, colour and move in one place.
// The arena is a fixed 1280x720 logical field; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A round lasts this long; the higher health wins when it runs out. */
export const ROUND_TIME = 60;
/** Rounds to win the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 150,
  walkSpeed: 320,
  jumpSpeed: 760,
  gravity: 2100,
  maxHealth: 100,
  pushback: 6,
};

/**
 * One move: how far it reaches, how hard it hits, and how long each phase
 * lasts (frames at 60fps). Jab is fast and short; kick reaches further;
 * heavy reaches furthest and hurts most but leaves you open the longest;
 * special throws a projectile and has a cooldown instead of a long recovery.
 */
export const MOVES = {
  jab:     { name: 'Ember Jab',    range: 84,  damage: 5,  startup: 4,  active: 3,  recovery: 8,  hitstop: 3, knockback: 90,  chip: 1 },
  kick:    { name: 'Tail Sweep',   range: 122, damage: 9,  startup: 8,  active: 4,  recovery: 14, hitstop: 4, knockback: 170, chip: 2 },
  heavy:   { name: 'Stone Breaker',range: 158, damage: 14, startup: 14, active: 4,  recovery: 24, hitstop: 6, knockback: 300, chip: 3 },
  special: { name: 'Ember Bolt',   range: 0,   damage: 10, startup: 10, active: 2,  recovery: 18, hitstop: 4, knockback: 140, chip: 2, cooldown: 180 },
};

/** The projectile a special throws: speed, size and lifetime. */
export const PROJECTILE = { speed: 620, width: 34, height: 22, damage: 10, lifetime: 1.6 };

/** Hit sparks and screen shake, in frames / pixels. */
export const FEEL = {
  sparkLife: 14,
  shakeOnHit: 4,
  shakeOnHeavy: 8,
  flashFrames: 4,
};

/** The two original fighters. Nothing here borrows a commercial character. */
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Fox',
    body: '#e8641c',
    belly: '#ffb347',
    dark: '#7a2d08',
    accent: '#ffd23e',
    height: 148,
    width: 60,
    kind: 'fox',
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Golem',
    body: '#5d6b7a',
    belly: '#8fa3b5',
    dark: '#2e3844',
    accent: '#7ee0c2',
    height: 168,
    width: 84,
    kind: 'golem',
  },
];

export const STAGE = {
  skyTop: '#2b1a4d',
  skyMid: '#7a2d5e',
  skyLow: '#e8641c',
  sun: '#ffd23e',
  mountainFar: '#4a2b5e',
  mountainNear: '#33204a',
  floorTop: '#6b4a2f',
  floor: '#3d2a1c',
  floorLine: '#8a5a35',
};
