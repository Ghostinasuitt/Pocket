/* Story map layouts (Pocket 1.17): five styles drawn as SVG from the plot events. Pure functions, no network. */
(function () {
  const NAMES = ['Lanes', 'Metro', 'Tree', 'Stars', 'Radial'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sh = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const isOpen = e => e.kind === 'conflict' && e.status !== 'resolved';
  function prep(events, chars, colorOf, o) {
    let evs = events.slice().sort((a, b) => a.ch - b.ch || (a.kind === 'meeting') - (b.kind === 'meeting'));
    if (o.hideWorld) evs = evs.filter(e => e.kind !== 'reaction');
    const cnt = {}; evs.forEach(e => e.who.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; }));
    const lanes = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 6).map(id => { const a = chars.find(x => x.id === id); return a ? { id: id, name: a.name.split(' ')[0], color: colorOf(a) } : null; }).filter(Boolean);
    let items = evs.map((e, k) => ({ e: e, k: k, ls: lanes.map((l, i) => e.who.includes(l.id) ? i : -1).filter(i => i >= 0) }));
    if (items.some(it => !it.ls.length)) { lanes.push({ id: 'world', name: 'World', color: '#7b736a' }); items.forEach(it => { if (!it.ls.length) it.ls = [lanes.length - 1]; }); }
    return { items: items, lanes: lanes };
  }
  const lop = (o, id) => o.hl && id !== o.hl ? .12 : 1, eop = (o, e) => o.hl && !e.who.includes(o.hl) ? .18 : 1;
  const lbl = (o, x, y, t, extra, fill) => o.labels === false ? '' : `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="12" fill="${fill || '#161412'}" ${extra || ''}>${esc(sh(t, 26))}</text>`;
  const chTicks = (P, X0, SX, y) => { let s = '', last = 0; P.items.forEach(it => { if (it.e.ch !== last) { last = it.e.ch; s += `<text x="${X0 + it.k * SX}" y="${y}" font-size="11" fill="#9a9288" text-anchor="middle">Ch ${it.e.ch}</text>`; } }); return s; };
  function lanesLike(P, o, metro) {
    const { items, lanes } = P, SX = metro ? 124 : 118, SY = metro ? 96 : 84, X0 = 112, Y0 = metro ? 120 : 84, W = X0 + items.length * SX + 150, H = Y0 + lanes.length * SY + 60; let s = ''; const nodes = [];
    lanes.forEach((l, i) => { const y = Y0 + i * SY, mine = items.filter(it => it.ls.includes(i)), op = lop(o, l.id); s += `<text x="14" y="${y + 4}" font-size="13" font-weight="700" fill="${l.color}" opacity="${op}">${esc(l.name)}</text>`; if (mine.length) s += `<line x1="${X0 - 22}" y1="${y}" x2="${X0 + mine[mine.length - 1].k * SX}" y2="${y}" stroke="${l.color}" stroke-width="${metro ? 9 : 3}" stroke-linecap="round" opacity="${(metro ? .85 : .35) * op}"/>`; });
    items.forEach(it => { const x = X0 + it.k * SX, op = eop(o, it.e), ys = it.ls.map(i => Y0 + i * SY);
      if (ys.length > 1) s += `<line x1="${x}" y1="${Math.min.apply(null, ys)}" x2="${x}" y2="${Math.max.apply(null, ys)}" stroke="#161412" stroke-width="${metro ? 6 : 2}" opacity="${(metro ? .22 : .55) * op}"/>`;
      it.ls.forEach(i => { const y = Y0 + i * SY, c = lanes[i].color, ring = ys.length > 1, r = metro ? (ring ? 12 : 9) : (isOpen(it.e) ? 9 : 7); s += `<circle data-n="${it.e.id}" cx="${x}" cy="${y}" r="${r}" fill="${metro || isOpen(it.e) ? '#fff' : c}" stroke="${metro && ring ? '#161412' : c}" stroke-width="${metro ? 3.5 : 3}" opacity="${op}"/>`; nodes.push({ id: it.e.id, x: x, y: y, color: c }); });
      const ty = Math.min.apply(null, ys); s += metro ? lbl(o, x + 4, ty - 18, it.e.title, `transform="rotate(-35 ${x + 4} ${ty - 18})" opacity="${op}"`) : lbl(o, x + 10, ty - 13, it.e.title, `opacity="${op}"`); });
    s += chTicks(P, X0, SX, H - 22);
    return { w: W, h: H, bg: '#faf8f4', svg: s, nodes: nodes };
  }
  function tree(P, o) {
    const { items, lanes } = P, SY = 84, K = items.length, W = Math.max(440, lanes.length * 150 + 200), H = K * SY + 250, base = H - 70, cx = W / 2, y = k => base - (k + 1) * SY; let s = ''; const nodes = [];
    const ytop = y(Math.max(0, K - 1)) - 50;
    s += `<ellipse cx="${cx}" cy="${base + 30}" rx="70" ry="16" fill="#6b4f3a" opacity=".35"/><polygon points="${cx - 26},${base + 34} ${cx - 8},${ytop} ${cx + 8},${ytop} ${cx + 26},${base + 34}" fill="#8a6a52"/>`;
    const bx = i => cx + (i % 2 === 0 ? 1 : -1) * (74 + Math.floor(i / 2) * 70), px = (it, i) => bx(i) + (hash(it.e.id + i) - .5) * 26;
    lanes.forEach((l, i) => { const mine = items.filter(it => it.ls.includes(i)); if (!mine.length) return; const side = i % 2 === 0 ? 1 : -1, op = lop(o, l.id), y0 = y(mine[0].k) + 40; let d = `M ${cx} ${y0 + 34} C ${cx + side * 24} ${y0 + 14} ${bx(i) - side * 36} ${y0 - 6} ${px(mine[0], i)} ${y(mine[0].k)}`; mine.slice(1).forEach(it => { d += ` S ${px(it, i) + side * 4} ${y(it.k) + 30} ${px(it, i)} ${y(it.k)}`; }); s += `<path d="${d}" fill="none" stroke="${l.color}" stroke-width="6" stroke-linecap="round" opacity="${.75 * op}"/>`; });
    items.forEach(it => { const op = eop(o, it.e), i0 = it.ls[0], l = lanes[i0], x = px(it, i0), yy = y(it.k), side = i0 % 2 === 0 ? 1 : -1;
      it.ls.slice(1).forEach(i => { s += `<line x1="${x}" y1="${yy}" x2="${px(it, i)}" y2="${yy}" stroke="#161412" stroke-width="1.5" stroke-dasharray="4 4" opacity="${.5 * op}"/><circle cx="${px(it, i)}" cy="${yy}" r="5" fill="${lanes[i].color}" opacity="${op}"/>`; });
      s += `<ellipse data-n="${it.e.id}" cx="${x}" cy="${yy}" rx="12" ry="7.5" transform="rotate(${side * -35} ${x} ${yy})" fill="${isOpen(it.e) ? '#fff' : l.color}" stroke="${l.color}" stroke-width="2.5" opacity="${op}"/>`; nodes.push({ id: it.e.id, x: x, y: yy, color: l.color });
      s += lbl(o, x + side * 16, yy + 4, it.e.title, `text-anchor="${side > 0 ? 'start' : 'end'}" opacity="${op}"`); });
    s += `<text x="${cx}" y="${base + 62}" font-size="12" fill="#9a9288" text-anchor="middle">Start of the story</text>`;
    return { w: W, h: H, bg: 'linear-gradient(#e8f1ee,#faf8f4)', bgc: '#eef3ef', svg: s, nodes: nodes };
  }
  function stars(P, o) {
    const { items, lanes } = P, SX = 120, SY = 96, X0 = 112, Y0 = 90, W = X0 + items.length * SX + 150, H = Y0 + lanes.length * SY + 70; let s = ''; const nodes = [];
    for (let i = 0; i < 90; i++) s += `<circle cx="${(hash('sx' + i) * W).toFixed(0)}" cy="${(hash('sy' + i) * H).toFixed(0)}" r="${(.5 + hash('sr' + i) * 1.2).toFixed(1)}" fill="#fff" opacity="${(.15 + hash('so' + i) * .35).toFixed(2)}"/>`;
    const pos = (it, i) => ({ x: X0 + it.k * SX + (hash(it.e.id + 'x' + i) - .5) * 30, y: Y0 + i * SY + (hash(it.e.id + 'y' + i) - .5) * 44 });
    const star = (x, y, R, r) => { let p = ''; for (let a = 0; a < 8; a++) { const rr = a % 2 ? r : R, t = a * Math.PI / 4 - Math.PI / 2; p += `${(x + rr * Math.cos(t)).toFixed(1)},${(y + rr * Math.sin(t)).toFixed(1)} `; } return p; };
    lanes.forEach((l, i) => { const mine = items.filter(it => it.ls.includes(i)), op = lop(o, l.id); s += `<text x="14" y="${Y0 + i * SY + 4}" font-size="13" font-weight="700" fill="${l.color}" opacity="${op}">${esc(l.name)}</text>`; if (mine.length > 1) { const pts = mine.map(it => { const p = pos(it, i); return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' '); s += `<polyline points="${pts}" fill="none" stroke="${l.color}" stroke-width="7" opacity="${.12 * op}" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="${l.color}" stroke-width="1.6" opacity="${.7 * op}" stroke-linejoin="round"/>`; } });
    items.forEach(it => { const op = eop(o, it.e), ps = it.ls.map(i => pos(it, i)); if (ps.length > 1) s += `<polyline points="${ps.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')}" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3 4" opacity="${.5 * op}"/>`;
      it.ls.forEach((i, j) => { const p = ps[j], c = lanes[i].color, big = it.ls.length > 1 || isOpen(it.e); s += `<polygon data-n="${it.e.id}" points="${star(p.x, p.y, big ? 13 : 9, big ? 4 : 3)}" fill="${big ? '#fff' : c}" stroke="${c}" stroke-width="1.5" opacity="${op}"/>`; nodes.push({ id: it.e.id, x: p.x, y: p.y, color: c }); });
      s += lbl(o, ps[0].x + 12, ps[0].y - 12, it.e.title, `opacity="${op}"`, '#cfd3ea'); });
    return { w: W, h: H, bg: '#0e1128', dark: true, svg: s, nodes: nodes };
  }
  function radial(P, o) {
    const { items, lanes } = P, K = items.length, R = k => 78 + k * 30, Rm = R(Math.max(0, K - 1)), W = 2 * Rm + 340, H = W, cx = W / 2, cy = H / 2, L = Math.max(1, lanes.length); let s = ''; const nodes = [];
    const ang = i => (-90 + i * 360 / L) * Math.PI / 180, pt = (k, i) => ({ x: cx + R(k) * Math.cos(ang(i)), y: cy + R(k) * Math.sin(ang(i)) });
    let last = 0; items.forEach(it => { if (it.e.ch !== last) { last = it.e.ch; s += `<circle cx="${cx}" cy="${cy}" r="${R(it.k)}" fill="none" stroke="#e6e0d6" stroke-width="1"/><text x="${cx + 4}" y="${cy - R(it.k) - 3}" font-size="10" fill="#b0a89c">Ch ${it.e.ch}</text>`; } });
    lanes.forEach((l, i) => { const mine = items.filter(it => it.ls.includes(i)); if (!mine.length) return; const op = lop(o, l.id), pts = [`${cx},${cy}`].concat(mine.map(it => { const p = pt(it.k, i); return p.x.toFixed(1) + ',' + p.y.toFixed(1); })).join(' '); s += `<polyline points="${pts}" fill="none" stroke="${l.color}" stroke-width="3" opacity="${.4 * op}" stroke-linejoin="round"/>`; const e0 = pt(Math.max(0, K - 1) + 1.1, i); s += `<text x="${e0.x.toFixed(1)}" y="${e0.y.toFixed(1)}" font-size="13" font-weight="700" fill="${l.color}" opacity="${op}" text-anchor="middle">${esc(l.name)}</text>`; });
    items.forEach(it => { const op = eop(o, it.e), ps = it.ls.map(i => pt(it.k, i)); if (ps.length > 1) s += `<polyline points="${ps.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ')}" fill="none" stroke="#161412" stroke-width="2" opacity="${.5 * op}"/>`;
      it.ls.forEach((i, j) => { const p = ps[j], c = lanes[i].color; s += `<circle data-n="${it.e.id}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isOpen(it.e) ? 8 : 6.5}" fill="${isOpen(it.e) ? '#fff' : c}" stroke="${c}" stroke-width="3" opacity="${op}"/>`; nodes.push({ id: it.e.id, x: p.x, y: p.y, color: c }); });
      const c0 = Math.cos(ang(it.ls[0])); s += lbl(o, ps[0].x + (c0 >= 0 ? 11 : -11), ps[0].y + 4, it.e.title, `text-anchor="${c0 >= 0 ? 'start' : 'end'}" opacity="${op}"`); });
    s += `<circle cx="${cx}" cy="${cy}" r="9" fill="#161412"/><text x="${cx}" y="${cy + 26}" font-size="11" fill="#9a9288" text-anchor="middle">Start</text>`;
    return { w: W, h: H, bg: '#faf8f4', svg: s, nodes: nodes };
  }
  const lift = h => { h = String(h); if (h[0] !== '#' || h.length !== 7) return h; const n = parseInt(h.slice(1), 16), f = v => Math.round(v + (255 - v) * .5).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
  function layout(style, events, chars, colorOf, o) { o = o || {}; if (style === 3) { const c0 = colorOf; colorOf = a => lift(c0(a)); } const P = prep(events, chars, colorOf, o); if (!P.items.length) return { w: 400, h: 300, bg: '#faf8f4', svg: '', nodes: [], empty: true }; return [() => lanesLike(P, o, false), () => lanesLike(P, o, true), () => tree(P, o), () => stars(P, o), () => radial(P, o)][style]() ; }
  window.PocketMap = { NAMES, layout };
})();
