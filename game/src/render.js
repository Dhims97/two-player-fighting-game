// Everything the player sees: the sunset stage, the two fighters drawn
// procedurally on canvas (no borrowed art), hit sparks, and the HUD.
// The canvas is a fixed 1280x720 logical field scaled to the window.
import { FIELD, STAGE, MOVES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The sunset cliff stage: sky, sun, mountains, floor. Never busy behind the fighters. */
function drawStage(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, STAGE.skyTop);
  g.addColorStop(0.45, STAGE.skyMid);
  g.addColorStop(0.75, STAGE.skyLow);
  g.addColorStop(1, '#3d2a1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Low sun with a soft halo.
  ctx.fillStyle = STAGE.sun;
  ctx.beginPath();
  ctx.arc(640, 430, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,210,62,0.18)';
  ctx.beginPath();
  ctx.arc(640, 430, 130, 0, Math.PI * 2);
  ctx.fill();

  // Two still mountain ridges, far and near.
  ctx.fillStyle = STAGE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(180, 380);
  ctx.lineTo(340, 520);
  ctx.lineTo(520, 360);
  ctx.lineTo(760, 540);
  ctx.lineTo(940, 400);
  ctx.lineTo(1120, 530);
  ctx.lineTo(1280, 420);
  ctx.lineTo(1280, 620);
  ctx.lineTo(0, 620);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = STAGE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.lineTo(240, 470);
  ctx.lineTo(470, 580);
  ctx.lineTo(700, 460);
  ctx.lineTo(980, 590);
  ctx.lineTo(1280, 480);
  ctx.lineTo(1280, 640);
  ctx.lineTo(0, 640);
  ctx.closePath();
  ctx.fill();

  // The fighting floor: flat, warm, with one bright line to read the ground.
  ctx.fillStyle = STAGE.floorTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = STAGE.floor;
  ctx.fillRect(0, FIELD.groundY + 34, FIELD.width, FIELD.height - FIELD.groundY - 34);
  ctx.fillStyle = STAGE.floorLine;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 4);

  // Faint crowd silhouettes far behind the floor line — texture, not noise.
  ctx.fillStyle = 'rgba(20,10,30,0.55)';
  for (let i = 0; i < 26; i += 1) {
    const x = 30 + i * 48;
    const h = 14 + ((i * 37) % 18);
    ctx.beginPath();
    ctx.arc(x, FIELD.groundY - h - 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 8, FIELD.groundY - h, 16, h);
  }
}

/**
 * One fighter, drawn from its state: walk cycle swings the legs, attacks
 * extend the arm or leg, blocking raises a guard, a hit flashes white.
 * Kira the fox is slim, orange, with ears and a tail; Bram the golem is
 * wide, grey-blue, with rocky shoulders and glowing seams.
 */
function drawFighter(ctx, f) {
  const d = f.def;
  const dir = f.facing;
  const top = f.y - d.height;
  const cx = f.x;
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : d.body;
  const belly = flash ? '#ffffff' : d.belly;
  const dark = flash ? '#e8e8e8' : d.dark;
  const accent = flash ? '#ffffff' : d.accent;

  ctx.save();
  ctx.translate(cx, top);

  // Shadow on the floor.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, f.y - top + 6, d.width * 0.62, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const crouch = f.state === 'block' ? 10 : 0;
  const bob = f.state === 'walk' ? Math.sin(f.walkCycle) * 3 : 0;
  const lean = f.state === 'attack' && f.move ? dir * 8 : 0;
  // A knocked-out fighter lies flat on the floor, toppled away from the blow.
  // The drawing space is already translated to (cx, top), so the feet sit
  // at local (0, height): rotate around the feet, not around the origin.
  if (f.state === 'ko') {
    ctx.translate(0, d.height);
    ctx.rotate(-dir * Math.PI * 0.46);
    ctx.translate(0, -d.height);
  }
  ctx.translate(lean, crouch + bob);

  const w = d.width;
  const h = d.height - crouch;

  if (d.kind === 'fox') drawFox(ctx, f, w, h, body, belly, dark, accent, dir);
  else drawGolem(ctx, f, w, h, body, belly, dark, accent, dir);

  ctx.restore();

  // Block shimmer: a readable shield in front of the guarding fighter.
  if (f.state === 'block') {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.15 * Math.sin(performance.now() / 90);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x + dir * (w / 2 + 6), f.y - d.height / 2, 52, -Math.PI / 2.4, Math.PI / 2.4, dir < 0);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFox(ctx, f, w, h, body, belly, dark, accent, dir) {
  // Tail, swaying behind.
  const sway = f.state === 'walk' ? Math.sin(f.walkCycle) * 8 : Math.sin(performance.now() / 500) * 4;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-dir * w * 0.3, h * 0.55);
  ctx.quadraticCurveTo(-dir * (w * 0.9), h * 0.5 + sway, -dir * (w * 0.75), h * 0.28 + sway);
  ctx.quadraticCurveTo(-dir * (w * 0.45), h * 0.32, -dir * w * 0.3, h * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(-dir * (w * 0.72), h * 0.3 + sway, 7, 0, Math.PI * 2);
  ctx.fill();

  // Legs: walk cycle or a planted stance.
  const step = f.state === 'walk' ? Math.sin(f.walkCycle) * 10 : 0;
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.28 + step, h * 0.82, w * 0.2, h * 0.18);
  ctx.fillRect(w * 0.08 - step, h * 0.82, w * 0.2, h * 0.18);

  // Body, slim and upright.
  ctx.fillStyle = body;
  rr(ctx, -w * 0.36, h * 0.34, w * 0.72, h * 0.5, 14);
  ctx.fill();
  ctx.fillStyle = belly;
  rr(ctx, -w * 0.2 + dir * w * 0.06, h * 0.4, w * 0.4, h * 0.4, 10);
  ctx.fill();

  // Head with fox ears.
  const hy = h * 0.3;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(dir * w * 0.06, hy, w * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, hy - w * 0.2);
  ctx.lineTo(-w * 0.26, hy - w * 0.62);
  ctx.lineTo(-w * 0.02, hy - w * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w * 0.2, hy - w * 0.18);
  ctx.lineTo(w * 0.3, hy - w * 0.58);
  ctx.lineTo(w * 0.42, hy - w * 0.3);
  ctx.closePath();
  ctx.fill();
  // Ear tips and muzzle.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-w * 0.24, hy - w * 0.48);
  ctx.lineTo(-w * 0.26, hy - w * 0.62);
  ctx.lineTo(-w * 0.1, hy - w * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(dir * w * 0.3, hy + w * 0.08, w * 0.2, w * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eye: a bright slit that reads at a glance.
  ctx.fillStyle = '#1a0d05';
  ctx.beginPath();
  ctx.ellipse(dir * w * 0.14, hy - w * 0.04, 5, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(dir * w * 0.16, hy - w * 0.06, 2, 0, Math.PI * 2);
  ctx.fill();

  drawArms(ctx, f, w, h, body, dark, accent, dir, 'fox');
}

function drawGolem(ctx, f, w, h, body, belly, dark, accent, dir) {
  // Rocky feet, wide and planted.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.42, h * 0.88, w * 0.36, h * 0.12);
  ctx.fillRect(w * 0.06, h * 0.88, w * 0.36, h * 0.12);

  // Massive torso with glowing seams.
  ctx.fillStyle = body;
  rr(ctx, -w * 0.48, h * 0.3, w * 0.96, h * 0.6, 16);
  ctx.fill();
  ctx.fillStyle = belly;
  rr(ctx, -w * 0.3, h * 0.42, w * 0.6, h * 0.4, 10);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w * 0.3, h * 0.52);
  ctx.lineTo(w * 0.3, h * 0.52);
  ctx.moveTo(-w * 0.2, h * 0.66);
  ctx.lineTo(w * 0.2, h * 0.66);
  ctx.stroke();

  // Rocky shoulders.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(-w * 0.44, h * 0.34, w * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.44, h * 0.34, w * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Small square head, glowing eyes.
  ctx.fillStyle = body;
  rr(ctx, -w * 0.3, h * 0.02, w * 0.6, h * 0.3, 8);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(dir * w * 0.02, h * 0.12, w * 0.14, 6);
  ctx.fillRect(dir * w * 0.2, h * 0.12, w * 0.08, 6);
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.1, h * 0.24, w * 0.34, 4);

  drawArms(ctx, f, w, h, body, dark, accent, dir, 'golem');
}

/**
 * Arms and legs for the attack poses. A jab punches straight out, a kick
 * extends the leg, a heavy swings a big overhead arc, a special glows at
 * the hand before the bolt leaves.
 */
function drawArms(ctx, f, w, h, body, dark, accent, dir, kind) {
  const armLen = kind === 'golem' ? w * 0.55 : w * 0.5;
  const armY = h * 0.44;
  const backArmX = -dir * w * 0.2;
  // Back arm, always tucked.
  ctx.strokeStyle = dark;
  ctx.lineWidth = kind === 'golem' ? 13 : 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(backArmX, armY);
  ctx.lineTo(backArmX - dir * w * 0.12, armY + h * 0.22);
  ctx.stroke();

  if (f.state === 'attack' && f.move) {
    const m = MOVES[f.move];
    const progress = Math.min(1, f.moveFrame / (m.startup + m.active));
    if (f.move === 'kick') {
      // Leg extended toward the opponent.
      const reach = (w * 0.4 + m.range * 0.55) * progress;
      ctx.strokeStyle = body;
      ctx.lineWidth = kind === 'golem' ? 16 : 12;
      ctx.beginPath();
      ctx.moveTo(dir * w * 0.1, h * 0.8);
      ctx.lineTo(dir * (w * 0.1 + reach), h * 0.62);
      ctx.stroke();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(dir * (w * 0.1 + reach), h * 0.62, 9, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (f.move === 'heavy') {
      // Overhead swing: arm arcs from above down onto the opponent.
      const swing = progress * Math.PI * 0.9;
      const ax = dir * (w * 0.2 + Math.sin(swing) * (w * 0.5 + m.range * 0.3));
      const ay = armY - Math.cos(swing) * h * 0.3 + h * 0.12;
      ctx.strokeStyle = body;
      ctx.lineWidth = kind === 'golem' ? 18 : 13;
      ctx.beginPath();
      ctx.moveTo(dir * w * 0.2, armY);
      ctx.lineTo(ax, ay);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(ax, ay, 10, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Jab or special: fist punches out; special glows before the bolt.
    const reach = (w * 0.35 + m.range * 0.6) * progress;
    ctx.strokeStyle = body;
    ctx.lineWidth = kind === 'golem' ? 15 : 11;
    ctx.beginPath();
    ctx.moveTo(dir * w * 0.2, armY);
    ctx.lineTo(dir * (w * 0.2 + reach), armY + 4);
    ctx.stroke();
    ctx.fillStyle = f.move === 'special' ? accent : dark;
    ctx.beginPath();
    ctx.arc(dir * (w * 0.2 + reach), armY + 4, f.move === 'special' ? 13 : 9, 0, Math.PI * 2);
    ctx.fill();
    if (f.move === 'special') {
      ctx.fillStyle = 'rgba(255,210,62,0.35)';
      ctx.beginPath();
      ctx.arc(dir * (w * 0.2 + reach), armY + 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Guard or idle: front arm raised in a fighting stance.
  const guardY = f.state === 'block' ? armY - h * 0.12 : armY + h * 0.06;
  ctx.strokeStyle = body;
  ctx.lineWidth = kind === 'golem' ? 15 : 11;
  ctx.beginPath();
  ctx.moveTo(dir * w * 0.2, armY);
  ctx.lineTo(dir * w * 0.42, guardY);
  ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(dir * w * 0.42, guardY, 9, 0, Math.PI * 2);
  ctx.fill();
}

/** A projectile bolt: a glowing ember or stone shard, with a trail. */
function drawProjectile(ctx, p) {
  ctx.save();
  ctx.fillStyle = p.kind === 'fox' ? '#ff9a2e' : '#7ee0c2';
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.ellipse(p.x - Math.sign(p.vx) * 26, p.y, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.width / 2 + 4, p.height / 2 + 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(p.x + Math.sign(p.vx) * 6, p.y - 3, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Hit sparks: star bursts that land exactly where the blow connected. */
function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const t = s.age / s.life;
    const alpha = 1 - t;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + s.seed;
      const r = s.size * (0.4 + t);
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * r * 0.3, s.y + Math.sin(a) * r * 0.3);
      ctx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5 * (1 - t * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Health bars, timer, round pips, names — the match at a glance. */
function drawHud(ctx, match) {
  const { a, b, timer, round } = match;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Health bars.
  drawHealthBar(ctx, 40, 26, 480, 26, a, false);
  drawHealthBar(ctx, FIELD.width - 520, 26, 480, 26, b, true);

  // Names under the bars.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${a.def.name}  ·  ${a.def.title}`, 42, 72);
  ctx.textAlign = 'right';
  ctx.fillText(`${b.def.name}  ·  ${b.def.title}`, FIELD.width - 42, 72);

  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(52 + i * 26, 96, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(FIELD.width - 52 - i * 26, 96, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer in the middle.
  ctx.fillStyle = '#1a1026';
  rr(ctx, FIELD.width / 2 - 52, 14, 104, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(timer))), FIELD.width / 2, 42);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`ROUND ${round}`, FIELD.width / 2, 84);

  // Special cooldown meters, small, under each bar.
  drawCooldown(ctx, 42, 104, a);
  drawCooldown(ctx, FIELD.width - 42 - 140, 104, b);
  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, f, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 8);
  ctx.fill();
  const ratio = Math.max(0, f.health / 100);
  const fillW = w * ratio;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, ratio > 0.3 ? '#7ee787' : '#ff5a4e');
  grad.addColorStop(1, ratio > 0.3 ? '#2fbf71' : '#c22e1f');
  ctx.fillStyle = grad;
  if (flip) {
    rr(ctx, x + w - fillW, y, fillW, h, 6);
  } else {
    rr(ctx, x, y, fillW, h, 6);
  }
  ctx.fill();
  // Segment ticks.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 1; i < 10; i += 1) ctx.fillRect(x + (w / 10) * i, y, 2, h);
  // White flash while recently hit.
  if (f.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    rr(ctx, x, y, w, h, 6);
    ctx.fill();
  }
}

function drawCooldown(ctx, x, y, f) {
  const total = 180;
  const ready = f.specialCooldown <= 0;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, x, y, 140, 10, 5);
  ctx.fill();
  if (!ready) {
    ctx.fillStyle = '#ffd23e';
    rr(ctx, x, y, 140 * (1 - f.specialCooldown / total), 10, 5);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SPECIAL READY', x + 2, y + 5);
  }
}

function drawBanner(ctx, lines, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,5,20,0.55)';
  ctx.fillRect(0, 250, FIELD.width, 190);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText(lines, FIELD.width / 2, 330);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(sub, FIELD.width / 2, 400);
  }
  ctx.restore();
}

function drawTitle(ctx, match) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,5,20,0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('EMBER CLASH', FIELD.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('KIRA the Ember Fox  vs  BRAM the Stone Golem', FIELD.width / 2, 250);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('Best of 3 rounds  ·  60 second timer  ·  First to 2 round wins takes the match', FIELD.width / 2, 300);

  // Controls, two columns.
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('PLAYER 1 — KIRA', 330, 380);
  ctx.fillText('PLAYER 2 — BRAM', 740, 380);
  ctx.fillStyle = '#ffffff';
  ctx.font = '19px system-ui, sans-serif';
  const p1 = ['A / D — move', 'W — jump', 'S — block', 'F — jab', 'G — kick', 'H — Ember Bolt (special)'];
  const p2 = ['← / → — move', '↑ — jump', '↓ — block', ', — jab', '. — kick', '/ — Stone Shard (special)'];
  p1.forEach((line, i) => ctx.fillText(line, 330, 412 + i * 30));
  p2.forEach((line, i) => ctx.fillText(line, 740, 412 + i * 30));

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) ctx.fillText('Click or press Enter to fight', FIELD.width / 2, 640);
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function fit() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    canvas.width = Math.floor(FIELD.width * scale);
    canvas.height = Math.floor(FIELD.height * scale);
    canvas.style.width = `${canvas.width}px`;
    canvas.style.height = `${canvas.height}px`;
  }
  fit();
  window.addEventListener('resize', fit);

  return {
    /**
     * Paint one frame. `match` carries the fighters, timer, sparks and
     * projectiles; `screen` picks the overlay (title / fight / banners).
     */
    draw(match, screen, message) {
      ctx.save();
      // Fit the 1280x720 field into the canvas, then shake on hits.
      const sx = canvas.width / FIELD.width;
      const sy = canvas.height / FIELD.height;
      ctx.scale(sx, sy);
      if (match.shake > 0) {
        ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
      }
      drawStage(ctx);
      for (const p of match.projectiles) drawProjectile(ctx, p);
      // The KO'd fighter lies behind the winner.
      const order = match.b.state === 'ko' ? [match.b, match.a] : [match.a, match.b];
      for (const f of order) drawFighter(ctx, f);
      drawSparks(ctx, match.sparks);
      drawHud(ctx, match);
      if (screen === SCREEN_TITLE) drawTitle(ctx, match);
      if (screen === SCREEN_PAUSED) drawBanner(ctx, 'PAUSED', 'Press P or click to resume');
      if (screen === SCREEN_ROUND_END && message) drawBanner(ctx, message.title, message.sub);
      if (screen === SCREEN_MATCH_END && message) drawBanner(ctx, message.title, message.sub);
      ctx.restore();
    },
  };
}
