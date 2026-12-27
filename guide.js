/* Character guide (Pocket 1.12): sections, completeness, custom fields, links, offline scan. No network here. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PAL = ['#9b111e', '#0f4c9c', '#50207a', '#0b6b3a', '#b07d12', '#a3245f', '#0e6e78', '#5c3a21', '#2a3f8f', '#4f6b14'];
  const TEMPER = ['Sanguine', 'Choleric', 'Melancholic', 'Phlegmatic'];
  const MB = [['E', 'I'], ['S', 'N'], ['T', 'F'], ['J', 'P']];
  const L = (id, label, kind, extra) => Object.assign({ id, label, kind: kind || 'line' }, extra || {});
  const CHARACTER = [
    { id: 'identity', title: 'Identity', f: [L('fullname', 'Full name'), L('age', 'Age'), L('gender', 'Gender / pronouns'), L('race', 'Race / species'), L('origin', 'Birthplace / origin'), L('occupation', 'Occupation'), L('color', 'Colour', 'color')] },
    { id: 'look', title: 'Appearance', f: [L('hair', 'Hair'), L('eyes', 'Eyes'), L('height', 'Height'), L('build', 'Build'), L('skin', 'Skin'), L('marks', 'Distinguishing marks'), L('clothing', 'Usual clothing'), L('appearance', 'Appearance (overall)', 'text')] },
    { id: 'mind', title: 'Personality', f: [L('mbti', 'MBTI type', 'mbti'), L('temper', 'Temperament', 'temper'), L('personality', 'Personality', 'text'), L('voice', 'How they speak', 'text'), L('values', 'Values and beliefs'), L('fears', 'Fears'), L('quirks', 'Habits and quirks')] },
    { id: 'rel', title: 'Relationships', f: [L('allies', 'Allies', 'link', { to: ['character'] }), L('enemies', 'Enemies', 'link', { to: ['character'] }), L('factions', 'Factions', 'link', { to: ['faction'] }), L('family', 'Family'), L('love', 'Love interests'), L('relationships', 'Other relationships', 'text')] },
    { id: 'abil', title: 'Abilities and gear', f: [L('abilities', 'Skills and abilities', 'text'), L('weapons', 'Weapons and items', 'link', { to: ['weapon'] }), L('limits', 'Limits and weaknesses', 'text'), L('gear', 'Other gear')] },
    { id: 'story', title: 'Story role and arc', f: [L('role', 'Role in the story'), L('location', 'Current location', 'link', { to: ['setting'], one: 1 }), L('want', 'What they want', 'text'), L('need', 'What they actually need', 'text'), L('flaw', 'Flaw', 'text'), L('secret', 'Secret', 'text', { secret: 1 }), L('history', 'Origin story and history', 'text'), L('arc', 'Character arc', 'text')] }
  ];
  const LK = (id, label, to, one) => L(id, label, 'link', { to: to, one: one });
  const SEC = { character: CHARACTER,
    setting: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind of place'), L('region', 'Region / where it is'), LK('parent', 'Part of', ['setting'], 1), L('size', 'Size and population'), L('government', 'Who rules it')] },
      { id: 'sense', title: 'Look and feel', f: [L('description', 'Description', 'text'), L('atmosphere', 'Atmosphere and senses', 'text'), L('climate', 'Climate and seasons'), L('landmarks', 'Landmarks')] },
      { id: 'world', title: 'How it works', f: [L('rules', 'Rules of this place or world', 'text'), L('economy', 'Economy and trade'), L('culture', 'Culture and customs', 'text'), L('dangers', 'Dangers'), L('magic', 'Magic or technology level')] },
      { id: 'who', title: 'People and places', f: [L('inhabitants', 'Who lives here', 'text'), LK('residents', 'Key residents', ['character']), LK('groups', 'Factions here', ['faction']), L('places', 'Notable places', 'text')] },
      { id: 'past', title: 'History and story', f: [L('history', 'History', 'text'), L('secrets', 'Secrets', 'text', { secret: 1 }), L('role', 'Role in the story')] } ],
    creature: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind / classification'), L('size', 'Size and weight'), L('lifespan', 'Lifespan'), L('danger', 'Danger level'), L('diet', 'Diet')] },
      { id: 'look', title: 'Appearance', f: [L('appearance', 'Appearance', 'text'), L('sounds', 'Sounds and smell'), L('colour', 'Colouring')] },
      { id: 'life', title: 'Life and behaviour', f: [LK('habitat', 'Habitat', ['setting']), L('behavior', 'Behaviour', 'text'), L('social', 'Social structure'), L('reproduction', 'Young and reproduction')] },
      { id: 'power', title: 'Abilities', f: [L('abilities', 'Abilities', 'text'), L('weaknesses', 'Weaknesses', 'text'), L('intel', 'Intelligence')] },
      { id: 'lore', title: 'Lore and story', f: [L('lore', 'Lore and legends', 'text'), L('relations', 'Relations with people'), LK('bonded', 'Bonded or owned by', ['character']), L('role', 'Role in the story')] } ],
    technology: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind (tech, spell, art, system)'), L('function', 'What it does', 'text'), L('how', 'How it works', 'text'), L('origin', 'Origin')] },
      { id: 'rules', title: 'Rules and limits', f: [L('limits', 'Limits and drawbacks', 'text'), L('cost', 'Cost'), L('requirements', 'Requirements to use'), L('counters', 'Counters and weaknesses'), L('danger', 'Dangers and side effects')] },
      { id: 'world', title: 'In the world', f: [LK('users', 'Who uses it', ['character']), LK('factions', 'Controlled by', ['faction']), L('availability', 'How common it is'), L('history', 'History', 'text')] },
      { id: 'story', title: 'Story', f: [L('secrets', 'Secrets', 'text', { secret: 1 }), L('role', 'Role in the story')] } ],
    weapon: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind (sword, relic, vehicle...)'), L('material', 'Material'), L('size', 'Size and weight'), L('rarity', 'Rarity')] },
      { id: 'look', title: 'Appearance', f: [L('appearance', 'Appearance', 'text'), L('markings', 'Markings and inscriptions')] },
      { id: 'power', title: 'Power', f: [L('power', 'Power', 'text'), L('cost', 'Cost or drawback'), L('limits', 'Limits', 'text'), L('weakness', 'How it can be broken or beaten')] },
      { id: 'own', title: 'Owners and history', f: [LK('wielder', 'Who uses it', ['character']), LK('where', 'Where it is now', ['setting'], 1), L('history', 'History', 'text'), L('legend', 'Legend', 'text')] },
      { id: 'story', title: 'Story', f: [L('secrets', 'Secrets', 'text', { secret: 1 }), L('role', 'Role in the story')] } ],
    faction: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind (guild, empire, cult...)'), L('motto', 'Motto or symbol'), L('size', 'Size'), L('founded', 'Founded')] },
      { id: 'aims', title: 'Aims and methods', f: [L('goals', 'Goals', 'text'), L('methods', 'Methods', 'text'), L('beliefs', 'Beliefs and values'), L('resources', 'Resources and strength')] },
      { id: 'org', title: 'People and base', f: [L('structure', 'Structure and ranks', 'text'), LK('leader', 'Leader', ['character'], 1), LK('members', 'Key members', ['character']), LK('base', 'Base', ['setting'], 1)] },
      { id: 'rel', title: 'Relations', f: [LK('allies', 'Allies', ['faction']), LK('rivals', 'Rivals and enemies', ['faction']), L('reputation', 'Reputation')] },
      { id: 'story', title: 'History and story', f: [L('history', 'History', 'text'), L('secrets', 'Secrets', 'text', { secret: 1 }), L('role', 'Role in the story')] } ],
    race: [
      { id: 'basic', title: 'Basics', f: [L('kind', 'Kind'), L('lifespan', 'Lifespan'), L('population', 'Population'), LK('homeland', 'Homeland', ['setting'], 1), L('language', 'Language')] },
      { id: 'look', title: 'Appearance', f: [L('appearance', 'Appearance', 'text'), L('size', 'Typical size'), L('traits', 'Unusual traits')] },
      { id: 'power', title: 'Abilities', f: [L('abilities', 'Abilities', 'text'), L('weaknesses', 'Weaknesses', 'text')] },
      { id: 'cult', title: 'Culture', f: [L('culture', 'Culture and beliefs', 'text'), L('government', 'Government'), L('customs', 'Customs and food'), L('relations', 'Relations with others', 'text'), LK('groups', 'Factions', ['faction'])] },
      { id: 'story', title: 'History and story', f: [L('history', 'History', 'text'), LK('notable', 'Notable members', ['character']), L('role', 'Role in the story')] } ],
    detail: [
      { id: 'basic', title: 'Details', f: [L('kind', 'What it is'), L('description', 'Description', 'text'), L('significance', 'Why it matters', 'text')] },
      { id: 'link', title: 'Connections', f: [LK('chars', 'Characters', ['character']), LK('places', 'Places', ['setting']), LK('things', 'Related items', ['weapon', 'technology', 'creature', 'faction', 'race', 'detail'])] } ]
  };
  const secs = a => SEC[a.type] || [];
  const has = t => !!SEC[t];
  const allF = a => secs(a).flatMap(s => s.f);
  const val = (a, f) => f.kind === 'link' ? ((a.links || {})[f.id] || []) : f.kind === 'mbti' ? (a.mbti || '') : f.kind === 'temper' ? (a.temper || []) : f.kind === 'color' ? (a.color || '') : ((a.fields || {})[f.id] || '');
  const filled = (a, f) => { const v = val(a, f); return Array.isArray(v) ? v.length > 0 : String(v).trim().length > 0 && !(f.kind === 'mbti' && String(v).length < 4); };
  const OLDPAL = ['#d9502a', '#2f7fd1', '#8b3fb8', '#23764a', '#c9971c', '#d1478a', '#1f9aa8', '#7a5c4a', '#5b6bd6', '#6f8f2f'], norm = c => { const i = OLDPAL.indexOf(String(c || '').toLowerCase()); return i >= 0 ? PAL[i] : c; };
  const colorOf = a => norm(a.color) || PAL[[...String(a.name || a.id || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % PAL.length];
  function progress(a, sec) { const fs = sec ? sec.f : allF(a); const n = fs.filter(f => f.kind !== 'color' && filled(a, f)).length, t = fs.filter(f => f.kind !== 'color').length; return { n, t, pct: t ? Math.round(100 * n / t) : 0 }; }
  function ring(p) { const c = 2 * Math.PI * 15; return `<svg width="38" height="38" viewBox="0 0 38 38" style="flex:none"><circle cx="19" cy="19" r="15" fill="none" stroke="var(--card2)" stroke-width="4"/><circle cx="19" cy="19" r="15" fill="none" stroke="var(--acc)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(c * p / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 19 19)"/></svg>`; }

  /* per-chapter changes: from chapter N on, a field has a different value */
  function effective(a, idx) { const ch = (a.changes || []).filter(c => c.ch - 1 <= idx).sort((x, y) => x.ch - y.ch); if (!ch.length) return a; const e = Object.assign({}, a, { fields: Object.assign({}, a.fields) }); ch.forEach(c => { e.fields[c.field] = c.value; }); return e; }
  const labelOf = (a, id) => { const f = allF(a).find(x => x.id === id); return f ? f.label : id; };
  /* reverse flow: one compact fact line per asset for the writer and the checker; secret fields flagged, never to be stated outright */
  function facts(a, assets, idx, cap) {
    const e = effective(a, idx == null ? 1e9 : idx), nm = id => { const x = assets.find(q => q.id === id); return x ? x.name : null; }, parts = [], secret = [], covered = new Set();
    secs(a).forEach(s => s.f.forEach(f => { if (f.kind === 'color') return; if (f.kind !== 'link') covered.add(f.id); let v = val(e, f); if (f.kind === 'link') { v = v.map(nm).filter(Boolean).join(', '); const old = String((e.fields || {})[f.id] || '').trim(); if (old) v = (v ? v + '; ' : '') + old; } else if (f.kind === 'temper') v = v.join('/'); else v = String(v).trim(); if (!v) return; (f.secret ? secret : parts).push(f.label + ': ' + v.replace(/\s+/g, ' ')); }));
    Object.keys(e.fields || {}).forEach(k => { if (!covered.has(k) && !allF(a).some(f => f.id === k && f.kind === 'link') && String(e.fields[k] || '').trim()) parts.push(k + ': ' + String(e.fields[k]).replace(/\s+/g, ' ').trim()); });
    (a.custom || []).forEach(c => { if (String(c.value || '').trim()) parts.push(c.label + ': ' + String(c.value).trim()); });
    let t = `${a.name}${(a.aliases || []).length ? ' aka ' + a.aliases.slice(0, 3).join('/') : ''} (${a.type}): ${a.summary || ''} ${parts.join('; ')}`.trim(); if (cap && t.length > cap) t = t.slice(0, cap);
    if (secret.length) t += ' | SECRET, never state outright, only hint, and never contradict: ' + secret.join('; ');
    return t;
  }
  function changesHtml(a, open) {
    const ch = (a.changes || []).slice().sort((x, y) => x.ch - y.ch);
    return `<details class="gsec" data-s="changes" ${open && open.changes ? 'open' : ''}><summary style="display:flex;align-items:center;font-weight:700;padding:14px 0;border-bottom:1px solid var(--line);list-style:none"><span style="flex:1">Changes by chapter</span><span class="mut" style="font-weight:400;font-size:13px">${ch.length}</span></summary><div class="mut" style="margin:8px 0">For things that change in the story: a haircut, a new weapon, a new home. The writer and the checker use the value that applies to each chapter.</div>${ch.map(c => `<div class="row" style="align-items:center"><div style="flex:1">From chapter ${c.ch}: <b>${esc(labelOf(a, c.field))}</b> → ${esc(c.value)}</div><button class="chip" style="padding:4px 12px" data-chdel="${c.id}">remove</button></div>`).join('')}<div style="margin:10px 0 4px"><button class="chip" style="padding:6px 14px;font-size:14px" data-chadd="1">＋ add a change</button></div></details>`;
  }
  function fieldHtml(a, f, assets) {
    const v = val(a, f), au = a.gen && (f.kind === 'link' ? a.gen['L:' + f.id] === JSON.stringify(v) && v.length : f.kind === 'mbti' ? a.gen.mbti === v && v : a.gen[f.id] != null && a.gen[f.id] === v), lab = `<label>${esc(f.label)}${au ? ' <span class="mut" style="font-weight:400">· auto</span>' : ''}${f.secret ? ' <span class="mut">· hidden from the “reveal” text</span>' : ''}</label>`;
    if (f.kind === 'text') return `${lab}<textarea data-f="${f.id}" style="min-height:58px">${esc(v)}</textarea>`;
    if (f.kind === 'mbti') return `${lab}<div class="row" id="gmb">${MB.map((p, i) => `<div style="display:flex;flex-direction:column;gap:6px">${p.map(ch => `<button class="chip ${String(v)[i] === ch ? 'on' : ''}" style="padding:8px 16px" data-mb="${i}${ch}">${ch}</button>`).join('')}</div>`).join('')}<div class="mut" style="align-self:center;font-size:20px;font-weight:700;margin-left:6px">${esc(String(v).padEnd(4, '·'))}</div></div>`;
    if (f.kind === 'temper') return `${lab}<div class="row" style="flex-wrap:wrap">${TEMPER.map(t => `<button class="chip ${v.includes(t) ? 'on' : ''}" style="padding:8px 14px" data-tm="${t}">${t}</button>`).join('')}</div>`;
    if (f.kind === 'color') return `${lab}<div class="row" style="flex-wrap:wrap;gap:10px">${PAL.map(c => `<button data-col="${c}" aria-label="${c}" style="width:34px;height:34px;border-radius:50%;border:3px solid ${colorOf(a) === c ? 'var(--ink)' : 'transparent'};background:${c};padding:0"></button>`).join('')}</div><div class="mut">Used for this character’s quote marks when they speak or think, and for their line on the Story map.</div>`;
    if (f.kind === 'link') return `${lab}${String((a.fields || {})[f.id] || '').trim() ? `<div class="mut" style="font-size:13px">Earlier note: ${esc(a.fields[f.id])}</div>` : ''}<div class="row" style="flex-wrap:wrap;gap:8px">${v.map(id => { const x = assets.find(q => q.id === id); return `<span class="chip on" style="padding:6px 12px;font-size:14px">${esc(x ? x.name : '(removed)')} <b data-unlink="${f.id}|${id}" style="margin-left:6px">×</b></span>`; }).join('')}${f.one && v.length ? '' : `<button class="chip" style="padding:6px 12px;font-size:14px" data-link="${f.id}">＋ link</button>`}</div>`;
    return `${lab}<input type="text" data-f="${f.id}" value="${esc(v)}">`;
  }
  function html(a, assets, open) {
    const cus = a.custom || [];
    return `<div class="card" style="display:flex;align-items:center;gap:12px">${ring(progress(a).pct)}<div><b>${progress(a).pct}% complete</b><div class="mut" style="font-size:13px">${progress(a).n} of ${progress(a).t} fields filled</div></div></div>
    <div class="row"><button class="btn" id="ggen">✨ Generate empty fields</button><button class="btn" id="gpol">✨ Polish with AI</button></div><div class="row">${a.type === 'character' ? '<button class="btn" id="gfill">🔎 Fill from story</button>' : ''}<button class="btn" id="gchk">✅ Check accuracy</button></div>`
      + secs(a).map((s, si) => { const p = progress(a, s); return `<details class="gsec" data-s="${s.id}" ${open && open[s.id] === false ? '' : (open && open[s.id] ? 'open' : (si === 0 ? 'open' : ''))}><summary style="display:flex;align-items:center;font-weight:700;padding:14px 0;border-bottom:1px solid var(--line);list-style:none"><span style="flex:1">${s.title}</span><span class="mut" style="font-weight:400;font-size:13px">${p.n} of ${p.t}</span><button class="chip" data-rr="${s.id}" aria-label="Re-roll this section" style="padding:2px 10px;margin-left:10px;font-size:14px">↻</button></summary>
        ${s.f.map(f => fieldHtml(a, f, assets)).join('')}
        ${cus.filter(c => c.s === s.id).map(c => `<label>${esc(c.label)} <b class="mut" data-cdel="${c.id}">remove</b></label><input type="text" data-c="${c.id}" value="${esc(c.value)}">`).join('')}
        <div style="margin:10px 0 4px"><button class="chip" style="padding:6px 14px;font-size:14px" data-cadd="${s.id}">＋ add field</button></div></details>`; }).join('') + changesHtml(a, open);
  }
  function bind(root, a, assets, o) {
    const redraw = () => o.redraw();
    root.querySelectorAll('[data-chadd]').forEach(b => b.onclick = () => { o.collect(); o.addChange(); });
    root.querySelectorAll('[data-chdel]').forEach(b => b.onclick = () => { o.collect(); a.changes = (a.changes || []).filter(c => c.id !== b.dataset.chdel); redraw(); });
    root.querySelectorAll('[data-rr]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); o.reroll(b.dataset.rr); });
    root.querySelectorAll('[data-mb]').forEach(b => b.onclick = () => { o.collect(); const i = +b.dataset.mb[0], ch = b.dataset.mb[1]; const s = (a.mbti || '').padEnd(4, ' ').split(''); s[i] = s[i] === ch ? ' ' : ch; a.mbti = s.join('').replace(/\s+$/, ''); redraw(); });
    root.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { o.collect(); const t = b.dataset.tm; a.temper = (a.temper || []).includes(t) ? a.temper.filter(x => x !== t) : (a.temper || []).concat(t).slice(-2); redraw(); });
    root.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { o.collect(); a.color = b.dataset.col; redraw(); });
    root.querySelectorAll('[data-unlink]').forEach(b => b.onclick = e => { e.stopPropagation(); o.collect(); const [k, id] = b.dataset.unlink.split('|'); a.links = a.links || {}; a.links[k] = (a.links[k] || []).filter(x => x !== id); redraw(); });
    root.querySelectorAll('[data-link]').forEach(b => b.onclick = () => { o.collect(); const f = allF(a).find(x => x.id === b.dataset.link); o.pick(f, assets.filter(x => f.to.includes(x.type) && x.id !== a.id && !((a.links || {})[f.id] || []).includes(x.id)), id => { a.links = a.links || {}; a.links[f.id] = (a.links[f.id] || []).concat(id); redraw(); }); });
    root.querySelectorAll('[data-cadd]').forEach(b => b.onclick = async () => { o.collect(); const n = await o.ask('New field', 'Name of the field, for example “Catchphrase”'); if (n) { a.custom = (a.custom || []).concat({ id: 'c' + Date.now().toString(36), s: b.dataset.cadd, label: n.slice(0, 40), value: '' }); redraw(); } });
    root.querySelectorAll('[data-cdel]').forEach(b => b.onclick = () => { o.collect(); a.custom = (a.custom || []).filter(c => c.id !== b.dataset.cdel); redraw(); });
  }
  function collect(root, a) {
    root.querySelectorAll('[data-f]').forEach(t => { a.fields = a.fields || {}; a.fields[t.dataset.f] = t.value; });
    root.querySelectorAll('[data-c]').forEach(t => { const c = (a.custom || []).find(x => x.id === t.dataset.c); if (c) c.value = t.value; });
  }
  function openState(root) { const o = {}; root.querySelectorAll('details.gsec').forEach(d => { o[d.dataset.s] = d.open; }); return o; }
  /* Offline “Fill from story”: pattern scan of sentences that mention the character. Suggestions only; nothing is saved until accepted. */
  const COL = 'black|brown|dark|blond|blonde|golden|red|auburn|silver|grey|gray|white|ginger|copper|chestnut|raven|jet|green|blue|hazel|amber|violet|purple|pink|teal|golden|ash|honey|pale|amber';
  const SKIP = /^(her|his|their|its|the|a|an|of|and|through|in|on|with|to|she|he|they|from|by|at|that|as)$/i;
  function scan(a, works, mre) {
    const out = [], seen = new Set(), cur = a.fields || {}; if (!mre) return out;
    const add = (field, label, value, w, c, q) => { value = String(value).trim(); if (!value) return; const k = field + '|' + value.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push({ field, label, value, work: w.title, ch: c.title || '', quote: q.trim().slice(0, 160), differs: !!(cur[field] || '').trim() && (cur[field] || '').toLowerCase().indexOf(value.toLowerCase()) < 0, same: (cur[field] || '').toLowerCase().indexOf(value.toLowerCase()) >= 0 }); };
    works.forEach(w => (w.chapters || []).forEach(c => {
      let prevHit = false;
      String(c.text || '').split(/(?<=[.!?”"])\s+/).forEach(s => {
        mre.lastIndex = 0; const named = mre.test(s), pron = prevHit && /^(?:She|He|They|Her|His|Their)\b/.test(s.replace(/^[“"'‘\s]+/, ''));
        prevHit = named || pron; if (!named && !pron) return; let m;
        if ((m = s.match(/\b(\d{1,3})[- ]years?[- ]old\b/i)) || (m = s.match(/\baged (\d{1,3})\b/i))) add('age', 'Age', m[1], w, c, s);
        if ((m = s.match(new RegExp('\\b((?:(?:' + COL + '|long|short|cropped|curly|straight|braided|wavy|tangled|shaved)[ -]?){1,3})hair\\b', 'i')))) add('hair', 'Hair', m[1].trim().replace(/-/g, ' '), w, c, s);
        if ((m = s.match(new RegExp('\\b((?:' + COL + ')(?:,? and (?:' + COL + '))?)[ -]eyes\\b', 'i')))) add('eyes', 'Eyes', m[1], w, c, s);
        if ((m = s.match(/\b(\d{3}\s?cm|\d(?:\.\d+)?\s?m(?:etres|eters)?\s+tall|\d['’]\s?\d{0,2}["”]?)/i))) add('height', 'Height', m[1].replace(/\s+tall/i, ''), w, c, s);
        else if ((m = s.match(/\b(very tall|tall|short|small|towering|slight|petite)\b(?: and (?:thin|slim|lean|broad|stocky|lanky))?/i)) && /\b(was|is|stood|looked|seemed)\b/i.test(s)) add('height', 'Height', m[0], w, c, s);
        if ((m = s.match(/\b(?:an?|the|his|her)\s+((?:\w+\s){0,2}(?:scar|tattoo|birthmark|burn))\b([^.,;]{0,40})/i))) add('marks', 'Distinguishing marks', (m[1] + m[2]).replace(/\s+/g, ' '), w, c, s);
      });
    }));
    return out;
  }
  window.PocketGuide = { effective, facts, labelOf, has, SEC, PAL, norm, html, bind, collect, openState, progress, colorOf, scan, allF, filled };
})();
