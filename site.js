// The website's own small script. It shows pictures of the game; none of the game's code is in it.
const $ = q => document.querySelector(q), all = q => [...document.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let paused = false;

// A swimming pet. The picture holds 8 swimming frames, then 4 with an open mouth, then 4 with starry eyes.
function swimmer(el, home) {
  const box = el.parentElement, art = el.firstElementChild;
  const p = { x: 0, y: 0, vx: 0, vy: 0, face: 1, turn: 1, size: 1, look: 'swim', until: 0, target: null, seen: false, box, home };
  p.place = () => { const [x, y] = home(box.clientWidth, box.clientHeight, 0); p.x = x; p.y = y; };
  p.frame = t => { const i = p.look === 'swim' ? Math.floor(t * 8) % 8 : (p.look === 'open' ? 8 : 12) + Math.floor(t * 4) % 4; art.style.backgroundPosition = `${i % 4 / 3 * 100}% ${(i >> 2) / 3 * 100}%`; };
  p.draw = t => { const w = el.offsetWidth, h = el.offsetHeight; el.style.transform = `translate(${p.x - w / 2 - el.offsetLeft}px,${p.y - h / 2 - el.offsetTop}px) rotate(${clamp(p.vy / 14, -14, 14) * p.face}deg) scale(${p.turn * p.size},${p.size})`; p.frame(t); };
  p.step = (t, dt) => {
    const [hx, hy] = p.target || home(box.clientWidth, box.clientHeight, t), dx = hx - p.x, dy = hy - p.y, far = Math.hypot(dx, dy) || 1, top = p.target ? 420 : 150, pace = Math.min(top, far * 1.8);
    p.vx += (dx / far * pace - p.vx) * Math.min(1, dt * 3); p.vy += (dy / far * pace - p.vy) * Math.min(1, dt * 3); p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.side) p.face = p.side; else if (Math.abs(p.vx) > 22) p.face = Math.sign(p.vx);
    p.turn += (p.face - p.turn) * Math.min(1, dt * 9); if (Math.abs(p.turn) < .08) p.turn = .08 * p.face;
    if (p.look !== 'swim' && t > p.until) p.look = 'swim';
  };
  new IntersectionObserver(([e]) => { p.seen = e.isIntersecting; }).observe(box);
  return p;
}

const tank = $('.tank'), narrow = () => innerWidth <= 820;
const axo = swimmer($('.tank .pet'), (w, h, t) => narrow() ? [w * (.56 + Math.sin(t * .5) * .1), h * .68 + Math.sin(t * .9) * 12] : [w * (.7 + Math.sin(t * .4) * .07), h * .5 + Math.sin(t * .8) * 22]);
const guest = swimmer($('.window .pet'), (w, h, t) => narrow() ? [w * (.6 + Math.sin(t * .5) * .2), h * .84 + Math.sin(t) * 10] : [w * (.77 + Math.sin(t * .45) * .16), h * .5 + Math.sin(t * .8) * 40]);

// Food for the pet in the tank
const FOODS = ['strawberry', 'cookie', 'sushi', 'melon', 'pancakes', 'pizza', 'berries', 'shrimp', 'cake', 'ice cream'];
let foods = [], next = 0, pointer = null, clock = 0;
function eat(name) { axo.look = 'star'; axo.until = clock + 1.6; axo.size = Math.min(1.25, axo.size + .05); $('#said').textContent = `Axo ate the ${name}.`; }
function drop(x, y) {
  const i = next++ % FOODS.length;
  if (still.matches || paused) { eat(FOODS[i]); axo.draw(0); return; }
  if (foods.length > 5) return;
  const el = document.createElement('div'); el.className = 'food'; el.style.backgroundPosition = `${i % 5 * 25}% ${i < 5 ? 0 : 100}%`; tank.append(el);
  foods.push({ el, x, y, name: FOODS[i], born: clock, spin: Math.random() * 6 });
}
$('#feed').addEventListener('click', e => { e.stopPropagation(); const w = tank.clientWidth; drop(w * (narrow() ? .3 + Math.random() * .45 : .62 + Math.random() * .25), tank.clientHeight * (narrow() ? .58 : .2)); });
tank.addEventListener('click', e => { if (e.target.closest('a,button')) return; const r = tank.getBoundingClientRect(); drop(e.clientX - r.left, e.clientY - r.top); });
tank.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = tank.getBoundingClientRect(); pointer = [e.clientX - r.left, e.clientY - r.top]; });
tank.addEventListener('pointerleave', () => { pointer = null; });
const pause = $('.pause'); pause.addEventListener('click', () => { paused = !paused; pause.setAttribute('aria-pressed', paused); });

function feedStep(dt) {
  const floor = tank.clientHeight - 60, reach = axo.w * axo.size;
  for (const f of foods) { f.y = Math.min(floor, f.y + 70 * dt); f.el.style.transform = `translate(${f.x + Math.sin(clock * 2 + f.spin) * 8}px,${f.y}px) rotate(${Math.sin(clock * 1.6 + f.spin) * 14}deg)`; }
  const f = foods.find(f => clock - f.born > .6);   // it takes a moment to notice
  if (f) {
    if (!f.side) f.side = Math.sign(f.x - axo.x) || 1;   // comes from one side and keeps its mouth towards the food
    axo.side = f.side; axo.target = [f.x - f.side * reach * .2, f.y - reach * .06]; const d = Math.hypot(axo.target[0] - axo.x, axo.target[1] - axo.y);
    if (d < axo.w * .4 && axo.look !== 'star') { axo.look = 'open'; axo.until = clock + .2; }
    if (d < axo.w * .07 + 14) { f.el.remove(); foods = foods.filter(o => o !== f); eat(f.name); }
  } else axo.side = 0, axo.target = pointer && !narrow() && pointer[1] > 90 ? pointer : null;
}

let last = 0;
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!paused && !still.matches) { clock += dt; axo.w = $('.tank .pet').offsetWidth; if (axo.seen) { feedStep(dt); axo.step(clock, dt); axo.draw(clock); } if (guest.seen) { guest.step(clock, dt); guest.draw(clock); } }
  requestAnimationFrame(tick);
}
const place = () => { for (const p of [axo, guest]) { p.place(); p.draw(0); } };
place(); addEventListener('resize', () => { if (still.matches || paused) place(); }); requestAnimationFrame(tick);

// Growing: 20 forms, each with the level where it starts and how big it looks next to the others
const FORMS = [[1, 'Speck', .2], [2, 'Larva', .34], [4, 'Hatchling', .5], [6, 'Juvenile', .66], [10, 'Adult', .8], [15, 'Elder', .88], [20, 'Coral', .9], [25, 'Reef', .91], [30, 'Jade', .92], [35, 'Ember', .93], [40, 'Tide', .94], [45, 'Storm', .95], [50, 'Starry', .96], [55, 'Nebula', .97], [60, 'Crystal', .98], [67, 'Aurora', .99], [75, 'Golden', 1], [82, 'Royal', 1.01], [90, 'Mythic', 1.02], [100, 'Legend', 1.04]];
const range = $('#age'), body = $('.stage i');
function show(i) {
  const [level, name, size] = FORMS[i]; body.style.backgroundPosition = `${i % 5 * 25}% ${Math.floor(i / 5) / 3 * 100}%`; body.style.transform = `scale(${size})`;
  $('.form b').textContent = name; $('.form span').textContent = `Level ${level}`; range.setAttribute('aria-valuetext', `Level ${level}, ${name}`);
}
let growing = 0; const stop = () => { clearInterval(growing); growing = 0; };
range.addEventListener('input', () => { stop(); show(+range.value); }); range.addEventListener('pointerdown', stop);
if (!still.matches) {
  range.value = 0; show(0);
  const watch = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; watch.disconnect(); growing = setInterval(() => { if (paused) return; range.value = +range.value + 1; show(+range.value); if (+range.value >= 19) stop(); }, 230); }, { threshold: .55 }); watch.observe($('.stage'));
}

// Care: one press helps, and the need comes back after a while
for (const b of all('.needs button')) b.addEventListener('click', () => {
  if (b.getAttribute('aria-disabled') === 'true') return;
  const li = b.closest('li'), img = li.querySelector('img'), h = li.querySelector('h3'), was = [img.src, h.textContent, img.alt];
  li.classList.add('done'); img.src = `img/mood-${b.dataset.mood}.webp`; h.textContent = b.dataset.says; img.alt = 'The pet looking happy'; b.setAttribute('aria-disabled', 'true');
  setTimeout(() => { li.classList.remove('done'); [img.src, h.textContent, img.alt] = was; b.removeAttribute('aria-disabled'); }, 4500);
});

// Pictures that change with a row of buttons
function chooser(buttons, change) { for (const b of buttons) b.addEventListener('click', () => { for (const o of buttons) o.setAttribute('aria-pressed', o === b); change(b); }); }
chooser(all('.pick button'), b => { const i = $('.screen img'); i.src = `img/game-${b.dataset.id}.webp`; i.alt = b.dataset.alt; $('.how').textContent = b.dataset.how; });
chooser(all('.rail button'), b => { const i = $('.mirror img'); i.src = b.querySelector('img').src; i.alt = b.dataset.alt; });

// Fetches the pictures behind the buttons ahead of time, so that a press shows them at once
addEventListener('load', () => { for (const src of [...all('.pick button').map(b => `game-${b.dataset.id}`), ...all('.needs button').map(b => `mood-${b.dataset.mood}`)]) new Image().src = `img/${src}.webp`; });
