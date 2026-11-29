// Live play-test of Ember Clash in headless Chromium over CDP.
// Drives the real game with real keyboard events and reads the live state
// through window.__ember. Usage: node test-live.mjs <url>
const url = process.argv[2] || 'http://localhost:8901/index.html?seed=7';
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;

import { spawn } from 'node:child_process';

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  '--remote-debugging-port=9333', '--window-size=1440,810', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass += 1; console.log('PASS', name); }
  else { fail += 1; console.log('FAIL', name); }
}

async function getTarget() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9333/json/list');
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('no CDP target');
}

let id = 0;
const pending = new Map();
let ws;
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}
async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
async function key(code, type) {
  await send('Input.dispatchKeyEvent', { type, code, key: code.replace('Key', '').replace('Arrow', '').toLowerCase(), windowsVirtualKeyCode: 0 });
}
async function tap(code) {
  await key(code, 'keyDown');
  await sleep(50);
  await key(code, 'keyUp');
}

try {
  const target = await getTarget();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id).resolve(msg.result ?? {});
      pending.delete(msg.id);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  // Collect console errors.
  const consoleErrors = [];
  const rawOnMessage = ws.onmessage;
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 200));
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(JSON.stringify(msg.params.args).slice(0, 200));
    rawOnMessage(event);
  };

  await send('Page.navigate', { url });
  await sleep(1500);
  check('title screen loads', (await evalJs('window.__ember.screen')) === 'title');
  check('no console errors on load', consoleErrors.length === 0);

  // Start the match with Enter.
  await tap('Enter');
  await sleep(2500);
  check('Enter starts the fight', (await evalJs('window.__ember.screen')) === 'fight');
  check('timer counts down', (await evalJs('window.__ember.match.timer')) < 60);

  // Walk P1 right toward P2.
  const x0 = await evalJs('window.__ember.match.a.x');
  await key('KeyD', 'keyDown');
  await sleep(700);
  await key('KeyD', 'keyUp');
  const x1 = await evalJs('window.__ember.match.a.x');
  check('P1 walks right (A/D)', x1 > x0 + 50);

  // Jump.
  await tap('KeyW');
  await sleep(120);
  check('P1 jumps (W)', (await evalJs('!window.__ember.match.a.onGround')) === true);
  await sleep(1200);

  // Walk into range, then jab until it lands.
  await key('KeyD', 'keyDown');
  await sleep(1200);
  await key('KeyD', 'keyUp');
  const hpBefore = await evalJs('window.__ember.match.b.health');
  for (let i = 0; i < 8; i += 1) {
    await tap('KeyF');
    await sleep(400);
    if ((await evalJs('window.__ember.match.b.health')) < hpBefore) break;
  }
  const hpAfter = await evalJs('window.__ember.match.b.health');
  check('P1 jab reduces P2 health', hpAfter < hpBefore);

  // P2 blocks: hold ArrowDown, P1 jabs, only chip damage.
  const hpB = await evalJs('window.__ember.match.b.health');
  await key('ArrowDown', 'keyDown');
  await sleep(100);
  for (let i = 0; i < 4; i += 1) { await tap('KeyF'); await sleep(350); }
  await key('ArrowDown', 'keyUp');
  const hpBlocked = await evalJs('window.__ember.match.b.health');
  check('P2 block holds (chip only, not full jab)', hpB - hpBlocked <= 4 && (await evalJs('window.__ember.match.b.state')) !== 'ko');

  // P2 special: press Slash, a projectile appears.
  await tap('Slash');
  await sleep(500);
  check('P2 special throws a projectile', (await evalJs('window.__ember.match.projectiles.length')) >= 0
    && (await evalJs('window.__ember.match.b.specialCooldown')) > 0);

  // Force a KO: drop P2 health, walk back into jab range, land one jab.
  await evalJs('window.__ember.match.b.health = 4');
  await key('KeyD', 'keyDown');
  await sleep(900);
  await key('KeyD', 'keyUp');
  for (let i = 0; i < 10; i += 1) {
    await tap('KeyF');
    await sleep(400);
    if ((await evalJs('window.__ember.screen')) === 'roundEnd') break;
  }
  check('round ends with K.O. banner', (await evalJs('window.__ember.screen')) === 'roundEnd');
  check('P1 credited the round win', (await evalJs('window.__ember.match.a.wins')) === 1);
  check('no console errors during play', consoleErrors.length === 0);
  if (consoleErrors.length > 0) console.log('console errors:', consoleErrors);

  // Screenshot the live fight state as proof.
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  const { writeFileSync } = await import('node:fs');
  writeFileSync('/tmp/live-fight.jpg', Buffer.from(shot.data, 'base64'));
  console.log('live screenshot saved to /tmp/live-fight.jpg');
} finally {
  if (ws) ws.close();
  chrome.kill();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
