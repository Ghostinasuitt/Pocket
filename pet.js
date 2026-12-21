/* Storyteller Pocket: pixel companions (1.9.7).
   Detailed pixel pets (cat, dog, fox, bunny) and a little person modelled on your main character.
   Everything is drawn on this phone from simple shapes. It never goes online and never blocks taps, typing or scrolling. */
(function () {
  'use strict';
  const OUT = '#2b1d27';
  /* ================= tiny pixel rasteriser ================= */
  const K = 2;
  class Gr { constructor(w, h) { this.K = K; this.w = w * K; this.h = h * K; this.a = new Array(this.w * this.h).fill(null); }
    set(x, y, k) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.a[y * this.w + x] = k; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.a[y * this.w + x] : null; } }
  function cap(g, x1, y1, x2, y2, r1, r2, fn) {
    x1 *= K; y1 *= K; x2 *= K; y2 *= K; r1 *= K; r2 *= K;
    const mnx = Math.floor(Math.min(x1 - r1, x2 - r2)), mxx = Math.ceil(Math.max(x1 + r1, x2 + r2)), mny = Math.floor(Math.min(y1 - r1, y2 - r2)), mxy = Math.ceil(Math.max(y1 + r1, y2 + r2));
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1e-6;
    for (let y = mny; y <= mxy; y++) for (let x = mnx; x <= mxx; x++) {
      const px = x + .5, py = y + .5; let t = ((px - x1) * dx + (py - y1) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = x1 + dx * t, cy = y1 + dy * t, r = r1 + (r2 - r1) * t, ox = px - cx, oy = py - cy;
      if (ox * ox + oy * oy <= r * r) { const k = fn(ox / r, oy / r, (px - x1) / K, (py - y1) / K, t, px / K, py / K); if (k) g.set(x, y, k); }
    }
  }
  function ell(g, cx, cy, rx, ry, fn) {
    cx *= K; cy *= K; rx *= K; ry *= K;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry; if (nx * nx + ny * ny <= 1) { const k = fn(nx, ny, (x + .5 - cx) / K, (y + .5 - cy) / K, 0, (x + .5) / K, (y + .5) / K); if (k) g.set(x, y, k); }
    }
  }
  function poly(g, pts0, fn) {
    const pts = pts0.map(p => [p[0] * K, p[1] * K]); let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9; pts.forEach(p => { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); });
    for (let y = Math.floor(mny); y <= Math.ceil(mxy); y++) for (let x = Math.floor(mnx); x <= Math.ceil(mxx); x++) {
      const px = x + .5, py = y + .5; let ins = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a[1] > py) !== (b[1] > py)) && (px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0])) ins = !ins; }
      if (ins) { const k = fn(0, (py - mny) / (mxy - mny || 1) * 2 - 1, (px - pts[0][0]) / K, (py - pts[0][1]) / K, (py - mny) / (mxy - mny || 1), px / K, py / K); if (k) g.set(x, y, k); }
    }
  }
  // paint one "design pixel" (K x K physical pixels) or a small rectangle in design units
  function blk(g, x, y, k, w, h) { w = w || 1; h = h || 1; for (let j = Math.floor(y * K); j < Math.floor((y + h) * K); j++) for (let i = Math.floor(x * K); i < Math.floor((x + w) * K); i++) g.set(i, j, k); }
  function dot(g, x, y, k) { g.set(Math.round(x * K), Math.round(y * K), k); }
  const KEYS = [['d', 'b', 'l'], ['x', 'y', 'z'], ['v', 'w', 'u'], ['1', '2', '3'], ['4', '5', '6']];
  const tone = (nx, ny, j) => { const t = -(nx * .5 + ny * .65) + (j || 0); return t > .42 ? 2 : t < -.3 ? 0 : 1; };
  const lay = (L, nx, ny, dim, j) => KEYS[L][dim ? 0 : tone(nx, ny, j)];
  const jit = (px, py) => (((Math.floor(px * K) + Math.floor(py * K)) & 1) ? .07 : -.07);
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = v => v * v * (3 - 2 * v); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return (a + (b - a) * s(xf)) * (1 - s(yf)) + (c + (d - c) * s(xf)) * s(yf); };
  /* ================= coats ================= */
  const MARKS = {
    none: () => 0,
    tabby: (p, lx, ly, u, nx, ny) => {
      if (p === 'body') return ny < .45 && Math.floor((lx + ly * .45 + 40) / 2.4) % 2 === 0 ? 1 : 0;
      if (p === 'leg') return u > .12 && Math.floor(u * 7) % 2 === 1 ? 1 : 0;
      if (p === 'tail') return Math.floor(u * 10) % 2 === 1 ? 1 : 0;
      if (p === 'neck') return ny < .2 && Math.floor((lx + 40) / 2.4) % 2 === 0 ? 1 : 0;
      if (p === 'head') return (ly < -2.6 && Math.abs(Math.round(lx * .55)) % 2 === 1 && ly > -5.5) || (ly > -.3 && ly < 1 && lx < -1.5 && Math.floor(lx) % 2 === 0) ? 1 : 0;
      if (p === 'ear') return 1; return 0; },
    calico: (p, lx, ly, u, nx, ny) => { if (p === 'leg') return u > .72 ? 0 : (noise(lx * .3 + 9, u * 2) > .66 ? 1 : 0); if (p === 'tail') return u < .5 ? 2 : 0; const n = noise(lx * .2 + 3.3, ly * .2 + 7.1); return n > .62 ? 1 : n < .3 ? 2 : 0; },
    tux: (p, lx, ly, u, nx, ny) => { if (p === 'neck') return nx > -.1 ? 2 : 0; if (p === 'body') return ny > .15 && lx > 8 ? 2 : (ny > .55 ? 2 : 0); if (p === 'leg') return u > .78 ? 2 : 0; if (p === 'head') return (lx > 2.2 && ly > -.8) || (Math.abs(lx - .8) < 1.1 && ly < -.6 && ly > -5.5) ? 2 : 0; return 0; },
    points: (p, lx, ly, u) => { if (p === 'ear') return 1; if (p === 'head') return (lx - 3) * (lx - 3) / 20 + (ly + .5) * (ly + .5) / 14 < 1 ? 1 : 0; if (p === 'leg') return u > .5 ? 1 : 0; if (p === 'tail') return u > .25 ? 1 : 0; return 0; },
    spots: (p, lx, ly, u) => noise(lx * .45 + 5, (p === 'leg' ? u * 6 : ly) * .45 + 2) > .7 ? 1 : 0,
    fox: (p, lx, ly, u, nx, ny) => { if (p === 'leg') return u > .45 ? 1 : 0; if (p === 'ear') return 1; if (p === 'tail') return u > .8 ? 2 : 0; if (p === 'neck') return nx > -.1 ? 2 : 0; if (p === 'head') return ly > 1 && lx > -1 ? 2 : 0; if (p === 'muzzle') return 2; return 0; },
    husky: (p, lx, ly, u, nx, ny) => { if (p === 'head') return (ly > 0 && lx > -1) || (ly > -2 && lx > 3) ? 2 : (ly < -2.5 && Math.abs(lx) < 1.2 ? 2 : 0); if (p === 'muzzle') return 2; if (p === 'neck') return nx > -.2 ? 2 : 0; if (p === 'leg') return u > .6 ? 2 : 0; if (p === 'tail') return u > .7 ? 2 : 0; return 0; },
    bunny: (p, lx, ly, u) => { if (p === 'ear') return 0; if (p === 'head') return Math.abs(lx - 2) < 2.4 && ly < -1 ? 2 : 0; if (p === 'tail') return 2; return 0; }
  };
  const COATS = {
    cat: {
      ginger: { name: 'Ginger', L: ['#ec9a4e', '#c9692c', '#ffe5c4'], mark: 'tabby', belly: 2, eye: '#6fcf6a' },
      grey: { name: 'Grey tabby', L: ['#9aa3ad', '#6a737e', '#eef1f4'], mark: 'tabby', belly: 2, eye: '#e6c84a' },
      black: { name: 'Black', L: ['#3a3944', '#3a3944', '#7a7886'], mark: 'none', belly: null, eye: '#f0c030' },
      white: { name: 'White', L: ['#f4f2f0', '#d6d9e6', '#ffffff'], mark: 'none', belly: null, eye: '#5aa6e8' },
      cream: { name: 'Cream', L: ['#f0d9a8', '#d2a867', '#fff6df'], mark: 'tabby', belly: 2, eye: '#7fc86a' },
      calico: { name: 'Calico', L: ['#f6f2ec', '#e58d3d', '#3a3540'], mark: 'calico', belly: null, eye: '#d9b040' },
      tux: { name: 'Tuxedo', L: ['#34323d', '#34323d', '#f6f4f0'], mark: 'tux', belly: null, eye: '#dcc040' },
      siamese: { name: 'Siamese', L: ['#efdcb8', '#6a4a3a', '#fff6e6'], mark: 'points', belly: null, eye: '#4aa8f0' },
      brown: { name: 'Brown tabby', L: ['#a97c50', '#6b4a2c', '#e0c49a'], mark: 'tabby', belly: 2, eye: '#d8b030' }
    },
    dog: {
      golden: { name: 'Golden', L: ['#e0a94e', '#b97a2c', '#fbe3b0'], mark: 'none', belly: 2, eye: '#3a2a22' },
      brown: { name: 'Chocolate', L: ['#7a4a2c', '#553220', '#c9a27a'], mark: 'none', belly: 2, eye: '#2a1c16' },
      dalmatian: { name: 'Dalmatian', L: ['#f6f3ee', '#2f2d34', '#ffffff'], mark: 'spots', belly: null, eye: '#2a1c16' },
      husky: { name: 'Husky', L: ['#7d8794', '#4c5560', '#f6f6f8'], mark: 'husky', belly: 2, eye: '#6ab8f0' },
      black: { name: 'Black', L: ['#34333d', '#34333d', '#6e6c78'], mark: 'none', belly: null, eye: '#2a1c16' }
    },
    fox: {
      red: { name: 'Red fox', L: ['#e5772f', '#3b2a24', '#fbf0e2'], mark: 'fox', belly: null, eye: '#2a1c16' },
      arctic: { name: 'Arctic fox', L: ['#f2f4f8', '#a9b4c6', '#ffffff'], mark: 'none', belly: null, eye: '#2a1c16' }
    },
    bunny: {
      white: { name: 'White', L: ['#f6f2f0', '#d8c9cd', '#ffd9e2'], mark: 'none', belly: null, eye: '#d84a5a' },
      brown: { name: 'Brown', L: ['#a67a52', '#6b4a2c', '#f0dcc0'], mark: 'bunny', belly: 2, eye: '#2a1c16' },
      grey: { name: 'Grey', L: ['#9ea3ad', '#6a6f7a', '#f0f2f6'], mark: 'bunny', belly: 2, eye: '#2a1c16' },
      spotted: { name: 'Spotted', L: ['#f6f2f0', '#6b4a2c', '#ffd9e2'], mark: 'spots', belly: null, eye: '#2a1c16' }
    }
  };
  const SPECIES = { cat: 'Cat', dog: 'Dog', fox: 'Fox', bunny: 'Bunny' };
  const mixh = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = i => Math.round(((A >> i) & 255) * (1 - t) + ((B >> i) & 255) * t); return '#' + ((1 << 24) + (c(16) << 16) + (c(8) << 8) + c(0)).toString(16).slice(1); };
  const tri = h => [mixh(h, '#2b1d27', .3), h, mixh(h, '#ffffff', .24)];
  /* ================= quadruped pets ================= */
  const GW = 40, GH = 35, GND = 29, GND0 = 29, DYQ = 3;
  const SP = {
    cat: { rr: 6, cr: 6.2, hr: 6.4, lr: 1.9, ear: 'point', muzzle: 0, tail: { len: 15, r0: 1.8, r1: 1.2 }, whisk: true },
    dog: { rr: 6.4, cr: 6.9, hr: 6.2, lr: 2.3, ear: 'floppy', muzzle: 1, tail: { len: 10, r0: 2.2, r1: 1.4 }, whisk: false },
    fox: { rr: 5.4, cr: 5.6, hr: 5.6, lr: 1.6, ear: 'tall', muzzle: 1, tail: { len: 13, r0: 3.4, r1: 2.8 }, whisk: true },
    bunny: { rr: 6.8, cr: 5.8, hr: 5.6, lr: 2, ear: 'long', muzzle: 0, tail: { len: 3, r0: 2.4, r1: 2.4 }, whisk: true }
  };
  function tailPts(base, ang, curl, wag, ph, n, len, r0, r1) {
    const out = [{ x: base[0], y: base[1], r: r0 }]; let x = base[0], y = base[1], a = ang;
    for (let i = 1; i <= n; i++) { a += curl / n + wag * Math.sin(ph - i * .55) * (i / n) * .35; x += -Math.cos(a) * len / n; y += -Math.sin(a) * len / n; out.push({ x, y, r: r0 + (r1 - r0) * i / n }); }
    return out;
  }
  function ik(hx, hy, fx, fy, l1, l2, sign) {
    let dx = fx - hx, dy = fy - hy, d = Math.hypot(dx, dy); const mx = l1 + l2 - .01; if (d > mx) { fx = hx + dx / d * mx; fy = hy + dy / d * mx; dx = fx - hx; dy = fy - hy; d = mx; }
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), mxp = hx + dx * a / d, myp = hy + dy * a / d;
    return [mxp + sign * h * dy / d, myp - sign * h * dx / d, fx, fy];
  }
  function skeleton(sp, pose, f, t) {
    const S = SP[sp]; const rump = [12, 17], chest = [24, 17], head = [31, 11.5]; let look = 'open', legs = [], tail = null, mouth = 0, eyeDx = 0, earTw = 0, earFlip = 0, tongue = 0, belly = 0, rr = S.rr, cr = S.cr, flat = 0, tail2 = null, hop = false;
    const hipN = [rump[0], 20.5], hipF = [chest[0], 20.5];
    const leg = (hx, hy, fx, fy, far, hind, rad) => { legs.push({ hx, hy, fx, fy, far, hind, r: rad || S.lr }); };
    const stand = (bx, by) => { };
    const tl = (b, a, c, w, ph) => { tail = tailPts(b, a, c, w, ph, 7, S.tail.len, S.tail.r0, S.tail.r1); };
    const sw = t / 5, ph6 = f / 12;
    switch (pose) {
      case 'walk': case 'trot': {
        const sp2 = pose === 'trot' ? 1.2 : 1; const bob = Math.abs(Math.sin(ph6 * 2 * Math.PI)) * 1;
        if (sp === 'bunny') { const p = (f % 12) / 12, h = Math.sin(Math.PI * p) * 4; rump[1] -= h * .6; chest[1] -= h; head[1] -= h * 1.1; const up = h > 1.2;
          leg(rump[0] + 1, 20.5, rump[0] + (up ? -6 : 3), up ? GND - h : GND, true, true); leg(rump[0] + 2, 20.5, rump[0] + (up ? -4 : 5), up ? GND - h : GND, false, true);
          leg(chest[0], 20.5, chest[0] + (up ? 5 : 2), up ? GND - h - 2 : GND, true, false); leg(chest[0] + 1, 20.5, chest[0] + (up ? 7 : 4), up ? GND - h - 3 : GND, false, false);
          tl([rump[0] - 7, rump[1] - 1], 0, 0, 0, 0); break; }
        rump[1] -= bob * .8; chest[1] -= bob * .8; head[1] -= bob * (.6 + .3 * Math.sin(ph6 * 6.28));
        const L = (hx, off, far, hind) => { const th = 2 * Math.PI * (ph6 + off); leg(hx, 20.5 - bob * .8, hx + 1 + 4.5 * sp2 * Math.cos(th), GND - Math.max(0, -Math.sin(th)) * 3.5, far, hind); };
        L(rump[0], .5, true, true); L(chest[0], 0, true, false); L(rump[0] + 1, 0, false, true); L(chest[0] + 1, .5, false, false);
        tl([rump[0] - 5, rump[1] - 1.5], .45, .5, 1.1, sw * 2); earTw = (f % 12 === 4) ? 1 : 0; break; }
      case 'run': {
        const T = [[10, 5, -10, 4, -3], [5, 2, -4, 2, -1.5], [-3, 0, 6, 0, 1], [3, 2, -1, 1, -1.5]], fq = (f % 8) / 2, i0 = Math.floor(fq) % 4, fr = fq - Math.floor(fq), A0 = T[i0], A1 = T[(i0 + 1) % 4], T0 = A0.map((v, k) => v + (A1[k] - v) * fr), yy = T0[4];
        rump[1] += yy; chest[1] += yy; head[0] += 2; head[1] += yy - .5; rump[0] -= 1;
        leg(chest[0], 20 + yy, chest[0] + T0[0] - 1, GND - T0[1], true, false); leg(rump[0], 20 + yy, rump[0] + T0[2] + 1, GND - T0[3], true, true);
        leg(chest[0] + 1, 20 + yy, chest[0] + T0[0] + 2, GND - T0[1], false, false); leg(rump[0] + 1, 20 + yy, rump[0] + T0[2] + 3, GND - T0[3], false, true);
        if (sp === 'bunny') tl([rump[0] - 7, rump[1]], 0, 0, 0, 0); else tl([rump[0] - 5, rump[1] - 2], .15, .15, .8, sw * 3); earTw = 2; look = 'open'; break; }
      case 'stand': { const b = f % 2 ? .5 : 0; cr += b * .5; head[1] -= b * .4; leg(rump[0], 20.5, rump[0] + 1, GND, true, true); leg(chest[0], 20.5, chest[0] + 1, GND, true, false); leg(rump[0] + 1, 20.5, rump[0] + 2, GND, false, true); leg(chest[0] + 1, 20.5, chest[0] + 2, GND, false, false);
        tl([rump[0] - 5, rump[1] - 1.5], .6, .55, .9, sw); earTw = f % 7 === 3 ? 1 : 0; break; }
      case 'sit': case 'watch': case 'purr': case 'groom': case 'yawn': case 'wash': case 'scratch': {
        rump[0] = 15; rump[1] = 23.5; rr = S.rr + 1; chest[0] = 25; chest[1] = 16; cr = S.cr - .8; head[0] = 27.8; head[1] = 9.3; const b = f % 2 ? .4 : 0; head[1] -= b * .5;
        leg(rump[0] + 2, 25, 23.5, GND - .4, true, true, S.lr + .2); leg(26, 19, 27.5, GND, true, false); leg(rump[0] + 3, 25, 24.5, GND - .4, false, true, S.lr + .2); leg(25, 19, 25.8, GND, false, false);
        tl([rump[0] - 6, 26.5], .05, sp === 'bunny' ? 0 : .6, 1.6, sw * 1.2);
        if (pose === 'watch') { eyeDx = 1; earTw = Math.floor(t / 8) % 3 === 0 ? 1 : 0; }
        if (pose === 'purr') { look = 'happy'; mouth = 0; belly = 0; }
        if (pose === 'groom' || pose === 'wash') { head[0] = 28.8; head[1] = 11.2; look = 'closed'; const k = f % 4; const px = 31 + (k === 1 ? 1 : k === 3 ? -.5 : 0), py = 14.2 - (k === 1 ? 2 : k === 3 ? 1 : 0) - (pose === 'wash' ? 1.5 : 0); legs.splice(3, 1); legs.push({ hx: 25.5, hy: 18, fx: px, fy: py, far: false, hind: false, r: S.lr + .1, paw: true }); tongue = k === 1 || k === 2 ? 1 : 0; }
        if (pose === 'yawn') { head[1] = 8.2; head[0] = 28.5; look = 'closed'; mouth = f % 4 === 3 ? 1 : 2; }
        if (pose === 'scratch') { head[1] = 9.6; look = 'closed'; const k = f % 2; legs.splice(2, 1); legs.push({ hx: rump[0] + 3, hy: 24.5, fx: 24.5 + k * 1.5, fy: 17 + k * 3, far: false, hind: true, r: S.lr, paw: true }); }
        break; }
      case 'loaf': { rump[0] = 13; rump[1] = 24.4; rr = S.rr - .2; chest[0] = 23.5; chest[1] = 24.6; cr = S.cr - .4; head[0] = 29.5; head[1] = 20.8; look = f % 40 > 36 ? 'closed' : 'open';
        legs.push({ hx: 27, hy: 27, fx: 33.5, fy: 28.6, far: true, hind: false, r: S.lr, flat: true }); legs.push({ hx: 26, hy: 27.4, fx: 35, fy: 29, far: false, hind: false, r: S.lr, flat: true });
        tl([rump[0] - 5, 26], 0, sp === 'bunny' ? 0 : .5, .5, sw); break; }
      case 'sleep': { rump[0] = 13; rump[1] = 24.2; rr = S.rr + 1 + (f % 2) * .5; chest[0] = 21; chest[1] = 24.8; cr = S.cr + .8 + (f % 2) * .4; head[0] = 27.2; head[1] = 25.2; look = 'closed'; earTw = 0;
        legs.push({ hx: 28, hy: 27.6, fx: 34, fy: 28.8, far: false, hind: false, r: S.lr, flat: true });
        tail2 = [{ x: 7, y: 24, r: S.tail.r0 }, { x: 6.2, y: 27.4, r: S.tail.r0 }, { x: 10, y: 29.2, r: S.tail.r0 }, { x: 17, y: 29.6, r: S.tail.r0 - .1 }, { x: 24, y: 29.4, r: S.tail.r1 }]; if (sp === 'bunny') tail2 = [{ x: 6, y: 25, r: 2.4 }]; break; }
      case 'stretch': { const k = f % 2; rump[0] = 11; rump[1] = 14.5 - k; rr = S.rr - .3; chest[0] = 22.5; chest[1] = 21.5 + k * .5; cr = S.cr - .2; head[0] = 29.8; head[1] = 24.6 + k * .5; look = 'closed'; flat = 1;
        leg(rump[0] + 1, 18, rump[0] + 2, GND, true, true); leg(rump[0] + 2, 18, rump[0] + 3.5, GND, false, true);
        legs.push({ hx: 24, hy: 24, fx: 35.5, fy: 28.6, far: true, hind: false, r: S.lr, flat: true }); legs.push({ hx: 24.5, hy: 25, fx: 37, fy: 29, far: false, hind: false, r: S.lr, flat: true });
        tl([rump[0] - 5, rump[1] - 1], 1.0, .2, .6, sw); break; }
      case 'crouch': { const wg = Math.sin(t * 1.3) * 1.2; rump[0] = 12 + wg; rump[1] = 21; rr = S.rr - .4; chest[0] = 23; chest[1] = 23.4; cr = S.cr - .5; head[0] = 30; head[1] = 20; look = 'wide';
        leg(rump[0] + 1, 24, rump[0] + 3, GND, true, true); leg(rump[0] + 2, 24, rump[0] + 5, GND, false, true);
        legs.push({ hx: 25, hy: 26, fx: 32, fy: 28.6, far: true, hind: false, r: S.lr, flat: true }); legs.push({ hx: 24.5, hy: 26.4, fx: 33.5, fy: 29, far: false, hind: false, r: S.lr, flat: true });
        tl([rump[0] - 5, rump[1]], .15, .1, 1.8, t * .9); earTw = 2; break; }
      case 'jump': { const k = f % 3; rump[0] = 11; rump[1] = k === 1 ? 16 : 14; chest[0] = 23; chest[1] = k === 1 ? 15.5 : 12.5; head[0] = 31; head[1] = k === 1 ? 10 : 7; look = 'wide';
        leg(rump[0], 18, rump[0] - 7 + (k === 1 ? 6 : 0), rump[1] + 11 + (k === 1 ? -2 : 0), true, true); leg(rump[0] + 1, 18, rump[0] - 5 + (k === 1 ? 6 : 0), rump[1] + 12 + (k === 1 ? -2 : 0), false, true);
        leg(chest[0], 17, chest[0] + (k === 2 ? 5 : 9), chest[1] + (k === 2 ? 11 : 4), true, false); leg(chest[0] + 1, 17, chest[0] + (k === 2 ? 7 : 10), chest[1] + (k === 2 ? 11 : 5), false, false);
        tl([rump[0] - 5, rump[1] - 1], .9, .3, .5, sw); earTw = 2; break; }
      case 'roll': { rump[0] = 13; rump[1] = 24; chest[0] = 23.5; chest[1] = 24.6; head[0] = 30; head[1] = 25.4; look = 'happy'; belly = 1; earFlip = 1;
        const w = Math.sin(t * .5) * 1.4;
        [[rump[0] - 1, 17 + w * .4, true, true], [rump[0] + 2, 16.5 - w * .4, false, true], [chest[0] - 1, 16.6 - w * .3, true, false], [chest[0] + 2, 17.4 + w * .3, false, false]].forEach(a => legs.push({ hx: a[0], hy: 21, fx: a[0] + 2 + w * .5, fy: a[1], far: a[2], hind: a[3], r: S.lr, up: true }));
        tl([rump[0] - 5, 25.4], 0, .3, 1.2, sw); break; }
    }
    return { sp, S, rump, chest, head, look, legs, tail, tail2, mouth, eyeDx, earTw, earFlip, tongue, belly, rr, cr, flat };
  }
  function drawQuad(sk, coat, o) {
    const g = new Gr(GW, GH - DYQ), S = sk.S, cm = MARKS[coat.mark] || MARKS.none, bl = coat.belly;
    const fill = (part, dim, bell) => (nx, ny, lx, ly, u, px, py) => { let L = cm(part, lx, ly, u, nx, ny); if (bl != null && (part === 'body' || part === 'neck') && (bell ? ny < -.3 : ny > .5)) L = bl; return lay(L, nx, ny, dim, jit(px, py)); };
    const rx = sk.rump[0], ry = sk.rump[1], cx = sk.chest[0], cy = sk.chest[1], hx = sk.head[0], hy = sk.head[1];
    // shadow
    ell(g, (rx + cx) / 2 + 3, GND0 + 1.4, 15, 1.9, () => 's');
    const legDraw = (l, dim) => {
      if (l.flat || l.up) { cap(g, l.hx, l.hy, l.fx, l.fy, l.r, l.r * .9, fill('leg', dim)); if (l.flat) { cap(g, l.fx - .5, l.fy, l.fx + .3, l.fy, l.r * 1.05, l.r * 1.05, (nx, ny) => lay(coat.mark === 'tux' || coat.mark === 'fox' ? (coat.mark === 'fox' ? 1 : 2) : (coat.mark === 'points' ? 1 : 0), nx, ny, dim)); } else cap(g, l.fx, l.fy, l.fx + .3, l.fy, l.r * 1.15, l.r * 1.15, (nx, ny) => lay(coat.mark === 'tux' ? 2 : 0, nx, ny, dim)); return; }
      const k = ik(l.hx, l.hy, l.fx, l.fy, 5.2, 5.0, l.hind ? -1 : 1);
      cap(g, l.hx, l.hy, k[0], k[1], l.r * 1.12, l.r, fill('leg', dim)); cap(g, k[0], k[1], k[2], k[3], l.r, l.r * .85, (nx, ny, lx, ly, u) => fill('leg', dim)(nx, ny, lx, ly, .3 + u * .7));
      const pw = l.paw ? 1.4 : 1.25, pl = coat.mark === 'tux' ? 2 : coat.mark === 'fox' ? 1 : coat.mark === 'points' ? 1 : (l.paw ? 2 : 0);
      cap(g, k[2] - .5, k[3] - .3, k[2] + 1.4, k[3] - .3, pw, pw * .95, (nx, ny) => lay(coat.mark === 'none' && coat.belly == null ? 0 : (coat.mark === 'tabby' || coat.mark === 'none' ? 2 : pl), nx, ny, dim));
      if (!dim) { cap(g, k[2] + .3, k[3] - .1, k[2] + .3, k[3] + .6, .12, .12, () => 't'); cap(g, k[2] + 1.0, k[3] - .1, k[2] + 1.0, k[3] + .6, .12, .12, () => 't'); }
    };
    sk.legs.filter(l => l.far).forEach(l => legDraw(l, true));
    if (sk.tail && !sk.tailFront) { const T = sk.tail; for (let i = 0; i < T.length - 1; i++) cap(g, T[i].x, T[i].y, T[i + 1].x, T[i + 1].y, T[i].r, T[i + 1].r, (nx, ny, lx, ly, u) => lay(cm('tail', lx, ly, (i + u) / (T.length - 1), nx, ny), nx, ny)); if (sp(sk) === 'bunny') ell(g, rx - 6, ry - 1.2, 2.8, 2.8, (nx, ny) => lay(2, nx, ny)); }
    // body
    cap(g, rx, ry, cx, cy, sk.rr, sk.cr, fill('body', false, sk.belly));
    if (sk.flat !== 1) cap(g, cx, cy, hx - 2, hy + 3, sk.cr - .6, S.hr - 1.6, fill('neck'));
    else cap(g, cx, cy, hx - 2, hy + 1, sk.cr - .8, S.hr - 1.4, fill('neck'));
    if (sp(sk) !== 'bunny' && sk.flat !== 1) poly(g, [[cx + 3.2, cy - .8], [cx + 6.9, cy + 3.4], [cx + 2.2, cy + 5.2]], (nx, ny) => lay(bl != null ? bl : 0, nx, ny - .2));
    sk.legs.filter(l => !l.far).forEach(l => legDraw(l, false));
    if (sk.tail2) { const T = sk.tail2; for (let i = 0; i < T.length - 1; i++) cap(g, T[i].x, T[i].y, T[i + 1].x, T[i + 1].y, T[i].r, T[i + 1].r, (nx, ny, lx, ly, u) => lay(cm('tail', lx, ly, (i + u) / (T.length - 1), nx, ny), nx, ny)); if (sp(sk) === 'bunny') ell(g, 6, 24.5, 2.8, 2.8, (nx, ny) => lay(2, nx, ny)); }
    drawHead(g, sk, coat, o, cm, fill);
    return g;
  }
  const sp = sk => sk.sp;
  function drawHead(g, sk, coat, o, cm, fill) {
    const S = sk.S, hx = sk.head[0], hy = sk.head[1], tw = sk.earTw, flip = sk.earFlip ? -1 : 1, spc = sk.sp;
    const earFill = (nx, ny, lx, ly, u) => lay(cm('ear', lx, ly, u, nx, ny), nx, ny);
    const eh = spc === 'fox' ? 11.5 : 10.4;
    if (S.ear === 'point' || S.ear === 'tall') {
      const e = (a, b, c, inner) => { poly(g, a.map(p => [hx + p[0], hy + flip * p[1]]), earFill); poly(g, inner.map(p => [hx + p[0], hy + flip * p[1]]), () => 'r'); };
      const dx2 = tw === 1 ? 1 : 0, dy2 = tw === 2 ? 1.5 : 0, bk = tw === 2 ? -1.6 : 0;
      e([[-5.6, -2.6], [-4.8 + bk, -eh], [-.6, -5.6]], 0, 0, [[-4.6, -4.2], [-4.2 + bk, -eh + 3.2], [-1.8, -5.4]]);
      e([[.4, -5.8], [4.6 + dx2 + bk, -eh + dy2], [5.7, -3]], 0, 0, [[1.6, -5.6], [4.4 + dx2 + bk, -eh + 3.3 + dy2], [4.7, -3.6]]);
    } else if (S.ear === 'long') {
      const lean = tw === 2 ? -3 : 0;
      cap(g, hx - 2.6, hy - 4, hx - 4.8 + lean - (tw === 1 ? 1.5 : 0), hy - 15.5, 2.1, 1.8, earFill); cap(g, hx - 2.8, hy - 5, hx - 4.6 + lean - (tw === 1 ? 1.5 : 0), hy - 14, .9, .8, () => 'r');
      cap(g, hx + 1.4, hy - 4.5, hx + 1.2 + lean, hy - 15, 2.1, 1.8, earFill); cap(g, hx + 1.4, hy - 5, hx + 1.2 + lean, hy - 14, .9, .8, () => 'r');
    }
    // head
    cap(g, hx, hy, hx, hy, S.hr, S.hr, (nx, ny, lx, ly, u) => { let L = cm('head', lx, ly, u, nx, ny); return lay(L, nx, ny); });
    if (S.ear === 'floppy') { const sw = tw ? 1 : 0; cap(g, hx - 1.8, hy - 4, hx - 4.6 - sw, hy + 3.2, 2.5, 2.2, (nx, ny) => lay(1, nx, ny)); cap(g, hx + 2.4, hy - 4.6, hx + 1.2, hy + 2, 2.1, 1.8, (nx, ny) => lay(1, nx, ny, true)); }
    // muzzle
    let nxp = hx + 5.2, nyp = hy + 1.5;
    if (S.muzzle) { const long = spc === 'fox' ? 9.8 : 8.6; cap(g, hx + 2, hy + 1.6, hx + long, hy + 2.6, 2.9, spc === 'fox' ? 1.5 : 2.2, (nx, ny, lx, ly, u) => lay(cm('muzzle', lx, ly, u, nx, ny) || (coat.mark === 'none' && coat.belly == null ? 0 : (spc === 'dog' && coat.mark !== 'dalmatian' ? 0 : 0)), nx, ny)); nxp = hx + long + 1; nyp = hy + 1.6; }
    // eyes: rounded, with iris, pupil and two highlights
    const ex = hx + .9 + sk.eyeDx, ey = hy - .9, big = sk.look === 'wide' ? 1.18 : 1;
    const eye = (cx, cy, rx, ry) => { ell(g, cx, cy, rx, ry, (nx, ny) => ny < -.5 ? 'E' : (ny > .62 ? 'e2' : 'e')); ell(g, cx + .1, cy + .1, rx * .46, ry * .8, () => 'P'); dot(g, cx - rx * .38, cy - ry * .38, 'h'); dot(g, cx - rx * .38 + 1 / K, cy - ry * .38, 'h'); dot(g, cx + rx * .4, cy + ry * .5, 'h2'); };
    if (sk.look === 'open' || sk.look === 'wide') { eye(ex, ey, 1.25 * big, 1.7 * big); eye(ex + 3.9, ey + .1, .8 * big, 1.5 * big); }
    else if (sk.look === 'closed') { [[ex, 1.3], [ex + 3.9, .8]].forEach(a => { cap(g, a[0] - a[1], ey - .2, a[0], ey + .5, .3, .3, () => 'E'); cap(g, a[0], ey + .5, a[0] + a[1], ey - .2, .3, .3, () => 'E'); }); }
    else if (sk.look === 'happy') { [[ex, 1.3], [ex + 3.9, .8]].forEach(a => { cap(g, a[0] - a[1], ey + .8, a[0], ey - .1, .32, .32, () => 'E'); cap(g, a[0], ey - .1, a[0] + a[1], ey + .8, .32, .32, () => 'E'); }); }
    // nose, mouth, blush
    const nx0 = nxp, ny0 = nyp, ns = S.muzzle ? 1.35 : 1;
    poly(g, [[nx0 - 1.3 * ns, ny0 - .55], [nx0 + 1.1 * ns, ny0 - .55], [nx0 - .1, ny0 + .85 * ns]], () => 'n'); dot(g, nx0 - .5, ny0 - .25, 'n2');
    if (sk.mouth === 0) { const w = sk.look === 'happy' ? 1.7 : 1.3; cap(g, nx0 - .1, ny0 + .85, nx0 - .1, ny0 + 1.5, .22, .22, () => 'q'); cap(g, nx0 - .1, ny0 + 1.5, nx0 - w, ny0 + 2.1, .22, .22, () => 'q'); cap(g, nx0 - .1, ny0 + 1.5, nx0 + w * .85, ny0 + 2.1, .22, .22, () => 'q'); }
    else { const big2 = sk.mouth === 2; ell(g, nx0 - .8, ny0 + 2.7, 1.8, big2 ? 2 : 1.05, () => 'q'); if (big2) { ell(g, nx0 - .8, ny0 + 3.6, 1.1, .75, () => 'p'); dot(g, nx0 - 2, ny0 + 1.1, 'h'); dot(g, nx0 + .4, ny0 + 1.1, 'h'); } }
    if (sk.tongue) ell(g, nx0 - .8, ny0 + 2.4, .75, 1, () => 'p');
    ell(g, hx + .2, hy + 2.8, 1.5, .85, () => 'b2');
    if (spc === 'cat' || spc === 'fox') poly(g, [[hx - 5.2, hy + .6], [hx - 7.8, hy + 2.3], [hx - 4.8, hy + 3.8]], (nx, ny) => lay(0, nx, ny));
    if (o && o.hat) { const hat = (px, py) => [hx + px, hy + py]; poly(g, [hat(-4.4, -4.2), hat(4, -4.8), hat(-2.2, -12.4)], (nx, ny) => 'R'); cap(g, hx - 5, hy - 4.7, hx + 4.6, hy - 5.1, 1.2, 1.2, () => 'W'); cap(g, hx - 2.4, hy - 12.8, hx - 2.4, hy - 12.8, 1.6, 1.6, () => 'W'); }
    if (o && o.acc) {
      if (o.acc === 'bow') { const bx = hx - 1.8, by = hy - 5.6; poly(g, [[bx - 3.6, by - 3], [bx - 3.6, by + 2.6], [bx, by]], () => 'B'); poly(g, [[bx + 3.6, by - 3], [bx + 3.6, by + 2.6], [bx, by]], () => 'B'); ell(g, bx, by, 1.1, 1.3, () => 'B2'); }
      if (o.acc === 'crown') { const cy = hy - 5.2; cap(g, hx - 3.6, cy, hx + 3.4, cy - .2, 1.1, 1.1, () => 'G'); [-3.6, -.1, 3.4].forEach(px => poly(g, [[hx + px - 1.1, cy - .6], [hx + px + 1.1, cy - .6], [hx + px, cy - 4]], () => 'G')); dot(g, hx - .1, cy - 4.4, 'R'); dot(g, hx - 3.6, cy - .2, 'B'); dot(g, hx + 3.4, cy - .2, 'B'); }
      if (o.acc === 'glasses') { const ring = (cx, cy, rx, ry) => { for (let a = 0; a < 24; a++) { const t2 = a / 24 * 6.2832; dot(g, cx + Math.cos(t2) * rx, cy + Math.sin(t2) * ry, 'F'); } }; ring(ex, ey, 2.3, 2.6); ring(ex + 3.9, ey + .1, 1.7, 2.3); cap(g, ex + 2.2, ey - .5, ex + 2.6, ey - .5, .3, .3, () => 'F'); cap(g, ex - 2.2, ey - .4, hx - 5.2, ey - .9, .3, .3, () => 'F'); }
      if (o.acc === 'scarf') { cap(g, hx - 4.6, hy + 5, hx + 2.4, hy + 6.2, 1.7, 1.7, () => 'S'); cap(g, hx - 4.2, hy + 5.6, hx - 6.4, hy + 11, 1.3, 1, () => 'S2'); cap(g, hx - 2.8, hy + 6, hx - 4.4, hy + 11.6, 1.2, .9, () => 'S'); }
    }
  }
  function whiskers(g, sk) {
    if (!sk.S.whisk) return; const x0 = (sk.head[0] + 5.3 + (sk.S.muzzle ? 2.2 : 0)) * K, y0 = (sk.head[1] + 2.3) * K;
    [-.38, 0, .36].forEach((sl, i) => { for (let s = 0; s < 11; s++) { const x = Math.round(x0 + s), y = Math.round(y0 + sl * s + (i - 1) * 1.2); const c = g.get(x, y); if (!c || c === 'o') g.set(x, y, 'k'); } });
  }
  /* ================= the little person ================= */
  const PW = 36, PH = 52, PG = 43, DYP = 6;
  function pskel(pose, f, t) {
    const o = { head: [18, 13.5], torso: [[18, 24], [18, 30]], sh: [[12.5, 24.5], [23.5, 24.5]], hands: [[11, 33], [25, 33]], legs: [[15.5, 31, 15.5, PG], [20.5, 31, 20.5, PG]], eyeDx: 0, look: 'open', sit: false, dy: 0, sway: 0, item: 1 };
    const ph = f / 12, sn = Math.sin(ph * 6.2832), cs = Math.cos(ph * 6.2832);
    switch (pose) {
      case 'walk': { const b = Math.abs(sn); o.dy = -b * 1.2; o.head[1] += o.dy; o.torso[0][1] += o.dy; o.torso[1][1] += o.dy; o.sh.forEach(s => s[1] += o.dy);
        o.hands = [[12.5 - 2 * cs, 33 + o.dy], [23.5 + 2.6 * cs, 33 + o.dy]]; o.hands[1][0] = 24 + 2.6 * cs;
        const L = (x, off) => { const th = 6.2832 * (ph + off); return [x, 31 + o.dy, x + 4.2 * Math.cos(th), PG - Math.max(0, -Math.sin(th)) * 3.2]; };
        o.legs = [L(15.5, .5), L(20.5, 0)]; o.sway = sn * 1.4; break; }
      case 'run': { const b = Math.abs(sn); o.dy = -b * 2.2; o.head[1] += o.dy; o.head[0] += 1.5; o.torso[0][1] += o.dy; o.torso[1][1] += o.dy; o.torso[0][0] += 1; o.sh.forEach(s => { s[1] += o.dy; s[0] += 1; });
        o.hands = [[11 - 4 * cs, 31 + o.dy + 2 * sn], [26 + 4 * cs, 30 + o.dy - 2 * sn]];
        const L = (x, off) => { const th = 6.2832 * (ph + off); return [x, 31 + o.dy, x + 6 * Math.cos(th), PG - Math.max(0, -Math.sin(th)) * 6]; };
        o.legs = [L(15.5, .5), L(20.5, 0)]; o.sway = 3 + sn; break; }
      case 'idle': { const b = f % 2 ? .5 : 0; o.head[1] -= b; o.hands[0][1] -= b * .5; o.hands[1][1] -= b * .5; o.sway = b; o.look = f % 40 === 37 || f % 40 === 38 ? 'closed' : 'open'; break; }
      case 'wave': { o.item = 0; o.hands[1] = [27.5 + (f % 2 ? 1.5 : -.5), 15 - (f % 2 ? 0 : 1)]; o.look = 'happy'; break; }
      case 'cheer': { o.item = 0; const k = f % 2; o.dy = k ? -3 : 0; o.head[1] += o.dy; o.torso[0][1] += o.dy; o.torso[1][1] += o.dy; o.sh.forEach(s => s[1] += o.dy); o.hands = [[10, 11 + o.dy], [26, 11 + o.dy]]; o.legs = [[15.5, 31 + o.dy, 14.5, PG - (k ? 3 : 0)], [20.5, 31 + o.dy, 21.5, PG - (k ? 3 : 0)]]; o.look = 'happy'; break; }
      case 'sit': case 'read': case 'sleep': case 'pet': {
        o.sit = true; const dy = 7; o.dy = dy; o.head[1] += dy; o.torso[0][1] += dy; o.torso[1][1] += dy; o.sh.forEach(s => s[1] += dy);
        o.legs = [[15.5, 36.5, 24, PG - 1.6], [20.5, 37, 28, PG - .6]]; o.legSit = true; o.hands = [[14, 40], [27, 41.5]];
        if (pose === 'read') { o.hands = [[22.6, 33.5], [23.6, 33.5]]; o.item = 'book'; o.look = f % 40 > 20 ? 'down' : 'open'; o.head[1] += 1; }
        if (pose === 'sleep') { o.look = 'closed'; o.head[0] += 2; o.head[1] += 3 + (f % 2) * .4; o.hands = [[22, 40], [25, 41]]; }
        if (pose === 'pet') { o.look = 'happy'; o.head[0] += 1; o.head[1] += 1; const k = f % 4; o.hands = [[14, 41], [31 + (k === 1 ? 1.5 : k === 3 ? -1.5 : 0), 42 + (k % 2) * 0]]; o.legs = [[15.5, 36.5, 22, PG - 1.6], [20.5, 37, 24, PG - .6]]; }
        if (pose === 'sit') { o.look = f % 40 > 36 ? 'closed' : 'open'; }
        break; }
    }
    return o;
  }
  function drawPerson(o, lk, opts) {
    const g = new Gr(PW, PH - DYP), hx = o.head[0], hy = o.head[1], cl = lk;
    const F = (L, dim) => (nx, ny, lx, ly, u, px, py) => lay(L, nx, ny, dim, L === 1 ? 0 : jit(px, py));
    const dir = o.sway || 0;
    ell(g, 18, PG + 1.2, 9, 1.5, () => 's');
    // cloak behind
    if (cl.cloak) { poly(g, [[hx - 6, 23 + o.dy], [hx + 4, 23 + o.dy], [hx + 6 - dir, 40 + (o.sit ? 4 : 0)], [hx - 11 - dir * 1.4, 40 + (o.sit ? 4 : 0)]], (nx, ny, lx, ly, u) => KEYS[3][u > .78 ? 0 : (nx > 0 ? 1 : 1)]); }
    // long hair back / ponytail
    if (cl.hairStyle === 'long') cap(g, hx - 4.6, hy, hx - 6, hy + 14, 4, 3.6, F(0, true));
    if (cl.hairStyle === 'ponytail') cap(g, hx - 6, hy - 3, hx - 9.5 - dir * .8, hy + 8, 2.6, 2, F(0));
    if (cl.hairStyle === 'bun') ell(g, hx - 1, hy - 8.6, 3.2, 3, F(0));
    // far arm + legs
    const arm = (s, h, front) => { cap(g, s[0], s[1], h[0], h[1], 2.3, 2, F(front ? 2 : 2, !front)); cap(g, h[0], h[1], h[0], h[1], 1.9, 1.9, F(1, !front)); };
    arm(o.sh[0], o.hands[0], false);
    const leg = (l, far) => { if (o.legSit) { cap(g, l[0], l[1], l[2], l[3], 2.6, 2.3, F(4, far)); cap(g, l[2] - .5, l[3] + .1, l[2] + 2, l[3] + .1, 2.2, 2.2, (nx, ny) => 'k'); } else { cap(g, l[0], l[1], l[2], l[3] - 2, 2.6, 2.4, F(4, far)); cap(g, l[2] - 1, l[3] - 1.2, l[2] + 2.2, l[3] - 1.2, 2, 2, (nx, ny) => lay(4, nx, ny) && 'k'); } };
    leg(o.legs[0], true);
    // torso
    cap(g, o.torso[0][0], o.torso[0][1], o.torso[1][0], o.torso[1][1], 5.4, 5.4, (nx, ny, lx, ly, u, px, py) => { if (cl.belt && ly > 4.9 && ly < 6.3) return 'B'; return lay(2, nx, ny, false, jit(px, py)); });
    if (cl.scarf) cap(g, o.torso[0][0] - 3, o.torso[0][1] - 3, o.torso[0][0] + 3, o.torso[0][1] - 3, 2.2, 2.2, F(3));
    leg(o.legs[1], false);
    // head
    cap(g, hx, hy, hx, hy, 7.2, 7.2, F(1));
    if (cl.ears === 'elf') { poly(g, [[hx - 6.5, hy - 1], [hx - 11, hy - 4.5], [hx - 6, hy + 2]], F(1)); poly(g, [[hx + 6.5, hy - 1], [hx + 10.5, hy - 4.5], [hx + 6, hy + 2]], F(1, true)); }
    if (cl.horns) { cap(g, hx - 3, hy - 6, hx - 6, hy - 11.5, 1.6, .8, () => 'h2'); cap(g, hx + 3, hy - 6, hx + 6, hy - 11.5, 1.6, .8, () => 'h2'); }
    // hair on top + bangs
    if (!cl.bald) cap(g, hx, hy, hx, hy, 7.9, 7.9, (nx, ny, lx, ly) => {
      const top = ly < -2.2 + (Math.floor(lx + 20) % 3 === 0 ? 1.7 : (Math.floor(lx + 20) % 3 === 1 ? .4 : 1.2)), back = lx < -4.6 && ly < 4.2;
      if (cl.hairStyle === 'spiky' && ly < -6) return null; return (top || back) ? lay(0, nx, ny) : null; });
    if (cl.hairStyle === 'spiky') [[-5, -6], [-1.5, -7], [2, -7], [5.2, -5.5]].forEach(p => poly(g, [[hx + p[0] - 2.2, hy + p[1] + 1.5], [hx + p[0], hy + p[1] - 5], [hx + p[0] + 2.2, hy + p[1] + 1.5]], F(0)));
    if (cl.hat === 'wizard') { ell(g, hx, hy - 6.2, 10, 2.1, (nx, ny) => lay(3, nx, ny, true)); poly(g, [[hx - 6, hy - 6], [hx + 6, hy - 6], [hx + 1.5 + dir * .3, hy - 19]], (nx, ny, lx, ly, u) => KEYS[3][u > .85 ? 2 : 1]); ell(g, hx, hy - 5.8, 6.5, 1.25, () => '1'); }
    if (cl.hat === 'cap') { ell(g, hx, hy - 4.5, 8, 4.4, (nx, ny, lx, ly) => ly > 0.6 ? null : lay(3, nx, ny)); cap(g, hx + 3, hy - 3.4, hx + 10, hy - 3, 1.5, 1, F(3, true)); }
    // face
    const sh = o.faceDx || 0, lex = hx - 2.5 + sh, rex = hx + 3.3 + sh, ey = hy + .4, dn = o.look === 'down' ? .9 : 0;
    const eyeP = (cx, cy, rx, ry) => { ell(g, cx, cy, rx, ry, (nx, ny) => ny < -.55 ? 'E' : (ny > .6 ? 'e2' : 'e')); ell(g, cx + .12, cy + .15, rx * .5, ry * .78, () => 'P'); dot(g, cx - rx * .4, cy - ry * .4, 'h'); dot(g, cx - rx * .4 + 1 / K, cy - ry * .4, 'h'); dot(g, cx - rx * .4, cy - ry * .4 + 1 / K, 'h'); dot(g, cx + rx * .45, cy + ry * .5, 'h2'); };
    if (cl.glasses) [lex, rex].forEach(cx => { for (let a2 = 0; a2 < 6.28; a2 += .11) dot(g, cx + 2.5 * Math.cos(a2), ey + dn + 2.6 * Math.sin(a2), 'G'); });
    if (o.look === 'open' || o.look === 'down') { eyeP(lex, ey + dn, 1.4, 1.95); eyeP(rex, ey + dn, 1.15, 1.9); }
    else if (o.look === 'closed') [lex, rex].forEach(cx => { cap(g, cx - 1.3, ey, cx, ey + .6, .32, .32, () => 'E'); cap(g, cx, ey + .6, cx + 1.3, ey, .32, .32, () => 'E'); });
    else [lex, rex].forEach(cx => { cap(g, cx - 1.3, ey + 1, cx, ey - .2, .34, .34, () => 'E'); cap(g, cx, ey - .2, cx + 1.3, ey + 1, .34, .34, () => 'E'); });
    if (o.look !== 'closed') { cap(g, lex - 1.6, ey - 3 + dn, lex + 1.2, ey - 3.4 + dn, .3, .3, () => 'd'); cap(g, rex - 1.2, ey - 3.4 + dn, rex + 1.6, ey - 3 + dn, .3, .3, () => 'd'); }
    ell(g, lex - .4, ey + 3.4, 1.5, .85, () => 'b2'); ell(g, rex + .5, ey + 3.4, 1.5, .85, () => 'b2'); dot(g, (lex + rex) / 2 + .6, ey + 3, 'x');
    if (o.look === 'happy') { cap(g, (lex + rex) / 2 - 1.3, ey + 4.1, (lex + rex) / 2 + .6, ey + 5.3, .3, .3, () => 'q'); cap(g, (lex + rex) / 2 + .6, ey + 5.3, (lex + rex) / 2 + 2.6, ey + 4.1, .3, .3, () => 'q'); ell(g, (lex + rex) / 2 + .6, ey + 4.7, 1.2, .6, () => 'q'); }
    else cap(g, (lex + rex) / 2 - .4, ey + 4.7, (lex + rex) / 2 + 1.6, ey + 4.7, .3, .3, () => 'q');
    // front arm + held item
    const h1 = o.hands[1], s1 = o.sh[1];
    if (o.item === 'book') { poly(g, [[h1[0] - 4, h1[1] - 4], [h1[0] + 4.5, h1[1] - 5], [h1[0] + 4.5, h1[1] + 3], [h1[0] - 4, h1[1] + 4]], (nx, ny, lx, ly) => (Math.abs(lx - 4) < .7 ? 'B' : (nx > 0 ? 'l' : 'u'))); }
    arm(s1, h1, true);
    if (cl.item === 'sword' && !o.sit && o.item === 1) cap(g, h1[0] + 1, h1[1] + 2, h1[0] + 1.6, h1[1] - 13, 1, .8, () => 'G2');
    if (cl.item === 'staff' && !o.sit && o.item === 1) { cap(g, h1[0] + 1, PG, h1[0] + 1, h1[1] - 14, 1, 1, () => 'B'); ell(g, h1[0] + 1, h1[1] - 16, 2.4, 2.4, (nx, ny) => lay(3, nx, ny)); }
    return g;
  }
  /* ================= palettes and drawing to canvas ================= */
  function paletteQuad(coat) {
    const p = { o: OUT, s: 'rgba(30,20,40,.2)', e: coat.eye, e2: mixh(coat.eye, '#ffffff', .4), E: '#241a28', P: '#120d16', h: '#ffffff', h2: 'rgba(255,255,255,.55)', n: '#e0708c', n2: '#ffc2d0', t: mixh(coat.L[0], OUT, .55), q: '#6b3a48', p: '#f08aa0', r: '#f4a4b6', k: 'rgba(255,255,255,.85)', b2: 'rgba(255,130,150,.55)', R: '#d8343c', W: '#ffffff', G: '#f2c230', G2: '#c8921a', B: '#ff6fa8', B2: '#d44a86', S: '#2fa39b', S2: '#1f7f79', F: '#2a2230' };
    for (let L = 0; L < 3; L++) { const t = tri(coat.L[L]); KEYS[L].forEach((k, i) => p[k] = t[i]); } return p;
  }
  function palettePerson(lk) {
    const p = { o: OUT, s: 'rgba(30,20,40,.2)', e: lk.eye, E: '#241a28', P: '#120d16', h: '#ffffff', q: '#8a4a48', b2: 'rgba(255,130,150,.5)', k: '#3a2e3e', B: '#8a6a3c', G: '#5a4a6a', G2: '#cfd6e0', h2: '#e8e0d0' };
    [lk.hair, lk.skin, lk.cloth, lk.accent, lk.pants].forEach((c, L) => { const t = tri(c); KEYS[L].forEach((k, i) => p[k] = t[i]); }); return p;
  }
  function outline(g) {
    const o = g.a.slice(), w = g.w, h = g.h; const solid = k => k && k !== 's';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (solid(g.a[y * w + x])) continue; if (solid(g.get(x - 1, y)) || solid(g.get(x + 1, y)) || solid(g.get(x, y - 1)) || solid(g.get(x, y + 1))) o[y * w + x] = 'o'; }
    g.a = o; return g;
  }
  function paint(cv, g, pal) {
    if (cv.width !== g.w) cv.width = g.w; if (cv.height !== g.h) cv.height = g.h; const c = cv.getContext('2d'); c.clearRect(0, 0, g.w, g.h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const k = g.a[y * g.w + x]; if (k && pal[k]) { c.fillStyle = pal[k]; c.fillRect(x, y, 1, 1); } }
  }
  function quadGrid(spc, coatId, pose, f, t, o) {
    const coat = (COATS[spc] || COATS.cat)[coatId] || Object.values(COATS[spc] || COATS.cat)[0]; const sk = skeleton(spc, pose, f, t || f);
    const g0 = drawQuad(sk, coat, o || {}), g = new Gr(GW, GH), dy = DYQ * K; for (let y = 0; y < g0.h; y++) for (let x = 0; x < g0.w; x++) { const k = g0.a[y * g0.w + x]; if (k && y + dy < g.h) g.a[(y + dy) * g.w + x] = k; } outline(g); sk.head = [sk.head[0], sk.head[1] + DYQ]; whiskers(g, sk); return { g, pal: paletteQuad(coat) };
  }
  function personGrid(look, pose, f, t) { const o = pskel(pose, f, t || f); const g0 = drawPerson(o, look), g = new Gr(PW, PH), dy = DYP * K; for (let y = 0; y < g0.h; y++) for (let x = 0; x < g0.w; x++) { const k = g0.a[y * g0.w + x]; if (k && y + dy < g.h) g.a[(y + dy) * g.w + x] = k; } outline(g); return { g, pal: palettePerson(look) }; }
  const DEFLOOK = { hair: '#6a4328', skin: '#efc3a2', eye: '#3a8a55', cloth: '#3a6fd0', accent: '#c0392b', pants: '#3a3a52' };
  /* ================= behaviour ================= */
  const ST = { on: true, mode: 'pet', species: 'cat', fur: 'ginger', name: 'Mochi', sz: 2, energy: 'normal', where: 'both', follow: 'chapter', withPet: true, season: true };
  const ENERGY = { calm: .55, normal: 1, playful: 1.7 };
  let acts = [], started = false, tick = 0, tickF = 0, DPR_ = Math.max(1, window.devicePixelRatio || 1), REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), lastTouch = 0, lastType = 0, look = null, lookKey = '', traits = {}, script = null, scriptAt = Date.now() + 15000;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const vw = () => window.innerWidth || 360, reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SZ = { 1: 52, 2: 70, 3: 96, 4: 128 };
  const unit = () => { const dpr = window.devicePixelRatio || 1, n = Math.max(1, Math.round((SZ[ST.sz] || 70) * dpr / (GW * K))); return n / dpr; };
  const scale = () => unit() * K;

  /* ================= sprite-sheet cat (1.11): hand-made pixel art played as frames ================= */
  const SPM = {"idle":[[0,0,125,124,72.2,0,95.4,41.1,80.3,6,1],[127,0,125,124,72.4,0,93.7,43.1,79.7,6,1],[254,0,123,124,69.9,0,98.5,43.1,84.5,6,1],[379,0,124,123,70.3,0,88.3,44.8,80.3,6,1]],"walk":[[0,126,167,103,91.4,0,130.3,45.9,125.8,6,1],[169,126,165,101,88.6,0,137.4,38.6,125.5,6,1],[336,126,167,103,92.3,0,140.7,36.7,127.9,6,1],[505,126,165,100,90.7,0,135.8,39.5,124.0,6,1],[672,126,167,102,89.7,0,132.2,39.5,120.4,6,1],[841,126,167,103,92.5,0,130.0,42.1,127.5,6,1],[1010,126,166,101,89.2,0,131.0,46.6,119.0,6,1],[1178,126,163,100,87.2,0,122.0,34.5,120.6,6,1]],"run":[[0,231,173,98,95.6,-1,141.1,35.4,133.5,6,1],[175,231,161,98,82.5,-1,124.0,38.3,120.0,6,1],[338,231,152,98,74.9,-1,124.4,37.2,109.3,6,1],[492,231,157,83,82.0,-20,119.1,34.7,108.5,6,1],[651,231,162,81,88.1,-27,137.1,33.4,118.1,5,1],[815,231,159,102,90.2,-4,128.9,37.2,119.2,11,1],[976,231,145,96,77.0,-1,120.2,36.1,103.1,6,1],[1123,231,147,98,75.5,0,121.7,37.9,106.3,6,1]],"sit":[[0,335,141,103,74.4,0,105.3,42.9,102.4,6,1],[143,335,136,105,69.7,0,102.3,39.9,96.8,6,1],[281,335,120,108,68.0,0,92.5,39.1,81.6,6,1],[403,335,105,110,59.7,0,78.3,35.4,60.7,7,1]],"sleep":[[0,447,139,82,71.3,0,106.4,45.6,97.4,7,1],[141,447,134,77,67.4,0,98.3,44.6,89.3,6,1],[277,447,135,75,67.3,0,98.3,44.6,89.3,6,1],[414,447,133,75,66.1,0,97.3,44.6,88.3,6,1]],"lick":[[0,531,131,118,74.3,0,102.4,39.1,88.9,4,1],[133,531,122,118,68.6,0,100.5,52.5,86.7,6,1],[257,531,127,118,72.0,0,116.3,40.1,102.8,5,1],[386,531,122,117,70.3,0,94.2,39.5,80.8,6,1]],"pounce":[[0,651,185,82,104.5,0,158.2,38.1,145.2,6,1],[187,651,196,81,109.2,0,159.5,36.7,153.6,6,1],[385,651,175,95,98.1,-4,148.9,34.8,133.1,6,1],[562,651,193,79,105.1,-24,142.6,31.1,132.8,0,0],[757,651,185,92,108.5,0,152.4,40.9,147.2,7,1],[944,651,161,91,87.8,0,128.3,37.1,118.5,6,1]],"stretch":[[0,748,149,117,75.5,-1.0,116.0,36.7,109.8,6,1],[151,748,159,97,82.4,0.0,130.8,39.6,110.5,12,1],[312,748,178,109,79.8,0.0,113.4,67.4,113.1,29,0],[492,748,145,116,74.4,0.0,115.4,34.8,106.7,7,1]]};
  const SPR = { ready: false, img: null, fur: {} }, BOXW = 200, BOXH = 128, GRND = 122, PADF = 3;
  const FURMAP = { ginger: 'ginger', grey: 'grey', black: 'black', white: 'white', cream: 'cream', calico: 'ginger', tux: 'black', siamese: 'cream' };
  const FURSPEC = {
    grey: { s: [[24, 26, 34], [78, 84, 98], [128, 135, 150], [178, 184, 196]] },
    black: { s: [[4, 4, 6], [14, 14, 20], [34, 36, 48], [70, 74, 92]], w: [.55, [150, 152, 165]] },
    cream: { s: [[70, 48, 34], [168, 126, 82], [222, 184, 130], [246, 224, 178]] },
    white: { s: [[120, 122, 140], [190, 192, 208], [236, 236, 244], [252, 250, 248]] }
  };
  function recolorAtlas(img, spec) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); if (!spec) return c;
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data, S = spec.s, n = S.length - 1;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue; const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), df = mx - mn, s = mx > 0 ? df / mx : 0;
      let h = 0; if (df > 1e-6 && mx === r) h = (((g - b) / df) + 6) % 6 * 60;
      const orange = mx === r && g >= b && h >= 6 && h <= 50 && s > .30;
      if (orange) { const t = Math.max(0, Math.min(1, (mx - .22) / .73)) * n, k = Math.min(n - 1, Math.floor(t)), f = t - k; for (let j = 0; j < 3; j++) d[i + j] = S[k][j] * (1 - f) + S[k + 1][j] * f; }
      else if (spec.w && s < .28 && mx > .6) { for (let j = 0; j < 3; j++) d[i + j] = d[i + j] * spec.w[0] + spec.w[1][j] * (1 - spec.w[0]); }
    }
    x.putImageData(im, 0, 0); return c;
  }
  function furAtlas(fur) { const k = FURMAP[fur] || 'ginger'; if (!SPR.fur[k]) SPR.fur[k] = recolorAtlas(SPR.img, FURSPEC[k]); return SPR.fur[k]; }
  (function loadSprites() { try { const im = new Image(); im.onload = () => { SPR.img = im; SPR.ready = true; acts.forEach(a => { if (a.cv) a.cv._sig = ''; }); }; im.onerror = () => { }; im.src = 'cat-ginger.png'; } catch (e) { } })();
  const spr = a => a.kind === 'cat' && ST.species === 'cat' && SPR.ready;
  const SC = () => (SZ[ST.sz] || 70) / 190;
  // accessories are drawn from the eye and ear positions found in each frame
  function drawAcc(c, f, r, ox, oy, acc, hat, nosc) {
    if (!f[10]) return; const ex = ox + f[6] * r, ey = oy + f[7] * r, ax = ox + f[8] * r, ay = oy + f[9] * r, hw = 1.55 * (f[7] - f[9]) * r, o = '#2a1c24';
    const poly2 = (pts, fill, st) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); if (st) { c.lineWidth = Math.max(1, hw * .035); c.strokeStyle = o; c.lineJoin = 'round'; c.stroke(); } };
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    if (acc === 'scarf' && !nosc) {
      const nx = ex - hw * .3, ny = ey + hw * .38; c.save(); c.translate(nx, ny); c.rotate(-.35); c.scale(.82, .82); c.fillStyle = '#d8343c'; c.strokeStyle = o; c.lineWidth = Math.max(1, hw * .035);
      c.beginPath(); c.roundRect ? c.roundRect(-hw * .3, -hw * .1, hw * .6, hw * .2, hw * .08) : c.rect(-hw * .3, -hw * .1, hw * .6, hw * .2); c.fill(); c.stroke();
      c.fillStyle = '#f2f2f2'; c.fillRect(-hw * .12, -hw * .1, hw * .07, hw * .2); c.fillRect(hw * .08, -hw * .1, hw * .07, hw * .2);
      c.fillStyle = '#d8343c'; c.beginPath(); c.moveTo(-hw * .16, hw * .08); c.lineTo(-hw * .02, hw * .08); c.lineTo(-hw * .08, hw * .34); c.lineTo(-hw * .22, hw * .3); c.closePath(); c.fill(); c.stroke(); c.restore();
    }
    if (acc === 'glasses') {
      const R = hw * .17; c.lineWidth = Math.max(1.2, hw * .04); c.strokeStyle = '#2a2230'; c.fillStyle = 'rgba(190,225,255,.28)'; c.beginPath(); c.arc(ex, ey, R, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(ex - R, ey - R * .1); c.lineTo(ex - hw * .5, ey - hw * .1); c.stroke(); c.beginPath(); c.moveTo(ex + R, ey); c.lineTo(ex + R + hw * .08, ey + R * .2); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(ex - R * .55, ey - R * .6, R * .3, R * .22);
    }
    if (acc === 'bow') {
      const bx = ax - hw * .2, by = ay + hw * .3, w = hw * .2; c.fillStyle = '#ff6fa8'; c.strokeStyle = o; c.lineWidth = Math.max(1, hw * .035);
      poly2([[bx, by], [bx - w, by - w * .7], [bx - w, by + w * .7]], '#ff6fa8', 1); poly2([[bx, by], [bx + w, by - w * .7], [bx + w, by + w * .7]], '#ff6fa8', 1); c.fillStyle = '#d44a86'; c.beginPath(); c.arc(bx, by, w * .3, 0, 7); c.fill(); c.stroke();
    }
    if (acc === 'crown') {
      const cx = ax + hw * .02, by = ay + hw * .26, w = hw * .24, h = hw * .22;
      poly2([[cx - w, by], [cx - w, by - h * .7], [cx - w * .5, by - h * .3], [cx, by - h], [cx + w * .5, by - h * .3], [cx + w, by - h * .7], [cx + w, by]], '#f2c230', 1);
      c.fillStyle = '#d8343c'; c.beginPath(); c.arc(cx, by - h * .35, w * .16, 0, 7); c.fill(); c.fillStyle = '#c8921a'; c.fillRect(cx - w, by - h * .12, w * 2, h * .12);
    }
    if (hat) {
      const cx = ax + hw * .04, by = ay + hw * .3, w = hw * .3;
      poly2([[cx - w, by], [cx + w * .9, by], [cx + w * .15, by - hw * .38], [cx - w * .1, by - hw * .42]], '#d8343c', 1);
      c.fillStyle = '#fff'; c.strokeStyle = o; c.beginPath(); c.roundRect ? c.roundRect(cx - w * 1.05, by - hw * .05, w * 2.05, hw * .12, hw * .05) : c.rect(cx - w * 1.05, by - hw * .05, w * 2.05, hw * .12); c.fill(); c.stroke();
      c.beginPath(); c.arc(cx + w * .2, by - hw * .42, hw * .07, 0, 7); c.fill(); c.stroke();
    }
    c.restore();
  }
  function drawSprite(a, pp, hat, acc) {
    const cv = a.cv, r = SC() * DPR_, W = Math.round(BOXW * r), H = Math.round(BOXH * r); if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
    const c = cv.getContext('2d'); c.clearRect(0, 0, W, H); const F = SPM[pp[0]] || SPM.idle, f = F[pp[1] % F.length]; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    const ox = Math.round((BOXW / 2 - f[4]) * r), oy = Math.round((GRND + f[5] - (f[3] - PADF)) * r);
    c.drawImage(furAtlas(ST.fur), f[0], f[1], f[2], f[3], ox, oy, Math.round(f[2] * r), Math.round(f[3] * r));
    if (acc || hat) drawAcc(c, f, r, ox, oy, acc, hat, pp[0] === 'sleep');
    cv.style.width = BOXW * SC() + 'px'; cv.style.height = BOXH * SC() + 'px';
  }
  function spPose(a) {
    const t = Date.now() - a.st0, T = tick;
    switch (a.st) {
      case 'walk': case 'follow': return ['walk', a.f % 8]; case 'run': return ['run', a.f % 8];
      case 'watch': return ['idle', Math.floor(T / 9) % 2]; case 'purr': return ['idle', [2, 2, 3, 2][Math.floor(T / 6) % 4]];
      case 'groom': case 'wash': case 'scratch': return ['lick', Math.floor(t / 230) % 4]; case 'yawn': return ['idle', 2];
      case 'stretch': return ['stretch', Math.min(3, Math.floor(t / 420))]; case 'loaf': return ['sleep', 0]; case 'sleep': return ['sleep', 1 + Math.floor(T / 14) % 3];
      case 'roll': return ['stretch', [1, 1, 3][Math.floor(T / 6) % 3]]; case 'crouch': return ['pounce', Math.floor(T / 3) % 2]; case 'jump': return ['pounce', Math.min(5, Math.floor(t / 170))];
      default: return ['idle', Math.floor(T / 4) % 4];
    }
  }
  function mkAct(kind) {
    const el = document.createElement('div'); el.className = 'pact'; el.hidden = true; const cv = document.createElement('canvas'); cv.className = 'petcv';
    const bubble = document.createElement('span'); bubble.className = 'pbub'; bubble.hidden = true; const zz = document.createElement('span'); zz.className = 'pzz'; zz.hidden = true; zz.innerHTML = '<b>z</b><b>z</b><b>z</b>';
    el.append(cv, bubble, zz); document.body.appendChild(el);
    const a = { kind, el, cv, bubble, zz, x: vw() * (kind === 'cat' ? .6 : .3), dir: 1, st: 'idle', until: 0, f: 0, tx: null, away: 0, vis: false, st0: Date.now(), hold: 0, yoff: 0 };
    cv.addEventListener('pointerdown', ev => tap(a, ev)); cv.addEventListener('pointerup', () => { clearTimeout(a.hold); a.petting = false; }); cv.addEventListener('pointercancel', () => { clearTimeout(a.hold); a.petting = false; }); return a;
  }
  const W_ = a => spr(a) ? BOXW * SC() : (a.kind === 'cat' ? GW : PW) * scale(), H_ = a => spr(a) ? BOXH * SC() : (a.kind === 'cat' ? GH : PH) * scale();
  function setSt(a, s, ms) { a.st = s; a.until = Date.now() + ms; a.f = 0; a.fa = 0; a.st0 = Date.now(); }
  const isPet = a => a.kind === 'cat';
  function say(a, txt, ms) { a.bubble.textContent = txt; a.bubble.hidden = false; a.bubble.classList.remove('pop'); void a.bubble.offsetWidth; a.bubble.classList.add('pop'); clearTimeout(a.bubble._t); a.bubble._t = setTimeout(() => { a.bubble.hidden = true; }, ms || 1500); }
  function hearts(a, n) { for (let i = 0; i < (n || 3); i++) { const h = document.createElement('i'); h.className = 'pheart'; h.textContent = '♥'; h.style.left = (W_(a) * (.35 + i * .13)) + 'px'; h.style.animationDelay = i * 130 + 'ms'; a.el.appendChild(h); setTimeout(() => h.remove(), 1500); } }
  function tap(a, ev) {
    ev.preventDefault(); ev.stopPropagation(); lastTouch = Date.now(); const cat = isPet(a);
    clearTimeout(a.hold); a.hold = setTimeout(() => { a.petting = true; setSt(a, cat ? 'purr' : 'idle', 4000); hearts(a, 3); }, 520);
    if (cat) { if (a.st === 'sleep') setSt(a, 'stretch', 1800); else setSt(a, pick(['jump', 'yawn', 'purr', 'roll']), 1700); say(a, pick(petWords()), 1400); hearts(a, 2); }
    else { setSt(a, 'wave', 1800); say(a, PocketPet.who || ST.name, 1600); }
  }
  const petWords = () => ({ cat: ['mrrp!', 'meow', 'prrr…', 'mew!', '♥'], dog: ['woof!', 'arf!', '♥', 'bork!'], fox: ['yip!', 'kyah!', '♥'], bunny: ['*nose twitch*', '♥', '*thump*'] }[ST.species] || ['♥']);
  const person = () => acts.find(a => a.kind === 'person'), petA = () => acts.find(a => a.kind === 'cat');
  const nvb = () => { const n = PocketPet.nav && PocketPet.nav(); return n && n.bubble && n.rect ? n.rect : null; };
  const maxX = a => { const fab = document.querySelector('.fab'), fv = fab && fab.getClientRects().length > 0 && ST.where === 'everywhere'; let m = vw() - W_(a) * .78 - (fv ? 70 : 0); const r = nvb(); if (r && r.x0 > vw() * .6) m = Math.min(m, r.x0 - W_(a) * .78 - 4); return m; };
  const minX = a => { let m = -W_(a) * .2; const r = nvb(); if (r && r.x1 < vw() * .4) m = Math.max(m, r.x1 + 4 - W_(a) * .2); return m; };
  function think(a) {
    const e = ENERGY[ST.energy] || 1, now = Date.now(), idle = now - Math.max(lastTouch, lastType), r = Math.random(), cat = isPet(a);
    if (reduce()) { setSt(a, cat ? 'idle' : 'idle', 5000); return; }
    if (now - lastType < 2500) { setSt(a, cat ? pick(['idle', 'watch']) : 'idle', 2500); return; }
    if (idle > 50000 / e && a.st !== 'sleep') { setSt(a, 'sleep', rnd(15000, 30000)); return; }
    if (cat) {
      if (r < .26 * e) { a.tx = rnd(10, maxX(a)); setSt(a, Math.random() < .25 * e ? 'run' : 'walk', 9000); }
      else if (r < .33 && ST.energy !== 'calm' && now - lastType > 9000) { a.tx = Math.random() < .5 ? minX(a) - W_(a) - 20 : vw() + 20; setSt(a, 'run', 9000); a.leaving = true; }
      else if (r < .45) setSt(a, 'idle', rnd(3000, 7000));
      else if (r < .54) setSt(a, pick(['groom', 'wash']), rnd(2800, 4800));
      else if (r < .6) setSt(a, 'stretch', 2400);
      else if (r < .65) setSt(a, 'yawn', 2000);
      else if (r < .70) setSt(a, 'loaf', rnd(5000, 9000));
      else if (r < .76) setSt(a, 'roll', rnd(2500, 4000));
      else if (r < .76 + .08 * e) setSt(a, 'crouch', 1400);
      else if (r < .90) setSt(a, 'scratch', 2200);
      else setSt(a, 'idle', rnd(2500, 5000));
    } else {
      const lively = traits.lively ? 1.5 : traits.calm ? .6 : 1;
      if (r < .4 * e * lively) { a.tx = rnd(10, maxX(a)); setSt(a, 'walk', 9000); }
      else if (r < .55) setSt(a, 'idle', rnd(3000, 6000));
      else if (r < .68) setSt(a, a.hasBook !== false && traits.reads ? 'read' : 'sit', rnd(5000, 9000));
      else if (r < .76) setSt(a, 'wave', 1800);
      else setSt(a, 'sit', rnd(3000, 6000));
    }
  }
  function startScript(name) {
    const P = person(), C = petA(); if (!P || !C || P.away || C.away) return; script = { name, t0: Date.now(), ph: 0 };
    if (name === 'greet') { C.tx = P.x + (P.dir > 0 ? W_(P) * .55 : -W_(C) * .35); setSt(P, 'idle', 12000); setSt(C, 'walk', 12000); }
    if (name === 'follow') { P.tx = rnd(10, maxX(P)); setSt(P, 'walk', 9000); setSt(C, 'follow', 14000); }
    if (name === 'nap') { setSt(P, traits.reads ? 'read' : 'sit', 22000); C.tx = P.x + (P.dir > 0 ? W_(P) * .6 : -W_(C) * .4); setSt(C, 'walk', 10000); }
    if (name === 'play') { setSt(P, 'wave', 9000); setSt(C, 'crouch', 1600); }
    if (name === 'chase') { C.tx = Math.random() < .5 ? minX(C) - W_(C) - 30 : vw() + 30; C.leaving = true; setSt(C, 'run', 9000); P.tx = C.tx < 0 ? 4 : vw() - W_(P) - 4; setSt(P, 'walk', 9000); }
    if (name === 'aloof') { C.tx = P.x + (P.x > vw() / 2 ? -W_(P) * 2.4 : W_(P) * 2.4); setSt(C, 'walk', 9000); setSt(P, 'idle', 12000); }
  }
  function runScript() {
    const P = person(), C = petA(), s = script, el = Date.now() - s.t0; if (!P || !C) { script = null; return; }
    const near = Math.abs((C.x + W_(C) / 2) - (P.x + W_(P) / 2)) < W_(P) * .9;
    const face = (a, b) => { a.dir = (b.x + W_(b) / 2) >= (a.x + W_(a) / 2) ? 1 : -1; };
    if (s.name === 'greet') {
      if (s.ph === 0 && C.tx === null) { s.ph = 1; s.t1 = Date.now(); face(C, P); face(P, C); setSt(P, 'pet', 3400); setSt(C, 'purr', 3400); hearts(C, 3); }
      if (s.ph === 1 && Date.now() - s.t1 > 3400) { setSt(P, 'wave', 1500); setSt(C, 'idle', 3000); script = null; }
      if (el > 15000) script = null;
    } else if (s.name === 'aloof') { if (s.ph === 0 && C.tx === null) { s.ph = 1; s.t1 = Date.now(); face(C, P); setSt(C, 'watch', 5000); } if (s.ph === 1 && Date.now() - s.t1 > 5000) script = null; if (el > 14000) script = null; }
    else if (s.name === 'nap') {
      if (s.ph === 0 && C.tx === null) { s.ph = 1; face(C, P); setSt(C, 'loaf', 9000); }
      if (s.ph === 1 && el > 11000) { s.ph = 2; setSt(C, 'sleep', 9000); }
      if (el > 23000) { setSt(P, 'idle', 1500); setSt(C, 'stretch', 2000); script = null; }
    } else if (s.name === 'follow') {
      if (P.tx !== null && C.st === 'follow') { const want = P.x - P.dir * W_(P) * .55; C.tx = Math.max(minX(C), Math.min(maxX(C), want)); }
      if (P.tx === null && s.ph === 0) { s.ph = 1; setSt(P, 'idle', 2500); setSt(C, 'idle', 3000); face(C, P); }
      if (el > 16000 || (s.ph === 1 && el > 4000 + 0)) { if (C.st === 'follow') setSt(C, 'idle', 2000); script = null; }
    } else if (s.name === 'play') {
      if (s.ph === 0 && Date.now() - C.st0 > 1500) { s.ph = 1; s.t1 = Date.now(); C.tx = P.x + (P.dir > 0 ? W_(P) * .9 : -W_(C) * .6); face(C, P); setSt(C, 'jump', 1200); }
      if (s.ph === 1 && Date.now() - s.t1 > 1300) { s.ph = 2; s.t1 = Date.now(); setSt(C, 'roll', 2500); setSt(P, 'pet', 2500); hearts(C, 2); face(P, C); }
      if (s.ph === 2 && Date.now() - s.t1 > 2500) { setSt(C, 'idle', 2000); setSt(P, 'idle', 2000); script = null; }
      if (el > 14000) script = null;
    } else if (s.name === 'chase') {
      if (s.ph === 0 && C.away) { s.ph = 1; s.t1 = Date.now(); }
      if (s.ph === 0 && P.tx === null) { face(P, C); setSt(P, 'idle', 5000); }
      if (s.ph === 1 && !C.away) { s.ph = 2; setSt(P, 'cheer', 1500); P.dir = C.dir; }
      if (s.ph === 2 && Date.now() - s.t1 > 9000) script = null; if (el > 24000) script = null;
    }
  }
  const dead = a => a.away > Date.now();
  let _sb = null; const safeB = () => { if (_sb == null) { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;bottom:0;width:0;padding-bottom:env(safe-area-inset-bottom);visibility:hidden'; document.body.appendChild(d); _sb = parseFloat(getComputedStyle(d).paddingBottom) || 0; d.remove(); } return _sb; };
  const ACCS = [['bow', 1], ['scarf', 3], ['glasses', 6], ['crown', 12]]; let HOURS = 0;
  const unlocked = () => ACCS.filter(a => HOURS >= a[1]).map(a => a[0]);
  function accNow() { const u = unlocked(); if (ST.acc === 'none') return null; if (ST.acc === 'auto' || !ST.acc) return u.length ? u[u.length - 1] : null; return u.indexOf(ST.acc) >= 0 ? ST.acc : null; }
  function floorY(a) {
    const vv = window.visualViewport, h = vv ? vv.height : window.innerHeight, top = vv ? vv.offsetTop : 0;
    const tabs = document.getElementById('tabs'), tabsUp = tabs && tabs.getClientRects().length > 0 && getComputedStyle(tabs).visibility !== 'hidden';
    const rd = document.getElementById('reader'), foot = rd ? rd.querySelector('.rdfoot') : null; let bottom = top + h - 4 - safeB() * .4;
    if (!vv || Math.abs(h - window.innerHeight) < 80) { if (foot && foot.getClientRects().length) bottom = foot.getBoundingClientRect().top - 2; else if (tabsUp && !rd) bottom = tabs.getBoundingClientRect().top - 4; }
    if (spr(a)) return bottom - (GRND + 2) * SC(); const gy = isPet(a) ? GND + 3 + DYQ : PG + 2 + DYP, H = isPet(a) ? GH : PH; return bottom - gy * scale() + (H - gy) * 0 - 0;
  }
  function wanted() {
    if (!ST.on) return false; const md = document.getElementById('modal'); if ((md && !md.hidden) || document.body.classList.contains('navopen')) return false; const rd = document.getElementById('reader'), ed = document.getElementById('ed'), rdv = document.querySelector('#view .read'); const reading = !!(rd || (rdv && !ed)), writing = !!ed;
    if (ST.where === 'everywhere') return true; if (ST.where === 'reading') return reading; if (ST.where === 'writing') return writing; return reading || writing;
  }
  function posePick(a) {
    const f = a.f, t = tick;
    if (isPet(a)) {
      switch (a.st) {
        case 'walk': case 'follow': return ['walk', f % 12]; case 'run': return ['run', f % 8]; case 'watch': return ['watch', Math.floor(t / 8) % 2]; case 'purr': return ['purr', Math.floor(t / 5)];
        case 'groom': return ['groom', Math.floor(t / 3) % 4]; case 'wash': return ['wash', Math.floor(t / 3) % 4]; case 'yawn': return ['yawn', Math.min(3, Math.floor((Date.now() - a.st0) / 450))];
        case 'stretch': return ['stretch', Math.floor((Date.now() - a.st0) / 900) % 2]; case 'loaf': return ['loaf', Math.floor(t / 4)]; case 'sleep': return ['sleep', Math.floor(t / 12) % 2]; case 'roll': return ['roll', Math.floor(t / 4)];
        case 'crouch': return ['crouch', 0]; case 'jump': return ['jump', Math.min(2, Math.floor((Date.now() - a.st0) / 380))]; case 'scratch': return ['scratch', Math.floor(t / 2) % 2];
        default: return ['sit', (Math.floor(t / 7) % 2) + (t % 60 > 56 ? 40 : 0) * 0];
      }
    }
    switch (a.st) { case 'walk': return ['walk', f % 12]; case 'run': return ['run', f % 12]; case 'sit': return ['sit', t]; case 'read': return ['read', t]; case 'pet': return ['pet', Math.floor(t / 3) % 4]; case 'wave': return ['wave', Math.floor(t / 3) % 2]; case 'sleep': return ['sleep', Math.floor(t / 12) % 2]; case 'cheer': return ['cheer', Math.floor(t / 3) % 2]; default: return ['idle', t]; }
  }
  function drawAct(a) {
    const pp = posePick(a); let sig, res;
    const hat = ST.season && new Date().getMonth() === 11 && isPet(a), acc = isPet(a) ? accNow() : null;
    if (spr(a)) { const sp = spPose(a); sig = ['s', ST.fur, sp[0], sp[1], hat, acc, SC(), DPR_].join('|'); if (a.cv._sig === sig) return; a.cv._sig = sig; drawSprite(a, sp, hat, acc); return; }
    if (isPet(a)) { sig = ['q', ST.species, ST.fur, pp[0], pp[1] % 60, hat, acc, scale()].join('|'); if (a.cv._sig === sig) return; a.cv._sig = sig; res = quadGrid(ST.species, ST.fur, pp[0], pp[1], tickF, { hat, acc }); }
    else { sig = ['p', JSON.stringify(look || {}), pp[0], pp[1] % 60, scale()].join('|'); if (a.cv._sig === sig) return; a.cv._sig = sig; res = personGrid(Object.assign({}, DEFLOOK, look || {}), pp[0], pp[1], tickF); }
    paint(a.cv, res.g, res.pal); a.cv.style.width = res.g.w * unit() + 'px'; a.cv.style.height = res.g.h * unit() + 'px';
  }
  function stepAct(a, show) {
    const now = Date.now(), e = ENERGY[ST.energy] || 1; a.el.hidden = !show || (a.away > now); if (!show) return;
    if (a.away && a.away <= now) { a.away = 0; a.leaving = false; a.x = a.fromLeft ? minX(a) - W_(a) - 10 : vw() + 10; a.tx = rnd(vw() * .3, vw() * .7); setSt(a, 'run', 9000); }
    if (a.away > now) return;
    if (now >= a.until || ((a.st === 'walk' || a.st === 'run') && a.tx === null) && !script) think(a);
    if (!a.leaving && !(a.tx !== null && (a.tx < 0 || a.tx > vw()))) a.x = Math.max(minX(a), Math.min(maxX(a), a.x));
    if (a.st === 'purr' && tick % 8 === 0) hearts(a, 1);
    a.ty = floorY(a); if (a.y === undefined) a.y = a.ty;
    a.zz.hidden = a.st !== 'sleep'; if (spr(a)) { a.zz.style.left = BOXW * .52 * SC() + 'px'; a.zz.style.top = (GRND - 92) * SC() + 'px'; } else { a.zz.style.left = (isPet(a) ? 22 : 16) * scale() + 'px'; a.zz.style.top = (isPet(a) ? 14 : 8) * scale() + 'px'; } a.bubble.style.left = (W_(a) * .5) + 'px';
    a.bubble.style.top = '0px';
  }
  // per-frame motion: px/second scaled to sprite width, time-based frames, eased vertical glide
  function moveAct(a, dt) {
    if (a.el.hidden || a.away > Date.now() || a.y === undefined) return;
    const e = ENERGY[ST.energy] || 1, now = Date.now(), W = W_(a);
    const moving = a.st === 'walk' || a.st === 'run' || a.st === 'follow';
    if (moving) {
      let sp = (isPet(a) ? (a.st === 'run' ? 1.7 : 0.6) : (a.st === 'run' ? 1.15 : 0.4)) * W * e; if (a.st === 'follow') sp = 0.95 * W * e; let sprFps = 0; if (spr(a)) { const L = 160 * SC(); sp = (a.st === 'run' ? 3.0 : a.st === 'follow' ? 1.4 : 1.0) * L * e; }
      if (REDUCED) sp *= .5; if (spr(a)) sprFps = 8 * sp / ((a.st === 'run' ? 1.8 : .93) * 160 * SC());
      const step = sp * dt;
      if (a.tx !== null) { const d = a.tx - a.x; a.dir = d >= 0 ? 1 : -1; if (Math.abs(d) <= step) { a.x = a.tx; a.tx = null; if (a.leaving) { a.away = now + rnd(3000, 6000); a.fromLeft = a.x < 0; a.el.hidden = true; return; } if (!script) setSt(a, isPet(a) ? pick(['idle', 'idle', 'groom', 'loaf']) : pick(['idle', 'sit']), 3000); else a.st = 'idle'; } else a.x += step * a.dir; }
      const fps = spr(a) ? sprFps : (a.st === 'run' ? 19 : 12.5); a.fa = (a.fa || 0) + dt * fps * (isPet(a) ? 1 : .9); a.f = Math.floor(a.fa);
      if (!a.leaving && !(a.tx !== null && (a.tx < 0 || a.tx > vw()))) a.x = Math.max(minX(a), Math.min(maxX(a), a.x));
    }
    a.y += (a.ty - a.y) * Math.min(1, dt * 12); if (Math.abs(a.ty - a.y) < .3) a.y = a.ty;
    const X = Math.round(a.x * DPR_) / DPR_, Y = Math.round(a.y * DPR_) / DPR_, tf = 'translate3d(' + X + 'px,' + Y + 'px,0)';
    if (a._tf !== tf) { a._tf = tf; a.el.style.transform = tf; }
    const sx = a.dir < 0 ? 'scaleX(-1)' : 'none'; if (a._sx !== sx) { a._sx = sx; a.cv.style.transform = sx; }
    drawAct(a);
  }
  function step() {
    tick++; const show = wanted(); if (document.hidden) return;
    const wantKinds = ST.mode === 'character' ? (ST.withPet ? ['person', 'cat'] : ['person']) : ['cat'];
    acts = acts.filter(a => { if (wantKinds.indexOf(a.kind === 'person' ? 'person' : 'cat') < 0) { a.el.remove(); return false; } return true; });
    wantKinds.forEach(k => { if (!acts.some(a => a.kind === (k === 'person' ? 'person' : 'cat'))) { acts.push(mkAct(k === 'person' ? 'person' : 'cat')); } });
    const wasHidden = acts.every(a => a.el.hidden);
    acts.forEach(a => stepAct(a, show));
    if (show && acts.length > 1) { if (script) runScript(); else if (Date.now() > scriptAt && Date.now() - lastType > 8000 && acts.every(a => !a.away && a.st !== 'sleep')) { scriptAt = Date.now() + rnd(22000, 45000) / (ENERGY[ST.energy] || 1); const L = traits.aloof ? ['aloof', 'aloof', 'play'] : ['greet', 'greet', 'follow', 'nap', 'play', 'chase']; startScript(pick(L)); } }
  }
  async function loadLook() {
    if (ST.mode !== 'character' || !PocketPet.provide) return;
    try { const r = await PocketPet.provide(ST.follow); const k = r ? r.name + JSON.stringify(r.look) : ''; if (k !== lookKey) { lookKey = k; look = r && r.look; traits = (r && r.traits) || {}; PocketPet.who = r && r.name; acts.forEach(a => { a.cv._sig = ''; }); } } catch (e) { }
  }
  function boot() {
    const typed = () => { lastType = Date.now(); acts.forEach(a => { if (a.st === 'sleep') setSt(a, 'idle', 1500); }); };
    document.addEventListener('input', typed, true); document.addEventListener('keydown', typed, true);
    const touched = e => { if (!e.target.closest || !e.target.closest('.pact')) { lastTouch = Date.now(); acts.forEach(a => { if (a.st === 'sleep') setSt(a, 'stretch', 1800); }); } };
    document.addEventListener('touchstart', touched, { passive: true }); document.addEventListener('pointerdown', touched, { passive: true });
    let last = performance.now(), acc = 0;
    const frame = (n) => { requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)); last = n; if (document.hidden) return; acc += dt; tickF = n / 100;
      try { if (acc >= .1) { acc = acc % .1; step(); } acts.forEach(a => moveAct(a, dt)); } catch (e) { } };
    requestAnimationFrame(frame); setInterval(loadLook, 4000);
  }
  const PocketPet = {
    SPECIES, COATS, ST, provide: null, who: '',
    start(o) { Object.assign(ST, o || {}); if (!started) { started = true; boot(); } this.apply(); },
    apply(o) { Object.assign(ST, o || {}); if (!COATS[ST.species]) ST.species = 'cat'; if (!COATS[ST.species][ST.fur]) ST.fur = Object.keys(COATS[ST.species])[0]; acts.forEach(a => a.cv._sig = ''); lookKey = ''; if (ST.mode === 'pet') { PocketPet.who = ST.name; look = null; traits = {}; } else loadLook(); script = null; scriptAt = Date.now() + 8000; acts.forEach(a => setSt(a, 'idle', 1500)); },
    cfg() { return Object.assign({}, ST); },
    event(n) { if (!acts.length || !wanted()) return; if (n === 'goal') { acts.forEach(a => { if (!a.away) { setSt(a, isPet(a) ? 'jump' : 'cheer', 2600); hearts(a, 2); } }); } },
    preview(cv, o) { o = o || {}; let r; if (o.kind === 'person') r = personGrid(Object.assign({}, DEFLOOK, o.look || {}), o.pose || 'idle', 0, 0); else if ((o.species || 'cat') === 'cat' && SPR.ready) { const f = SPM.idle[0], r2 = 2 * (o.scale || 3) / 3 * 1.0, W = Math.round(f[2] * r2 * .6), H = Math.round(f[3] * r2 * .6); cv.width = W + 8; cv.height = H + 8; const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); const q = r2 * .6; c.imageSmoothingQuality = 'high'; c.drawImage(furAtlas(o.fur || 'ginger'), f[0], f[1], f[2], f[3], 4, 4, W, H); if (o.acc) drawAcc(c, f, q, 4, 4, o.acc, false); cv.style.width = (cv.width / 2) + 'px'; cv.style.height = (cv.height / 2) + 'px'; return; } else r = quadGrid(o.species || 'cat', o.fur || 'ginger', o.pose || 'sit', 0, 0, { hat: false, acc: o.acc || null }); paint(cv, r.g, r.pal); cv.style.width = r.g.w * (o.scale || 3) / K + 'px'; cv.style.height = r.g.h * (o.scale || 3) / K + 'px'; },
    stats(h) { HOURS = +h || 0; }, unlocked, ACCS,
    _set: (st, ms) => { const a = acts.find(x => x.kind === 'cat'); if (a) setSt(a, st, ms || 60000); }, _sprReady: () => SPR.ready,
    _walk: (run) => { const a = acts[0]; if (!a) return; setSt(a, run ? 'run' : 'walk', 6000); a.tx = a.x > vw() / 2 ? a.x - 220 : a.x + 220; },
    _script: n => startScript(n), _acts: () => acts.map(a => ({ k: a.kind, st: a.st, x: Math.round(a.x), away: a.away > Date.now(), hidden: a.el.hidden })), _quad: quadGrid, _person: personGrid, _paint: paint, DEFLOOK
  };
  window.PocketPet = PocketPet;
})();
