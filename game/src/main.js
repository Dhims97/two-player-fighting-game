// Ember Clash — boot and the one loop: input is read every frame, the match
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, fight, paused, round end, match end.
// ?seed=N fixes the match randomness. ?shot=start|clash|special|ko (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { FIELD, STEP, ROUND_TIME, ROUNDS_TO_WIN, MOVES, PROJECTILE, FEEL, FIGHTERS } from './config.js';
import { createFighter, stepFighter, faceEachOther, STATE_KO, STATE_WIN, STATE_BLOCK } from './fighter.js';
import { resolveCombat, stepProjectiles, separate, createProjectile } from './combat.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_FIGHT, SCREEN_PAUSED, SCREEN_ROUND_END, SCREEN_MATCH_END } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** Longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

/** A seeded roll so screenshot scenes are reproducible. */
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fresh match state: two fighters, round 1, full timer, no sparks. */
export function createMatch(seedValue) {
  const rand = mulberry32(seedValue);
  return {
    a: createFighter(FIGHTERS[0], 440, 1),
    b: createFighter(FIGHTERS[1], 840, -1),
    timer: ROUND_TIME,
    round: 1,
    projectiles: [],
    sparks: [],
    shake: 0,
    hitstop: 0,
    phase: 'intro',
    phaseTimer: 0,
    banner: null,
    rand,
  };
}

let match = createMatch(seed);
let screen = SCREEN_TITLE;
let message = null;

/** Read-only hook for live play-testing (CDP): current match + screen. */
window.__ember = {
  get match() {
    return match;
  },
  get screen() {
    return screen;
  },
};

function setStatus(text) {
  status.textContent = text;
}

/** A burst of sparks where a blow landed, coloured by the attacker. */
function addSparks(x, y, color, big) {
  for (let i = 0; i < (big ? 10 : 6); i += 1) {
    match.sparks.push({
      x: x + (match.rand() - 0.5) * 24,
      y: y + (match.rand() - 0.5) * 24,
      age: 0,
      life: FEEL.sparkLife,
      size: big ? 34 : 22,
      color,
      seed: match.rand() * Math.PI * 2,
    });
  }
}

function sparkPoint(attacker, target) {
  return {
    x: target.x - target.facing * (target.def.width / 2) - attacker.facing * 4,
    y: target.y - target.def.height * 0.6,
  };
}

/** Turn combat events into feel: hit-stop, shake, sparks, sound, flash. */
function handleEvents(events) {
  for (const e of events) {
    const move = MOVES[e.move] || { hitstop: 4, knockback: 160 };
    const point = sparkPoint(e.by, e.target);
    if (e.type === 'blocked') {
      addSparks(point.x, point.y, '#9fd8ff', false);
      match.shake = Math.max(match.shake, 2);
      audio.blocked();
    } else {
      e.target.flash = FEEL.flashFrames;
      addSparks(point.x, point.y, e.by.def.accent, e.move === 'heavy');
      match.shake = Math.max(match.shake, e.move === 'heavy' ? FEEL.shakeOnHeavy : FEEL.shakeOnHit);
      match.hitstop = Math.max(match.hitstop, move.hitstop);
      audio.hit(e.move === 'heavy');
      if (e.type === 'ko') {
        audio.ko();
        endRound(e.by, e.target);
      }
    }
  }
}

function endRound(winner, loser) {
  winner.wins += 1;
  winner.state = STATE_WIN;
  match.phase = 'roundEnd';
  match.phaseTimer = 150;
  screen = SCREEN_ROUND_END;
  if (winner.wins >= ROUNDS_TO_WIN) {
    match.phase = 'matchEnd';
    match.phaseTimer = 999999;
    screen = SCREEN_MATCH_END;
    message = { title: `${winner.def.name} WINS!`, sub: 'Click or press Enter to fight again' };
    setStatus(`${winner.def.name} wins the match`);
  } else {
    message = { title: 'K.O.!', sub: `${winner.def.name} takes round ${match.round} — ${winner.wins} to ${loser.wins}` };
    setStatus(`${winner.def.name} wins round ${match.round}`);
  }
}

function startRound() {
  const winsA = match.a.wins;
  const winsB = match.b.wins;
  const round = match.round;
  match = createMatch(seed + round);
  match.a.wins = winsA;
  match.b.wins = winsB;
  match.round = round;
  match.phase = 'intro';
  match.phaseTimer = 90;
  screen = SCREEN_FIGHT;
  message = null;
  audio.round();
  setStatus(`Round ${round} — fight!`);
}

function startMatch() {
  match = createMatch(seed);
  screen = SCREEN_FIGHT;
  message = null;
  match.phase = 'intro';
  match.phaseTimer = 90;
  audio.unlock();
  audio.startMusic();
  audio.round();
  setStatus('Round 1 — fight!');
}

/** One fixed step of the live match. */
function stepMatch(input) {
  // Hit-stop freezes the world for a few frames after a clean hit.
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    return;
  }
  if (match.shake > 0) match.shake -= 1;
  for (const s of match.sparks) s.age += 1;
  match.sparks = match.sparks.filter((s) => s.age < s.life);

  if (match.phase === 'intro') {
    match.phaseTimer -= 1;
    if (match.phaseTimer <= 0) match.phase = 'fight';
    return;
  }
  if (match.phase === 'roundEnd') {
    // The loser still tumbles while the banner shows; the winner stands.
    const idle = { left: false, right: false, jump: false, block: false };
    stepFighter(match.a, idle, null, STEP);
    stepFighter(match.b, idle, null, STEP);
    match.phaseTimer -= 1;
    if (match.phaseTimer <= 0) {
      match.round += 1;
      startRound();
    }
    return;
  }
  if (match.phase === 'matchEnd') return;

  // Timer.
  match.timer -= STEP;
  if (match.timer <= 0) {
    match.timer = 0;
    const winner = match.a.health >= match.b.health ? match.a : match.b;
    const loser = winner === match.a ? match.b : match.a;
    if (winner.health === loser.health) {
      message = { title: 'DRAW!', sub: 'Click or press Enter to fight again' };
      match.phase = 'matchEnd';
      screen = SCREEN_MATCH_END;
    } else {
      endRound(winner, loser);
    }
    return;
  }

  // Read each player's input; a buffered attack fires when the fighter is free.
  const attackA = input.p1.consume();
  const attackB = input.p2.consume();
  const heldA = { left: input.p1.left, right: input.p1.right, jump: input.p1.jump, block: input.p1.block };
  const heldB = { left: input.p2.left, right: input.p2.right, jump: input.p2.jump, block: input.p2.block };
  const wasJumpingA = !match.a.onGround;
  const wasJumpingB = !match.b.onGround;

  stepFighter(match.a, heldA, attackA, STEP);
  stepFighter(match.b, heldB, attackB, STEP);
  faceEachOther(match.a, match.b);
  separate(match.a, match.b);

  if (!wasJumpingA && !match.a.onGround) audio.jump();
  if (!wasJumpingB && !match.b.onGround) audio.jump();

  // A special that just started throws its projectile at the active frame.
  for (const f of [match.a, match.b]) {
    if (f.move === 'special' && f.moveFrame === MOVES.special.startup && !f.moveHasHit) {
      f.moveHasHit = true;
      const px = f.x + f.facing * (f.def.width / 2 + 20);
      match.projectiles.push(createProjectile(f, px, f.y - f.def.height * 0.55, f.facing, f.def.kind));
      audio.special();
    }
  }

  handleEvents(resolveCombat(match.a, match.b, match.projectiles));
  handleEvents(stepProjectiles(match.projectiles, match.a, match.b, STEP));

  input.p1.tick();
  input.p2.tick();
}

function runShot(name) {
  const scene = stageShot(name, match);
  screen = scene.screen;
  message = scene.message;
  let painted = 0;
  function paint() {
    renderer.draw(match, screen, message);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    if (input.takePause() && (screen === SCREEN_FIGHT || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PAUSED ? SCREEN_FIGHT : SCREEN_PAUSED;
    }
    if (input.takeConfirm()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_MATCH_END) startMatch();
      else if (screen === SCREEN_ROUND_END) {
        match.round += 1;
        startRound();
      }
    }

    if (screen === SCREEN_FIGHT || screen === SCREEN_ROUND_END || screen === SCREEN_MATCH_END) {
      while (accumulator >= STEP) {
        stepMatch(input);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(match, screen, message);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
