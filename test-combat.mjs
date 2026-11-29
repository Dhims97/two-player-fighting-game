// Node play-test for the pure combat logic (fighter.js + combat.js).
// No browser needed: drives the state machine through scripted inputs.
import { FIGHTERS, MOVES, STEP } from './game/src/config.js';
import { createFighter, stepFighter, takeHit, startMove, moveIsActive } from './game/src/fighter.js';
import { resolveCombat, stepProjectiles, createProjectile, separate } from './game/src/combat.js';

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log('PASS', name); }
  else { fail += 1; console.log('FAIL', name); }
}
const idle = { left: false, right: false, jump: false, block: false };

const a = createFighter(FIGHTERS[0], 440, 1);
const b = createFighter(FIGHTERS[1], 840, -1);

// 1. Walk toward each other.
for (let i = 0; i < 30; i += 1) {
  stepFighter(a, { ...idle, right: true }, null, STEP);
  stepFighter(b, { ...idle, left: true }, null, STEP);
  separate(a, b);
}
check('walk moves fighters closer', a.x > 440 && b.x < 840);
check('fighters do not overlap', Math.abs(b.x - a.x) >= (a.def.width + b.def.width) / 2 - 6);

// 2. Jump.
const y0 = a.y;
stepFighter(a, { ...idle, jump: true }, null, STEP);
check('jump leaves the ground', !a.onGround && a.y < y0);
for (let i = 0; i < 120; i += 1) stepFighter(a, idle, null, STEP);
check('jump lands back on the ground', a.onGround && a.y === 600);

// 3. Jab at close range hits and reduces health.
a.x = 560; b.x = 640; a.facing = 1; b.facing = -1;
const hpBefore = b.health;
startMove(a, 'jab');
let hitLanded = false;
for (let i = 0; i < 20; i += 1) {
  stepFighter(a, idle, null, STEP);
  stepFighter(b, idle, null, STEP);
  const events = resolveCombat(a, b, []);
  if (events.some((e) => e.type === 'hit')) hitLanded = true;
}
check('jab lands at close range', hitLanded);
check('health drops by jab damage', b.health === hpBefore - MOVES.jab.damage);

// 4. Jab whiffs at long range (range 84 < 300 gap).
const c = createFighter(FIGHTERS[0], 300, 1);
const d = createFighter(FIGHTERS[1], 700, -1);
startMove(c, 'jab');
let whiff = true;
for (let i = 0; i < 20; i += 1) {
  stepFighter(c, idle, null, STEP);
  stepFighter(d, idle, null, STEP);
  if (resolveCombat(c, d, []).length > 0) whiff = false;
}
check('jab whiffs beyond its range', whiff);
check('heavy reaches further than jab', MOVES.heavy.range > MOVES.kick.range && MOVES.kick.range > MOVES.jab.range);

// 5. Block chips instead of full damage.
const e = createFighter(FIGHTERS[0], 560, 1);
const f = createFighter(FIGHTERS[1], 640, -1);
f.state = 'block';
const hpF = f.health;
startMove(e, 'kick');
let blocked = false;
for (let i = 0; i < 20; i += 1) {
  stepFighter(e, idle, null, STEP);
  const events = resolveCombat(e, f, []);
  if (events.some((ev) => ev.type === 'blocked')) blocked = true;
}
check('block blocks the kick', blocked);
check('blocked hit only chips', f.health === hpF - MOVES.kick.chip);

// 6. Heavy KOs at low health.
const g = createFighter(FIGHTERS[0], 560, 1);
const h = createFighter(FIGHTERS[1], 640, -1);
h.health = 10;
startMove(g, 'heavy');
let ko = false;
for (let i = 0; i < 30; i += 1) {
  stepFighter(g, idle, null, STEP);
  stepFighter(h, idle, null, STEP);
  if (resolveCombat(g, h, []).some((ev) => ev.type === 'ko')) ko = true;
}
check('heavy KOs a low-health fighter', ko && h.state === 'ko' && h.health === 0);

// 7. Special throws a projectile that hits.
const p1 = createFighter(FIGHTERS[0], 380, 1);
const p2 = createFighter(FIGHTERS[1], 900, -1);
const hp2 = p2.health;
startMove(p1, 'special');
const projs = [];
for (let i = 0; i < 15; i += 1) {
  stepFighter(p1, idle, null, STEP);
  if (p1.move === 'special' && p1.moveFrame === MOVES.special.startup && projs.length === 0) {
    projs.push(createProjectile(p1, p1.x + 50, 520, 1, 'fox'));
  }
}
let projHit = false;
for (let i = 0; i < 120 && projs.length > 0; i += 1) {
  if (stepProjectiles(projs, p1, p2, STEP).length > 0) projHit = true;
}
check('special projectile hits the opponent', projHit && p2.health < hp2);
check('special has a cooldown after use', p1.specialCooldown > 0);

// 8. Move frame data: heavy is slower than jab (startup+recovery).
check('heavy slower than jab (startup+recovery)',
  MOVES.heavy.startup + MOVES.heavy.recovery > MOVES.jab.startup + MOVES.jab.recovery);
check('moveIsActive true during active frames', (() => {
  const t = createFighter(FIGHTERS[0], 500, 1);
  startMove(t, 'jab');
  for (let i = 0; i < MOVES.jab.startup; i += 1) stepFighter(t, idle, null, STEP);
  return moveIsActive(t);
})());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
