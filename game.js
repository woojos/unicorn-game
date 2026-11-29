// Unicorn in the Clouds: fly up and down, collect stars, avoid storm clouds.
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const H = 600;          // virtual height; width follows the screen's aspect ratio
let W = 1000, scale = 1;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  scale = canvas.height / H;
  W = canvas.width / scale;
}
addEventListener('resize', resize);
resize();

// ---- Levels ----
// A level is one entry in this table. The title-screen picker, the per-level
// best scores and the in-game label all derive from the keys, so adding a
// level is a new entry here and nothing else.
const LEVELS = {
  easy: {
    label: 'Easy',
    startSpeed: 260,          // scroll speed at the start of a run (px/s)
    speedRamp: 3,             // extra px/s gained per second of play
    starRate: 1.6,            // star spawns per second
    stormRateBase: 0.35,      // storm spawns per second at the start of a run
    stormRateGrowth: 1 / 180, // extra storm spawns per second, per second of play
    stormSpeed: 1.1,          // storm drift relative to scroll speed
  },
  standard: {
    label: 'Standard',
    startSpeed: 260,
    speedRamp: 6,
    starRate: 1.6,
    stormRateBase: 0.6,
    stormRateGrowth: 1 / 60,
    stormSpeed: 1.1,
  },
};
const LEVEL_KEYS = Object.keys(LEVELS);

// ---- Input ----
const keys = {};
let pointerY = null;
addEventListener('keydown', e => {
  keys[e.key] = true;
  if ([' ', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.preventDefault();
  const up = e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W';
  const down = e.key === 'ArrowDown' || e.key === 's' || e.key === 'S';
  const confirm = e.key === ' ' || e.key === 'Enter';
  if (state === 'title') {
    if (up) moveHighlight(-1);
    if (down) moveHighlight(1);
    if (confirm) startRun();
  } else if (state === 'over' && confirm) {
    startRun();
  }
});
addEventListener('keyup', e => { keys[e.key] = false; });
canvas.addEventListener('pointerdown', e => {
  const x = toGameX(e), y = toGameY(e);
  if (state === 'playing') { pointerY = y; return; }
  if (state === 'title') {
    // A tap only starts a run when it lands on one of the level rows.
    const row = levelRows().find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (row) { pointerY = y; startRun(row.key); }
    return;
  }
  // Game over: the small "change level" link goes back to the picker, a tap
  // anywhere else retries the same level.
  const box = changeLevelBox();
  if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
    pointerY = null; state = 'title'; return;
  }
  pointerY = y; startRun();
});
canvas.addEventListener('pointermove', e => { if (pointerY !== null) pointerY = toGameY(e); });
addEventListener('pointerup', () => { pointerY = null; });
function toGameY(e) { return e.clientY * (window.devicePixelRatio || 1) / scale; }
function toGameX(e) { return e.clientX * (window.devicePixelRatio || 1) / scale; }

// ---- State ----
let state = 'title';   // title | playing | over
let unicorn, clouds, stars, storms, sparkles, score, speed, time;

function bestFor(key) { return Number(localStorage.getItem(`unicornBest.${key}`) || 0); }
localStorage.removeItem('unicornBest'); // legacy shared best, deliberately dropped

// Last played level is preselected on the title screen.
let levelKey = localStorage.getItem('unicornLevel');
if (!LEVELS[levelKey]) levelKey = 'standard';

function reset() {
  const lv = LEVELS[levelKey];
  unicorn = { x: 160, y: H / 2, vy: 0 };
  stars = []; storms = []; sparkles = [];
  score = 0; speed = lv.startSpeed; time = 0;
}

function startRun(key) {
  if (LEVELS[key]) levelKey = key;
  localStorage.setItem('unicornLevel', levelKey);
  reset();
  state = 'playing';
}

function moveHighlight(dir) {
  const i = LEVEL_KEYS.indexOf(levelKey);
  levelKey = LEVEL_KEYS[(i + dir + LEVEL_KEYS.length) % LEVEL_KEYS.length];
}

// Background clouds in three parallax layers
clouds = [];
for (let i = 0; i < 18; i++) clouds.push(makeCloud(Math.random() * 2000, i % 3));
function makeCloud(x, layer) {
  return { x, y: Math.random() * H, layer, size: 40 + Math.random() * 50 + layer * 20 };
}
reset();

// ---- Update ----
function update(dt) {
  time += dt;
  const layerSpeed = [0.25, 0.5, 0.8];
  const bgSpeed = state === 'playing' ? speed : 120;
  for (const c of clouds) {
    c.x -= bgSpeed * layerSpeed[c.layer] * dt;
    if (c.x < -c.size * 3) Object.assign(c, makeCloud(W + Math.random() * 300, c.layer));
  }

  for (const s of sparkles) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  sparkles = sparkles.filter(s => s.life > 0);

  if (state !== 'playing') return;
  const lv = LEVELS[levelKey];

  speed += lv.speedRamp * dt; // slowly gets faster

  // Movement: keyboard or follow the finger/mouse
  let target = 0;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) target = -1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) target = 1;
  if (pointerY !== null) target = Math.max(-1, Math.min(1, (pointerY - unicorn.y) / 60));
  unicorn.vy += (target * 380 - unicorn.vy) * Math.min(1, dt * 8);
  unicorn.y = Math.max(75, Math.min(H - 40, unicorn.y + unicorn.vy * dt));

  // Rainbow trail
  sparkles.push({ x: unicorn.x - 40, y: unicorn.y + 8, vx: -speed * 0.6, vy: 0, life: 0.6, hue: (time * 300) % 360, r: 7 });

  // Spawn stars and storm clouds
  if (Math.random() < dt * lv.starRate) stars.push({ x: W + 30, y: 50 + Math.random() * (H - 100) });
  if (Math.random() < dt * (lv.stormRateBase + time * lv.stormRateGrowth)) storms.push({ x: W + 80, y: 60 + Math.random() * (H - 120), size: 45 + Math.random() * 25 });

  for (const s of stars) s.x -= speed * dt;
  for (const s of storms) s.x -= speed * lv.stormSpeed * dt;

  // Collisions
  for (const s of stars) {
    if (!s.taken && dist(s, unicorn) < 45) {
      s.taken = true; score += 10;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        sparkles.push({ x: s.x, y: s.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 0.5, hue: 50, r: 4 });
      }
    }
  }
  for (const s of storms) {
    if (dist(s, unicorn) < s.size * 0.75 + 15) gameOver();
  }

  stars = stars.filter(s => s.x > -40 && !s.taken);
  storms = storms.filter(s => s.x > -120);
  score += dt * 2;
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function gameOver() {
  state = 'over';
  if (score > bestFor(levelKey)) localStorage.setItem(`unicornBest.${levelKey}`, Math.floor(score));
}

// ---- Drawing ----
function drawCloud(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
  ctx.arc(x + size * 0.6, y - size * 0.2, size * 0.7, 0, Math.PI * 2);
  ctx.arc(x + size * 1.3, y, size * 0.55, 0, Math.PI * 2);
  ctx.arc(x + size * 0.6, y + size * 0.2, size * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(x, y, r) {
  ctx.fillStyle = '#ffd93b';
  ctx.strokeStyle = '#f0a500';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
}

function drawStorm(s) {
  drawCloud(s.x - s.size * 0.65, s.y, s.size, '#5b5f73');
  // lightning bolt
  if (Math.floor(time * 6 + s.y) % 4 === 0) {
    ctx.strokeStyle = '#ffe96b'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + s.size * 0.5);
    ctx.lineTo(s.x - 10, s.y + s.size * 0.9);
    ctx.lineTo(s.x + 6, s.y + s.size * 0.9);
    ctx.lineTo(s.x - 6, s.y + s.size * 1.3);
    ctx.stroke();
  }
}

function drawUnicorn(u) {
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.rotate(Math.max(-0.35, Math.min(0.35, u.vy / 1000)));
  const flap = Math.sin(time * 14);

  // back wing
  ctx.fillStyle = '#e8d9ff';
  ctx.beginPath(); ctx.ellipse(-5, -15 - flap * 6, 28, 12, -0.6 - flap * 0.4, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.strokeStyle = '#f2e6f7'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const lx of [-22, -10, 14, 24]) {
    ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx - 6, 30 + Math.sin(time * 10 + lx) * 3); ctx.stroke();
  }
  // tail
  const tailColors = ['#ff6b9d', '#ffb347', '#7ee081', '#6bc5ff', '#b48cff'];
  tailColors.forEach((c, i) => {
    ctx.strokeStyle = c; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-34, -4 + i * 2);
    ctx.quadraticCurveTo(-55, -10 + i * 5 + flap * 4, -62, 8 + i * 4); ctx.stroke();
  });
  // body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 20, 0, 0, Math.PI * 2); ctx.fill();
  // neck and head
  ctx.beginPath(); ctx.ellipse(32, -18, 12, 20, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(46, -32, 18, 11, 0.3, 0, Math.PI * 2); ctx.fill();
  // mane
  tailColors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(28 - i * 3, -38 + i * 6, 6, 0, Math.PI * 2); ctx.fill();
  });
  // horn
  ctx.fillStyle = '#ffd93b';
  ctx.beginPath(); ctx.moveTo(44, -42); ctx.lineTo(62, -64); ctx.lineTo(52, -38); ctx.closePath(); ctx.fill();
  // eye and cheek
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(50, -34, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb3c8';
  ctx.beginPath(); ctx.arc(56, -27, 3.5, 0, Math.PI * 2); ctx.fill();
  // front wing
  ctx.fillStyle = '#f4ecff';
  ctx.beginPath(); ctx.ellipse(-2, -18 + flap * 4, 30, 13, -0.4 + flap * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function text(str, x, y, size, align = 'center') {
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = size / 6; ctx.strokeStyle = '#6a4c93';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = '#fff';
  ctx.fillText(str, x, y);
}

// Text without the outline, for content drawn on top of a light panel.
function plain(str, x, y, size, align, color) {
  ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Level rows on the title screen; also the tap targets for picking a level.
function levelRows() {
  const w = Math.min(420, W - 80), h = 54, gap = 14;
  return LEVEL_KEYS.map((key, i) => ({ key, x: (W - w) / 2, y: H / 2 - 6 + i * (h + gap), w, h }));
}

function changeLevelBox() {
  return { x: W / 2 - 95, y: H / 2 + 104, w: 190, h: 42 };
}

function drawTitle() {
  text('Unicorn in the Clouds', W / 2, H / 2 - 120, 54);
  text('Catch stars, dodge storm clouds', W / 2, H / 2 - 74, 24);
  for (const row of levelRows()) {
    const on = row.key === levelKey;
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.4)';
    roundRect(row.x, row.y, row.w, row.h, row.h / 2); ctx.fill();
    if (on) { ctx.strokeStyle = '#6a4c93'; ctx.lineWidth = 3; ctx.stroke(); }
    const color = on ? '#6a4c93' : 'rgba(88,66,120,0.85)';
    plain(LEVELS[row.key].label, row.x + 26, row.y + row.h / 2 + 9, 26, 'left', color);
    const best = bestFor(row.key);
    if (best > 0) plain(`★ ${best}`, row.x + row.w - 26, row.y + row.h / 2 + 8, 22, 'right', color);
  }
  text('Tap a level to fly · Space flies the highlighted one', W / 2, H / 2 + 162, 22);
}

function drawOver() {
  text('Oh no, a storm!', W / 2, H / 2 - 80, 54);
  text(`Score ${Math.floor(score)}   Best ${bestFor(levelKey)} (${LEVELS[levelKey].label})`, W / 2, H / 2 - 20, 30);
  text('Tap or press Space to fly again', W / 2, H / 2 + 46, 28);
  const box = changeLevelBox();
  plain('change level', W / 2, box.y + 27, 22, 'center', 'rgba(70,50,100,0.85)');
  const tw = ctx.measureText('change level').width;
  ctx.strokeStyle = 'rgba(70,50,100,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - tw / 2, box.y + 36); ctx.lineTo(W / 2 + tw / 2, box.y + 36); ctx.stroke();
}

function draw() {
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#6ab7ec'); sky.addColorStop(1, '#ffd6ec');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  const layerColor = ['rgba(255,255,255,0.45)', 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0.95)'];
  for (const c of clouds) if (c.layer < 2) drawCloud(c.x, c.y, c.size, layerColor[c.layer]);

  for (const s of sparkles) {
    ctx.fillStyle = `hsla(${s.hue}, 90%, 70%, ${s.life * 1.6})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of stars) drawStar(s.x, s.y, 16 + Math.sin(time * 6 + s.y) * 2);
  for (const s of storms) drawStorm(s);
  drawUnicorn(unicorn);
  for (const c of clouds) if (c.layer === 2) drawCloud(c.x, c.y, c.size, layerColor[2]);

  if (state === 'playing') {
    text(LEVELS[levelKey].label, 20, 44, 26, "left");
    text(`Score ${Math.floor(score)}`, W - 20, 44, 30, "right");
  } else if (state === 'title') {
    drawTitle();
  } else {
    drawOver();
  }
}

// ---- Loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
