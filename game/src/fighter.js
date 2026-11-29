// One fighter's state machine: idle, walk, jump, attack, block, hit, KO,
// win. Pure logic — no canvas, no DOM — so it can be tested from Node.
// States live in `state`; `attack` holds the move in progress and its frame.
import { FIGHTER, FIELD, MOVES, STEP } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/**
 * A fighter at `x` facing `facing` (1 = right, -1 = left), built from a
 * FIGHTERS entry. `health` starts full; `specialCooldown` counts down in
 * frames; `moveFrame` counts the attack's frames from its startup.
 */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vy: 0,
    facing,
    state: STATE_IDLE,
    health: FIGHTER.maxHealth,
    move: null,
    moveFrame: 0,
    moveHasHit: false,
    specialCooldown: 0,
    hitTimer: 0,
    blockStun: 0,
    walkCycle: 0,
    flash: 0,
    wins: 0,
    onGround: true,
  };
}

/** True while the fighter is in a move's active window (its hitbox is out). */
export function moveIsActive(f) {
  if (!f.move) return false;
  const m = MOVES[f.move];
  return f.moveFrame >= m.startup && f.moveFrame < m.startup + m.active;
}

/** True while the fighter is in a move's startup + active + recovery. */
export function isBusy(f) {
  return f.state === STATE_ATTACK || f.state === STATE_HIT || f.state === STATE_KO;
}

/** Start `moveName` if the fighter can act; returns false when refused. */
export function startMove(f, moveName) {
  if (f.state === STATE_KO || f.state === STATE_HIT) return false;
  if (f.state === STATE_ATTACK) return false;
  if (moveName === 'special' && f.specialCooldown > 0) return false;
  if (!f.onGround && moveName === 'special') return false;
  f.move = moveName;
  f.moveFrame = 0;
  f.moveHasHit = false;
  f.state = STATE_ATTACK;
  if (moveName === 'special') f.specialCooldown = MOVES.special.cooldown;
  return true;
}

/**
 * Apply a hit: blocked hits chip a little and push back; clean hits cost
 * full damage, knock the fighter back and freeze them in `hit` for a while.
 * Returns 'blocked' | 'hit' | 'ko'.
 */
export function takeHit(f, move, fromX) {
  if (f.state === STATE_KO) return 'ko';
  const dir = f.x >= fromX ? 1 : -1;
  if (f.state === STATE_BLOCK && f.onGround && Math.sign(f.facing) === -dir) {
    f.health = Math.max(0, f.health - move.chip);
    f.x += dir * move.knockback * 0.35;
    f.blockStun = 8;
    return 'blocked';
  }
  f.health = Math.max(0, f.health - move.damage);
  f.x += dir * move.knockback;
  f.move = null;
  if (f.health <= 0) {
    f.state = STATE_KO;
    f.vy = -320;
    f.onGround = false;
    return 'ko';
  }
  f.state = STATE_HIT;
  f.hitTimer = move.damage >= 14 ? 16 : 10;
  return 'hit';
}

/**
 * One fixed step. `held` is the player's input ({left,right,jump,block});
 * `attack` is a buffered attack name to start, or null. Walking, jumping
 * and blocking only happen when the fighter is free to act.
 */
export function stepFighter(f, held, attack, dt) {
  if (f.flash > 0) f.flash -= 1;
  if (f.specialCooldown > 0) f.specialCooldown -= 1;
  if (f.blockStun > 0) f.blockStun -= 1;

  if (f.state === STATE_KO) {
    f.vy += FIGHTER.gravity * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
    }
    return;
  }
  if (f.state === STATE_WIN) return;

  if (f.state === STATE_HIT) {
    f.hitTimer -= 1;
    if (f.hitTimer <= 0) f.state = STATE_IDLE;
    return;
  }

  if (f.state === STATE_ATTACK) {
    f.moveFrame += 1;
    const m = MOVES[f.move];
    if (f.moveFrame >= m.startup + m.active + m.recovery) {
      f.move = null;
      f.state = STATE_IDLE;
    }
    return;
  }

  // Free to act: a buffered attack wins over movement.
  if (attack) {
    if (startMove(f, attack)) return;
  }

  if (f.blockStun > 0) {
    f.state = STATE_BLOCK;
    return;
  }
  if (held.block && f.onGround) {
    f.state = STATE_BLOCK;
    return;
  }

  const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  if (dir !== 0) {
    f.facing = dir;
    f.x += dir * FIGHTER.walkSpeed * dt;
    f.walkCycle += dt * 10;
    f.state = f.onGround ? STATE_WALK : STATE_JUMP;
  } else {
    f.state = f.onGround ? STATE_IDLE : STATE_JUMP;
  }

  if (held.jump && f.onGround) {
    f.vy = -FIGHTER.jumpSpeed;
    f.onGround = false;
    f.state = STATE_JUMP;
  }

  if (!f.onGround) {
    f.vy += FIGHTER.gravity * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.onGround = true;
      f.state = STATE_IDLE;
    }
  }

  // Keep both fighters inside the arena.
  const half = f.def.width / 2;
  f.x = Math.max(half + 20, Math.min(FIELD.width - half - 20, f.x));
}

/** Face each other: the fighter on the left looks right, and vice versa. */
export function faceEachOther(a, b) {
  a.facing = a.x < b.x ? 1 : -1;
  b.facing = b.x < a.x ? 1 : -1;
}
