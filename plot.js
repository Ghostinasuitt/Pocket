/* Plot tree logic (Pocket 1.16): builds events from chapters offline; user edits are never overwritten. */
(function () {
  const CONF = /\b(fight|fought|attack(?:ed|s)?|struck|stabbed|slashed|shouted|screamed|argued|accused|betray(?:ed|al|s)?|threat(?:en|ened|s)?|blood|dead|killed|died|chased|escaped|ambush(?:ed)?|duel|war|battle|rage|furious|hunt(?:ed|s)?|trapped|fled|burn(?:ed|ing|t)|sword|knife)\b/gi;
  const RESO = /\b(forgave|forgive|agreed|truce|reunited|repaid|victory|won|saved|rescued|freed|confessed|reconciled|peace|promised|healed|thanked)\b/gi;
  const WORLD = /\b(city|town|crowd|villagers|council|rumou?rs?|whispers?|market|guards?|king|queen|army|streets)\b/gi;
  const KINDS = { intro: 'Intro', event: 'Event', meeting: 'Meeting', conflict: 'Conflict', resolution: 'Resolution', reaction: 'World reaction', setup: 'Setup', payoff: 'Payoff', turn: 'Turning point' };
  const cnt = (re, t) => { const m = String(t).match(re); return m ? m.length : 0; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sentence = t => { const s = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(x => x.length > 25 && !/^[“"]/.test(x)); return s.slice(0, 2).join(' ').slice(0, 190); };
  function build(w, assets, mentions, old) {
    const chars = assets.filter(a => a.type === 'character'), keep = (old && old.events || []).filter(e => e.manual || e.edited), keepKeys = new Set(keep.map(e => e.ak).filter(Boolean)), auto = [], seenPair = new Set();
    w.chapters.forEach((c, i) => {
      const t = c.text || ''; if (!t.trim()) return; const wc = Math.max(120, t.split(/\s+/).length), per = 1000 / wc, cf = cnt(CONF, t), rs = cnt(RESO, t), wd = cnt(WORLD, t), ex = cnt(/!/g, t);
      const present = chars.map(a => ({ a: a, n: mentions(a, t) })).filter(x => x.n > 0).sort((x, y) => y.n - x.n), who = present.filter((x, k) => k < 4 && (x.n >= 2 || present.length <= 2)).map(x => x.a.id);
      const tension = clamp(Math.round(1.5 + cf * per * 0.9 + ex * per * 0.3 - rs * per * 0.2), 1, 10);
      const kind = i === 0 ? 'intro' : cf >= 3 && cf > rs ? 'conflict' : rs >= 2 && rs > cf ? 'resolution' : 'event';
      const ak = 'c' + c.id;
      if (!keepKeys.has(ak)) auto.push({ id: 'e' + c.id, ak: ak, ch: i + 1, title: c.title || 'Chapter ' + (i + 1), text: c.summary ? String(c.summary).slice(0, 190) : sentence(t), kind: kind, who: who, tension: tension, status: kind === 'conflict' ? 'open' : '', auto: true });
      for (let x = 0; x < who.length; x++) for (let y = x + 1; y < who.length; y++) { const pk = [who[x], who[y]].sort().join('+'); if (seenPair.has(pk)) continue; seenPair.add(pk); const k2 = 'm' + pk; if (keepKeys.has(k2)) continue; const A = chars.find(a => a.id === who[x]), B = chars.find(a => a.id === who[y]); auto.push({ id: 'm' + pk + i, ak: k2, ch: i + 1, title: (A ? A.name.split(' ')[0] : '?') + ' meets ' + (B ? B.name.split(' ')[0] : '?'), text: '', kind: 'meeting', who: [who[x], who[y]], tension: tension, auto: true }); }
      if (wd >= 4 && !keepKeys.has('w' + c.id)) auto.push({ id: 'w' + c.id, ak: 'w' + c.id, ch: i + 1, title: 'The world notices', text: '', kind: 'reaction', who: [], tension: tension, auto: true });
    });
    const hid = new Set((old && old.hidden) || []), events = keep.concat(auto.filter(e => !hid.has(e.ak))).sort((a, b) => a.ch - b.ch || (a.kind === 'meeting') - (b.kind === 'meeting'));
    events.forEach(e => { if (e.kind === 'conflict' && e.auto) { const r = events.find(x => x.ch > e.ch && x.kind === 'resolution' && x.who.some(id => e.who.includes(id))); e.status = r ? 'resolved' : 'open'; e.resolvedCh = r ? r.ch : 0; } });
    return Object.assign({ threads: [], cp: {}, branches: [] }, old || {}, { events: events, built: Date.now(), n: w.chapters.length });
  }
  const tensionByCh = (plot, n) => { const a = []; for (let i = 1; i <= n; i++) { const e = (plot.events || []).filter(x => x.ch === i && x.tension); a.push(e.length ? Math.max.apply(null, e.map(x => x.tension)) : 0); } let last = 2; return a.map(v => { if (v) last = v; return v || last; }); };
  const act = (ch, n) => ch <= n / 3 ? 1 : ch <= 2 * n / 3 ? 2 : 3;

  /* outline + AI fill helpers (Pocket 1.21) */
  const isMajor = e => e.major != null ? !!e.major : (['conflict', 'turn', 'resolution', 'payoff', 'meeting'].includes(e.kind) || (e.tension || 0) >= 7 || !!e.manual);
  function fillPrompt(o) {
    const names = o.chars.map(c => c.name).join(', ') || '(none listed)';
    return `You are helping an author outline a story. Chapter ${o.ch} of "${o.title}". The author marked this as what happens: "${String(o.text || '').slice(0, 600)}"\n\nCHAPTER EXCERPT\n${String(o.excerpt || '').slice(0, 3200)}\n\nKNOWN CHARACTERS: ${names}\n${o.facts ? 'WHAT IS KNOWN ABOUT THEM\n' + o.facts + '\n' : ''}\nReply with ONE JSON object and nothing else. Keys: "title" (max 8 words), "kind" (one of intro, event, meeting, conflict, resolution, setup, payoff, turn), "who" (array of names from the known characters who are in this event), "tension" (number 1 to 10), "text" (2 to 3 sentences on what happens), "cause" (what led to it), "effect" (what it leads to), "stakes" (what could be won or lost), "world" (how the wider world reacts, or empty), "resolution" (one possible way it could resolve), "questions" (open questions it raises). Use only what the excerpt supports or clearly implies. Keep each value under 220 characters. Do not invent new named characters.`;
  }
  function parseFill(txt, chars) {
    const m = String(txt || '').match(/\{[\s\S]*\}/); if (!m) return null; let j; try { j = JSON.parse(m[0]); } catch (e) { return null; } if (!j || typeof j !== 'object') return null;
    const out = {}; ['title', 'text', 'cause', 'effect', 'stakes', 'world', 'resolution', 'questions'].forEach(k => { if (typeof j[k] === 'string' && j[k].trim()) out[k] = j[k].trim().slice(0, 260); });
    if (KINDS[j.kind]) out.kind = j.kind; const t = Math.round(+j.tension); if (t >= 1 && t <= 10) out.tension = t;
    if (Array.isArray(j.who)) out.who = chars.filter(c => j.who.some(n => String(n).toLowerCase() === c.name.toLowerCase() || String(n).toLowerCase() === c.name.split(' ')[0].toLowerCase())).map(c => c.id);
    return Object.keys(out).length ? out : null;
  }
  function outline(w, plot, majorOnly) {
    const chs = w.chapters || [], arcs = (plot.arcs || []).slice().sort((a, b) => a.from - b.from), out = [], taken = new Set();
    const evs = n => (plot.events || []).filter(e => e.ch === n && (!majorOnly || isMajor(e)));
    arcs.forEach(a => { const rows = []; for (let n = Math.max(1, a.from); n <= Math.min(chs.length, a.to); n++) { if (taken.has(n)) continue; taken.add(n); rows.push({ n: n, c: chs[n - 1], events: evs(n) }); } out.push({ arc: a, rows: rows }); });
    const rest = []; for (let n = 1; n <= chs.length; n++) if (!taken.has(n)) rest.push({ n: n, c: chs[n - 1], events: evs(n) });
    if (rest.length) out.push({ arc: null, rows: rest }); return out;
  }
  function outlineText(w, plot, chars, majorOnly) {
    const nm = id => (chars.find(c => c.id === id) || {}).name || ''; let t = (w.title || 'Story') + ': outline\n';
    outline(w, plot, majorOnly).forEach(g => { t += '\n' + (g.arc ? g.arc.name.toUpperCase() + ' (chapters ' + g.arc.from + '-' + g.arc.to + ')' : 'OTHER CHAPTERS') + '\n'; g.rows.forEach(r => { t += `  Chapter ${r.n}${r.c && r.c.title ? ': ' + r.c.title : ''}\n`; r.events.forEach(e => { t += `    - ${e.title}${e.who && e.who.length ? ' [' + e.who.map(nm).filter(Boolean).join(', ') + ']' : ''}${e.text ? ': ' + e.text : ''}\n`; }); }); });
    return t;
  }
  window.PocketPlot = { KINDS, build, tensionByCh, act, isMajor, fillPrompt, parseFill, outline, outlineText };
})();
