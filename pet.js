/* Storyteller Pocket: pixel companion (1.9.6). A little pixel pet (a cat, or the main character
   of your chapter / book) that wanders along the bottom of the reading and writing pages.
   Pure drawing on this phone. It never goes online and never blocks taps, typing or scrolling. */
(function () {
  'use strict';
  const W = 20, H = 15;
  /* ---------- sprite pieces (facing right). b body, d shade, w light, p pink, e eye, n nose, m mouth ---------- */
  const HEAD = ['.b...b.', 'bpb.bpb', 'bbbbbbb', 'bebbbeb', 'bbbnbbb', '.bwwwb.'];
  const HEAD_BLINK = ['.b...b.', 'bpb.bpb', 'bbbbbbb', 'bdbbbdb', 'bbbnbbb', '.bwwwb.'];
  const HEAD_YAWN = ['.b...b.', 'bpb.bpb', 'bbbbbbb', 'bdbbbdb', 'bbbnbbb', '.bmmmb.'];
  const HEAD_EAR = ['.b....b', 'bpb.bpb', 'bbbbbbb', 'bebbbeb', 'bbbnbbb', '.bwwwb.'];   // one ear flicked
  const BODY = ['.bbbbbbbbb', 'bbdbbdbbbb', 'bbbbbbbbbb', 'bwwwwwwwbb', '.bbbbbbbb.'];
  const TAILS = [
    ['bb.', '.b.', '.b.', '.bb', '..b'],
    ['.bb', '.b.', '.b.', '.bb', '..b'],
    ['b..', 'b..', '.b.', '.bb', '..b'],
    ['...', '...', 'bbb', 'b.b', '..b'],
    ['...', '...', '...', 'bbb', '..b']
  ];
  const SIT_BODY = ['.bbbbbbb.', 'bbbdbbdbb', 'bbbbwwbbb', 'bbbbwwbbb', 'bbbbwwbbb', 'bbbbbbbbb', 'bwwbbbbww'];
  const SIT_TAIL = [['.....', 'b....', 'bb...', '.bbbb'], ['.....', '.....', 'bbb..', '.bbbb'], ['b....', 'b....', 'bb...', '.bbbb']];
  const LOAF = ['.....bb..b', '.bbbbbbbbbbpbbpb'.slice(0, 0) || '..bbbbbbb.', '.bdbbdbbbbb', 'bbbbbbbbbbb', 'bwwbbbbwwww'];
  const SLEEP = [
    '..........b...b.',
    '..bbbbbbbbbpbbpb',
    '.bbdbbdbbbbbbbbb',
    'bbbbbbbbbbbdbdbb',
    'bbbbbbbbbbbbnbbb',
    'bwwwwwwwwbbbwwwb'
  ];
  const SLEEP_TAIL = ['bb', 'bb'];
  const STRETCH = [
    '................',
    '..b.............',
    '.bbb............',
    'bbdbbbbbbbbbb...',
    'bbbbbbbbbbbbbbbb'.slice(0, 13) + 'bpb.',
    '.bbbbbbbbbbbbebb'.slice(0, 13) + 'bbbb',
    '.b.b.......wwbnb',
    '.b.b........wwww'
  ];
  const PAW = [['ww', 'ww'], ['.w', 'ww']];

  function grid() { const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill('.')); return g; }
  function put(g, rows, x, y) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c !== '.' && y + j >= 0 && y + j < H && x + i >= 0 && x + i < W) g[y + j][x + i] = c; } }); }
  function leg(g, x, top, len, far) { for (let j = 0; j < len; j++) { if (top + j < H) g[top + j][x] = j === len - 1 ? 'w' : (far ? 'd' : 'b'); } }

  const WALK = [[0, 0, 0, 0], [1, -1, -1, 1], [0, 0, 0, 0], [-1, 1, 1, -1]];
  const LIFT = [[0, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 0], [0, 1, 1, 0]];
  const RUN = [[-2, 2, 2, -2], [-1, 1, 1, -1], [2, -2, -2, 2], [1, -1, -1, 1]];
  function stand(o) {   // o: head variant, tail idx, leg frame, bob, run
    const g = grid(), by = o.bob || 0;
    put(g, TAILS[o.tail % TAILS.length], 0, 2 + by + (o.run ? 1 : 0));
    const lx = [4, 6, 9, 11], dx = o.run ? RUN[o.leg % 4] : WALK[o.leg % 4], lf = o.run ? [0, 0, 0, 0] : LIFT[o.leg % 4];
    for (let i = 0; i < 4; i++) leg(g, lx[i] + dx[i], 10 + by + (lf[i] ? 0 : 0), 3 - lf[i] - by, i < 2 ? i === 0 : i === 2);
    put(g, BODY, 3, 5 + by); put(g, o.head || HEAD, 11 + (o.hx || 0), 2 + by + (o.hy || 0));
    return g;
  }
  function sit(o) {
    const g = grid(); put(g, SIT_TAIL[o.tail % 3], 11, 9); put(g, SIT_BODY, 3, 6);
    put(g, o.head || HEAD, 4 + (o.hx || 0), 1 + (o.hy || 0));
    if (o.paw != null) put(g, PAW[o.paw], 9, 4 + (o.hy || 0));
    return g;
  }
  function sleep(o) { const g = grid(); put(g, SLEEP, 1, 6 + (o.bob || 0)); put(g, SLEEP_TAIL.map(r => r), 0, 10 + (o.bob || 0)); return g; }
  function stretch(o) {
    const g = grid(); put(g, TAILS[0], 0, 0); for (const x of [4, 6]) leg(g, x, 9, 4, x === 4);
    put(g, ['.bbbbbbbbb', 'bbdbbdbbbb', 'bbbbbbbbbb', 'bwwwwwwwbb'], 3, 4);
    put(g, ['bbbbbbbb', 'bbbbbbww'], 11, 11); put(g, HEAD_BLINK.slice(1), 10, 6); return g;
  }
  function jump(o) {
    const g = grid(); put(g, TAILS[3], 0, 2); put(g, BODY, 3, 4); put(g, HEAD, 11, 1);
    if (o.up) { for (let i = 0; i < 2; i++) { g[9][11 + i * 2] = 'b'; g[10][12 + i * 2] = 'w'; g[9][4 + i * 2] = 'b'; g[10][3 + i * 2] = 'w'; } } else { for (const x of [4, 6, 9, 11]) { g[9][x] = 'b'; g[10][x] = 'w'; } }
    return g;
  }

  /* ---------- the little person (main character) ---------- */
  const P_HEAD = ['.hhhhhh.', 'hhhhhhhh', 'hsssssh.'.replace('.', 's'), 'sessesss', 'ssssssss', '.ssmsss.'];
  function person(o, look) {
    const g = grid(), head = ['..hhhhhh..', '.hhhhhhhh.', '.hssssssh.', '.sessesss.', '.ssssssss.', '..ssmsss..'];
    if (o.blink) head[3] = '.sddsdds.'.slice(0, 9) + 's'.slice(0, 1);
    const long = look.long;
    const x = 4, y = (o.bob || 0);
    put(g, head, x, y);
    if (long) { put(g, ['h........h', 'h........h', 'h........h'], x - 0, y + 2); }
    put(g, ['.cccccccc.', 'cccccccccc', 'cccccccccc', 'cccccccccc', '.cccccccc.'], x, y + 6);
    const arm = o.wave ? 1 : 0;
    g[y + 7][x - 1 + 0] = 'c'; g[y + 8][x - 1] = 's'; g[y + 7 + (arm ? -3 : 0)][x + 10] = arm ? 's' : 'c'; g[y + 8 + (arm ? -3 : 0)][x + 10] = 's';
    const ly = y + 11;
    if (o.sit) { put(g, ['tttttttt', 'tttttttt'], x + 1, ly); }
    else { const d = [[0, 0], [-1, 1], [0, 0], [1, -1]][(o.leg || 0) % 4]; for (let j = 0; j < 3; j++) { g[ly + j][x + 3 + d[0]] = j === 2 ? 'k' : 't'; g[ly + j][x + 6 + d[1]] = j === 2 ? 'k' : 't'; if (j === 2) { g[ly + j][x + 4 + d[0]] = 'k'; g[ly + j][x + 7 + d[1]] = 'k'; } } }
    return g;
  }

  /* ---------- palettes ---------- */
  const FUR = {
    ginger: { b: '#ec9a4e', d: '#c46a2c', w: '#ffe5c4', p: '#ff9fb0' },
    grey: { b: '#9aa3ad', d: '#6f7882', w: '#e6eaee', p: '#ffa3b5' },
    black: { b: '#3b3a45', d: '#24232c', w: '#6a6878', p: '#ff8fa3' },
    white: { b: '#f2f0ee', d: '#cdc8c4', w: '#ffffff', p: '#ffb3c1' },
    cream: { b: '#f0d9a8', d: '#d1b57e', w: '#fff6df', p: '#ffa8b8' },
    calico: { b: '#f3eee6', d: '#d98a3d', w: '#ffffff', p: '#ff9fb0' }
  };
  const SKIN = { pale: '#f6d8c5', light: '#efc3a2', tan: '#d9a173', brown: '#a8693f', dark: '#6e4328' };
  const HAIR = { black: '#2a2430', brown: '#6a4328', blond: '#e8c46a', red: '#c4492a', white: '#ece8e4', grey: '#9a9aa4', blue: '#4a6ed0', pink: '#e87aa8', green: '#4aa86a', purple: '#8a5ad0', silver: '#c8ccd6' };
  const OUT = '#2a1f2d';
  function colorsFor(kind, st) {
    if (kind === 'cat') { const f = FUR[st.fur] || FUR.ginger; return Object.assign({ o: OUT, e: '#26232f', n: '#ff7a95', m: '#c4405a' }, f); }
    const lk = st.look || {}; return { o: OUT, h: lk.hair || HAIR.brown, s: lk.skin || SKIN.light, e: lk.eye || '#2a2730', d: '#2a2730', m: '#b5524a', c: lk.cloth || '#4a6ed0', t: lk.pants || '#3a3a52', k: '#2a2730' };
  }
  function outline(g) {
    const h = g.length, w = g[0].length, o = g.map(r => r.slice());
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === '.') {
      if ((y > 0 && g[y - 1][x] !== '.') || (y < h - 1 && g[y + 1][x] !== '.') || (x > 0 && g[y][x - 1] !== '.') || (x < w - 1 && g[y][x + 1] !== '.')) o[y][x] = 'o';
    }
    return o;
  }
  const cache = {};
  function draw(cv, g, cols, scale) {
    const og = outline(g), c = cv.getContext('2d'); cv.width = W * scale; cv.height = H * scale; c.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = og[y][x]; if (k !== '.' && cols[k]) { c.fillStyle = cols[k]; c.fillRect(x * scale, y * scale, scale, scale); } }
  }

  /* ---------- behaviour ---------- */
  const ST = { on: true, kind: 'cat', fur: 'ginger', name: 'Mochi', size: 4, energy: 'normal', where: 'both', follow: 'chapter' };
  let el, cv, bubble, zz, state, until, px = 60, py = 0, dir = 1, tx = null, frame = 0, tick = 0, lastTouch = 0, lastType = 0, lastTap = { x: 0, y: 0 }, look = null, lookKey = '', timer = 0, started = false;
  const S = { boot: false };
  const ENERGY = { calm: 0.5, normal: 1, playful: 1.7 };
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setState(s, ms) { state = s; until = Date.now() + ms; frame = 0; }
  function think() {
    const e = ENERGY[ST.energy] || 1, now = Date.now(), idle = now - Math.max(lastTouch, lastType);
    if (reduce()) { setState('sit', 4000); return; }
    if (now - lastType < 2500 && ST.kind === 'cat') { setState(Math.random() < .5 ? 'sit' : 'watch', 2500); return; }
    if (idle > 45000 / e && state !== 'sleep' && ST.kind === 'cat') { setState('sleep', rnd(15000, 30000)); return; }
    if (idle > 60000 / e && state !== 'sleep' && ST.kind !== 'cat') { setState('sleep', rnd(12000, 24000)); return; }
    const r = Math.random();
    if (ST.kind === 'cat') {
      if (r < .30 * e) { tx = rnd(20, vw() - 20 - sw()); setState(Math.random() < .25 * e ? 'run' : 'walk', 9000); }
      else if (r < .45) setState('sit', rnd(3000, 7000));
      else if (r < .57) setState('groom', rnd(2500, 4500));
      else if (r < .64) setState('stretch', 2200);
      else if (r < .70) setState('yawn', 1800);
      else if (r < .70 + .08 * e) setState('jump', 900);
      else setState('sit', rnd(2500, 5000));
    } else {
      if (r < .45 * e) { tx = rnd(20, vw() - 20 - sw()); setState('walk', 9000); }
      else if (r < .65) setState('sit', rnd(3000, 6000));
      else if (r < .75) setState('wave', 1800);
      else setState('stand', rnd(2500, 5000));
    }
  }
  const vw = () => (window.innerWidth || 360), sw = () => W * ST.size;

  function pose() {
    const cat = ST.kind === 'cat', f = frame, t = tick;
    const tail = (Math.floor(t / 6) % 2) ? 0 : 1;
    if (cat) {
      switch (state) {
        case 'walk': return stand({ leg: f, tail: 2 + (Math.floor(t / 5) % 2), bob: (f % 2) ? 1 : 0 });
        case 'run': return stand({ leg: f, tail: 3, bob: (f % 2) ? 1 : 0, run: true });
        case 'watch': return sit({ tail: tail, head: t % 12 < 6 ? HEAD : HEAD_EAR, hy: 0 });
        case 'groom': return sit({ tail: 1, head: HEAD_BLINK, hy: 1, paw: Math.floor(t / 3) % 2 });
        case 'yawn': return sit({ tail: 1, head: HEAD_YAWN });
        case 'stretch': return stretch({});
        case 'jump': return jump({ up: Date.now() - (until - 900) < 450 });
        case 'sleep': return sleep({ bob: Math.floor(t / 14) % 2 });
        default: { const blink = t % 40 > 37; return sit({ tail: tail, head: blink ? HEAD_BLINK : (t % 70 > 64 ? HEAD_EAR : HEAD) }); }
      }
    }
    const lk = look || {};
    switch (state) {
      case 'walk': return person({ leg: f, bob: (f % 2) ? 1 : 0 }, lk);
      case 'sit': return person({ sit: true, blink: t % 40 > 37 }, lk);
      case 'wave': return person({ wave: Math.floor(t / 3) % 2, leg: 0 }, lk);
      case 'sleep': return person({ sit: true, blink: true, bob: Math.floor(t / 14) % 2 }, lk);
      default: return person({ leg: 0, blink: t % 40 > 37 }, lk);
    }
  }
  function keyOf() { return [ST.kind, ST.fur, ST.size, JSON.stringify(look || {})].join('|'); }
  function paint() {
    const g = pose(); const sig = keyOf() + '|' + g.map(r => r.join('')).join('');
    if (cv._sig === sig) return; cv._sig = sig;
    draw(cv, g, colorsFor(ST.kind, { fur: ST.fur, look }), ST.size);
  }
  function wanted() {
    if (!ST.on) return false;
    const rd = document.getElementById('reader'), ed = document.getElementById('ed'), rdv = document.querySelector('#view .read');
    const reading = !!(rd || (rdv && !ed)), writing = !!ed;
    if (ST.where === 'reading') return reading; if (ST.where === 'writing') return writing; return reading || writing;
  }
  function floorY() {
    const vv = window.visualViewport, h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
    const tabs = document.getElementById('tabs'), tabsUp = tabs && tabs.getClientRects().length > 0 && getComputedStyle(tabs).visibility !== 'hidden';
    const rd = document.getElementById('reader'); const foot = rd ? rd.querySelector('.rdfoot') : null;
    let bottom = top + h - 8;
    if (!vv || Math.abs(h - window.innerHeight) < 80) { if (foot) bottom = foot.getBoundingClientRect().top - 2; else if (tabsUp) bottom = tabs.getBoundingClientRect().top - 4; }
    return bottom - H * ST.size + 3 * ST.size;
  }
  function step() {
    tick++;
    const show = wanted(); if (el.hidden === show) { el.hidden = !show; if (show) { refreshLook(); if (!state) setState('sit', 2000); } }
    if (!show || document.hidden) return;
    const now = Date.now(), e = ENERGY[ST.energy] || 1;
    if (now >= until || (state === 'walk' || state === 'run') && tx === null) think();
    if (state === 'walk' || state === 'run') {
      const sp = (state === 'run' ? 5.2 : 2.2) * e * (ST.size / 4); if (tx !== null) { const d = tx - px; dir = d >= 0 ? 1 : -1; if (Math.abs(d) <= sp) { tx = null; setState(pick(['sit', 'sit', 'groom', 'stand']), 3000); } else px += sp * dir; }
      if (tick % (state === 'run' ? 2 : 3) === 0) frame = (frame + 1) % 4;
    }
    px = Math.max(0, Math.min(vw() - sw(), px)); py = floorY();
    el.style.transform = 'translate3d(' + Math.round(px) + 'px,' + Math.round(py) + 'px,0)';
    cv.style.transform = dir < 0 ? 'scaleX(-1)' : 'none';
    zz.hidden = state !== 'sleep'; zz.style.left = (dir > 0 ? 10 : 2) * ST.size + 'px';
    paint();
  }
  function refreshLook() {
    if (ST.kind !== 'story' && ST.kind !== 'character') { return; }
  }
  async function loadLook() {
    if (ST.kind !== 'character' || !PocketPet.provide) return;
    try { const r = await PocketPet.provide(ST.follow); const k = r ? r.name + JSON.stringify(r.look) : ''; if (k !== lookKey) { lookKey = k; look = r && r.look; PocketPet.who = r && r.name; if (cv) cv._sig = ''; } } catch (e) { }
  }
  function onTap(ev) {
    ev.preventDefault(); ev.stopPropagation(); lastTouch = Date.now(); const cat = ST.kind === 'cat';
    setState(cat ? (state === 'sleep' ? 'stretch' : pick(['jump', 'yawn', 'sit'])) : 'wave', cat ? 1500 : 1800);
    bubble.textContent = cat ? pick(['mrrp!', 'meow', '♥', 'prrr…', 'mew!']) : (PocketPet.who || ST.name);
    bubble.hidden = false; bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop'); clearTimeout(bubble._t); bubble._t = setTimeout(() => { bubble.hidden = true; }, 1500);
    if (cat) hearts();
  }
  function hearts() {
    for (let i = 0; i < 3; i++) { const h = document.createElement('i'); h.className = 'pheart'; h.textContent = '♥'; h.style.left = (6 + i * 5) * ST.size / 2 + 'px'; h.style.animationDelay = i * 120 + 'ms'; el.appendChild(h); setTimeout(() => h.remove(), 1400); }
  }
  function build() {
    el = document.createElement('div'); el.id = 'pet'; el.hidden = true;
    cv = document.createElement('canvas'); cv.id = 'petcv'; bubble = document.createElement('span'); bubble.className = 'pbub'; bubble.hidden = true; zz = document.createElement('span'); zz.className = 'pzz'; zz.hidden = true; zz.innerHTML = '<b>z</b><b>z</b><b>z</b>';
    el.append(cv, bubble, zz); document.body.appendChild(el);
    cv.addEventListener('pointerdown', onTap);
    const typed = () => { lastType = Date.now(); if (state === 'sleep') setState('sit', 1500); };
    document.addEventListener('input', typed, true); document.addEventListener('keydown', typed, true);
    const touched = e => { if (!el.contains(e.target)) { lastTouch = Date.now(); if (state === 'sleep') setState('stretch', 1800); if (e.touches || e.clientX != null) { const p = e.touches && e.touches[0] || e; lastTap = { x: p.clientX, y: p.clientY }; if (Math.random() < .12 && ST.kind === 'cat' && wanted() && state !== 'sleep') { tx = Math.max(0, Math.min(vw() - sw(), lastTap.x - sw() / 2)); setState('walk', 8000); } } } };
    document.addEventListener('touchstart', touched, { passive: true }); document.addEventListener('pointerdown', touched, { passive: true });
    px = vw() * .55;
  }
  function loop() { clearInterval(timer); timer = setInterval(() => { try { step(); } catch (e) { } }, 110); setInterval(loadLook, 4000); }

  const PocketPet = {
    FUR, SKIN, HAIR, ST, provide: null, who: '',
    start(opts) { Object.assign(ST, opts || {}); if (!started) { started = true; build(); loop(); } this.apply(); },
    apply(opts) { Object.assign(ST, opts || {}); if (!el) return; cv._sig = ''; lookKey = ''; look = null; if (ST.kind === 'cat') { PocketPet.who = ST.name; } else loadLook(); setState('sit', 1500); },
    cfg() { return Object.assign({}, ST); },
    draw(canvas, kind, st, scale, poseName) { const old = Object.assign({}, ST); const g = kind === 'cat' ? sit({ tail: 0, head: HEAD }) : person({ leg: 0 }, st.look || {}); draw(canvas, g, colorsFor(kind, st), scale); },
    _frames() { const out = {}; const mk = (n, g) => out[n] = g; mk('walk0', stand({ leg: 0, tail: 2 })); mk('walk1', stand({ leg: 1, tail: 2, bob: 1 })); mk('walk3', stand({ leg: 3, tail: 3, bob: 1 })); mk('run0', stand({ leg: 0, tail: 3, run: true })); mk('run2', stand({ leg: 2, tail: 3, run: true, bob: 1 })); mk('sit', sit({ tail: 0 })); mk('blink', sit({ tail: 1, head: HEAD_BLINK })); mk('groom', sit({ tail: 1, head: HEAD_BLINK, hy: 1, paw: 0 })); mk('yawn', sit({ tail: 1, head: HEAD_YAWN })); mk('stretch', stretch({})); mk('sleep', sleep({})); mk('jump', jump({ up: true })); return out; },
    _person(look) { const o = {}; o.stand = person({ leg: 0 }, look); o.walk = person({ leg: 1, bob: 1 }, look); o.sit = person({ sit: true }, look); o.wave = person({ wave: 1 }, look); return o; },
    _colors: colorsFor, _outline: outline, _W: W, _H: H
  };
  window.PocketPet = PocketPet;
})();
