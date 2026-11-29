// The screenshot scenes behind ?shot=start|clash|special|ko. Each one sets
// the real match state directly — the same fighters, rules and renderer a
// live game uses — so the frame is what a real fight looks like, and the
// same seed always gives the same frame.
import { MOVES, FEEL } from './config.js';
import { STATE_KO, STATE_WIN, STATE_ATTACK, STATE_BLOCK, STATE_IDLE } from './fighter.js';
import { SCREEN_TITLE, SCREEN_FIGHT, SCREEN_ROUND_END } from './render.js';

/** A frozen burst of sparks at (x, y), like a blow that just landed. */
function frozenSparks(match, x, y, color, big) {
  for (let i = 0; i < (big ? 10 : 6); i += 1) {
    match.sparks.push({
      x: x + (match.rand() - 0.5) * 24,
      y: y + (match.rand() - 0.5) * 24,
      age: 3,
      life: FEEL.sparkLife,
      size: big ? 34 : 22,
      color,
      seed: match.rand() * Math.PI * 2,
    });
  }
}

/** Both fighters in their opening stance, a few steps apart. */
function stageStart(match) {
  match.a.x = 440;
  match.b.x = 840;
  match.a.state = STATE_IDLE;
  match.b.state = STATE_IDLE;
  match.phase = 'intro';
  match.phaseTimer = 90;
  return { screen: SCREEN_TITLE, message: null };
}

/**
 * Mid-fight clash: Kira's jab meets Bram's kick at close range, sparks
 * flying where the blows cross. The jab is on its active frame, the kick
 * one frame behind it — the exact moment a trade happens.
 */
function stageClash(match) {
  match.a.x = 560;
  match.b.x = 700;
  match.a.facing = 1;
  match.b.facing = -1;
  match.a.health = 82;
  match.b.health = 74;
  match.a.state = STATE_ATTACK;
  match.a.move = 'jab';
  match.a.moveFrame = MOVES.jab.startup;
  match.b.state = STATE_ATTACK;
  match.b.move = 'kick';
  match.b.moveFrame = MOVES.kick.startup;
  match.timer = 54;
  match.round = 1;
  match.phase = 'fight';
  match.shake = 0;
  frozenSparks(match, 640, 480, '#ffd23e', false);
  frozenSparks(match, 640, 480, '#ff9a2e', true);
  return { screen: SCREEN_FIGHT, message: null };
}

/**
 * The special in flight: Kira's Ember Bolt crosses the arena while Bram
 * holds his block, the bolt's glow lighting the space between them.
 */
function stageSpecial(match) {
  match.a.x = 380;
  match.b.x = 900;
  match.a.facing = 1;
  match.b.facing = -1;
  match.a.health = 68;
  match.b.health = 91;
  match.a.state = STATE_ATTACK;
  match.a.move = 'special';
  match.a.moveFrame = MOVES.special.startup + MOVES.special.active + 2;
  match.a.specialCooldown = 120;
  match.b.state = STATE_BLOCK;
  match.timer = 47;
  match.round = 2;
  match.a.wins = 1;
  match.phase = 'fight';
  match.projectiles.push({
    owner: match.a,
    x: 640,
    y: 600 - 148 * 0.55,
    vx: 620,
    life: 1.2,
    kind: 'fox',
    width: 34,
    height: 22,
  });
  frozenSparks(match, 640, 520, '#ff9a2e', false);
  return { screen: SCREEN_FIGHT, message: null };
}

/**
 * The round is over: Bram is down, Kira stands over him, and the K.O.
 * banner names the winner. Kira already holds round 1.
 */
function stageKo(match) {
  match.a.x = 620;
  match.b.x = 780;
  match.a.facing = 1;
  match.b.facing = -1;
  match.a.health = 41;
  match.b.health = 0;
  match.a.state = STATE_WIN;
  match.a.wins = 1;
  match.b.state = STATE_KO;
  match.b.y = 600;
  match.timer = 23;
  match.round = 1;
  match.phase = 'roundEnd';
  match.phaseTimer = 150;
  frozenSparks(match, 780, 500, '#ffd23e', true);
  return {
    screen: SCREEN_ROUND_END,
    message: { title: 'K.O.!', sub: 'KIRA takes round 1 — 1 to 0' },
  };
}

/**
 * Set `match` to the named scene (start, clash, special or ko; any other
 * name is start) and return the screen to draw over it and the banner.
 */
export function stageShot(name, match) {
  match.projectiles = [];
  match.sparks = [];
  match.shake = 0;
  match.hitstop = 0;
  if (name === 'clash') return stageClash(match);
  if (name === 'special') return stageSpecial(match);
  if (name === 'ko') return stageKo(match);
  return stageStart(match);
}
