// Combat: hitboxes, ranges, damage, hit-stop, blocking and projectiles.
// Pure logic — no canvas, no DOM — so it can be tested from Node.
import { FIELD, MOVES, PROJECTILE } from './config.js';
import { moveIsActive, takeHit } from './fighter.js';

/**
 * The attacker's reach this frame: from the front edge of the body to the
 * move's range, at chest height. A jab reaches 84 px, a kick 122, a heavy
 * 158 — each move's range is a real, learnable distance.
 */
export function attackBox(f) {
  const m = MOVES[f.move];
  const front = f.x + f.facing * (f.def.width / 2);
  const reach = front + f.facing * m.range;
  return {
    x: Math.min(front, reach),
    y: f.y - f.def.height + 18,
    width: Math.abs(reach - front),
    height: 70,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** The fighter's body box, used for being hit and for projectiles. */
export function bodyBox(f) {
  return {
    x: f.x - f.def.width / 2,
    y: f.y - f.def.height,
    width: f.def.width,
    height: f.def.height,
  };
}

export function createProjectile(owner, x, y, dir, kind) {
  return {
    owner,
    x,
    y,
    vx: dir * PROJECTILE.speed,
    life: PROJECTILE.lifetime,
    kind,
    width: PROJECTILE.width,
    height: PROJECTILE.height,
  };
}

/**
 * Resolve one frame of combat between `a` and `b`. Returns events the match
 * layer turns into sparks, shake, sound and hit-stop:
 *   { type: 'hit'|'blocked'|'ko', by, target, move }
 * plus projectile spawns handled by the caller through `spawned`.
 */
export function resolveCombat(a, b, projectiles) {
  const events = [];
  for (const attacker of [a, b]) {
    const target = attacker === a ? b : a;
    if (attacker.move && moveIsActive(attacker) && !attacker.moveHasHit) {
      const box = attackBox(attacker);
      if (boxesOverlap(box, bodyBox(target))) {
        attacker.moveHasHit = true;
        const result = takeHit(target, MOVES[attacker.move], attacker.x);
        events.push({ type: result, by: attacker, target, move: attacker.move });
      }
    }
  }
  return events;
}

/** Move projectiles, hit the fighter they did not come from, expire them. */
export function stepProjectiles(projectiles, a, b, dt) {
  const events = [];
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    const target = p.owner === a ? b : a;
    const box = { x: p.x - p.width / 2, y: p.y - p.height / 2, width: p.width, height: p.height };
    if (boxesOverlap(box, bodyBox(target))) {
      const result = takeHit(target, { damage: PROJECTILE.damage, knockback: 160, chip: 2 }, p.x - Math.sign(p.vx) * 10);
      events.push({ type: result, by: p.owner, target, move: 'special' });
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -60 || p.x > FIELD.width + 60) projectiles.splice(i, 1);
  }
  return events;
}

/** Keep the two fighters from walking through each other. */
export function separate(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }
}
