/* Storyteller Pocket: your stories, assets and ideas on your phone. Works offline; data lives only in this browser.
   Phone <-> laptop sync is an encrypted file you move yourself (AirDrop, WhatsApp, email, a drive). */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.prototype.slice.call(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => Date.now() / 1000;
const uid = () => Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(5)), b => ('0' + b.toString(16)).slice(-2)).join('');
const words = t => (String(t || '').match(/\S+/g) || []).length;
const clone = o => JSON.parse(JSON.stringify(o));
const TYPES = window.ASSET_TYPES || [];
const S = { tab: 'home', stack: [], size: 18, rate: 1, speaking: false, last: 0, mem: false };

/* ---------- storage (IndexedDB) */
const STORES = ['kv', 'works', 'assets', 'universes', 'inbox', 'jobs', 'results', 'backups'];
let db = null; const memdb = {};
const openDB = () => new Promise((res, rej) => {
  if (!window.indexedDB) return rej(new Error('no idb'));
  const r = indexedDB.open('storyteller-pocket', 1);
  r.onupgradeneeded = () => STORES.forEach(n => r.result.createObjectStore(n, { keyPath: n === 'kv' ? 'k' : 'id' }));
  r.onsuccess = () => { db = r.result; res(); }; r.onerror = () => rej(r.error);
});
const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const st = (n, m) => db.transaction(n, m).objectStore(n);
const all = async n => S.mem ? Object.values(memdb[n] || {}) : rq(st(n).getAll());
const get = async (n, k) => S.mem ? (memdb[n] || {})[k] : rq(st(n).get(k));
const put = async (n, v) => { if (S.mem) { (memdb[n] = memdb[n] || {})[v.id || v.k] = v; return; } await rq(st(n, 'readwrite').put(v)); };
const del = async (n, k) => { if (S.mem) { delete (memdb[n] || {})[k]; return; } await rq(st(n, 'readwrite').delete(k)); };
const kget = async (k, d) => { const r = await get('kv', k); return r ? r.v : d; };
const kset = (k, v) => put('kv', { k, v });

/* ---------- small UI helpers */
let tt = 0;
function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, 3200); }
function modal(html, wire) {
  const m = $('#modal'); m.hidden = false; m.innerHTML = '<div class="sheet">' + html + '</div>';
  const close = () => { m.hidden = true; m.innerHTML = ''; S.mclose = null; };
  S.mclose = close; m.onclick = e => { if (e.target === m) close(); };
  if (wire) wire($('.sheet', m), close); return close;
}
const ask = (title, label, val = '', multi = false) => new Promise(res => {
  modal(`<h2>${esc(title)}</h2><label>${esc(label)}</label>${multi ? `<textarea id="q">${esc(val)}</textarea>` : `<input type="text" id="q" value="${esc(val)}">`}<div class="row sp" style="margin-top:12px"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="ok">OK</button></div>`,
    (s, close) => { s.onclick = e => { const a = e.target.dataset.a; if (a) { const v = $('#q', s).value.trim(); close(); res(a === 'ok' && v ? v : null); } }; setTimeout(() => $('#q', s).focus(), 50); });
});
const yes = (title, text, ok = 'OK') => new Promise(res => modal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row sp"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="ok">${esc(ok)}</button></div>`,
  (s, close) => { s.onclick = e => { const a = e.target.dataset.a; if (a) { close(); res(a === 'ok'); } }; }));
function setBar(title, back) {
  const hb = document.getElementById('hlbar'); if (hb) hb.remove(); const sb = document.getElementById('selbar'); if (sb) sb.remove(); if (S.selFn) { document.removeEventListener('selectionchange', S.selFn); S.selFn = null; } $('#ttl').textContent = title; const b = $('#back'); b.hidden = !back; document.body.classList.toggle('sub', !!back);
  $('#barx').innerHTML = !back && S.tab !== 'settings' ? '<button class="ib flat" id="gear" aria-label="More"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>' : '';
  const g = $('#gear'); if (g) g.onclick = () => show('settings');
}
const hueOf = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const CHEV = '<span class="chev"><svg class="ic" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></span>';
function nav(fn) { S.stack.push(fn); fn(); }
function pop() { stopSpeak(); S.stack.pop(); const f = S.stack[S.stack.length - 1]; if (f) f(); else show(S.tab); }
async function saveWork(w, touch = true) { if (touch) w.updated = now(); await put('works', w); }
const sortNew = a => a.slice().sort((x, y) => (y.updated || 0) - (x.updated || 0));

/* ---------- read aloud, dictation */
const EL = { a: null, run: 0 };
function stopSpeak() { EL.run++; try { if (EL.a) { EL.a.pause(); EL.a.removeAttribute('src'); } } catch (e) { } try { speechSynthesis.cancel(); } catch (e) { } S.speaking = false; const b = $('#spk'); if (b) b.textContent = '🔊 Read'; const r = $('#rs'); if (r) r.textContent = '🔊'; }
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAABErAAABAAgAZGF0YQAAAAA=';
function elChunks(text) {
  const parts = String(text).replace(/\s+\n/g, '\n').match(/[^.!?\n]+[.!?]*["”']?\s*/g) || [String(text)], out = []; let cur = '';
  parts.forEach(p => { if ((cur + p).length > 1800 && cur) { out.push(cur.trim()); cur = p; } else cur += p; }); if (cur.trim()) out.push(cur.trim()); return out;
}
async function elFetch(v, text) {
  const r = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(v.id) + '?output_format=mp3_44100_64', { method: 'POST', headers: { 'xi-api-key': v.key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify({ text, model_id: v.model || 'eleven_flash_v2_5', voice_settings: { speed: v.speed || 1 } }) });
  if (!r.ok) { let m = ''; try { const j = await r.json(); m = (j.detail && (j.detail.message || j.detail)) || ''; } catch (e) { } const e = new Error(r.status === 401 ? 'ElevenLabs did not accept the key. Check it in More → Voice.' : r.status === 402 || r.status === 429 ? 'ElevenLabs says you are out of credits or going too fast. Using the phone voice.' : 'ElevenLabs problem (' + r.status + '). ' + (typeof m === 'string' ? m : '')); e.code = r.status; throw e; }
  return URL.createObjectURL(await r.blob());
}
const SAYV = /\b(?:said|says|asked|asks|replied|replies|whispered|whispers|shouted|growled|snapped|muttered|answered|cried|called|yelled|murmured|sighed|laughed|hissed|rasped|added|continued|demanded|warned|breathed|spat|barked|offered|began|insisted)\b/i;
function voiceSegs(text, narr, cast) {
  const T = String(text), re = /[“"][^”"]{1,900}[”"]/g, out = []; let last = 0, lastV = null, prevV = null, m;
  const near = (s, fromEnd) => { if (!SAYV.test(s)) return null; let best = null, bd = 1e9; (cast || []).forEach(c => { c.re.lastIndex = 0; let x; while ((x = c.re.exec(s))) { const nm = x[1], pos = x.index + x[0].length - nm.length, d = fromEnd ? s.length - (pos + nm.length) : pos; if (d < bd) { bd = d; best = c; } } }); return best; };
  const push = (t, id) => { if (!t.trim()) return; const p = out[out.length - 1]; if (p && p.id === id) p.t += t; else out.push({ t, id }); };
  while ((m = re.exec(T))) {
    push(T.slice(last, m.index), narr);
    const a = m.index, b = a + m[0].length, hasCast = cast && cast.length;
    const c = hasCast ? (near(T.slice(b, b + 90).split(/[.!?“"]/)[0], false) || near(T.slice(Math.max(0, a - 90), a).split(/[.!?”"]/).pop(), true)) : null;
    let id; if (c) id = c.id; else if (lastV && prevV && prevV !== lastV) id = prevV; else id = lastV || narr;
    if (id !== lastV && id !== narr) { prevV = lastV; lastV = id; } else if (id === lastV) { /* same speaker */ } push(m[0], id); last = b;
  }
  push(T.slice(last), narr); return out.length ? out : [{ t: T, id: narr }];
}
async function castFor(w) { const list = await all('assets'), ps = charParts(list), ids = new Set(w.links || []); return list.filter(a => a.tts && a.type === 'character' && (ids.has(a.id) || usageFor(a, [w], ps).length)).map(a => ({ id: a.tts, re: mentionRe(a, ps) })).filter(x => x.re); }
async function speakEleven(text, v) {
  const run = ++EL.run; S.speaking = true; const b = $('#spk'); if (b) b.textContent = '⏹ Stop'; const rb = $('#rs'); if (rb) rb.textContent = '⏹';
  if (!EL.a) EL.a = new Audio(); const a = EL.a; a.src = SILENT; try { a.play().catch(() => { }); } catch (e) { }
  const ch = voiceSegs(text, v.id, S.cast).flatMap(g => elChunks(g.t).map(t => ({ t, id: g.id }))), vf = i => elFetch(Object.assign({}, v, { id: ch[i].id }), ch[i].t); let nxt = vf(0);
  for (let i = 0; i < ch.length; i++) {
    let url; try { url = await nxt; } catch (e) { if (run === EL.run) { stopSpeak(); toast(e.message, true); if (e.code !== 401) deviceSpeak(ch.slice(i).map(x => x.t).join(' ')); } return; }
    if (run !== EL.run) { URL.revokeObjectURL(url); return; }
    if (i + 1 < ch.length) nxt = vf(i + 1); nxt.catch(() => { });
    a.src = url; a.playbackRate = 1;
    await new Promise(res => { a.onended = res; a.onerror = res; a.play().catch(res); });
    URL.revokeObjectURL(url); if (run !== EL.run) return;
  }
  if (run === EL.run) stopSpeak();
}
let VOICE = null;
function speak(text) {
  const v = VOICE;
  if (v && v.on && v.key && v.id) { stopSpeak(); return speakEleven(text, v); }
  deviceSpeak(text);
}
function deviceSpeak(text) {
  if (!('speechSynthesis' in window)) return toast('This phone has no reading voice.', true);
  stopSpeak(); S.speaking = true; const b = $('#spk'); if (b) b.textContent = '⏹ Stop';
  const parts = (text.match(/[^.!?\n]+[.!?]*["”']?\s*/g) || [text]); const chunks = []; let cur = '';
  parts.forEach(p => { if ((cur + p).length > 220 && cur) { chunks.push(cur); cur = p; } else cur += p; }); if (cur.trim()) chunks.push(cur);
  chunks.forEach((c, i) => { const u = new SpeechSynthesisUtterance(c); u.rate = S.rate; if (i === chunks.length - 1) u.onend = stopSpeak; speechSynthesis.speak(u); });
}
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function dictate(target, btn) {
  if (!SR) return toast('Dictation isn’t available in this browser. Use your keyboard’s microphone key instead.', true);
  if (S.rec) { S.rec.stop(); return; }
  const r = new SR(); S.rec = r; r.continuous = true; r.interimResults = false; r.lang = navigator.language || 'en-US'; btn.textContent = '⏹ Stop';
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { target.value += (target.value && !/\s$/.test(target.value) ? ' ' : '') + e.results[i][0].transcript.trim(); target.dispatchEvent(new Event('input')); } };
  r.onend = () => { S.rec = null; btn.textContent = '🎤 Dictate'; }; r.onerror = e => { toast('Dictation stopped: ' + (e.error || 'error'), true); };
  r.start();
}


/* ---------- 1.9.9: menu bubble (collapse the tab bar into one round button you can drag along the bottom) */
const NAV = { mode: 'bar', open: false, x: 1 };
const IC_DOWN = '<svg class="ic" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>', IC_PIN = '<svg class="ic" viewBox="0 0 24 24"><path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/></svg>';
function navPlace() { const b = $('#bub'); if (!b) return; const m = 14, w = 54; const L = Math.round(m + NAV.x * Math.max(0, window.innerWidth - w - 2 * m)); b.style.left = L + 'px'; document.documentElement.style.setProperty('--ox', (L + w / 2 - 14) + 'px'); }
function navIcon() { const on = $('#tabs button.on') || $('#tabs button[data-tab="settings"]'); const sv = on && on.querySelector('svg'); $('#bub').innerHTML = sv ? sv.outerHTML : ''; }
function navApply() {
  document.body.classList.toggle('navb', NAV.mode === 'bubble'); document.body.classList.toggle('navopen', NAV.mode === 'bubble' && NAV.open);
  const t = $('#tcol'); t.innerHTML = NAV.mode === 'bubble' ? IC_PIN : IC_DOWN; t.setAttribute('aria-label', NAV.mode === 'bubble' ? 'Keep the menu open' : 'Collapse the menu'); navIcon(); navPlace();
}
async function navInit() {
  NAV.mode = await kget('navmode', 'bar') === 'bubble' ? 'bubble' : 'bar'; const x = await kget('bubx', 1); NAV.x = typeof x === 'number' ? Math.max(0, Math.min(1, x)) : 1; navApply();
  const b = $('#bub'); let hold = 0, drag = false, moved = false, sx = 0;
  const setX = cx => { const m = 14, w = 54, span = Math.max(1, window.innerWidth - w - 2 * m); NAV.x = Math.max(0, Math.min(1, (cx - w / 2 - m) / span)); navPlace(); };
  b.addEventListener('pointerdown', e => { moved = false; drag = false; sx = e.clientX; try { b.setPointerCapture(e.pointerId); } catch (x) { } hold = setTimeout(() => { drag = true; b.classList.add('drag'); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { } }, 350); });
  b.addEventListener('pointermove', e => { if (drag) { e.preventDefault(); moved = true; setX(e.clientX); } else if (Math.abs(e.clientX - sx) > 10) clearTimeout(hold); });
  const end = async e => { clearTimeout(hold); b.classList.remove('drag'); if (drag) { drag = false; await kset('bubx', NAV.x); return; } if (e.type === 'pointerup' && Math.abs(e.clientX - sx) <= 10) { NAV.open = true; navApply(); } };
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  $('#tcol').onclick = async () => { if (NAV.mode === 'bubble') { NAV.mode = 'bar'; NAV.open = false; await kset('navmode', 'bar'); toast('Menu kept open'); } else { NAV.mode = 'bubble'; NAV.open = false; await kset('navmode', 'bubble'); toast('Menu collapsed. Hold the bubble to move it.'); } navApply(); };
  document.addEventListener('pointerdown', e => { if (NAV.mode === 'bubble' && NAV.open && !e.target.closest('#tabs') && !e.target.closest('#bub')) { NAV.open = false; navApply(); } }, true);
  window.addEventListener('resize', navPlace);
  if (window.PocketPet) window.PocketPet.nav = () => { const r = b.getClientRects().length ? b.getBoundingClientRect() : null; return { bubble: NAV.mode === 'bubble' && !NAV.open, rect: r ? { x0: r.left, x1: r.right } : null }; };
}


/* ---------- 1.9.9: Library (read your own books and books you import) */
const decodeText = u8 => { let t = new TextDecoder('utf-8').decode(u8); if ((t.match(/\uFFFD/g) || []).length > 8) t = new TextDecoder('windows-1252').decode(u8); return t.replace(/^\uFEFF/, ''); };
function htmlDoc(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style,nav,svg,head,noscript').forEach(n => n.remove());
  const sel = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,dt,dd,figcaption', els = [...d.body.querySelectorAll(sel)].filter(e => !e.querySelector(sel)), paras = [];
  els.forEach(e => { const t = e.textContent.replace(/\s+/g, ' ').trim(); if (t) paras.push(t); });
  if (!paras.length) (d.body.textContent || '').split(/\n+/).forEach(l => { l = l.replace(/\s+/g, ' ').trim(); if (l) paras.push(l); });
  const h = d.body.querySelector('h1,h2,h3'); return { title: h ? h.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '', paras };
}
function splitText(text) {
  const lines = text.replace(/\r/g, '').split('\n'), idx = [], isHead = l => { l = l.trim(); return l.length > 0 && l.length < 70 && (/^(chapter|part|book|prologue|epilogue|interlude|section)\b/i.test(l) || /^([IVXLC]{1,7}|\d{1,3})[.)]?$/.test(l)); };
  lines.forEach((l, i) => { if (isHead(l) && (i === 0 || !lines[i - 1].trim())) idx.push(i); });
  const out = [];
  if (idx.length >= 3) {
    if (idx[0] > 0) { const pre = lines.slice(0, idx[0]).filter(x => x.trim()).join('\n'); if (words(pre) > 150) out.push({ title: 'Front matter', text: pre }); }
    idx.forEach((s, k) => { const e = k + 1 < idx.length ? idx[k + 1] : lines.length; let title = lines[s].trim(), body = lines.slice(s + 1, e); const nx = body.findIndex(x => x.trim()); if (/^(chapter\s+\w+|part\s+\w+|[IVXLC]+|\d+)[.)]?$/i.test(title) && nx >= 0 && nx < 2 && body[nx].trim().length < 60 && !/[.!?]$/.test(body[nx].trim())) { title += ': ' + body[nx].trim(); body.splice(nx, 1); } const t = body.filter(x => x.trim()).map(x => x.trim()).join('\n'); if (t) out.push({ title: title.slice(0, 90), text: t }); });
  }
  if (out.length >= 2) return out;
  const paras = lines.map(x => x.trim()).filter(Boolean), chunks = []; let cur = [], n = 0;
  paras.forEach(p => { cur.push(p); n += words(p); if (n >= 3500) { chunks.push(cur.join('\n')); cur = []; n = 0; } }); if (cur.length) chunks.push(cur.join('\n'));
  return chunks.map((t, i) => ({ title: chunks.length > 1 ? 'Part ' + (i + 1) : 'Text', text: t }));
}
async function unzipBin(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('That file is not a valid book.');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {}, dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cm = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cm; if (!want(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(start, start + csize);
    if (method === 0) out[name] = data; else if (method === 8) out[name] = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  return out;
}
const xmlDoc = t => new DOMParser().parseFromString(t, 'application/xml');
const resolvePath = (base, href) => { const parts = (base.replace(/[^/]*$/, '') + decodeURIComponent(href.split('#')[0])).split('/'), o = []; parts.forEach(p => { if (p === '..') o.pop(); else if (p && p !== '.') o.push(p); }); return o.join('/'); };
async function importEpub(buf) {
  const all0 = await unzipBin(buf, n => !/\.(ttf|otf|woff2?|mp3|mp4)$/i.test(n)), names = Object.keys(all0), dec = new TextDecoder();
  const get1 = n => all0[n] ? dec.decode(all0[n]) : null; const cont = get1('META-INF/container.xml'); if (!cont) throw new Error('That EPUB looks damaged.');
  const opfPath = (xmlDoc(cont).querySelector('rootfile') || {}).getAttribute && xmlDoc(cont).querySelector('rootfile').getAttribute('full-path'); const opfT = get1(opfPath); if (!opfT) throw new Error('Could not read the EPUB’s contents list.');
  if (/encryption\.xml/.test(names.join(' ')) && /EncryptedData/.test(get1('META-INF/encryption.xml') || '') && !/IDPF|obfuscation|font/i.test(get1('META-INF/encryption.xml') || '')) throw new Error('This book is protected with DRM, so it can’t be opened here.');
  const opf = xmlDoc(opfT), q = (s, r) => (r || opf).querySelector(s), title = (q('metadata > *|title, title') || {}).textContent, author = (q('metadata > *|creator, creator') || {}).textContent;
  const man = {}; opf.querySelectorAll('manifest > item').forEach(i => { man[i.getAttribute('id')] = { href: i.getAttribute('href'), type: i.getAttribute('media-type') || '', prop: i.getAttribute('properties') || '' }; });
  const spine = [...opf.querySelectorAll('spine > itemref')].map(r => man[r.getAttribute('idref')]).filter(Boolean);
  // table of contents titles
  const toc = {}; const ncxItem = Object.values(man).find(m => /ncx/.test(m.type)), navItem = Object.values(man).find(m => /nav/.test(m.prop));
  if (navItem) { const t = get1(resolvePath(opfPath, navItem.href)); if (t) { const d = new DOMParser().parseFromString(t, 'text/html'); d.querySelectorAll('nav a[href]').forEach(a => { const k = resolvePath(resolvePath(opfPath, navItem.href), a.getAttribute('href')); if (!toc[k]) toc[k] = a.textContent.replace(/\s+/g, ' ').trim(); }); } }
  if (ncxItem && !Object.keys(toc).length) { const t = get1(resolvePath(opfPath, ncxItem.href)); if (t) xmlDoc(t).querySelectorAll('navPoint').forEach(np => { const c = np.querySelector('content'), l = np.querySelector('navLabel > text, navLabel text'); if (c && l) { const k = resolvePath(resolvePath(opfPath, ncxItem.href), c.getAttribute('src')); if (!toc[k]) toc[k] = l.textContent.trim(); } }); }
  const chapters = []; let carry = null;
  for (const it of spine) {
    if (!/html|xml/.test(it.type)) continue; const path = resolvePath(opfPath, it.href), html = get1(path); if (!html) continue;
    const d = htmlDoc(html); if (!d.paras.length) continue; const text = d.paras.join('\n'), t = toc[path] || d.title || '';
    if (words(text) < 60 && !t) { carry = (carry ? carry + '\n' : '') + text; continue; }
    if (words(text) < 60 && /^(copyright|contents|title|cover|dedication)/i.test(t)) continue;
    chapters.push({ title: t || 'Section ' + (chapters.length + 1), text: (carry ? carry + '\n' : '') + text }); carry = null;
  }
  if (!chapters.length) throw new Error('Could not find any text in that EPUB.');
  chapters.forEach((c, i) => { if (/^section \d+$/i.test(c.title) && i === 0) c.title = 'Beginning'; });
  let cover = null; const cm = [...opf.querySelectorAll('metadata > meta')].find(m => m.getAttribute('name') === 'cover'), ci = Object.values(man).find(m => /cover-image/.test(m.prop)) || (cm && man[cm.getAttribute('content')]);
  if (ci) { const bytes = all0[resolvePath(opfPath, ci.href)]; if (bytes) cover = await downscale(new Blob([bytes], { type: ci.type || 'image/jpeg' }), 360).catch(() => null); }
  return { title: (title || '').trim(), author: (author || '').trim(), chapters, cover };
}
async function importDocx(buf) {
  const f = await unzipBin(buf, n => n === 'word/document.xml'), x = f['word/document.xml']; if (!x) throw new Error('Could not find the text in that DOCX.');
  const d = xmlDoc(new TextDecoder().decode(x)), chapters = []; let cur = { title: '', paras: [] };
  d.querySelectorAll('w\\:p, p').forEach(p => { const st = p.querySelector('w\\:pStyle, pStyle'), sv = st ? (st.getAttribute('w:val') || st.getAttribute('val') || '') : '', t = [...p.querySelectorAll('w\\:t, t')].map(n => n.textContent).join(''); if (!t.trim()) return;
    if (/^Heading ?[12]$|^Title$/i.test(sv)) { if (cur.paras.length) chapters.push({ title: cur.title || 'Section ' + (chapters.length + 1), text: cur.paras.join('\n') }); cur = { title: t.trim().slice(0, 90), paras: [] }; } else cur.paras.push(t.trim()); });
  if (cur.paras.length) chapters.push({ title: cur.title || 'Text', text: cur.paras.join('\n') });
  if (chapters.length < 2) { const all1 = chapters.map(c => c.text).join('\n'); return { chapters: splitText(all1) }; } return { chapters };
}
function palmLZ(inp) { const out = []; let i = 0; while (i < inp.length) { const c = inp[i++]; if (c === 0 || (c >= 9 && c <= 0x7f)) out.push(c); else if (c >= 1 && c <= 8) { for (let k = 0; k < c && i < inp.length; k++) out.push(inp[i++]); } else if (c >= 0xc0) { out.push(32, c ^ 0x80); } else { const c2 = (c << 8) | inp[i++], dist = (c2 >> 3) & 0x7ff, len = (c2 & 7) + 3; for (let k = 0; k < len; k++) out.push(out[out.length - dist]); } } return Uint8Array.from(out); }
function importMobi(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), nrec = dv.getUint16(76), offs = []; for (let i = 0; i < nrec; i++) offs.push(dv.getUint32(78 + i * 8)); offs.push(u8.length);
  const r0 = offs[0], comp = dv.getUint16(r0), nText = dv.getUint16(r0 + 8), crypt = dv.getUint16(r0 + 12); if (crypt) throw new Error('This book is protected with DRM, so it can’t be opened here.');
  if (comp !== 1 && comp !== 2) throw new Error('This MOBI uses a compression Pocket can’t read. Convert it to EPUB with the free Calibre app.');
  let cp = 1252, flags = 0, name = ''; if (String.fromCharCode(u8[r0 + 16], u8[r0 + 17], u8[r0 + 18], u8[r0 + 19]) === 'MOBI') { const hl = dv.getUint32(r0 + 20); cp = dv.getUint32(r0 + 28); if (hl >= 0xe4) flags = dv.getUint16(r0 + 0xf2); const fo = dv.getUint32(r0 + 84), fl = dv.getUint32(r0 + 88); name = new TextDecoder().decode(u8.subarray(r0 + fo, r0 + fo + fl)); }
  const parts = [];
  for (let i = 1; i <= nText && i < nrec; i++) {
    let d = u8.subarray(offs[i], offs[i + 1]); let trail = 0, f = flags >> 1; while (f) { if (f & 1) { let size = 0, sh = 0; for (let k = d.length - trail - 1; k >= 0; k--) { const b = d[k]; size |= (b & 0x7f) << sh; sh += 7; if (b & 0x80) break; } trail += size; } f >>= 1; } if (flags & 1) trail += (d[d.length - trail - 1] & 3) + 1;
    d = d.subarray(0, Math.max(0, d.length - trail)); parts.push(comp === 2 ? palmLZ(d) : d);
  }
  let total = 0; parts.forEach(p => total += p.length); const all1 = new Uint8Array(total); let o = 0; parts.forEach(p => { all1.set(p, o); o += p.length; });
  const html = new TextDecoder(cp === 65001 ? 'utf-8' : 'windows-1252').decode(all1);
  const toText = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|h\d|li|tr)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  const secs = html.split(/<mbp:pagebreak\s*\/?>/i).map(toText).filter(t => words(t) > 40); let chapters;
  if (secs.length >= 2 && secs.length < 500) chapters = secs.map((t, i) => { const l = t.split('\n'); const first = l[0].length < 70 && l.length > 1 ? l.shift() : ''; return { title: first || 'Section ' + (i + 1), text: l.join('\n') }; }); else chapters = splitText(toText(html));
  if (!chapters.length) throw new Error('Could not find any text in that book.'); return { title: name.trim(), author: '', chapters };
}
async function importPdf(buf) {
  const u8 = new Uint8Array(buf), s = new TextDecoder('latin1').decode(u8); if (/\/Encrypt\b/.test(s.slice(-4000))) throw new Error('This PDF is protected, so it can’t be read here.');
  const texts = []; let pos = 0;
  while (true) {
    const a = s.indexOf('stream', pos); if (a < 0) break; const e = s.indexOf('endstream', a); if (e < 0) break; pos = e + 9; const dictStart = s.lastIndexOf('<<', a), dict = s.slice(Math.max(0, dictStart), a);
    let st = a + 6; if (s[st] === '\r') st++; if (s[st] === '\n') st++; let en = e; if (s[en - 1] === '\n') en--; if (s[en - 1] === '\r') en--; let bytes = u8.subarray(st, en);
    if (/FlateDecode/.test(dict)) { if (!window.DecompressionStream) continue; try { bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); } catch (er) { continue; } }
    else if (/\/Filter/.test(dict)) continue;
    const t = new TextDecoder('latin1').decode(bytes); if (!/\bBT\b/.test(t) || /\/Subtype\s*\/Image/.test(dict)) continue;
    const lines = []; let line = '', last = null;
    const tokRe = /\[((?:[^\]\\]|\\.)*)\]\s*TJ|\(((?:[^()\\]|\\.)*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*Tj|(-?[\d.]+)\s+(-?[\d.]+)\s+(?:Td|TD)|\bT\*|\bET\b/g; let m;
    const unesc = x => x.replace(/\\([nrtbf()\\])|\\(\d{1,3})/g, (q, c, o) => c ? ({ n: '\n', r: '', t: ' ', b: '', f: '' }[c] || c) : String.fromCharCode(parseInt(o, 8)));
    while ((m = tokRe.exec(t))) {
      if (m[1] != null) { const parts = m[1].match(/\((?:[^()\\]|\\.)*\)|-?[\d.]+/g) || []; parts.forEach(p => { if (p[0] === '(') line += unesc(p.slice(1, -1)); else if (parseFloat(p) < -180) line += ' '; }); }
      else if (m[2] != null) line += unesc(m[2]);
      else if (m[3] != null) { const h = m[3].replace(/\s/g, ''); if (h.length % 4 === 0 && /^(00[0-9A-Fa-f]{2})+$/.test(h)) for (let i = 0; i < h.length; i += 4) line += String.fromCharCode(parseInt(h.slice(i + 2, i + 4), 16)); }
      else if (m[4] != null) { if (Math.abs(parseFloat(m[5])) > 1) { if (line.trim()) lines.push(line.trim()); line = ''; } else line += ' '; }
      else if (m[0] === 'T*' || m[0] === 'ET') { if (line.trim()) lines.push(line.trim()); line = ''; }
    }
    if (line.trim()) lines.push(line.trim()); if (lines.length) texts.push(lines.join('\n').replace(/([a-z,])\n([a-z])/g, '$1 $2'));
  }
  const text = texts.join('\n\n'), letters = (text.match(/[A-Za-z]/g) || []).length;
  return { text, ok: text.length > 800 && letters / Math.max(1, text.length) > .55 };
}
async function importBook(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase(), base = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(); let r;
  if (['epub', 'docx', 'pdf', 'mobi', 'azw3', 'azw', 'prc'].includes(ext) && !window.DecompressionStream && ext !== 'mobi' && ext !== 'azw3' && ext !== 'azw' && ext !== 'prc') throw new Error('This phone’s browser is too old for that format. Update iOS, or use TXT.');
  if (ext === 'epub') r = await importEpub(await f.arrayBuffer());
  else if (ext === 'docx') r = await importDocx(await f.arrayBuffer());
  else if (['mobi', 'azw3', 'azw', 'prc'].includes(ext)) r = importMobi(await f.arrayBuffer());
  else if (ext === 'pdf') { const p = await importPdf(await f.arrayBuffer()); r = p.ok ? { chapters: splitText(p.text), note: 'Text was pulled out of the PDF, so layout, pictures and page order may differ.' } : { chapters: [{ title: 'PDF', text: 'This PDF could not be turned into readable text on the phone (it is probably scanned or uses special fonts). Tap “Open original PDF” on the book page to read it in Safari’s viewer.' }], pdfOnly: true }; r.pdf = true; }
  else if (['html', 'htm', 'xhtml'].includes(ext)) { const d = htmlDoc(await f.text()); r = { title: d.title, chapters: splitText(d.paras.join('\n')) }; }
  else if (['txt', 'md', 'text'].includes(ext)) r = { chapters: splitText(decodeText(new Uint8Array(await f.arrayBuffer()))) };
  else throw new Error('Pocket can open EPUB, TXT, HTML, DOCX, MOBI and PDF files. Kindle and Apple Books purchases are protected and cannot be opened here.');
  r.chapters = r.chapters.filter(c => c.text && c.text.trim()); if (!r.chapters.length) throw new Error('No readable text was found in that file.');
  r.title = (r.title || '').trim() || base; r.format = ext.toUpperCase(); return r;
}
window.PocketLib = { importBook: f => importBook(f), importPdf: b => importPdf(b) };
async function hydrate(w) { if (w && w.lib && !w._h) { const t = await kget('bk_' + w.id, []); w.chapters.forEach((c, i) => { c.text = t[i] || ''; }); w._h = 1; } return w; }
const putLib = w => { const o = Object.assign({}, w); delete o._h; o.chapters = w.chapters.map(c => ({ id: c.id, title: c.title, words: c.words != null ? c.words : words(c.text || ''), status: 'done' })); return put('works', o); };
async function saveImported(b, file) {
  const id = uid(), texts = b.chapters.map(c => c.text.trim());
  const w = { id, title: b.title.slice(0, 200), author: (b.author || '').slice(0, 120), type: 'book', lib: true, format: b.format, status: 'complete', genres: [], request: '', tone: '', bible: '', created: now(), updated: now(), links: [], note: b.note || '', pdf: !!b.pdf, pdfOnly: !!b.pdfOnly,
    cover: b.cover ? { img: b.cover } : undefined, chapters: b.chapters.map((c, i) => ({ id: uid(), title: c.title || 'Chapter ' + (i + 1), words: words(texts[i]), status: 'done' })) };
  await kset('bk_' + id, texts); if (b.pdf) await kset('pdf_' + id, file); await put('works', w); return w;
}
const fmtMB = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB';
async function progOf(w) { return await kget('prog_' + w.id, null); }
const pctOf = (w, p) => { if (!p) return 0; const i = Math.max(0, w.chapters.findIndex(c => c.id === p.c)), n = w.chapters.length || 1; return Math.min(100, Math.round(((i + (p.r || 0)) / n) * 100)); };
const shelfOf = (w, p) => w.shelf || (p ? 'reading' : 'toread');
const SORTS = [['recent', 'Recently read'], ['title', 'Title (A–Z)'], ['author', 'Author (A–Z)'], ['progress', 'Progress'], ['added', 'Date added'], ['length', 'Length']], SSHORT = { recent: 'Recent', title: 'Title', author: 'Author', progress: 'Progress', added: 'Added', length: 'Length' };
const bkWords = w => (w.chapters || []).reduce((n, c) => n + (c.words != null ? c.words : 0), 0);
function sortBooks(list, pr, key, dir) {
  const v = { recent: w => (pr[w.id] || {}).at || w.updated || 0, title: w => (w.title || '').toLowerCase(), author: w => (w.author || '~').toLowerCase(), progress: w => pctOf(w, pr[w.id]), added: w => w.created || w.updated || 0, length: bkWords }[key] || (() => 0);
  const txt = key === 'title' || key === 'author';
  return list.slice().sort((a, b) => { const x = v(a), y = v(b); const c = txt ? (x < y ? -1 : x > y ? 1 : 0) : (y - x); return (txt ? 1 : 1) * c * (dir || 1); });
}
const bkTile = (w, p) => { const pc = pctOf(w, p); return `<div class="bk tap" data-bk="${w.id}"><div class="bkc${covCls(w)}" style="${covBg(w)}">${w.cover && w.cover.img ? '' : '<span>' + esc(w.title) + '</span>'}${w.lib ? `<em>${esc(w.format || '')}</em>` : ''}${p ? `<i style="width:${pc}%"></i>` : ''}</div><div class="t">${esc(w.title)}</div><div class="m">${w.lib ? esc(w.author || 'Imported') : 'My story'}${p ? ' · ' + pc + '%' : ''}</div></div>`; };
async function vLibrary() {
  setBar('Library'); const ws = (await all('works')).filter(w => w.lib || (w.chapters || []).some(c => (c.text || '').trim())); const pr = {}; for (const w of ws) pr[w.id] = await progOf(w);
  const sv = await kget('libsort', { k: 'recent', d: 1 }); const sec = S.lsec || 'all', f = S.lfilter || 'all', C = await colsGet(), cl = C.list.find(c => c.id === S.lcol);
  const inSec = ws.filter(w => (sec === 'all' || (sec === 'imp' ? w.lib : !w.lib)) && (!cl || (C.map[w.id] || []).indexOf(cl.id) >= 0)), list = sortBooks(inSec.filter(w => f === 'all' || shelfOf(w, pr[w.id]) === f), pr, sv.k, sv.d);
  const imp = list.filter(w => w.lib), mine = list.filter(w => !w.lib), nI = ws.filter(w => w.lib).length, nM = ws.length - nI;
  let h = `<div class="seg">${[['all', 'All', ws.length], ['imp', 'Imported', nI], ['mine', 'Written', nM]].map(([k, l, n]) => `<button class="${sec === k ? 'on' : ''}" data-ls="${k}">${l}<small>${n}</small></button>`).join('')}</div>`;
  h += `<div class="chips">${[['all', 'Any status'], ['reading', 'Reading'], ['toread', 'To read'], ['done', 'Finished']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-lf="${k}">${l}</button>`).join('')}</div>`;
  const rec = inSec.filter(w => pr[w.id] && !(w.shelf === 'done')).sort((a, b) => pr[b.id].at - pr[a.id].at)[0];
  if (rec && f === 'all') h += `<div class="cont tap" data-bk="${rec.id}" data-go="1"><div class="rcov${covCls(rec)}" style="${covBg(rec)}">${covLetter(rec)}</div><div class="meta"><div class="k">Continue reading</div><div class="t">${esc(rec.title)}</div><div class="m">${pctOf(rec, pr[rec.id])}% · ${ago(pr[rec.id].at)} ago</div></div>${CHEV}</div>`;
  h += `<div class="ltool"><span class="mut cnt">${list.length} book${list.length === 1 ? '' : 's'}</span><span class="sp"></span><button class="btn sm ${cl ? 'primary' : ''}" id="libshelf">📚 ${cl ? esc(cl.name.slice(0, 12)) : 'Shelves'}</button><button class="btn sm" id="libsort">⇅ ${SSHORT[sv.k] || 'Sort'}${sv.d < 0 ? ' ↑' : ''}</button><button class="btn sm primary" id="libimp">＋ Add</button></div><input type="file" id="libf" multiple hidden accept="${IMPORT_ACCEPT}">`;
  if (!ws.length) h += `<div class="empty2"><div class="glyph">${BOOK}</div><h3>Your library</h3><p>Books you write in Pocket and books you add from your Files all live here, ready to read with your fonts, voices, bookmarks and highlights. Books stay on this phone.</p></div>`;
  else if (!list.length) h += '<p class="mut" style="text-align:center;margin:30px 0">Nothing on this shelf yet.</p>';
  else if (sec === 'all' && imp.length && mine.length) h += `<div class="h2 shh">Imported books <small>${imp.length}</small></div><div class="shelf">${imp.map(w => bkTile(w, pr[w.id])).join('')}</div><div class="h2 shh">Written in Pocket <small>${mine.length}</small></div><div class="shelf">${mine.map(w => bkTile(w, pr[w.id])).join('')}</div>`;
  else h += `<div class="shelf">${list.map(w => bkTile(w, pr[w.id])).join('')}</div>`;
  h += '<div class="mut" id="libst" style="text-align:center;margin:18px 0 0;font-size:13px"></div>';
  $('#view').innerHTML = h;
  $$('[data-lf]').forEach(b => b.onclick = () => { S.lfilter = b.dataset.lf; vLibrary(); });
  $$('[data-ls]').forEach(b => b.onclick = () => { S.lsec = b.dataset.ls; vLibrary(); });
  $('#libsort').onclick = () => modal(`<h3>Sort books</h3>${SORTS.map(([k, l]) => `<button class="opt ${sv.k === k ? 'on' : ''}" data-sk="${k}">${l}${sv.k === k ? ' ✓' : ''}</button>`).join('')}<div class="row sp" style="margin-top:12px"><button class="btn" data-a="x">Close</button><button class="btn" id="sdir">${sv.d < 0 ? 'Reverse order: on' : 'Reverse order: off'}</button></div>`, (sh, close) => {
    sh.querySelector('[data-a=x]').onclick = close;
    sh.querySelectorAll('[data-sk]').forEach(b => b.onclick = async () => { await kset('libsort', { k: b.dataset.sk, d: sv.d }); close(); vLibrary(); });
    sh.querySelector('#sdir').onclick = async () => { await kset('libsort', { k: sv.k, d: -sv.d }); close(); vLibrary(); };
  });
  $$('[data-bk]').forEach(b => b.onclick = () => { if (S.gest && Date.now() - S.gest < 450) return; if (b.dataset.go) return openBook(b.dataset.bk, true); nav(() => vBook(b.dataset.bk)); }); wireTiles($('#view'), vLibrary);
  $('#libimp').onclick = () => $('#libf').click();
  $('#libf').onchange = e => importFiles(e.target.files, () => vLibrary()); $('#libshelf').onclick = shelvesSheet;
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { const el = $('#libst'); if (el && e.quota) el.textContent = 'Library space used on this phone: ' + fmtMB(e.usage || 0) + ' of about ' + fmtMB(e.quota); }).catch(() => { });
}
async function openBook(id, resume, idx, ratio) {
  const w = await get('works', id); if (!w) return; await hydrate(w); if (w.pdfOnly) return openPdf(w);
  const p = await progOf(w); let i = 0, r = 0; if (idx != null) { i = idx; r = ratio || 0; } else if (resume && p) { i = Math.max(0, w.chapters.findIndex(c => c.id === p.c)); r = p.r || 0; }
  S.libBook = id; openReader(w, i, r);
}
async function openPdf(w) { const b = await kget('pdf_' + w.id, null); if (!b) return toast('The original PDF is no longer stored. Add it again.', true); const url = URL.createObjectURL(b); const a = window.open(url, '_blank'); if (!a) location.href = url; }
async function vBook(id) {
  const w = await get('works', id); if (!w) return pop(); setBar(w.title, true); const p = await progOf(w), pc = pctOf(w, p), sh = shelfOf(w, p), nw = w.chapters.reduce((n, c) => n + (c.words != null ? c.words : words(c.text || '')), 0);
  const stage = w.lib ? '' : `<button class="btn" id="bkw" style="margin-top:8px;width:100%">✍️ Open to write</button>`;
  $('#view').innerHTML = `<div class="bkhead"><div class="bkc big${covCls(w)}" style="${covBg(w)}">${w.cover && w.cover.img ? '' : '<span>' + esc(w.title) + '</span>'}</div><div class="meta"><h2>${esc(w.title)}</h2><div class="mut">${esc(w.author || (w.lib ? 'Unknown author' : 'Written in Pocket'))}</div><div class="mut" style="margin-top:6px">${w.chapters.length} chapter${w.chapters.length === 1 ? '' : 's'} · ${nw.toLocaleString()} words${w.format ? ' · ' + esc(w.format) : ''}</div>${p ? `<div class="rbar2"><i style="width:${pc}%"></i></div><div class="mut">${pc}% read</div>` : ''}</div></div>
    <div class="row" style="margin:12px 0"><button class="btn primary" id="bkr" style="flex:1">${w.pdfOnly ? 'Open original PDF' : p ? 'Continue reading' : 'Start reading'}</button></div>${stage}
    ${w.note ? `<p class="mut" style="margin:10px 0">${esc(w.note)}</p>` : ''}${w.pdf && !w.pdfOnly ? '<button class="btn" id="bkpdf" style="margin-top:8px;width:100%">Open original PDF</button>' : ''}
    <div class="chips" style="margin-top:14px">${[['toread', 'To read'], ['reading', 'Reading'], ['done', 'Finished']].map(([k, l]) => `<button class="chip ${sh === k ? 'on' : ''}" data-sh="${k}">${l}</button>`).join('')}</div>
    <div class="row" style="flex-wrap:wrap;gap:8px;margin:10px 0"><button class="btn sm" id="bkshelf">📚 Shelves</button><button class="btn sm" id="bks">🔎 Search in book</button><button class="btn sm" id="bkb">🔖 Bookmarks</button>${w.lib ? '<button class="btn sm" id="bkl">✨ Learn its style</button><button class="btn sm" id="bkc">🧩 Find characters</button><button class="btn sm" id="bkt">✏️ Edit details</button><button class="btn sm danger" id="bkd">🗑 Remove</button>' : ''}</div>
    ${w.pdfOnly ? '' : `<div class="h2">Chapters</div>` + w.chapters.map((c, i) => `<div class="lrow tap" data-ch="${i}"><div class="meta"><div class="t">${esc(c.title)}</div><div class="m">${(c.words != null ? c.words : words(c.text || '')).toLocaleString()} words${p && p.c === c.id ? ' · you are here' : ''}</div></div>${CHEV}</div>`).join('')}`;
  $('#bkr').onclick = () => openBook(id, true);
  if ($('#bkw')) $('#bkw').onclick = () => { S.stack.pop(); nav(() => vWork(id)); }; if ($('#bkpdf')) $('#bkpdf').onclick = () => openPdf(w);
  $$('[data-sh]').forEach(b => b.onclick = async () => { w.shelf = b.dataset.sh; w.lib ? await putLib(w) : await saveWork(w, false); vBook(id); });
  $$('[data-ch]').forEach(b => b.onclick = () => openBook(id, false, +b.dataset.ch, 0));
  $('#bkshelf').onclick = () => collSheet(id); $('#bks').onclick = () => bookSearchSheet(id); $('#bkb').onclick = () => bookmarksSheet(w);
  if ($('#bkl')) $('#bkl').onclick = async () => { const bw = await hydrate(await get('works', id)); let text = bw.chapters.map(c => c.text).join('\n'); if (text.length > 1300000) { const a = Math.floor(text.length * .05); text = text.slice(a, a + 1200000); } toast('Measuring the style…'); await new Promise(r => setTimeout(r, 40)); const pa = analyzeStyle(text); if (!pa) return toast('Too little text to learn from.', true); const st = await kget('styles', []); st.push({ id: uid(), name: w.title.slice(0, 60), book: w.title.slice(0, 80), words: pa.total, guide: styleGuide(pa), added: now() }); await kset('styles', st); toast('Style learned. Find it under Learned style in any story.'); };
  if ($('#bkc')) $('#bkc').onclick = () => scanBookSheet(id);
  if ($('#bkt')) $('#bkt').onclick = () => modal(`<h3>Edit details</h3><label>Title</label><input type="text" id="et1" value="${esc(w.title)}"><label>Author</label><input type="text" id="et2" value="${esc(w.author || '')}"><div class="row sp" style="margin-top:12px"><button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Save</button></div>`, (sh, close) => { sh.querySelector('[data-a=c]').onclick = close; sh.querySelector('[data-a=s]').onclick = async () => { w.title = (sh.querySelector('#et1').value || w.title).slice(0, 200); w.author = sh.querySelector('#et2').value.slice(0, 120); await putLib(w); close(); vBook(id); }; });
  if ($('#bkd')) $('#bkd').onclick = async () => { if (!await yes('Remove this book?', 'It is deleted from this phone. Your bookmarks and highlights for it go too.', 'Remove')) return; await del('works', id); await kset('bk_' + id, null); await kset('pdf_' + id, null); await kset('prog_' + id, null); toast('Book removed'); S.stack = []; vLibrary(); };
}
async function bookSearchSheet(id) {
  const w = await hydrate(await get('works', id));
  modal(`<h3>Search in this book</h3><input type="search" id="bsq" placeholder="A word or phrase" autofocus><div id="bsr" style="margin-top:10px;max-height:52vh;overflow:auto"></div><button class="btn" data-a="x" style="margin-top:12px">Close</button>`, (sh, close) => {
    sh.querySelector('[data-a=x]').onclick = close; let t = 0;
    sh.querySelector('#bsq').oninput = e => { clearTimeout(t); t = setTimeout(() => { const q = e.target.value.trim().toLowerCase(), out = sh.querySelector('#bsr'); if (q.length < 2) { out.innerHTML = ''; return; } const hits = []; w.chapters.forEach((c, i) => { const tx = c.text || '', lo = tx.toLowerCase(); let p = 0, n = 0; while (n < 4 && (p = lo.indexOf(q, p)) >= 0) { hits.push({ i, p, s: tx.slice(Math.max(0, p - 40), p + q.length + 60).replace(/\s+/g, ' ') }); p += q.length; n++; } });
      out.innerHTML = hits.length ? hits.slice(0, 40).map((h, k) => `<div class="card tap" data-h="${k}"><b>${esc(w.chapters[h.i].title)}</b><div class="mut">…${esc(h.s)}…</div></div>`).join('') : '<p class="mut">No matches.</p>';
      out.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { const h = hits[+b.dataset.h]; close(); openBook(id, false, h.i, w.chapters[h.i].text.length ? h.p / w.chapters[h.i].text.length : 0); }); }, 200); };
  });
}
async function scanBookSheet(id) {
  const w = await hydrate(await get('works', id)); const n = Math.min(5, w.chapters.length);
  modal(`<h3>Find characters and places</h3><p class="mut">The cloud AI reads the first ${n} chapter${n > 1 ? 's' : ''} and adds the people, places and things it finds to your Assets. This sends that text to your cloud brain.</p><div id="bsp" class="mut"></div><div class="row sp" style="margin-top:12px"><button class="btn" data-a="x">Close</button><button class="btn primary" data-a="go">Start</button></div>`, (sh, close) => {
    sh.querySelector('[data-a=x]').onclick = close;
    sh.querySelector('[data-a=go]').onclick = async () => { const b = sh.querySelector('[data-a=go]'); b.disabled = true; try { const tmp = { id: w.id, title: w.title, chapters: w.chapters.slice(0, 5).map(c => ({ id: c.id, title: c.title, text: c.text })) }; const r = await scanWork(tmp, { maxParts: 3, progress: (i, k) => { sh.querySelector('#bsp').textContent = 'Reading chapter ' + i + ' of ' + k + '…'; } }); sh.querySelector('#bsp').innerHTML = `<b>Done.</b> ${r.added.length} new, ${r.updated} updated. Open the Assets tab to see them.`; } catch (er) { sh.querySelector('#bsp').innerHTML = '<span class="bad">' + esc(er.message || 'The cloud brain could not be reached.') + '</span>'; b.disabled = false; } };
  });
}


/* ---------- 1.10: reading stats, collections, home, tile gestures */
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
async function logRead(sec, wordsRead, bookId) {
  if (!(sec > 0)) return; const lg = await kget('rlog', {}), k = dayKey(), d = lg[k] || { s: 0, w: 0 }; d.s += Math.round(sec); d.w += Math.round(wordsRead || 0); lg[k] = d; await kset('rlog', lg);
  if (bookId) { const bk = await kget('rbk', {}); bk[bookId] = (bk[bookId] || 0) + Math.round(sec); await kset('rbk', bk); }
  petHours();
}
async function petHours() { try { const lg = await kget('rlog', {}); let t = 0; Object.keys(lg).forEach(k => { t += lg[k].s || 0; }); if (window.PocketPet && PocketPet.stats) PocketPet.stats(t / 3600); } catch (e) { } }
function readStreaks(lg) {
  const ok = k => ((lg[k] || {}).s || 0) >= 60; let cur = 0; const d = new Date(); if (!ok(dayKey(d))) d.setDate(d.getDate() - 1); while (ok(dayKey(d)) && cur < 3650) { cur++; d.setDate(d.getDate() - 1); }
  const days = Object.keys(lg).filter(ok).sort(); let best = 0, run = 0, prev = null; days.forEach(k => { const t = new Date(k + 'T00:00:00').getTime(); run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1; prev = t; best = Math.max(best, run); });
  return { cur, best };
}
const hrs = s => s >= 3600 ? (s / 3600).toFixed(1) + ' h' : Math.max(0, Math.round(s / 60)) + ' min';
async function readTotals(year) {
  const lg = await kget('rlog', {}); let s = 0, w = 0, td = (lg[dayKey()] || {}).s || 0, wk = 0; const now0 = new Date();
  Object.keys(lg).forEach(k => { if (year && k.slice(0, 4) !== String(year)) return; s += lg[k].s || 0; w += lg[k].w || 0; const dd = (now0 - new Date(k + 'T00:00:00')) / 86400000; if (dd >= 0 && dd < 7) wk += lg[k].s || 0; });
  return { lg, s, w, td, wk, st: readStreaks(lg) };
}
async function vStats() {
  setBar('Reading stats', true); const T = await readTotals(), ws = await all('works'), bk = await kget('rbk', {}), pr = {}; for (const w of ws) pr[w.id] = await progOf(w);
  const done = ws.filter(w => shelfOf(w, pr[w.id]) === 'done'), days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d); days.push([k, (T.lg[k] || {}).s || 0, d.getDay()]); }
  const mx = Math.max(60, ...days.map(x => x[1])), top = Object.keys(bk).map(id => [ws.find(w => w.id === id), bk[id]]).filter(x => x[0]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const PP = window.PocketPet, un = PP ? PP.unlocked() : [], nxt = PP ? PP.ACCS.find(a => un.indexOf(a[0]) < 0) : null, tot = Object.keys(T.lg).reduce((n, k) => n + (T.lg[k].s || 0), 0) / 3600;
  $('#view').innerHTML = `<div class="stg"><div class="stt"><b>${hrs(T.td)}</b><span>Today</span></div><div class="stt"><b>${hrs(T.wk)}</b><span>This week</span></div><div class="stt"><b>${hrs(T.s)}</b><span>All time</span></div><div class="stt"><b>${T.w.toLocaleString()}</b><span>Words read</span></div><div class="stt"><b>${T.st.cur}</b><span>Day streak 🔥</span></div><div class="stt"><b>${done.length}</b><span>Books finished</span></div></div>
    <div class="card"><h3>Last 14 days</h3><div class="bars">${days.map(d => `<div class="bar1" title="${d[0]}"><i style="height:${Math.round(d[1] / mx * 100)}%"></i><small>${'SMTWTFS'[d[2]]}</small></div>`).join('')}</div><p class="mut" style="margin:8px 0 0">Best streak: ${T.st.best} day${T.st.best === 1 ? '' : 's'}. A day counts after one minute of reading.</p></div>
    ${top.length ? `<div class="card"><h3>Most read</h3>${top.map(([w, s]) => `<div class="row sp"><span>${esc(w.title)}</span><span class="mut">${hrs(s)}</span></div>`).join('')}</div>` : ''}
    <div class="card"><h3>Companion rewards</h3><p class="mut" style="margin:0">${un.length ? 'Earned: ' + un.join(', ') + '.' : 'Nothing earned yet.'} ${nxt ? 'Next: ' + nxt[0] + ' at ' + nxt[1] + ' h of reading (you are at ' + tot.toFixed(1) + ' h).' : 'You have them all. Change it in More → Pixel companion.'}</p></div>
    <button class="btn primary" id="wrp" style="width:100%">✨ Your year in books</button>`;
  $('#wrp').onclick = wrappedSheet;
}
async function wrappedSheet() {
  const y = new Date().getFullYear(), T = await readTotals(y), ws = await all('works'), bk = await kget('rbk', {}), pr = {}; for (const w of ws) pr[w.id] = await progOf(w);
  const fin = ws.filter(w => shelfOf(w, pr[w.id]) === 'done' && ((pr[w.id] || {}).at || w.updated || 0) * 1000 >= new Date(y, 0, 1).getTime()).length, top = Object.keys(bk).map(id => [ws.find(w => w.id === id), bk[id]]).filter(x => x[0]).sort((a, b) => b[1] - a[1])[0];
  const byDay = [0, 0, 0, 0, 0, 0, 0]; Object.keys(T.lg).forEach(k => { if (k.slice(0, 4) === String(y)) byDay[new Date(k + 'T00:00:00').getDay()] += T.lg[k].s || 0; }); const bi = byDay.indexOf(Math.max(...byDay));
  const act = Object.keys(T.lg).filter(k => k.slice(0, 4) === String(y) && (T.lg[k].s || 0) >= 60).length, lvl = T.s > 100 * 3600 ? 'Library dragon' : T.s > 30 * 3600 ? 'Bookworm' : T.s > 5 * 3600 ? 'Page turner' : 'Just getting started';
  modal(`<div class="wrap"><div class="wk">Your ${y} in books</div><div class="wbig">${hrs(T.s)}</div><div class="wk">spent reading</div><div class="wgrid"><div><b>${T.w.toLocaleString()}</b><span>words read</span></div><div><b>${fin}</b><span>books finished</span></div><div><b>${act}</b><span>reading days</span></div><div><b>${T.st.best}</b><span>best streak</span></div></div>${top ? `<p class="wl">Most read: <b>${esc(top[0].title)}</b></p>` : ''}${T.s ? `<p class="wl">Busiest day: <b>${WEEK[bi]}</b></p>` : ''}<div class="wlv">${lvl}</div></div><button class="btn" data-a="x" style="width:100%;margin-top:10px">Close</button>`, (sh, close) => { sh.querySelector('[data-a=x]').onclick = close; });
}
/* collections (custom shelves). Stored in kv 'cols' so books and sync are untouched. */
const colsGet = async () => { const c = await kget('cols', null); return c && c.list ? c : { list: [], map: {} }; };
async function collSheet(wid, after) {
  const C = await colsGet(); const has = id => (C.map[wid] || []).indexOf(id) >= 0;
  modal(`<h3>Shelves for this book</h3><p class="mut">Put it on as many shelves as you like.</p><div id="cl">${C.list.length ? C.list.map(c => `<label class="crow"><input type="checkbox" data-c="${c.id}" ${has(c.id) ? 'checked' : ''}><span>${esc(c.name)}</span></label>`).join('') : '<p class="mut">No shelves yet. Make your first one below.</p>'}</div><div class="row" style="margin-top:8px"><input type="text" id="cn" placeholder="New shelf name" maxlength="30" style="flex:1"><button class="btn sm" id="ca">Add</button></div><button class="btn primary" data-a="x" style="width:100%;margin-top:12px">Done</button>`, (sh, close) => {
    const fin = () => { close(); if (after) after(); };
    sh.querySelector('[data-a=x]').onclick = fin;
    sh.querySelectorAll('[data-c]').forEach(b => b.onchange = async () => { const a = new Set(C.map[wid] || []); b.checked ? a.add(b.dataset.c) : a.delete(b.dataset.c); C.map[wid] = [...a]; await kset('cols', C); });
    sh.querySelector('#ca').onclick = async () => { const n = sh.querySelector('#cn').value.trim(); if (!n) return; const id = uid(); C.list.push({ id, name: n }); C.map[wid] = (C.map[wid] || []).concat(id); await kset('cols', C); close(); collSheet(wid, after); };
  });
}
async function shelvesSheet() {
  const C = await colsGet(), ws = await all('works'); const cnt = id => ws.filter(w => (C.map[w.id] || []).indexOf(id) >= 0).length, cur = S.lcol || '';
  modal(`<h3>Shelves</h3><button class="opt ${cur ? '' : 'on'}" data-sel="">All books${cur ? '' : ' ✓'}</button>${C.list.map(c => `<div class="row" style="gap:6px"><button class="opt ${cur === c.id ? 'on' : ''}" data-sel="${c.id}" style="flex:1">${esc(c.name)} <small class="mut">${cnt(c.id)}</small></button><button class="btn sm" data-ren="${c.id}">✎</button><button class="btn sm" data-del="${c.id}">🗑</button></div>`).join('')}<div class="row" style="margin-top:10px"><input type="text" id="cn" placeholder="New shelf name" maxlength="30" style="flex:1"><button class="btn sm" id="ca">Add</button></div><button class="btn" data-a="x" style="width:100%;margin-top:12px">Close</button>`, (sh, close) => {
    sh.querySelector('[data-a=x]').onclick = close;
    sh.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { S.lcol = b.dataset.sel; close(); vLibrary(); });
    sh.querySelectorAll('[data-ren]').forEach(b => b.onclick = async () => { const c = C.list.find(x => x.id === b.dataset.ren), n = await ask('Rename shelf', 'Name', c.name); if (n) { c.name = n.slice(0, 30); await kset('cols', C); } shelvesSheet(); });
    sh.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!await yes('Delete this shelf?', 'The books stay in your library.', 'Delete')) return shelvesSheet(); C.list = C.list.filter(x => x.id !== b.dataset.del); Object.keys(C.map).forEach(k => { C.map[k] = C.map[k].filter(x => x !== b.dataset.del); }); if (S.lcol === b.dataset.del) S.lcol = ''; await kset('cols', C); close(); vLibrary(); });
    sh.querySelector('#ca').onclick = async () => { const n = sh.querySelector('#cn').value.trim(); if (!n) return; C.list.push({ id: uid(), name: n }); await kset('cols', C); shelvesSheet(); };
  });
}
async function setShelf(id, v) { const w = await get('works', id); if (!w) return; w.shelf = v; w.lib ? await putLib(w) : await saveWork(w, false); }
function quickSheet(id, again) {
  get('works', id).then(async w => { if (!w) return; const p = await progOf(w), sh0 = shelfOf(w, p);
    modal(`<h3>${esc(w.title)}</h3><button class="opt" data-q="read">${p ? '▶ Continue reading' : '▶ Start reading'}</button><button class="opt" data-q="${sh0 === 'done' ? 'toread' : 'done'}">${sh0 === 'done' ? '↺ Mark as not read' : '✓ Mark as read'}</button>${sh0 === 'reading' ? '' : '<button class="opt" data-q="reading">📖 Mark as reading</button>'}<button class="opt" data-q="shelf">📚 Shelves…</button><button class="opt" data-q="open">ℹ️ Details and chapters</button><button class="btn" data-a="x" style="width:100%;margin-top:8px">Close</button>`, (sh, close) => {
      sh.querySelector('[data-a=x]').onclick = close;
      sh.querySelectorAll('[data-q]').forEach(b => b.onclick = async () => { const q = b.dataset.q; close();
        if (q === 'read') return openBook(id, true); if (q === 'open') return nav(() => vBook(id)); if (q === 'shelf') return collSheet(id, again);
        await setShelf(id, q); toast(q === 'done' ? 'Marked as read ✓' : q === 'toread' ? 'Moved to To read' : 'Marked as reading'); if (again) again(); });
    });
  });
}
/* swipe a tile sideways to mark it read; press and hold for quick actions */
function wireTiles(root, again) {
  $$('.bk', root).forEach(b => {
    let x0 = 0, y0 = 0, t0 = 0, hold = 0, sw = false, down = false, dx = 0;
    const clr = () => { clearTimeout(hold); down = false; };
    b.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; sw = false; down = true; dx = 0; b.style.transition = 'none'; hold = setTimeout(() => { if (down && !sw) { down = false; S.gest = Date.now(); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { } quickSheet(b.dataset.bk, again); } }, 520); });
    b.addEventListener('pointermove', e => { if (!down) return; dx = e.clientX - x0; const dy = e.clientY - y0; if (!sw && Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { clr(); b.style.transform = ''; return; } if (Math.abs(dx) > 10) { sw = true; clearTimeout(hold); } if (sw) b.style.transform = 'translateX(' + Math.max(-110, Math.min(110, dx)) + 'px) rotate(' + dx / 40 + 'deg)'; });
    const end = async e => { const was = sw, mv = dx; clr(); b.style.transition = 'transform .22s'; b.style.transform = ''; if (was) { S.gest = Date.now(); if (Math.abs(mv) > 70 && e.type === 'pointerup') { const p = await progOf(await get('works', b.dataset.bk)), cur = shelfOf(await get('works', b.dataset.bk), p); await setShelf(b.dataset.bk, cur === 'done' ? 'toread' : 'done'); toast(cur === 'done' ? 'Moved to To read' : 'Marked as read ✓'); if (again) again(); } } };
    b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('contextmenu', e => e.preventDefault());
  });
}
async function importFiles(fs, then) {
  fs = [...fs]; if (!fs.length) return; let ok = 0;
  for (const f of fs) { try { toast('Reading ' + f.name + '…'); const b = await importBook(f); await saveImported(b, f); ok++; } catch (er) { toast((er && er.message) || 'Could not open ' + f.name, true); await new Promise(r => setTimeout(r, 1800)); } }
  if (ok) toast(ok + (ok > 1 ? ' books' : ' book') + ' added'); if (then) then(ok);
}
const IMPORT_ACCEPT = '.epub,.txt,.md,.html,.htm,.xhtml,.docx,.mobi,.azw3,.azw,.prc,.pdf';
/* ---------- Home */
async function vHome() {
  setBar('Home'); const ws = (await all('works')).filter(w => w.lib || (w.chapters || []).some(c => (c.text || '').trim())), pr = {}; for (const w of ws) pr[w.id] = await progOf(w);
  const T = await readTotals(), goal = await kget('goal', 300), lg = await kget('log', {}), today = lg[dayKey()] || 0, st = streakOf(lg, goal), pct = goal ? Math.min(100, Math.round(today / goal * 100)) : 0;
  const rd = ws.filter(w => pr[w.id] && shelfOf(w, pr[w.id]) !== 'done').sort((a, b) => pr[b.id].at - pr[a.id].at)[0];
  const every = (await all('works')).filter(w => !w.lib), wr = sortNew(every.filter(w => (w.chapters || []).length))[0];
  let h = '';
  h += `<div class="hgrid"><div class="hq tap" id="hgoal"><div class="ring" style="--p:${pct}"><b>${goal ? pct + '%' : '–'}</b></div><div><div class="hqt">${today.toLocaleString()}${goal ? ' / ' + goal.toLocaleString() : ''}</div><div class="hqm">words today${st ? ' · 🔥 ' + st : ''}</div></div></div><div class="hq tap" id="hstat"><div class="hqi">📖</div><div><div class="hqt">${hrs(T.td)}</div><div class="hqm">read today${T.st.cur ? ' · 🔥 ' + T.st.cur : ''}</div></div></div></div>`;
  if (rd) h += `<div class="cont tap hbig" id="hread"><div class="rcov${covCls(rd)}" style="${covBg(rd)}">${covLetter(rd)}</div><div class="meta"><div class="k">Continue reading</div><div class="t">${esc(rd.title)}</div><div class="m">${pctOf(rd, pr[rd.id])}% · ${ago(pr[rd.id].at)} ago</div></div><span class="play">▶</span></div>`;
  if (wr) h += `<div class="cont tap hbig" id="hwrite"><div class="rcov${covCls(wr)}" style="${covBg(wr)}">${covLetter(wr)}</div><div class="meta"><div class="k">Continue writing</div><div class="t">${esc(wr.title)}</div><div class="m">${esc(lastLine(wr))}</div></div><span class="play">✍️</span></div>`;
  h += `<div class="qa"><button class="qb" id="qnew"><span>＋</span>New story</button><button class="qb" id="qadd"><span>📥</span>Add book</button><button class="qb" id="qsur"><span>🎲</span>Surprise me</button><button class="qb" id="qidea"><span>💡</span>Ideas</button></div><input type="file" id="hf" multiple hidden accept="${IMPORT_ACCEPT}">`;
  const rec = ws.slice().sort((a, b) => ((pr[b.id] || {}).at || b.updated || 0) - ((pr[a.id] || {}).at || a.updated || 0)).slice(0, 3);
  if (rec.length) h += `<div class="h2 shh">Your shelf <small tap id="hall" style="cursor:pointer;color:var(--acc)">See all</small></div><div class="shelf">${rec.map(w => bkTile(w, pr[w.id])).join('')}</div>`;
  else h += `<div class="empty2"><div class="glyph">${BOOK}</div><h3>Welcome to Pocket</h3><p>Write a story, or add a book from your Files to start reading. Everything stays on this phone.</p></div>`;
  $('#view').innerHTML = h;
  $('#hgoal').onclick = goalSheet; $('#hstat').onclick = () => nav(vStats);
  if ($('#hread')) $('#hread').onclick = () => openBook(rd.id, true); if ($('#hwrite')) $('#hwrite').onclick = () => nav(() => vWork(wr.id));
  $('#qnew').onclick = newStory; $('#qsur').onclick = surprise; $('#qidea').onclick = () => show('ideas'); $('#qadd').onclick = () => $('#hf').click();
  $('#hf').onchange = e => importFiles(e.target.files, ok => { if (ok) show('library'); });
  if ($('#hall')) $('#hall').onclick = () => show('library');
  $$('[data-bk]').forEach(b => b.onclick = () => { if (S.gest && Date.now() - S.gest < 450) return; nav(() => vBook(b.dataset.bk)); }); wireTiles($('#view'), vHome);
}
const TABMAP = { ideas: 'stories', assets: 'stories', sync: 'settings' };
function writeSeg(cur) {
  const v = $('#view'); if (!v) return; v.insertAdjacentHTML('afterbegin', `<div class="seg wseg">${[['stories', 'Stories'], ['ideas', 'Ideas'], ['assets', 'Assets']].map(([k, l]) => `<button class="${cur === k ? 'on' : ''}" data-ws="${k}">${l}</button>`).join('')}</div>`);
  $$('[data-ws]', v).forEach(b => b.onclick = () => { if (b.dataset.ws !== cur) show(b.dataset.ws); });
}

/* ---------- tabs */
function show(tab) {
  stopSpeak(); S.tab = tab; S.stack = []; S.cur = null; $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === (TABMAP[tab] || tab)));
  if (NAV.mode === 'bubble' && NAV.open) { NAV.open = false; navApply(); } navIcon();
  ({ home: vHome, stories: vStories, ideas: vIdeas, assets: vAssets, library: vLibrary, sync: vSync, settings: vSettings })[tab]();
}

/* ---------- stories */
const ago = t => { const d = Math.max(0, now() - (t || 0)); return d < 3600 ? Math.max(1, Math.floor(d / 60)) + 'm' : d < 86400 ? Math.floor(d / 3600) + 'h' : d < 86400 * 99 ? Math.floor(d / 86400) + 'd' : '99d+'; };
const lastLine = w => { const c = w.chapters.slice().reverse().find(x => (x.text || '').trim()); if (!c) return w.request || 'No writing yet'; const t = c.text.trim().replace(/\s+/g, ' '), ss = t.match(/[^.!?]+[.!?]+["”’']?/g); return (ss ? ss[ss.length - 1] : t.slice(-90)).trim(); };
const covStyle = t => { const h = hueOf(t); return `--c1:hsl(${h} 62% 46%);--c2:hsl(${(h + 40) % 360} 58% 24%)`; };
const BOOK = '<svg class="ic" viewBox="0 0 24 24"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg>';
async function newStory() {
  const t = await ask('New story', 'Title'); if (!t) return; const r = await ask('What is it about?', 'A line or two (optional)', '', true) || '';
  const w = { id: uid(), title: t.slice(0, 200), type: 'story', status: 'draft', genres: [], request: r, tone: '', bible: '', format: 'prose', art_style: '', art_negative: '', created: now(), updated: now(), links: [],
    chapters: [{ id: uid(), title: 'Chapter 1', beat: '', text: '', summary: '', status: 'outline', updated: now() }] };
  await put('works', w); nav(() => vWork(w.id));
}
async function vStories() {
  setBar('Stories'); const every = sortNew((await all('works')).filter(w => !w.lib)), f = S.sfilter || 'all';
  const ws = every.filter(w => f === 'all' || (f === 'done' ? w.status === 'complete' : w.status !== 'complete'));
  let h = every.length ? `<div class="chips">${[['all', 'All'], ['draft', 'Drafts'], ['done', 'Complete']].map(([k, l]) => `<button class="chip ${f === k ? 'on' : ''}" data-sf="${k}">${l}</button>`).join('')}<button class="chip" id="srch2">🔎 Search</button></div>` : '';
  h += await goalCardHtml();
  const rs = f === 'all' ? await kget('resume', null) : null, rw = rs && every.find(x => x.id === rs.w), rc = rw && rw.chapters.find(x => x.id === rs.c);
  if (rc) h += `<div class="cont tap" id="cont"><div class="rcov${covCls(rw)}" style="${covBg(rw)}">${covLetter(rw)}</div><div class="meta"><div class="k">Continue ${rs.rd ? 'reading' : 'writing'}</div><div class="t">${esc(rw.title)}</div><div class="m">${esc(rc.title)} · ${Math.round((rs.r || 0) * 100)}%</div></div><span class="play">▶</span></div>`;
  const lb = await kget('lastbk', 0), born = every.length ? Math.min(...every.map(x => x.created || now())) : now();
  if (every.length && now() - Math.max(lb, born) > 14 * 86400) h += '<div class="card"><h3>Back up your stories</h3><p class="mut">Clearing Safari data would erase everything on this phone. Save a backup file now.</p><button class="btn primary sm" id="bkgo">Back up</button></div>';
  if (ws.length >= 4) h += `<div class="h2">Jump back in</div><div class="rail">${ws.slice(0, 6).map(w => `<div class="it tap" data-wc="${w.id}"><div class="pcov${covCls(w)}" style="${covBg(w)}">${w.cover && w.cover.img ? '' : '<span>' + esc(w.title) + '</span>'}</div><div class="t">${esc(w.title)}</div><div class="m">${w.chapters.length} ch · ${words(w.chapters.map(c => c.text).join(' ')).toLocaleString()} words</div></div>`).join('')}</div>`;
  h += '<div class="banner tap" id="sur"><div><b>Surprise me</b><span>A new story from the cloud AI</span></div><i>🎲</i></div>';
  if (!every.length) h += `<div class="empty2"><div class="glyph">${BOOK}</div><h3>Create your own stories</h3><p>Write with the cloud AI, or sync with your laptop to bring your stories over. Everything stays on this phone until you sync.</p><button class="btn light" id="newst2">Create a story</button></div>`;
  else if (!ws.length) h += '<p class="mut" style="text-align:center;margin:30px 0">Nothing here yet.</p>';
  else h += '<div class="h2">All stories</div>' + ws.map(w => `<div class="lrow tap" data-w="${w.id}"><div class="rcov${covCls(w)}" style="${covBg(w)}">${covLetter(w)}</div><div class="meta"><div class="t">${esc(w.title)}</div><div class="m">${esc(lastLine(w))}</div></div><span class="ago">${ago(w.updated)}</span></div>`).join('');
  h += '<button class="fab" id="newst" aria-label="New story"><svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>';
  $('#view').innerHTML = h;
  $$('[data-w],[data-wc]').forEach(c => c.onclick = () => nav(() => vWork(c.dataset.w || c.dataset.wc)));
  $$('[data-sf]').forEach(b => b.onclick = () => { S.sfilter = b.dataset.sf; vStories(); });
  if ($('#srch2')) $('#srch2').onclick = searchSheet;
  $('#goal').onclick = goalSheet; if ($('#cont')) $('#cont').onclick = () => openResume(rs); if ($('#bkgo')) $('#bkgo').onclick = backupSheet;
  $('#sur').onclick = surprise; $('#newst').onclick = newStory; if ($('#newst2')) $('#newst2').onclick = newStory;
  writeSeg('stories');
}
async function vWork(id) {
  const w = await get('works', id); if (!w) return pop(); setBar(w.title, true); S.cur = null;
  $('#view').innerHTML = w.chapters.map((c, i) => `<div class="lrow tap" data-c="${c.id}"><div class="num">${i + 1}</div><div class="meta"><div class="t">${esc(c.title)}</div><div class="m">${c.summary ? esc(c.summary) : words(c.text).toLocaleString() + ' words' + (c.text ? '' : ' · empty')}</div></div>${CHEV}</div>`).join('')
    + (() => { const I = n => PocketIcons.svg(n), T = (id, ic, lb) => `<button class="wt" id="${id}">${I(ic)}<span>${lb}</span></button>`, G = (h, t) => `<div class="wh">${h}</div><div class="wgrid">${t.join('')}</div>`;
      return G('Write', [T('addc', 'plus', 'Chapter'), T('ren', 'pencil', 'Rename'), T('nud', 'bulb', 'Nudges'), T('otl', 'list', 'Chapter beats')])
        + G('Plan', [T('sol', 'list', 'Outline'), T('ptr', 'tree', 'Plot tree'), T('smp', 'map', 'Story map'), T('thr', 'thread', 'Threads')])
        + G('World and voice', [T('wa', 'puzzle', 'Assets'), T('bib', 'note', 'Story notes'), T('sty', 'palette', 'Style'), T('lst', 'books', 'Learned style')])
        + G('Finish', [T('bmk', 'bookmark', 'Bookmarks'), T('cvr', 'image', 'Cover'), T('rca', 'recap', 'Recap all'), T('exp', 'download', 'Export')]); })()
    + `<p class="mut" style="margin-top:18px;font-size:13px">“Nudges” are quick craft prompts that work offline. For ideas written by your laptop’s AI, use <b>Ask the laptop</b> in a chapter.</p><div style="height:90px"></div>`;
  $$('[data-c]').forEach(c => c.onclick = () => nav(() => vChapter(id, c.dataset.c)));
  $('#addc').onclick = async () => { w.chapters.push({ id: uid(), title: 'Chapter ' + (w.chapters.length + 1), beat: '', text: '', summary: '', status: 'outline', updated: now() }); await saveWork(w); vWork(id); };
  $('#ren').onclick = async () => { const t = await ask('Rename story', 'Title', w.title); if (t) { w.title = t.slice(0, 200); await saveWork(w); vWork(id); } };
  $('#nud').onclick = () => nudges(w, w.chapters[w.chapters.length - 1]);
  $('#sty').onclick = async () => { const t = await ask('Style', 'How should it sound? Voice, tense, mood, things to avoid. The AI follows this every time.', w.tone || '', true); if (t) { w.tone = t.slice(0, 1500); await saveWork(w); toast('Saved'); } };
  $('#lst').onclick = async () => { const st = await kget('styles', []);
    modal(`<h2>📚 Learned style</h2><p class="mut">${st.length ? 'Pick the style this story should follow.' : 'No styles yet. Add a book in More, then Style Lab.'}</p><div class="card tap" data-ls="">None${w.style_id ? '' : ' ✓'}</div>` + st.map(s => `<div class="card tap" data-ls="${s.id}"><h3>${esc(s.name)}${w.style_id === s.id ? ' ✓' : ''}</h3><div class="mut">${esc(s.guide.slice(0, 110))}…</div></div>`).join('') + '<button class="btn" data-a="x">Close</button>',
      (sh, close) => { sh.onclick = async e => { const c = e.target.closest('[data-ls]'); if (c) { w.style_id = c.dataset.ls || ''; await saveWork(w); close(); toast(w.style_id ? 'Style set' : 'Style cleared'); vWork(id); } else if (e.target.dataset.a) close(); }; }); };
  $('#wa').onclick = () => assetsSheet(w); $('#thr').onclick = () => threadsSheet(w); $('#otl').onclick = () => outlineSheet(w); $('#ptr').onclick = () => nav(() => vPlot(w.id)); $('#smp').onclick = () => nav(() => vMap(w.id)); $('#sol').onclick = () => nav(() => vOutline(w.id)); $('#bmk').onclick = () => bookmarksSheet(w);
  $('#cvr').onclick = () => coverSheet(w); $('#rca').onclick = () => recapAll(w); $('#exp').onclick = () => exportSheet(w);
  $('#bib').onclick = async () => { const t = await ask('Story notes', 'Who is in it, where it is set, what must stay true. The AI reads this every time.', w.bible || w.request || '', true); if (t) { w.bible = t.slice(0, 4000); await saveWork(w); toast('Saved'); } };
}
const NUDGE = {
  start: ['Open on a concrete, surprising detail instead of explaining the setting.', 'Give your main character something small they want in this very scene.', 'Start in the middle of an action, then let the backstory leak in later.', 'What does your character notice that nobody else would? Put it in the first paragraph.', 'Hint at the problem in the first page, without solving or naming it.', 'Let two characters disagree about something trivial; make it reveal who they are.'],
  mid: ['Raise the cost: what could your character lose if this scene goes wrong?', 'Cut the line of dialogue that only explains. Let the subtext carry it.', 'Add one sensory detail that is not sight (a sound, a smell, a texture).', 'Make someone want the opposite of what your hero wants, and let them be reasonable.', 'Slow down the key moment: stay in it a few more sentences than feels natural.', 'Ask what your character is afraid to say. Make them nearly say it.'],
  end: ['End on an image or action, not an explanation.', 'Leave one question open that makes the reader turn the page.', 'Show how the scene changed something between two characters.', 'Echo a detail from your first page, but changed.', 'Does the last line carry a feeling? Try cutting the sentence before it.', 'Make a promise to the reader about what comes next.']
};
function nudges(w, ch) {
  const stage = !ch || !ch.text ? 'start' : words(ch.text) > 700 ? 'end' : 'mid'; const pool = NUDGE[stage].slice();
  const pick = []; while (pick.length < 3) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  modal(`<h2>💡 Three nudges</h2>${pick.map((p, i) => `<div class="card"><div>${esc(p)}</div><button class="btn sm" data-save="${i}" style="margin-top:6px">Save to ideas</button></div>`).join('')}<div class="note">These are craft prompts that work with no laptop and no internet. They don’t know your plot. For ideas that do, tap <b>Ask the laptop</b> inside a chapter.</div><button class="btn" data-a="x">Close</button>`,
    (s, close) => { s.onclick = async e => { if (e.target.dataset.a) close(); const i = e.target.dataset.save; if (i != null) { await put('inbox', { id: uid(), text: pick[i], created: now(), done: false, kind: 'idea', work_id: w.id }); e.target.disabled = true; toast('Saved to Ideas'); } }; });
}
async function vChapter(wid, cid, edit) {
  stopSpeak(); const w = await get('works', wid); const c = w && w.chapters.find(x => x.id === cid); if (!c) return pop(); setBar(c.title, true);
  S.cur = { w: wid, c: cid }; const pr = S.pendR; S.pendR = null; kset('resume', { w: wid, c: cid, r: pr || 0, at: now(), rd: 0 });
  if (!edit) {
    $('#view').innerHTML = `<div class="row tools"><button class="btn sm primary" id="wn">✨ Write next</button><button class="btn sm" id="rm">📖 Reading mode</button><button class="btn sm" id="ed1">✏️ Edit</button><button class="btn sm" id="id3">💡 Ideas</button><button class="btn sm" id="ck">🔎 Check</button><button class="btn sm" id="rc">📝 Recap</button><button class="btn sm" id="spk">🔊 Read</button><button class="btn sm" id="aa">Aa</button><button class="btn sm" id="fm">A−</button><button class="btn sm" id="fp">A+</button><button class="btn sm" id="ask">🖥️ Ask the laptop</button></div>
      <div class="read">${c.text ? c.text.split(/\n+/).map(p => '<p>' + esc(p) + '</p>').join('') : '<p class="mut">This chapter is empty. Tap Edit to write or dictate.</p>'}</div>`;
    $('#spk').onclick = () => S.speaking ? stopSpeak() : speak(c.text || ''); $('#ed1').onclick = () => { stopSpeak(); vChapter(wid, cid, true); };
    $('#fm').onclick = () => { S.size = Math.max(13, S.size - 1); kset('size', S.size); applyType(); }; $('#fp').onclick = () => { S.size = Math.min(34, S.size + 1); kset('size', S.size); applyType(); };
    $('#aa').onclick = () => prefSheet({}); $('#rm').onclick = () => openReader(w, w.chapters.indexOf(c), 0); $('#ck').onclick = () => checkSheet(w, c); $('#rc').onclick = () => recapSheet(w, c);
    if (pr) requestAnimationFrame(() => { const v = $('#view'), m = v.scrollHeight - v.clientHeight; v.scrollTop = pr * m; });
    if (S.pendHit) { const q = S.pendHit; S.pendHit = null; setTimeout(() => { const m = hlQuote($('.read'), q); if (m) setTimeout(() => $$('mark.hit').forEach(x => x.classList.add('fade')), 3500); }, 200); }
    if (S.autoReader) { S.autoReader = false; openReader(w, w.chapters.indexOf(c), pr || 0); }
    $('#ask').onclick = () => askLaptop(w, c); castFor(w).then(x => { S.cast = x; }); applyMarks(w, c); wireSelection(w, c);
    $('#wn').onclick = () => writeSheet(w, c, '');
    $('#id3').onclick = () => ideasSheet(w, c);
  } else {
    $('#view').innerHTML = `<div class="row" style="margin-bottom:8px"><button class="btn sm" id="mic">🎤 Dictate</button><button class="btn sm" id="rw">✨ Rewrite</button><button class="btn sm" id="aa2">Aa</button><button class="btn sm" id="done">✓ Done</button><span class="mut" id="wc"></span></div><textarea id="ed" placeholder="Write here…"></textarea><p class="mut" id="dnote">${SR ? 'Dictation uses your phone’s speech service, which may send audio online. Typing stays fully offline.' : 'Tip: your keyboard’s microphone key also dictates.'}</p>`;
    const ta = $('#ed'); ta.value = c.text || ''; const wc = () => { $('#wc').textContent = words(ta.value).toLocaleString() + ' words'; }; wc();
    c.versions = c.versions || []; let tm = 0, snap = false;
    ta.oninput = () => { wc(); clearTimeout(tm); tm = setTimeout(save, 500); };
    async function save() { const before = words(c.text); if (!snap && c.text && c.text !== ta.value) { c.versions.unshift({ at: now(), text: c.text }); c.versions = c.versions.slice(0, 5); snap = true; } c.text = ta.value; c.updated = now(); if (c.text) c.status = 'draft'; await saveWork(w); logWords(words(c.text) - before); }
    $('#rw').onclick = () => rewriteSheet(w, c, ta); $('#aa2').onclick = () => prefSheet({});
    $('#mic').onclick = e => dictate(ta, e.target); $('#done').onclick = async () => { clearTimeout(tm); await save(); if (S.rec) S.rec.stop(); vChapter(wid, cid); autoScanAfterEdit(w, c); };
    S.stack.push(async () => { clearTimeout(tm); await save(); }); S.stack.pop();
  }
}
async function askLaptop(w, c) {
  modal(`<h2>Ask the laptop</h2><p class="mut">The AI runs on your laptop, not here. Pick a request; it waits in the queue and runs the next time you sync. The answer comes back in the file your laptop makes.</p>
    <button class="btn" style="width:100%;margin:4px 0" data-j="ideas">💡 Three ideas for this chapter</button>
    <button class="btn" style="width:100%;margin:4px 0" data-j="prompt">🖼️ Image prompt for this chapter’s scene</button><button class="btn" data-a="x" style="margin-top:8px">Cancel</button>`,
    (s, close) => { s.onclick = async e => { if (e.target.dataset.a) return close(); const t = e.target.dataset.j; if (!t) return; close();
      await put('jobs', { id: uid(), type: t, created: now(), payload: t === 'ideas' ? { work_id: w.id, chapter_id: c.id, stage: 'auto' } : { work_id: w.id, kind: 'scene', text: (c.text || c.beat || w.title).slice(-1500), generator: 'sd', asset_ids: [] } });
      toast('Queued. It runs at your next sync.'); }; });
}

/* ---------- ideas inbox */
async function vIdeas() {
  setBar('Ideas'); const items = sortNew((await all('inbox')).map(i => Object.assign({ updated: i.created }, i)));
  $('#view').innerHTML = `<div class="card"><textarea id="it" placeholder="A plot twist, a name, a line of dialogue…"></textarea><div class="row" style="margin-top:8px"><button class="btn primary" id="ia">Save idea</button><button class="btn" id="im">🎤 Dictate</button></div></div>`
    + (items.length ? items.map(i => `<div class="card"><div style="${i.done ? 'opacity:.55;text-decoration:line-through' : ''}">${esc(i.text)}</div><div class="row" style="margin-top:6px"><button class="btn sm" data-d="${i.id}">${i.done ? 'Undo' : '✓ Done'}</button><button class="btn sm danger" data-x="${i.id}">Delete</button></div></div>`).join('') : '<p class="mut">Nothing yet. Ideas you save here reach your laptop at the next sync.</p>');
  $('#ia').onclick = async () => { const t = $('#it').value.trim(); if (!t) return; await put('inbox', { id: uid(), text: t.slice(0, 4000), created: now(), done: false, kind: 'idea', work_id: null }); vIdeas(); };
  $('#im').onclick = e => dictate($('#it'), e.target);
  $$('[data-d]').forEach(b => b.onclick = async () => { const i = await get('inbox', b.dataset.d); i.done = !i.done; await put('inbox', i); vIdeas(); });
  $$('[data-x]').forEach(b => b.onclick = async () => { if (await yes('Delete this idea?', 'Only deleted on this phone; a copy that already reached your laptop stays there.', 'Delete')) { await del('inbox', b.dataset.x); vIdeas(); } });
  writeSeg('ideas');
}

/* ---------- assets */
function downscale(file, max = 1024) {
  return new Promise((res, rej) => { const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That picture could not be read.')); }; im.src = url; });
}

/* ---------- asset pictures: automatic focus point and darkening, computed once at upload ---------- */
function autoPic(src) {
  return new Promise(res => { const im = new Image(); im.onerror = () => res({ fx: 50, fy: 40, dk: .45 });
    im.onload = () => { try { const W = 48, H = Math.max(16, Math.round(48 * im.height / im.width)), c = document.createElement('canvas'); c.width = W; c.height = Math.min(H, 96); const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, h = c.height, L = (x, y) => { const i = (y * W + x) * 4; return (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / 255; };
      let sx = 0, sy = 0, sw = 0, bl = 0, bn = 0; for (let y = 1; y < h - 1; y++) for (let x = 1; x < W - 1; x++) { const e = Math.abs(L(x + 1, y) - L(x - 1, y)) + Math.abs(L(x, y + 1) - L(x, y - 1)), wgt = e * e * (1 - .6 * Math.hypot((x - W / 2) / W, (y - h / 2) / h)); sx += x * wgt; sy += y * wgt; sw += wgt; if (y > h * .6) { bl += L(x, y); bn++; } }
      let fx = sw ? sx / sw / W * 100 : 50, fy = sw ? sy / sw / h * 100 : 40; const portrait = im.height > im.width * 1.1; if (portrait) fy = Math.min(fy, 28 + .35 * fy); fx = Math.min(80, Math.max(20, fx)); fy = Math.min(85, Math.max(10, fy));
      const lum = bn ? bl / bn : .4; res({ fx: Math.round(fx), fy: Math.round(fy), dk: Math.round(Math.min(.72, Math.max(.28, .3 + (lum - .25) * .9)) * 100) / 100 }); } catch (e) { res({ fx: 50, fy: 40, dk: .45 }); } }; im.src = src; });
}
async function setPicture(a, dataUrl) { a.image = dataUrl; a.img_changed = now(); const r = await autoPic(dataUrl); a.fx = r.fx; a.fy = r.fy; a.dk = r.dk; a.picAuto = true; }
const PIC_IC = { cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>', grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>', list: '<svg viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h14"/></svg>' };
const picStyle = a => `--dk:${a.dk == null ? .45 : a.dk};background-position:${a.fx == null ? 50 : a.fx}% ${a.fy == null ? 40 : a.fy}%`;
function pictureSheet(a, done) {
  const o = { fx: a.fx == null ? 50 : a.fx, fy: a.fy == null ? 40 : a.fy, dk: a.dk == null ? .45 : a.dk };
  modal(`<h2>Picture</h2><div class="mut" style="font-size:13px">Drag to choose what stays in view.</div><div class="pfocus" id="pf"><div class="scrim" style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,var(--dk)),rgba(0,0,0,0) 70%)"></div><i id="pfd"></i></div><label>Darkening</label><input type="range" id="pdk" min="0" max="80" value="${Math.round(o.dk * 100)}"><div class="row" style="margin-top:12px;gap:18px"><button class="plink" id="prm" style="margin-right:auto">Remove</button><button class="plink" data-a="x">Cancel</button><button class="plink" id="psv" style="color:var(--ink);font-weight:700">Save</button></div>`, (sh, close) => {
    const pf = $('#pf', sh), dot = $('#pfd', sh), paint = () => { pf.style.backgroundImage = `url(${a.image})`; pf.style.backgroundPosition = o.fx + '% ' + o.fy + '%'; pf.style.setProperty('--dk', o.dk); dot.style.left = o.fx + '%'; dot.style.top = o.fy + '%'; };
    const mv = e => { const r = pf.getBoundingClientRect(); o.fx = Math.round(Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100))); o.fy = Math.round(Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100))); paint(); };
    let down = false; pf.onpointerdown = e => { down = true; pf.setPointerCapture(e.pointerId); mv(e); }; pf.onpointermove = e => { if (down) mv(e); }; pf.onpointerup = pf.onpointercancel = () => { down = false; };
    $('#pdk', sh).oninput = e => { o.dk = e.target.value / 100; paint(); }; paint();
    sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
    $('#psv', sh).onclick = () => { a.fx = o.fx; a.fy = o.fy; a.dk = o.dk; a.picAuto = false; a.img_changed = now(); close(); done('save'); };
    $('#prm', sh).onclick = () => { delete a.image; delete a.fx; delete a.fy; delete a.dk; a.img_changed = now(); close(); done('remove'); };
  });
}
const AICON = {
  all: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  character: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  setting: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  creature: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  technology: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  weapon: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  faction: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2.5.6 4 2.3 4 5"/>',
  race: '<circle cx="12" cy="7" r="3"/><circle cx="5.5" cy="16" r="2.5"/><circle cx="18.5" cy="16" r="2.5"/><path d="M8 21c0-2 2-3.5 4-3.5s4 1.5 4 3.5"/>',
  detail: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>' };
const ASHORT = { character: 'Character', setting: 'World', creature: 'Creature', technology: 'Tech', weapon: 'Item', faction: 'Faction', race: 'Race', detail: 'Other', all: 'All' };
async function vAssets() {
  setBar('Assets'); const list = sortNew(await all('assets')), unis = await all('universes'); const f = S.afilter || 'all', grid = (await kget('aview', 'list')) === 'grid';
  const rows = list.filter(a => f === 'all' || a.type === f), label = f === 'all' ? 'All assets' : (TYPES.find(t => t.id === f) || {}).label || f;
  const rail = [{ id: 'all' }].concat(TYPES).map(t => `<button class="${f === t.id ? 'on' : ''}" data-f="${t.id}"><svg class="ic" viewBox="0 0 24 24">${AICON[t.id] || AICON.detail}</svg><span>${esc(ASHORT[t.id] || t.label)}</span></button>`).join('');
  $('#view').innerHTML = `<div class="split"><nav class="rail2">${rail}</nav><section class="panel"><div class="ph">${esc(label)}</div><div class="row" style="margin:0 0 10px"><button class="btn sm" id="genb">✨ Generate</button><button class="btn sm" id="scanall">🔍 Find in my stories</button><span class="vtog"><button id="vl" class="${grid ? '' : 'on'}" aria-label="List">${PIC_IC.list}</button><button id="vg" class="${grid ? 'on' : ''}" aria-label="Grid">${PIC_IC.grid}</button></span></div>`
    + `<div class="agrid ${grid ? 'g' : ''}">` + (rows.map(a => { const ty = (TYPES.find(t => t.id === a.type) || {}).label || a.type; return `<div class="acard ${a.image ? 'hasimg' : ''}" data-a="${a.id}" ${a.image ? `data-bg="${a.id}"` : ''} style="${a.image ? picStyle(a) : ''}">${a.image ? '<div class="scrim"></div>' : ''}<label class="cam" data-cam="${a.id}" aria-label="Picture" onclick="event.stopPropagation()" style="margin:0">${PIC_IC.cam}<input type="file" accept="image/*" hidden data-camf="${a.id}"></label>${a.image ? '' : `<button class="ip" data-ip="${a.id}">Image prompt</button>`}<div class="ab"><div class="ty">${esc(ty)}</div><div class="t">${esc(a.name)}</div><div class="m">${a.universe_id ? esc((unis.find(u => u.id === a.universe_id) || {}).name || '') : ''}<span data-use="${a.id}"></span></div></div></div>`; }).join('') || '<p class="mut">No assets here yet. Make a character, place, creature, gadget, weapon, group or plain detail, with a photo if you like.</p>') + '</div>'
    + '</section></div><button class="fab" id="newa" aria-label="New asset"><svg class="ic" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>';
  $$('[data-f]').forEach(b => b.onclick = () => { S.afilter = b.dataset.f; vAssets(); }); $$('[data-a]').forEach(c => c.onclick = () => nav(() => vAsset(c.dataset.a)));
  $('#vl').onclick = async () => { await kset('aview', 'list'); vAssets(); }; $('#vg').onclick = async () => { await kset('aview', 'grid'); vAssets(); };
  $$('[data-ip]').forEach(b => b.onclick = async e => { e.stopPropagation(); const a = rows.find(x => x.id === b.dataset.ip); promptBuilder(a, unis); });
  $$('[data-camf]').forEach(inp => { inp.onclick = e => e.stopPropagation(); inp.onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const a = await get('assets', inp.dataset.camf); await setPicture(a, await downscale(f)); a.updated = now(); await put('assets', a); vAssets(); } catch (er) { toast(er.message, true); } }; });
  { const todo = rows.filter(a => a.image && a.dk == null); (async () => { for (const a of todo) { const r = await autoPic(a.image); const cur = await get('assets', a.id); if (cur && cur.dk == null) { cur.fx = r.fx; cur.fy = r.fy; cur.dk = r.dk; cur.picAuto = true; await put('assets', cur); const el = $(`[data-bg="${a.id}"]`); if (el) { el.style.cssText += ';' + picStyle(cur); } } } })(); }
  { const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const el = en.target, a = rows.find(x => x.id === el.dataset.bg); if (a) el.style.backgroundImage = `url(${a.image})`; io.unobserve(el); } }), { rootMargin: '300px' }); $$('[data-bg]').forEach(el => io.observe(el)); }
  $('#newa').onclick = () => nav(() => vAsset(null)); $('#scanall').onclick = scanAllSheet; $('#genb').onclick = () => genSheet({ type: f !== 'all' ? f : 'character' });
  all('works').then(ws => { const ps = charParts(list); rows.forEach(a => { const u = usageFor(a, ws, ps), el = $(`[data-use="${a.id}"]`); if (el) el.textContent = u.length ? ' · in ' + u.length + ' stor' + (u.length > 1 ? 'ies' : 'y') : ' · not used yet'; }); });
  writeSeg('assets');
}
function scanAllSheet() {
  modal(`<h2>✨ Find assets in my stories</h2><p class="mut">Reads your chapters and adds the characters, places, creatures, factions, races and more it finds. It sends the chapter text to your cloud AI. Nothing you wrote is overwritten.</p><div class="row"><button class="btn primary" id="sa1">Start</button><button class="btn" data-a="x">Close</button></div><div id="sap" class="mut" style="margin-top:8px"></div><div id="sao"></div>`, (sh, close) => {
    sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
    $('#sa1', sh).onclick = async () => { const o = $('#sao', sh), stop = working(o, 'Reading'); $('#sa1', sh).disabled = true; S.scanning = true; let add = 0, upd = 0;
      try { for (const w of (await all('works')).filter(x => !x.lib)) { const r = await scanWork(w, { maxParts: 3, progress: (i, n) => { $('#sap', sh).textContent = w.title + ': chapter ' + i + ' of ' + n; } }); add += r.added.length; upd += r.updated; } stop(); o.innerHTML = `<div class="note">✅ Added ${add}, updated ${upd}.</div>`; $('#sap', sh).textContent = ''; } catch (e) { stop(); errBox(o, e); }
      S.scanning = false; $('#sa1', sh).disabled = false; if (S.tab === 'assets') vAssets(); };
  });
}

async function fillAppears(a) {
  const el = $('#appears'); if (!el) return; const list = await all('assets'), u = usageFor(a, await all('works'), charParts(list));
  el.innerHTML = `<label>Where it appears</label>` + (u.length ? u.map(x => `<div class="card"><div><b>${esc(x.w.title)}</b> <span class="mut">· ${x.total} mention${x.total > 1 ? 's' : ''}</span></div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${x.ch.map(h => `<button class="chip" data-jw="${x.w.id}" data-jc="${h.c.id}" data-jq="${esc(h.first)}">${esc(h.c.title)} · ${h.n}</button>`).join('')}</div></div>`).join('') : '<p class="mut">Not used in any story yet. Add the name to a chapter and it shows up here.</p>');
  $$('[data-jw]', el).forEach(b => b.onclick = () => jumpTo(b.dataset.jw, b.dataset.jc, b.dataset.jq));
}
async function vAsset(id) {
  S.vlist = await kget('voicelist', []);
  const unis = await all('universes'); const a = id ? await get('assets', id) : { id: uid(), type: (S.afilter && S.afilter !== 'all') ? S.afilter : 'character', name: '', summary: '', fields: {}, notes: '', aliases: [], universe_id: null, created: now(), updated: 0, _new: true };
  S.allA = await all('assets'); setBar(id ? a.name : 'New asset', true); const T = () => TYPES.find(t => t.id === a.type) || TYPES[0];
  const draw = () => {
    $('#view').innerHTML = (a.image ? `<div class="ahead" id="ahd" style="background-image:url(${a.image});${picStyle(a)}"><div class="scrim"></div><button class="ed" id="aedp">Adjust picture</button></div>` : '') + `<label>Type</label><select id="at" ${id ? 'disabled' : ''}>${TYPES.map(t => `<option value="${t.id}" ${t.id === a.type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>
      <label>Name</label><input type="text" id="an" value="${esc(a.name)}"><label>One-line summary</label><input type="text" id="as" value="${esc(a.summary)}">
      ${window.PocketGuide && PocketGuide.has(a.type) ? '<div id="guide">' + PocketGuide.html(a, S.allA || [], S.gopen) + '</div>' : T().fields.map(fl => `<label>${esc(fl.label)}</label><textarea data-f="${fl.id}" style="min-height:60px">${esc((a.fields || {})[fl.id] || '')}</textarea>`).join('')}
      ${a.type === 'character' ? `<label>Reading voice (ElevenLabs)</label><select id="atv"><option value="">Same as the narrator</option>${(S.vlist || []).map(v => `<option value="${esc(v.id)}" ${v.id === a.tts ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select><div class="mut">${(S.vlist || []).length ? 'Used when you read aloud and this character speaks.' : 'Load your voices first in More, then Reading voice.'}</div>` : ''}
      <div id="appears"></div><label>Notes</label><textarea id="ano">${esc(a.notes || '')}</textarea><label>Universe</label><select id="au"><option value="">None</option>${unis.map(u => `<option value="${u.id}" ${u.id === a.universe_id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}<option value="__new">＋ New universe…</option></select>
      <label>Picture</label><input type="file" id="ap" accept="image/*"><div class="mut">Take a photo or pick one. It is shrunk to fit.</div>
      <div class="row" style="margin-top:14px"><button class="btn primary" id="asv">Save</button><button class="btn" id="apr">🖼️ Image prompt</button>${id ? '<button class="btn danger" id="adl">Delete</button>' : ''}</div>`;
    $('#at').onchange = e => { collect(); a.type = e.target.value; draw(); };
    $('#ap').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { collect(); await setPicture(a, await downscale(f)); draw(); } catch (er) { toast(er.message, true); } };
    if ($('#aedp')) $('#aedp').onclick = () => { collect(); pictureSheet(a, () => draw()); };
    $('#au').onchange = async e => { if (e.target.value === '__new') { collect(); const n = await ask('New universe', 'Name'); if (n) { const sty = await ask('Art style (optional)', 'e.g. soft watercolour, muted palette', '') || ''; const u = { id: uid(), name: n.slice(0, 80), description: '', art_style: sty.slice(0, 600), art_negative: '', created: now(), updated: now() }; await put('universes', u); unis.push(u); a.universe_id = u.id; } draw(); } };
    $('#asv').onclick = async () => { collect(); if (!a.name.trim()) return toast('Give it a name first.', true); a.updated = now(); delete a._new; await put('assets', a); toast('Saved'); pop(); };
    $('#apr').onclick = () => { collect(); promptBuilder(a, unis); };
    if (id) fillAppears(a);
    if (window.PocketGuide && PocketGuide.has(a.type)) guideBind(a, id, draw, collect);
    if (id) $('#adl').onclick = async () => { if (await yes('Delete this asset?', 'Only on this phone. A copy on your laptop is not touched.', 'Delete')) { await del('assets', id); pop(); } };
  };
  const collect = () => { if ($('#atv')) a.tts = $('#atv').value; a.name = $('#an').value.trim(); a.summary = $('#as').value.trim(); a.notes = $('#ano').value; a.fields = a.fields || {}; if ($('#guide') && window.PocketGuide) PocketGuide.collect($('#guide'), a); else $$('[data-f]').forEach(t => { a.fields[t.dataset.f] = t.value; }); const u = $('#au').value; a.universe_id = u && u !== '__new' ? u : (u === '__new' ? a.universe_id : null); };
  draw();
}

function guideBind(a, id, draw, collect) {
  const root = $('#guide'); if (!root) return;
  const redraw = () => { S.gopen = PocketGuide.openState(root); draw(); };
  PocketGuide.bind(root, a, S.allA, { redraw, collect, ask, addChange: () => { const fs = PocketGuide.allF(a).filter(f => f.kind === 'line' || f.kind === 'text'); modal(`<h2>Add a change</h2><label>From chapter</label><input type="number" id="chn" min="1" value="2"><label>What changes</label><select id="chf">${fs.map(f => `<option value="${f.id}">${esc(f.label)}</option>`).join('')}</select><label>New value</label><input type="text" id="chv"><div class="row" style="margin-top:12px"><button class="btn primary" id="chok">Add</button><button class="btn" data-a="x">Cancel</button></div>`, (s, close) => { s.onclick = e => { if (e.target.dataset.a) close(); }; $('#chok', s).onclick = () => { const v = $('#chv', s).value.trim(); if (!v) return toast('Type the new value.', true); a.changes = (a.changes || []).concat({ id: uid(), ch: Math.max(1, +$('#chn', s).value || 1), field: $('#chf', s).value, value: v }); close(); redraw(); }; }); }, reroll: async sid => { collect(); const sec = PocketGuide.SEC[a.type].find(x => x.id === sid), pf = Object.assign({ genre: 'fantasy', tone: 'neutral', detail: 'full', ac: true }, await kget('genprefs', {})), g = PocketGen.G({ type: a.type, name: a.name, genre: pf.genre, tone: pf.tone, detail: 'full', anticliche: pf.ac, prompt: a.summary || '', assets: S.allA.filter(x => x.id !== a.id), selfId: a.id, seed: Date.now() }); const n = PocketGen.applyTo(a, g, { reroll: true, only: sec.f.map(f => f.id) }); toast(n ? 'Re-rolled ' + n + ' field' + (n > 1 ? 's' : '') + ' (yours are untouched)' : 'Everything there is yours, so nothing changed.'); redraw(); }, pick: (f, list, done) => {
    if (!list.length) return toast('No ' + f.label.toLowerCase() + ' to link yet. Make them in Assets first.', true);
    modal(`<h2>Link ${esc(f.label.toLowerCase())}</h2>${list.map(x => `<div class="lrow tap" data-p="${x.id}"><div class="meta"><div class="t">${esc(x.name)}</div></div></div>`).join('')}<div class="row"><button class="btn" data-a="x">Cancel</button></div>`, (s, close) => { s.onclick = e => { const r = e.target.closest('[data-p]'); if (r) { close(); done(r.dataset.p); } else if (e.target.dataset.a) close(); }; });
  } });

  if ($('#ggen')) $('#ggen').onclick = async () => {
    collect(); const pf = Object.assign({ genre: 'fantasy', tone: 'neutral', detail: 'full', ac: true }, await kget('genprefs', {})), g = PocketGen.G({ type: a.type, name: a.name.trim(), genre: pf.genre, tone: pf.tone, detail: pf.detail, anticliche: pf.ac, prompt: a.summary || '', assets: S.allA.filter(x => x.id !== a.id), selfId: a.id, seed: Date.now() });
    const n = PocketGen.applyTo(a, g, { usedColors: S.allA.filter(x => x.type === 'character' && x.color && x.id !== a.id).map(x => PocketGuide.norm(x.color)), pal: PocketGuide.PAL }); const bad = PocketGen.coherence(a, S.allA);
    toast(n ? 'Filled ' + n + ' empty field' + (n > 1 ? 's' : '') + ' (yours were kept)' + (bad.length ? '. ' + bad.length + ' thing to check' : '') : 'Nothing empty to fill.'); redraw();
  };
  if ($('#gpol')) $('#gpol').onclick = async () => {
    collect(); const pp = PocketGen.polishPrompt(a); if (!pp.ids.length) return toast('No auto-written fields to polish.', true);
    const st = () => { }; toast('Polishing… this can take up to a minute'); try { const d = await cloud({ prompt: pp.prompt, context: '', max_tokens: 900 }); st(); const m = PocketGen.parsePolish(d.text, pp.ids); const ks = Object.keys(m); ks.forEach(k => { a.fields[k] = m[k]; a.gen[k] = m[k]; }); toast(ks.length ? 'Polished ' + ks.length + ' field' + (ks.length > 1 ? 's' : '') : 'The cloud sent nothing usable.', !ks.length); redraw(); } catch (er) { st(); toast(er.message, true); }
  };
  if ($('#gfill')) $('#gfill').onclick = async () => {
    collect(); if (!a.name.trim()) return toast('Give the character a name first.', true);
    const ws = []; for (const w0 of await all('works')) { ws.push(await hydrate(w0)); }
    const mre = mentionRe(a, charParts(S.allA)), sug = PocketGuide.scan(a, ws, mre).filter(x => !x.same);
    if (!sug.length) return toast('Nothing new found in your stories. Try “Check accuracy” or write more.');
    modal(`<h2>Found in your stories</h2><p class="mut">Nothing is saved until you accept it.</p>${sug.map((x, i) => `<div class="card"><b>${esc(x.label)}:</b> ${esc(x.value)}${x.differs ? ' <span style="color:var(--bad)">· differs from what you wrote</span>' : ''}<div class="mut" style="font-size:13px">“${esc(x.quote)}” · ${esc(x.work)}${x.ch ? ', ' + esc(x.ch) : ''}</div><div class="row"><button class="btn primary" data-ok="${i}">${x.differs ? 'Replace' : 'Use'}</button><button class="btn" data-no="${i}">Skip</button></div></div>`).join('')}<div class="row"><button class="btn" data-a="x">Done</button></div>`, (s, close) => {
      s.onclick = e => { const t = e.target; if (t.dataset.ok != null) { const x = sug[+t.dataset.ok]; a.fields = a.fields || {}; a.fields[x.field] = x.value; t.closest('.card').remove(); } else if (t.dataset.no != null) t.closest('.card').remove(); else if (t.dataset.a) { close(); redraw(); } };
    });
  };
  $('#gchk').onclick = async () => {
    collect(); const ws = []; for (const w0 of await all('works')) ws.push(await hydrate(w0));
    const mre = mentionRe(a, charParts(S.allA)), sug = a.type === 'character' ? PocketGuide.scan(a, ws, mre).filter(x => x.differs) : [];
    const rows = sug.map(x => `<div class="card"><b>${esc(x.label)}</b>: your page says “${esc((a.fields || {})[x.field])}”, the story says “${esc(x.value)}”<div class="mut" style="font-size:13px">“${esc(x.quote)}” · ${esc(x.work)}${x.ch ? ', ' + esc(x.ch) : ''}</div></div>`).join('');
    const coh = PocketGen.coherence(a, S.allA).map(m => `<div class="card">⚠ ${esc(m)}</div>`).join('');
    modal(`<h2>Accuracy check</h2>${coh}${rows || (coh ? '' : '<p>No clashes found by the offline scan.</p>')}<div id="gai"></div><div class="row"><button class="btn primary" id="gaib">Ask the cloud to double-check</button><button class="btn" data-a="x">Close</button></div><p class="mut">The cloud check sends this page and short story excerpts to your own Cloud brain. Off unless you tap it.</p>`, (s, close) => {
      s.onclick = e => { if (e.target.dataset.a) close(); };
      $('#gaib', s).onclick = async () => {
        const f = Object.entries(a.fields || {}).filter(([k, v]) => String(v).trim()).map(([k, v]) => k + ': ' + v).join('\n'); const ctx = []; ws.forEach(w => (w.chapters || []).forEach(c => { const m = (c.text || '').split(/(?<=[.!?])\s+/).filter(x => { mre.lastIndex = 0; return mre.test(x); }).slice(0, 6).join(' '); if (m) ctx.push(m); }));
        const st = working($('#gai', s), 'Checking'); try { const d = await cloud({ prompt: `${(TYPES.find(t => t.id === a.type) || {}).label || 'Asset'} sheet for ${a.name}:\n${f}\n\nExcerpts from the story:\n${ctx.join('\n').slice(0, 6000)}\n\nList only real contradictions between the sheet and the excerpts, one per line as: field — what the sheet says vs what the story says. If there are none, say "No contradictions."`, context: '', max_tokens: 400 }); st(); $('#gai', s).innerHTML = `<div class="note" style="white-space:pre-wrap">${esc((d.text || '').trim())}</div>`; } catch (er) { st(); $('#gai', s).innerHTML = `<div class="note">${esc(er.message)}</div>`; }
      };
    });
  };
}

/* ---------- asset generator (offline; no AI model needed) */
async function genSheet(pre) {
  pre = pre || {}; const unis = await all('universes'), assets = await all('assets'), pf = Object.assign({ genre: 'fantasy', tone: 'neutral', detail: 'full', ac: true, universe: '' }, await kget('genprefs', {}));
  const G = PocketGen, opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
  modal(`<h2>✨ Generate</h2><label>What to make</label><select id="gt">${TYPES.map(t => `<option value="${t.id}" ${t.id === (pre.type || 'character') ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}<optgroup label="Bundles (linked together)"><option value="b:village">Village: place, leader, group, creature</option><option value="b:faction">Faction with base, leader and rival</option><option value="b:party">Hero party: 3 linked characters</option></optgroup></select>
    <label>One line (optional)</label><input type="text" id="gp" placeholder="a cynical dwarf blacksmith who owes a debt" value="${esc(pre.prompt || '')}"><label>Name (optional)</label><input type="text" id="gn" value="${esc(pre.name || '')}">
    <div class="row"><div style="flex:1"><label>Genre</label><select id="gg">${opt(G.GENRES, pf.genre)}</select></div><div style="flex:1"><label>Tone</label><select id="gto">${opt({ neutral: 'Balanced', grim: 'Grim', light: 'Light' }, pf.tone)}</select></div></div>
    <div class="row"><div style="flex:1"><label>Detail</label><select id="gd">${opt({ full: 'Full page', short: 'Key fields only' }, pf.detail)}</select></div><div style="flex:1"><label>Universe</label><select id="gu"><option value="">None</option>${unis.map(u => `<option value="${u.id}" ${u.id === pf.universe ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div></div>
    <label class="crow"><input type="checkbox" id="gac" ${pf.ac ? 'checked' : ''}> Avoid clichés</label><div class="mut">Works offline from word banks. It links to assets you already have. Nothing is sent anywhere.</div>
    <div id="gr"></div><div class="row"><button class="btn primary" id="gmk">Make it</button><button class="btn" id="g3">3 ideas</button><button class="btn" id="gsu">🎲 Surprise me</button><button class="btn" data-a="x">Cancel</button></div>`, (s, close) => {
    const opts = () => ({ genre: $('#gg', s).value, tone: $('#gto', s).value, detail: $('#gd', s).value, anticliche: $('#gac', s).checked, universe: $('#gu', s).value || null, prompt: $('#gp', s).value, name: $('#gn', s).value.trim(), assets, selfId: null });
    const save = () => kset('genprefs', { genre: $('#gg', s).value, tone: $('#gto', s).value, detail: $('#gd', s).value, ac: $('#gac', s).checked, universe: $('#gu', s).value });
    const used = () => assets.filter(a => a.type === 'character' && a.color).map(a => a.color);
    const make = async (seed, nm) => {
      save(); const t = $('#gt', s).value, o = opts(); if (nm) o.name = nm; o.seed = seed || Date.now();
      let made;
      if (t.startsWith('b:')) made = G.bundle(t.slice(2), o, uid); else { const g = G.G(Object.assign({ type: t }, o)), a = { id: uid(), type: t, name: '', summary: '', fields: {}, notes: '', aliases: [], universe_id: o.universe, created: now(), updated: now(), links: {}, gen: {} }; G.applyTo(a, g, { usedColors: used(), pal: PocketGuide.PAL }); made = [a]; }
      for (const a of made) { if (a.type === 'character' && !a.color) a.color = PocketGuide.PAL[Math.floor(Math.random() * PocketGuide.PAL.length)]; await put('assets', a); }
      close(); if (pre.stay) { toast((made.length > 1 ? made.length + ' assets' : '“' + made[0].name + '”') + ' created. Find ' + (made.length > 1 ? 'them' : 'it') + ' in Assets.'); } else nav(() => vAsset(made[0].id));
    };
    $('#gmk', s).onclick = () => make(); $('#gsu', s).onclick = () => { $('#gp', s).value = ''; $('#gn', s).value = ''; make(); };
    $('#g3', s).onclick = () => { const t = $('#gt', s).value; if (t.startsWith('b:')) return toast('Bundles are made in one go. Tap “Make it”.'); const cs = G.concepts(Object.assign({ type: t }, opts(), { seed: Date.now() })); $('#gr', s).innerHTML = cs.map((c, i) => `<div class="card"><b>${esc(c.name)}</b><div class="mut">${esc(c.summary)}</div><div class="row"><button class="btn primary" data-pick="${i}">Use this</button></div></div>`).join(''); $('#gr', s).onclick = e => { const b = e.target.closest('[data-pick]'); if (b) { const c = cs[+b.dataset.pick]; make(c.seed, c.name); } }; };
    s.addEventListener('click', e => { if (e.target.dataset.a === 'x') close(); });
  });
}

/* ---------- plot tree */
async function vPlot(wid, tab) {
  const w = await hydrate(await get('works', wid)); if (!w) return pop(); setBar('Plot tree', true);
  const assets = await all('assets'), chars = assets.filter(a => a.type === 'character'), ps = charParts(assets), PP = PocketPlot; S.ptab = tab || S.ptab || 'tree';
  const mentions = (a, t) => { const re = mentionRe(a, ps); if (!re) return 0; re.lastIndex = 0; const m = String(t).match(re); return m ? m.length : 0; };
  const persist = async () => { await (w.lib ? putLib(w) : saveWork(w, false)); };
  if (!w.plot || !w.plot.built) { w.plot = PP.build(w, assets, mentions, w.plot); await persist(); }
  const pl = w.plot, N = Math.max(1, w.chapters.length), col = id => { const a = chars.find(x => x.id === id); return a ? PocketGuide.colorOf(a) : '#8a847b'; }, nm = id => { const a = chars.find(x => x.id === id); return a ? a.name : '?'; };
  const evs = pl.events.slice().sort((a, b) => a.ch - b.ch || (a.kind === 'meeting') - (b.kind === 'meeting'));
  const tabs = [['tree', 'Tree'], ['chars', 'Characters'], ['threads', 'Threads'], ['time', 'Timeline']];
  const head = `<div class="row" style="gap:6px;margin-bottom:8px;flex-wrap:nowrap">${tabs.map(([k, l]) => `<button class="chip ${S.ptab === k ? 'on' : ''}" data-pt="${k}" style="padding:7px 11px;font-size:14px">${l}</button>`).join('')}</div>`;
  const tc = PP.tensionByCh(pl, N), tsvg = (() => { const W = 340, H = 56, x = i => N === 1 ? W / 2 : 4 + i * (W - 8) / (N - 1), y = v => H - 4 - (v / 10) * (H - 10), pts = tc.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' '); return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" style="display:block"><polygon points="${x(0)},${H} ${pts} ${x(N - 1)},${H}" fill="var(--accsoft)"/><polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2"/></svg>`; })();
  const usedIds = [...new Set(evs.flatMap(e => e.who))].sort((a, b) => evs.filter(e => e.who.includes(b)).length - evs.filter(e => e.who.includes(a)).length), lanes = usedIds.slice(0, 5), GW = lanes.length * 18 + 10, hl = S.phl && lanes.includes(S.phl) ? S.phl : null;
  const kindLbl = e => e.kind === 'conflict' ? 'Conflict · ' + (e.status === 'resolved' ? 'resolved' : 'open') : PP.KINDS[e.kind] || e.kind;
  const card = e => { const dim = hl && !e.who.includes(hl); const dots = lanes.map((id, i) => e.who.includes(id) ? `<b style="position:absolute;left:${i * 18 + 3}px;top:16px;width:14px;height:14px;border-radius:50%;background:${col(id)};box-shadow:0 0 0 2px var(--bg)"></b>` : '').join(''), ix = lanes.map((id, i) => e.who.includes(id) ? i : -1).filter(i => i >= 0), bar = ix.length > 1 ? `<i style="position:absolute;left:${ix[0] * 18 + 10}px;width:${(ix[ix.length - 1] - ix[0]) * 18}px;top:22px;height:3px;background:var(--ink);opacity:.5"></i>` : '';
    return `<div class="prow tap" data-e="${e.id}" style="display:flex;gap:10px;opacity:${dim ? .25 : 1}"><div style="position:relative;width:${GW}px;flex:none">${lanes.map((id, i) => `<i style="position:absolute;left:${i * 18 + 9}px;top:0;bottom:0;width:2px;background:${col(id)};opacity:${hl && id !== hl ? .12 : .35}"></i>`).join('')}${bar}${dots}</div><div class="card" style="flex:1;margin:0 0 10px"><b>Ch. ${e.ch} · ${esc(e.title)}</b>${e.text ? `<div style="margin-top:2px">${esc(e.text)}</div>` : ''}<div class="mut" style="font-size:13px;margin-top:4px">${esc(kindLbl(e))}${e.who.length ? ' · ' + e.who.map(id => esc(nm(id).split(' ')[0])).join(', ') : ''} · tension ${e.tension || '–'}</div></div></div>`; };
  let body = '';
  if (S.ptab === 'tree') {
    let lastAct = 0; const rows = evs.map(e => { const a = PP.act(e.ch, N), h = a !== lastAct ? `<div class="mut" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin:14px 0 6px">ACT ${['', 'I · SETUP', 'II · TRIALS', 'III · CLIMAX'][a]}</div>` : ''; lastAct = a; return h + card(e); }).join('');
    body = `<div class="row" style="flex-wrap:wrap;gap:6px;margin:0 0 6px">${lanes.map(id => `<button class="chip" data-hl="${id}" style="padding:5px 12px;font-size:14px;${hl === id ? `background:${col(id)};color:#fff;border-color:${col(id)}` : `border-color:${col(id)};color:${col(id)}`}">${esc(nm(id).split(' ')[0])}</button>`).join('')}${lanes.length ? '<span class="mut" style="font-size:13px;align-self:center">tap a name to follow one thread</span>' : ''}</div>
      <div class="mut" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin:8px 0 2px">TENSION BY CHAPTER</div>${tsvg}${rows || '<p class="mut">Write or import some chapters first, or add an event by hand.</p>'}
      <div class="mut" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin:18px 0 6px">WHAT IF? (NOT IN YOUR STORY)</div>${(pl.branches || []).map(b => `<div class="card" style="border-style:dashed"><b>${esc(b.title)}</b><div class="mut">${esc(b.text || '')}</div><button class="chip" data-bdel="${b.id}" style="padding:3px 10px;font-size:13px">remove</button></div>`).join('')}<div class="row"><button class="btn sm" id="pbadd">＋ Add a branch</button><button class="btn sm" id="pbai">✨ Suggest with AI</button></div><div id="pbo"></div>`;
  } else if (S.ptab === 'chars') {
    const cs = [...new Set(evs.flatMap(e => e.who))].map(id => chars.find(a => a.id === id)).filter(Boolean);
    body = cs.map(a => { const mine = evs.filter(e => e.who.includes(a.id)), c0 = pl.cp[a.id] || {}, f = PocketGuide.effective(a, N - 1).fields || {}, L = a.links || {}, rel = ['allies', 'enemies'].map(k => (L[k] || []).map(nm).filter(x => x !== '?').join(', ') ? k[0].toUpperCase() + k.slice(1) + ': ' + (L[k] || []).map(nm).join(', ') : '').filter(Boolean).join(' · '), loc = (L.location || []).map(id => (assets.find(x => x.id === id) || {}).name).filter(Boolean).join(', ') || f.origin || '';
      const row = (l, v, bad) => v ? `<div class="row" style="gap:10px;margin:3px 0"><span class="mut" style="width:108px;flex:none">${l}</span><span style="${bad ? 'color:var(--bad)' : ''}">${esc(v)}</span></div>` : '';
      return `<div class="card tap" data-cp="${a.id}"><div style="display:flex;align-items:center;gap:8px"><i style="width:12px;height:12px;border-radius:50%;background:${PocketGuide.colorOf(a)}"></i><b style="flex:1;font-size:18px">${esc(a.name)}</b><span class="mut" style="font-size:13px">Ch. ${mine[0].ch}–${mine[mine.length - 1].ch}</span></div><div style="height:6px;border-radius:4px;background:var(--card2);margin:8px 0"><div style="height:6px;border-radius:4px;background:${PocketGuide.colorOf(a)};width:${Math.round(100 * mine[mine.length - 1].ch / N)}%"></div></div>${row('Goal', c0.goal || f.want)}${row('Motive now', c0.motive || f.need)}${row('Knows', c0.knows)}${row('Doesn’t know', c0.doesnt, 1)}${row('Relationships', rel)}${row('Location', loc)}${row('Unresolved', c0.unres)}<div class="mut" style="font-size:12px;margin-top:6px">Tap to edit · in ${mine.length} event${mine.length > 1 ? 's' : ''}</div></div>`; }).join('') || '<p class="mut">No characters found in these chapters yet. Make character assets first.</p>';
  } else if (S.ptab === 'threads') {
    const open = evs.filter(e => e.kind === 'conflict' && e.status !== 'resolved');
    body = `<div class="mut" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin:4px 0 6px">OPEN CONFLICTS</div>${open.map(e => `<div class="card tap" data-e="${e.id}" style="border-color:var(--bad)"><b>Ch. ${e.ch} · ${esc(e.title)}</b><div class="mut">${esc(e.text || '')}</div><div class="mut" style="font-size:13px">open for ${N - e.ch} chapter${N - e.ch === 1 ? '' : 's'}</div></div>`).join('') || '<p class="mut">None open.</p>'}
      <div class="mut" style="font-weight:700;font-size:12px;letter-spacing:.08em;margin:16px 0 6px">MY THREADS AND SETUPS</div>${(pl.threads || []).map(t => `<div class="card" style="${t.done ? 'opacity:.6' : 'border-style:dashed'}"><b>${esc(t.title)}</b><div class="mut" style="font-size:13px">Planted Ch. ${t.ch}${t.done ? ' · paid off Ch. ' + t.done : ' · ' + (N - t.ch) + ' chapters ago, no payoff yet'}</div><div class="row"><button class="chip" data-tdone="${t.id}" style="padding:4px 12px;font-size:13px">${t.done ? 'reopen' : 'mark paid off'}</button><button class="chip" data-tdel="${t.id}" style="padding:4px 12px;font-size:13px">remove</button></div></div>`).join('')}<button class="btn sm" id="ptadd">＋ Add a thread or setup</button>`;
  } else {
    body = evs.map(e => `<div class="lrow tap" data-e="${e.id}"><div class="meta"><div class="t">Ch. ${e.ch} · ${esc(e.title)}</div><div class="m">${esc(kindLbl(e))}</div></div><div style="width:70px;height:6px;border-radius:4px;background:var(--card2)"><div style="height:6px;border-radius:4px;background:var(--acc);width:${(e.tension || 0) * 10}%"></div></div></div>`).join('') || '<p class="mut">Nothing yet.</p>';
  }
  $('#view').innerHTML = head + `<div class="row" style="margin:0 0 8px"><button class="btn sm" id="peadd">＋ Event</button><button class="btn sm" id="pmap">Story map</button><button class="btn sm" id="pout">Outline</button><button class="btn sm" id="prb">↻ Rebuild from chapters</button></div>` + body + '<p class="mut" style="font-size:13px">Built from your chapters on this phone. Anything you edit or add is kept when you rebuild.</p>';
  $$('[data-pt]').forEach(b => b.onclick = () => vPlot(wid, b.dataset.pt)); $$('[data-hl]').forEach(b => b.onclick = () => { S.phl = S.phl === b.dataset.hl ? null : b.dataset.hl; vPlot(wid); });
  $$('[data-e]').forEach(r => r.onclick = () => eventSheet(w, pl.events.find(e => e.id === r.dataset.e), chars, persist, () => vPlot(wid)));
  $('#peadd').onclick = () => eventSheet(w, { id: uid(), ch: N, title: '', text: '', kind: 'event', who: [], tension: 5, manual: true, _new: true }, chars, persist, () => vPlot(wid));
  $('#pmap').onclick = () => nav(() => vMap(wid)); $('#pout').onclick = () => nav(() => vOutline(wid));
  $('#prb').onclick = async () => { w.plot = PP.build(w, assets, mentions, w.plot); await persist(); toast('Rebuilt. Your edits were kept.'); vPlot(wid); };
  $$('[data-cp]').forEach(r => r.onclick = () => { const a = chars.find(x => x.id === r.dataset.cp), c0 = pl.cp[a.id] || {}; modal(`<h2>${esc(a.name)}</h2>${[['goal', 'Goal'], ['motive', 'Motive now'], ['knows', 'Knows'], ['doesnt', 'Doesn’t know'], ['unres', 'Unresolved']].map(([k, l]) => `<label>${l}</label><input type="text" data-k="${k}" value="${esc(c0[k] || '')}">`).join('')}<div class="row" style="margin-top:12px"><button class="btn primary" id="cps">Save</button><button class="btn" data-a="x">Cancel</button></div>`, (s, close) => { s.onclick = e => { if (e.target.dataset.a) close(); }; $('#cps', s).onclick = async () => { const o = {}; $$('[data-k]', s).forEach(i => { o[i.dataset.k] = i.value.trim(); }); pl.cp[a.id] = o; await persist(); close(); vPlot(wid); }; }); });
  $$('[data-tdone]').forEach(b => b.onclick = async () => { const t = pl.threads.find(x => x.id === b.dataset.tdone); t.done = t.done ? 0 : N; await persist(); vPlot(wid); });
  $$('[data-tdel]').forEach(b => b.onclick = async () => { pl.threads = pl.threads.filter(x => x.id !== b.dataset.tdel); await persist(); vPlot(wid); });
  if ($('#ptadd')) $('#ptadd').onclick = async () => { const t = await ask('New thread or setup', 'e.g. Who lit the fire?'); if (t) { pl.threads.push({ id: uid(), title: t.slice(0, 120), ch: N, done: 0 }); await persist(); vPlot(wid); } };
  $$('[data-bdel]').forEach(b => b.onclick = async () => { pl.branches = pl.branches.filter(x => x.id !== b.dataset.bdel); await persist(); vPlot(wid); });
  if ($('#pbadd')) $('#pbadd').onclick = async () => { const t = await ask('What if…', 'Describe the branch', '', true); if (t) { pl.branches.push({ id: uid(), title: t.split(/[.!?\n]/)[0].slice(0, 70), text: t.slice(0, 400) }); await persist(); vPlot(wid); } };
  if ($('#pbai')) $('#pbai').onclick = async () => {
    const box = $('#pbo'); const st = working(box, 'Thinking up branches'); try { const sum = evs.slice(-12).map(e => `Ch ${e.ch} ${e.title}${e.text ? ': ' + e.text : ''}`).join('\n'), open = evs.filter(e => e.kind === 'conflict' && e.status !== 'resolved').map(e => e.title).join(', ');
      const d = await cloud({ prompt: `Here is how the story has gone so far:\n${sum}\nOpen conflicts: ${open || 'none'}.\nSuggest 3 different, surprising but fitting next story beats (what could happen next). One or two sentences each, numbered 1) 2) 3).`, context: await ctxFor(w, null, true), max_tokens: 500 }); st(); splitIdeas(d.text).slice(0, 3).forEach(x => pl.branches.push({ id: uid(), title: x.split(/[.!?]/)[0].slice(0, 70), text: x.slice(0, 400) })); await persist(); vPlot(wid); } catch (e) { st(); errBox(box, e); }
  };
}
async function vMap(wid) {
  const w = await hydrate(await get('works', wid)); if (!w) return pop(); setBar('Story map', true);
  const assets = await all('assets'), chars = assets.filter(a => a.type === 'character'), ps = charParts(assets), PP = PocketPlot, PM = PocketMap;
  const mentions = (a, t) => { const re = mentionRe(a, ps); if (!re) return 0; re.lastIndex = 0; const m = String(t).match(re); return m ? m.length : 0; };
  const persist = async () => { await (w.lib ? putLib(w) : saveWork(w, false)); };
  if (!w.plot || !w.plot.built) { w.plot = PP.build(w, assets, mentions, w.plot); await persist(); }
  const pl = w.plot, N = PM.NAMES.length, V = { style: Math.min(N - 1, Math.max(0, pl.mapStyle || 0)), k: 1, x: 0, y: 0, labels: true, hideWorld: false, lay: null };
  const hlId = () => { const a = chars.find(x => x.id === S.phl); return a ? a.id : null; };
  $('#view').innerHTML = `<div id="msw" style="touch-action:pan-y;user-select:none;display:flex;align-items:center;justify-content:center;gap:5px;padding:6px 0 8px"></div>
    <div id="mhl" class="row" style="flex-wrap:wrap;gap:6px;margin:0 0 8px"></div>
    <div id="mv" style="position:relative;height:calc(100vh - 430px);min-height:280px;border:1px solid var(--line);border-radius:16px;overflow:hidden;touch-action:none"><div id="mc" style="position:absolute;left:0;top:0;transform-origin:0 0"></div><svg id="mm" style="position:absolute;right:8px;bottom:8px;width:92px;border-radius:8px;background:rgba(255,255,255,.82);border:1px solid var(--line)"></svg></div>
    <div class="row" style="gap:6px;margin:8px 0;flex-wrap:wrap"><button class="btn sm" id="mfit">Fit</button><button class="btn sm" id="mhere">Here</button><button class="btn sm" id="mfind">Find</button><button class="btn sm" id="mview">View</button><button class="btn sm" id="mexp">Export PNG</button><button class="btn sm" id="mout">Outline</button></div>
    <p class="mut" style="font-size:13px">Slide on the style name, or swipe with two fingers on the map, to change style. Pinch to zoom. Tap a dot to edit that event.</p><div style="height:90px"></div>`;
  const mv = $('#mv'), mc = $('#mc'), mm = $('#mm');
  const colorOf = a => PocketGuide.colorOf(a);
  const apply = () => { mc.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.k})`; minimap(); };
  const clamp = () => { const L = V.lay, vw = mv.clientWidth, vh = mv.clientHeight, cw = L.w * V.k, ch = L.h * V.k; V.x = cw <= vw ? (vw - cw) / 2 : Math.min(40, Math.max(vw - cw - 40, V.x)); V.y = ch <= vh ? (vh - ch) / 2 : Math.min(40, Math.max(vh - ch - 40, V.y)); };
  const zoomAt = (px, py, nk) => { nk = Math.min(3, Math.max(.2, nk)); V.x = px - (px - V.x) * nk / V.k; V.y = py - (py - V.y) * nk / V.k; V.k = nk; clamp(); apply(); };
  const centre = (nx, ny) => { V.x = mv.clientWidth / 2 - nx * V.k; V.y = mv.clientHeight / 2 - ny * V.k; clamp(); apply(); };
  const fit = () => { const L = V.lay; V.k = Math.min(3, Math.max(.2, Math.min(mv.clientWidth / L.w, mv.clientHeight / L.h) * .96)); V.x = V.y = 0; clamp(); apply(); };
  const latest = () => { const L = V.lay; if (!L.nodes.length) return null; const eid = pl.events.slice().sort((a, b) => b.ch - a.ch).map(e => e.id).find(id => L.nodes.some(n => n.id === id)); return L.nodes.filter(n => n.id === eid)[0]; };
  const here = () => { const n = latest(); if (!n) return fit(); V.k = Math.max(V.k, .8); centre(n.x, n.y); };
  function minimap() {
    const L = V.lay, vw = mv.clientWidth, vh = mv.clientHeight; if (!L) return; const sc = 92 / L.w, H = Math.max(30, Math.round(L.h * sc));
    mm.setAttribute('viewBox', `0 0 ${L.w} ${L.h}`); mm.style.height = H + 'px'; mm.style.display = L.empty ? 'none' : 'block';
    mm.innerHTML = L.nodes.map(n => `<circle cx="${n.x.toFixed(0)}" cy="${n.y.toFixed(0)}" r="${Math.max(6, L.w / 70)}" fill="${n.color}"/>`).join('') + `<rect x="${(-V.x / V.k).toFixed(0)}" y="${(-V.y / V.k).toFixed(0)}" width="${(vw / V.k).toFixed(0)}" height="${(vh / V.k).toFixed(0)}" fill="rgba(217,80,42,.1)" stroke="#d9502a" stroke-width="${Math.max(2, L.w / 150)}"/>`;
  }
  function draw(refit) {
    V.lay = PM.layout(V.style, pl.events, chars, colorOf, { hl: hlId(), labels: V.labels, hideWorld: V.hideWorld }); const L = V.lay;
    mv.style.background = L.bgc && !L.dark ? L.bg : L.bg; mc.style.width = L.w + 'px'; mc.style.height = L.h + 'px';
    mc.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" id="msvg" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}" font-family="-apple-system,system-ui,sans-serif">${L.empty ? `<text x="${L.w / 2}" y="${L.h / 2}" text-anchor="middle" font-size="15" fill="#9a9288">No events yet. Write chapters or add events in the Plot tree.</text>` : L.svg}</svg>`;
    if (refit) { fit(); if (V.k < .6 && !L.empty) here(); } else { clamp(); apply(); }
    chips(); head();
  }
  function chips() {
    const cnt = {}; pl.events.forEach(e => e.who.forEach(id => { cnt[id] = (cnt[id] || 0) + 1; }));
    const ids = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 6).filter(id => chars.some(a => a.id === id)), hl = hlId();
    $('#mhl').innerHTML = ids.map(id => { const a = chars.find(x => x.id === id), c = colorOf(a); return `<button class="chip" data-mh="${id}" style="padding:5px 12px;font-size:14px;${hl === id ? `background:${c};color:#fff;border-color:${c}` : `border-color:${c};color:${c}`}">${esc(a.name.split(' ')[0])}</button>`; }).join('') + (ids.length ? '<span class="mut" style="font-size:13px;align-self:center">tap a name to follow one thread</span>' : '');
    $$('[data-mh]').forEach(b => b.onclick = () => { S.phl = S.phl === b.dataset.mh ? null : b.dataset.mh; draw(false); });
  }
  function head() {
    const dot = i => `<span data-s="${i}" style="padding:8px 1px;cursor:pointer"><i style="display:block;width:6px;height:6px;border-radius:50%;background:#c9c2b8"></i></span>`;
    let l = '', r = ''; for (let i = 0; i < V.style; i++) l += dot(i); for (let i = V.style + 1; i < N; i++) r += dot(i);
    $('#msw').innerHTML = `${l}<b style="font-size:20px;margin:0 6px;min-width:70px;text-align:center">${PM.NAMES[V.style]}</b>${r}`;
    $$('#msw [data-s]').forEach(d => d.onclick = () => setStyle(+d.dataset.s));
  }
  async function setStyle(i) { i = Math.min(N - 1, Math.max(0, i)); if (i === V.style) return; V.style = i; pl.mapStyle = i; draw(true); try { await persist(); } catch (e) { } }
  /* one-finger slide on the style name */
  { const sw = $('#msw'); let x0 = null; sw.onpointerdown = e => { x0 = e.clientX; }; sw.onpointerup = sw.onpointercancel = e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 28) setStyle(V.style + (dx < 0 ? 1 : -1)); }; }
  /* gestures on the map */
  const P = new Map(); let g = null;
  const ctr = () => { const a = [...P.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; };
  mv.onpointerdown = e => { if (e.target.closest('#mm')) return; mv.setPointerCapture(e.pointerId); const r = mv.getBoundingClientRect(); P.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top }); if (P.size === 1) g = { t: 'one', sx: e.clientX, sy: e.clientY, moved: 0, ox: V.x, oy: V.y }; else if (P.size === 2) { const c = ctr(); g = { t: 'two', c0: c, k0: V.k, x0: V.x, y0: V.y, swiped: false, pinch: false }; } };
  mv.onpointermove = e => { if (!P.has(e.pointerId) || !g) return; const r = mv.getBoundingClientRect(); P.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (g.t === 'one' && P.size === 1) { const dx = e.clientX - g.sx, dy = e.clientY - g.sy; g.moved = Math.max(g.moved, Math.hypot(dx, dy)); if (g.moved > 6) { V.x = g.ox + dx; V.y = g.oy + dy; clamp(); apply(); } }
    else if (g.t === 'two' && P.size === 2) { const c = ctr(), ratio = c.d / g.c0.d, dx = c.x - g.c0.x, dy = c.y - g.c0.y;
      if (!g.pinch && !g.swiped && Math.abs(ratio - 1) < .2 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { g.swiped = true; setStyle(V.style + (dx < 0 ? 1 : -1)); }
      else if (!g.swiped && (g.pinch || Math.abs(ratio - 1) >= .2)) { g.pinch = true; const nk = Math.min(3, Math.max(.2, g.k0 * ratio)); V.x = c.x - (g.c0.x - g.x0) * nk / g.k0; V.y = c.y - (g.c0.y - g.y0) * nk / g.k0; V.k = nk; clamp(); apply(); } } };
  const up = e => { const was = g; P.delete(e.pointerId); if (!was) return; if (was.t === 'one' && was.moved <= 6 && P.size === 0) tap(e); if (P.size === 0) g = null; else if (P.size === 1) { const p = [...P.values()][0]; const r = mv.getBoundingClientRect(); g = { t: 'one', sx: p.x + r.left, sy: p.y + r.top, moved: 99, ox: V.x, oy: V.y }; } };
  mv.onpointerup = up; mv.onpointercancel = up;
  mv.addEventListener('wheel', e => { e.preventDefault(); const r = mv.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, V.k * Math.exp(-e.deltaY * .0016)); }, { passive: false });
  const done = () => { draw(false); };
  function tap(e) {
    const r = mv.getBoundingClientRect(), mx = (e.clientX - r.left - V.x) / V.k, my = (e.clientY - r.top - V.y) / V.k, reach = 26 / V.k; let best = null, bd = reach;
    V.lay.nodes.forEach(n => { const d = Math.hypot(n.x - mx, n.y - my); if (d < bd) { bd = d; best = n; } });
    if (best) eventSheet(w, pl.events.find(x => x.id === best.id), chars, persist, done);
  }
  mm.onpointerdown = e => { const r = mm.getBoundingClientRect(), L = V.lay; centre((e.clientX - r.left) / r.width * L.w, (e.clientY - r.top) / r.height * L.h); };
  $('#mout').onclick = () => nav(() => vOutline(wid)); $('#mfit').onclick = fit; $('#mhere').onclick = here;
  $('#mfind').onclick = async () => { const q = (await ask('Find an event', 'A word from its title or text')) || ''; if (!q.trim()) return; const t = q.trim().toLowerCase(), hit = pl.events.filter(e => (e.title + ' ' + (e.text || '')).toLowerCase().includes(t)); if (!hit.length) return toast('Nothing matches “' + q.trim() + '”.', true); const n = V.lay.nodes.find(n => n.id === hit[0].id); if (!n) return toast('That event is hidden by the View settings.', true); V.k = Math.max(V.k, 1); centre(n.x, n.y); toast(hit.length + ' match' + (hit.length > 1 ? 'es' : '') + (hit.length > 1 ? '. Showing the first.' : '.')); };
  $('#mview').onclick = () => modal(`<h2>View</h2><label class="crow"><input type="checkbox" id="vl" ${V.labels ? 'checked' : ''}> Show event names</label><label class="crow"><input type="checkbox" id="vw" ${V.hideWorld ? 'checked' : ''}> Hide world reactions</label><div class="row" style="margin-top:14px"><button class="btn primary" id="vok">Done</button></div>`, (s, close) => { $('#vok', s).onclick = () => { V.labels = $('#vl', s).checked; V.hideWorld = $('#vw', s).checked; close(); draw(false); }; });
  $('#mexp').onclick = async () => {
    const L = V.lay; if (L.empty) return toast('Nothing to export yet.', true); try {
      const sc = Math.min(2, 4000 / Math.max(L.w, L.h)), svg = $('#msvg').outerHTML.replace('<svg ', `<svg style="background:${L.dark ? '#0e1128' : (L.bgc || '#faf8f4')}" `), url = URL.createObjectURL(new Blob([svg.replace(/^<svg /, '<svg ')], { type: 'image/svg+xml' })), im = new Image();
      await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); const cv = document.createElement('canvas'); cv.width = Math.round(L.w * sc); cv.height = Math.round(L.h * sc); const cx = cv.getContext('2d'); cx.fillStyle = L.dark ? '#0e1128' : (L.bgc || '#faf8f4'); cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/png')); if (!blob) throw new Error('x'); const r = await deliver(blob, (w.title || 'story').replace(/[^\w\- ]+/g, '').trim() + ' map ' + PM.NAMES[V.style] + '.png', 'image/png'); if (r !== 'cancel') toast(r === 'shared' ? 'Shared.' : 'Saved as an image.');
    } catch (e) { toast('Couldn’t make the image on this device.', true); }
  };
  draw(true);
}

/* ---------- outline: major events by arc and chapter, with AI fill-in */
async function vOutline(wid) {
  const w = await hydrate(await get('works', wid)); if (!w) return pop(); setBar('Outline', true);
  const assets = await all('assets'), chars = assets.filter(a => a.type === 'character'), ps = charParts(assets), PP = PocketPlot;
  const mentions = (a, t) => { const re = mentionRe(a, ps); if (!re) return 0; re.lastIndex = 0; const m = String(t).match(re); return m ? m.length : 0; };
  const persist = async () => { await (w.lib ? putLib(w) : saveWork(w, false)); };
  if (!w.plot || !w.plot.built) { w.plot = PP.build(w, assets, mentions, w.plot); await persist(); } const pl = w.plot; pl.arcs = pl.arcs || [];
  const major = S.omajor !== false, col = id => { const a = chars.find(x => x.id === id); return a ? PocketGuide.colorOf(a) : '#999'; };
  const N = w.chapters.length, row = r => `<div class="card" style="padding:12px 14px;margin:0 0 8px"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div style="min-width:0"><b>Chapter ${r.n}</b>${r.c && r.c.title ? ' <span class="mut">· ' + esc(r.c.title) + '</span>' : ''}</div><button class="btn sm" data-addc="${r.n}">＋ Event</button></div>`
    + (r.events.length ? r.events.map(e => `<div class="lrow tap" data-ev="${e.id}" style="padding:8px 0;border-top:1px solid var(--line)"><div class="meta"><div class="t" style="font-size:15px">${esc(e.title)}</div>${e.text ? `<div class="m" style="white-space:normal">${esc(e.text.slice(0, 120))}</div>` : ''}</div><div style="display:flex;gap:3px;flex:none">${(e.who || []).slice(0, 4).map(id => `<i style="width:9px;height:9px;border-radius:50%;background:${col(id)}"></i>`).join('')}</div></div>`).join('') : `<div class="mut" style="font-size:13px;margin-top:6px">${major ? 'No major events here yet.' : 'No events here yet.'} Tap ＋ Event, write a line about what happens, and the AI can fill in the rest.</div>`) + '</div>';
  const groups = PP.outline(w, pl, major);
  $('#view').innerHTML = `<div class="row" style="margin:12px 0 10px;gap:6px;flex-wrap:nowrap"><button class="btn sm" id="oarc">＋ Arc</button><button class="chip ${major ? 'on' : ''}" id="omj" style="padding:6px 14px;font-size:14px">Major only</button><button class="btn sm" id="ocp">Copy outline</button></div>`
    + (N ? groups.map(g => `<div style="margin:16px 0 8px;display:flex;align-items:baseline;gap:8px"><h3 style="margin:0;font-size:18px">${g.arc ? esc(g.arc.name) : 'Other chapters'}</h3>${g.arc ? `<span class="mut">Ch. ${g.arc.from}–${g.arc.to}</span><button class="plink" data-arc="${g.arc.id}" style="margin-left:auto">Edit</button>` : ''}</div>` + (g.rows.length ? g.rows.map(row).join('') : '<p class="mut">All of these chapters are in an earlier arc.</p>')).join('') : '<p class="mut">This story has no chapters yet.</p>') + '<div style="height:90px"></div>';
  const redo = () => vOutline(wid);
  $$('[data-ev]').forEach(b => b.onclick = () => eventSheet(w, pl.events.find(x => x.id === b.dataset.ev), chars, persist, redo));
  $$('[data-addc]').forEach(b => b.onclick = () => eventSheet(w, { id: uid(), ch: +b.dataset.addc, title: '', text: '', kind: 'event', who: [], tension: 5, manual: true, major: true, _new: true }, chars, persist, redo));
  $('#omj').onclick = () => { S.omajor = !major; redo(); };
  $('#ocp').onclick = async () => { const t = PP.outlineText(w, pl, chars, major); try { if (navigator.share) { await navigator.share({ title: w.title + ' outline', text: t }); } else { await navigator.clipboard.writeText(t); toast('Outline copied'); } } catch (e) { try { await navigator.clipboard.writeText(t); toast('Outline copied'); } catch (e2) { toast('Could not copy here.', true); } } };
  const arcSheet = arc => { const isNew = !arc; arc = arc || { id: uid(), name: '', from: 1, to: Math.max(1, N) }; modal(`<h2>${isNew ? 'New arc' : 'Edit arc'}</h2><label>Name</label><input type="text" id="an1" value="${esc(arc.name)}" placeholder="e.g. The journey begins"><div class="row"><div style="flex:1"><label>From chapter</label><input type="number" id="af" min="1" max="${N}" value="${arc.from}"></div><div style="flex:1"><label>To chapter</label><input type="number" id="at1" min="1" max="${N}" value="${arc.to}"></div></div><div class="row" style="margin-top:14px;gap:18px"><button class="plink" id="adl2" style="margin-right:auto;${isNew ? 'display:none' : ''}">Delete</button><button class="plink" data-a="x">Cancel</button><button class="plink" id="asv2" style="color:var(--ink);font-weight:700">Save</button></div>`, (s, close) => {
      s.onclick = e => { if (e.target.dataset.a) close(); }; $('#asv2', s).onclick = async () => { const nm = $('#an1', s).value.trim(); if (!nm) return toast('Give the arc a name.', true); let f = Math.max(1, Math.min(N, +$('#af', s).value || 1)), t = Math.max(1, Math.min(N, +$('#at1', s).value || N)); if (t < f) { const x = f; f = t; t = x; } Object.assign(arc, { name: nm.slice(0, 60), from: f, to: t }); if (isNew) pl.arcs.push(arc); await persist(); close(); redo(); };
      $('#adl2', s).onclick = async () => { pl.arcs = pl.arcs.filter(x => x.id !== arc.id); await persist(); close(); redo(); }; }); };
  $('#oarc').onclick = () => N ? arcSheet(null) : toast('Add a chapter first.', true); $$('[data-arc]').forEach(b => b.onclick = () => arcSheet(pl.arcs.find(x => x.id === b.dataset.arc)));
}
function eventSheet(w, e, chars, persist, done) {
  if (!e) return; const K = PocketPlot.KINDS, f = (k, l, area) => area ? `<label>${l}</label><textarea data-k="${k}" style="min-height:54px">${esc(e[k] || '')}</textarea>` : `<label>${l}</label><input type="text" data-k="${k}" value="${esc(e[k] || '')}">`;
  modal(`<h2>${e._new ? 'New event' : 'Ch. ' + e.ch + ' · ' + esc(e.title)}</h2><div class="row"><div style="flex:1"><label>Chapter</label><input type="number" id="ech" min="1" value="${e.ch}"></div><div style="flex:2"><label>Kind</label><select id="ek">${Object.keys(K).map(k => `<option value="${k}" ${k === e.kind ? 'selected' : ''}>${K[k]}</option>`).join('')}</select></div></div>${f('title', 'Title')}${f('text', 'What happens', 1)}
    <label>Who is in it</label><div class="row" style="flex-wrap:wrap;gap:6px">${chars.map(a => `<label class="crow"><input type="checkbox" data-w="${a.id}" ${e.who.includes(a.id) ? 'checked' : ''}> ${esc(a.name.split(' ')[0])}</label>`).join('') || '<span class="mut">No characters yet.</span>'}</div>
    <label>Tension (1 calm – 10 peak): <b id="etv">${e.tension || 5}</b></label><input type="range" id="et" min="1" max="10" value="${e.tension || 5}">
    ${f('cause', 'Because (cause)', 1)}${f('effect', 'Therefore (consequence)', 1)}${f('stakes', 'Stakes', 1)}${f('world', 'How the world reacts', 1)}${f('resolution', 'Possible resolution', 1)}${f('questions', 'Open questions', 1)}
    <label class="crow" style="margin-top:12px"><input type="checkbox" id="emj" ${PocketPlot.isMajor(e) ? 'checked' : ''}> Major event (shows in the outline)</label>
    ${e.kind === 'conflict' ? `<label>Conflict status</label><select id="est"><option value="open" ${e.status !== 'resolved' ? 'selected' : ''}>Open</option><option value="resolved" ${e.status === 'resolved' ? 'selected' : ''}>Resolved</option></select>` : ''}
    <div class="row" style="margin-top:14px"><button class="btn" id="eai">✨ Fill in details with AI</button></div><div class="mut" id="eaist" style="font-size:13px;margin-top:6px">Write or highlight what happens, then let the AI fill in the rest. Your own words are kept.</div><div class="row" style="margin-top:14px"><button class="btn primary" id="esv">Save</button>${e._new ? '' : '<button class="btn" id="esh">📍 Open chapter</button><button class="btn danger" id="edl">Delete</button>'}<button class="btn" data-a="x">Cancel</button></div>`, (s, close) => {
    s.onclick = x => { if (x.target.dataset.a) close(); }; $('#et', s).oninput = x => { $('#etv', s).textContent = x.target.value; };
    $('#eai', s).onclick = async () => { const val = k => ($(`[data-k="${k}"]`, s) || {}).value || '', n = Math.max(1, +$('#ech', s).value || 1), c = w.chapters[n - 1] || {}, txt = val('text') || val('title');
      if (!txt.trim()) return toast('Write a few words about what happens first.', true); const st = $('#eaist', s), stop = working(st, 'Filling in'); $('#eai', s).disabled = true;
      try { const body = String(c.text || ''), at = txt.length > 12 ? body.indexOf(txt.slice(0, Math.min(40, txt.length))) : -1, ex = at >= 0 ? body.slice(Math.max(0, at - 1400), at + 1800) : body.slice(0, 3200);
        const mentioned = chars.filter(a => { const re = mentionRe(a, charParts(chars)); if (!re) return false; re.lastIndex = 0; return re.test(body + ' ' + txt); }), facts = mentioned.slice(0, 5).map(a => PocketGuide.facts(a, chars, n - 1, 500)).join('\n');
        const d = await cloud({ prompt: PocketPlot.fillPrompt({ ch: n, title: w.title, text: txt, excerpt: ex, chars: chars, facts: facts }), context: '', max_tokens: 800 }); stop();
        const r = PocketPlot.parseFill(d.text, chars); if (!r) { st.textContent = 'The AI answered in a way I could not read. Try again.'; $('#eai', s).disabled = false; return; }
        let filled = 0; ['title', 'text', 'cause', 'effect', 'stakes', 'world', 'resolution', 'questions'].forEach(k => { const i = $(`[data-k="${k}"]`, s); if (i && r[k] && !i.value.trim()) { i.value = r[k]; filled++; } });
        if (r.kind && $('#ek', s).value === 'event') { $('#ek', s).value = r.kind; } if (r.who && r.who.length && !$$('[data-w]', s).some(i => i.checked)) { $$('[data-w]', s).forEach(i => { i.checked = r.who.includes(i.dataset.w); }); filled++; }
        if (r.tension && +$('#et', s).value === 5) { $('#et', s).value = r.tension; $('#etv', s).textContent = r.tension; }
        st.textContent = filled ? 'Filled in ' + filled + ' detail' + (filled > 1 ? 's' : '') + '. Read it over, then Save.' : 'Everything was already filled, so nothing changed.'; $('#eai', s).disabled = false;
      } catch (er) { stop(); st.textContent = ''; $('#eai', s).disabled = false; errBox(st, er); } };
    if (e._autofill) { delete e._autofill; setTimeout(() => $('#eai', s) && $('#eai', s).click(), 150); }
    $('#esv', s).onclick = async () => { $$('[data-k]', s).forEach(i => { e[i.dataset.k] = i.value.trim(); }); if (!e.title) return toast('Give it a title.', true); e.ch = Math.max(1, +$('#ech', s).value || 1); e.kind = $('#ek', s).value; e.who = $$('[data-w]', s).filter(i => i.checked).map(i => i.dataset.w); e.tension = +$('#et', s).value; if ($('#est', s)) e.status = $('#est', s).value; e.major = $('#emj', s).checked; e.edited = true; if (e._new) { delete e._new; w.plot.events.push(e); } await persist(); close(); done(); };
    if ($('#edl', s)) $('#edl', s).onclick = async () => { w.plot.events = w.plot.events.filter(x => x.id !== e.id); if (e.ak) { w.plot.hidden = (w.plot.hidden || []).concat(e.ak); } await persist(); close(); done(); };
    if ($('#esh', s)) $('#esh', s).onclick = () => { const c = w.chapters[e.ch - 1]; close(); if (c) jumpTo(w.id, c.id, ''); };
  });
}
function promptBuilder(a, unis) {
  const u = unis.find(x => x.id === a.universe_id) || {}, f = a.fields || {};
  const look = [a.summary, f.appearance, f.age && (a.type === 'character' ? 'age ' + f.age : ''), f.description, f.kind].filter(Boolean).join(', ').replace(/\s+/g, ' ');
  const style = u.art_style || 'consistent illustration style'; const neg = 'extra fingers, deformed hands, extra limbs, fused fingers, bad anatomy, blurry, text, watermark' + (u.art_negative ? ', ' + u.art_negative : '');
  const mk = g => g === 'midjourney' ? `${a.name}, ${look}, ${style} --no ${neg.replace(/, /g, ', ')} --ar 2:3` : g === 'natural' ? `Draw ${a.name}: ${look}. Style: ${style}. Anatomically correct hands with exactly five fingers; no text or watermark.` : `${a.name}, ${look}, ${style}, highly detailed, consistent character design\nNegative prompt: ${neg}`;
  modal(`<h2>Image prompt</h2><label>For</label><select id="pg"><option value="sd">Stable Diffusion</option><option value="midjourney">Midjourney</option><option value="natural">Plain sentence (ChatGPT, etc.)</option></select><pre class="prompt" id="pt"></pre>
    <div class="note">Built from this asset’s own details, with no AI and no internet. For a richer prompt written by your laptop’s AI, queue one from a chapter (Ask the laptop).</div><div class="row"><button class="btn primary" id="pc">Copy</button><button class="btn" data-a="x">Close</button></div>`,
    (s, close) => { const dr = () => { $('#pt', s).textContent = mk($('#pg', s).value); }; dr(); $('#pg', s).onchange = dr;
      $('#pc', s).onclick = async () => { try { await navigator.clipboard.writeText($('#pt', s).textContent); toast('Copied'); } catch (e) { toast('Press and hold the text to copy.', true); } }; s.onclick = e => { if (e.target.dataset.a) close(); }; });
}


/* ---------- live cloud writing (needs Cloud brain set up under More) */
async function cloud(body) {
  const cl = await kget('cloud', {});
  if (!cl.url || !cl.token) { const e = new Error('Set up the Cloud brain first: More, then Cloud brain.'); e.setup = true; throw e; }
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 150000);
  try {
    const r = await fetch(cl.url + '/v1/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cl.token }, body: JSON.stringify(body), signal: ac.signal });
    let d = {}; try { d = await r.json(); } catch (e) { }
    if (!r.ok) throw new Error(d.error || ('The cloud answered with an error (' + r.status + ').'));
    return d;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('The cloud took too long. Wait a minute and try again.');
    if (e instanceof TypeError) throw new Error('Couldn’t reach the cloud. Check your connection. If it was asleep, wait a minute and try again.');
    throw e;
  } finally { clearTimeout(to); }
}
function working(el, what) {
  let n = 0; el.innerHTML = `<div class="note">${esc(what)}… <b id="wsec">0</b>s<br><span class="mut">The first request after a quiet spell can take about a minute while the free cloud wakes up.</span></div>`;
  const t = setInterval(() => { n++; const b = $('#wsec'); if (b) b.textContent = n; else clearInterval(t); }, 1000); return () => clearInterval(t);
}
/* ---------- Style Lab: learn how a book is written (measurements only; the book's text is never kept) */
const HUMAN = 'Sound human, not machine-written. Vary sentence length and rhythm. Prefer concrete, specific detail over vague abstraction. Let people talk in uneven, interrupted, imperfect ways, and use contractions in dialogue. Show feeling through action and subtext instead of naming it. Avoid stock phrases and clichés (a shiver ran down, little did they know, testament to, tapestry, in the realm of, heart pounding). Do not end paragraphs with a neat moral or summary line. Do not start several sentences in a row the same way. Skip filler like "suddenly". Do not group things in threes by reflex. Leave some things unsaid.';
async function styleFor(w) {
  const parts = [];
  if (w && w.tone) parts.push(w.tone);
  if (w && w.style_id) { const s = (await kget('styles', [])).find(x => x.id === w.style_id); if (s) parts.push(`Write in the manner of this measured style ("${s.name}"): ${s.guide}`); }
  if (w && w.art_style) parts.push('Visual style: ' + w.art_style);
  if (await kget('human', true)) parts.push(HUMAN);
  return parts.join('\n\n');
}
const stripHtml = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|h\d|li)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;|&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"').replace(/&#8217;|&rsquo;|&apos;/g, '’').replace(/&#?\w+;/g, ' ');
async function unzip(buf, want) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('That file is not a valid book.');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [], dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cm = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cm;
    if (!want(name)) continue;
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), data = u8.subarray(start, start + csize); let bytes;
    if (method === 0) bytes = data;
    else if (method === 8) bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else continue;
    out.push({ name, text: dec.decode(bytes) });
  }
  return out;
}
async function readBook(f) {
  const ext = (f.name.split('.').pop() || '').toLowerCase();
  if (['txt', 'md', 'text'].includes(ext)) return await f.text();
  if (['html', 'htm', 'xhtml'].includes(ext)) return stripHtml(await f.text());
  if (ext === 'epub' || ext === 'docx') {
    if (!window.DecompressionStream) throw new Error('This phone’s browser is too old to open ' + ext.toUpperCase() + ' files here. Save the book as TXT, or update iOS.');
    if (ext === 'docx') { const es = await unzip(await f.arrayBuffer(), n => n === 'word/document.xml'); if (!es.length) throw new Error('Could not find the text in that DOCX.'); return stripHtml(es[0].text.replace(/<\/w:p>/g, '\n').replace(/<w:tab\/>/g, ' ')); }
    const es = (await unzip(await f.arrayBuffer(), n => /\.(x?html?)$/i.test(n) && !/(^|\/)(nav|toc|cover|titlepage)[^/]*$/i.test(n))).sort((a, b) => a.name < b.name ? -1 : 1);
    if (!es.length) throw new Error('Could not find the text in that EPUB.'); return es.map(x => stripHtml(x.text)).join('\n');
  }
  throw new Error('PDF, MOBI and other formats can’t be read on the phone. Save the book as EPUB, DOCX or TXT first (the free Calibre app converts them), or use the laptop app’s Style Lab.');
}
function analyzeStyle(raw) {
  const t = raw.replace(/\r/g, '').replace(/[ \t ]+/g, ' '), wc = s => (s.match(/\S+/g) || []).length;
  const paras = t.split(/\n+/).map(s => s.trim()).filter(s => s.length > 1), sents = [];
  for (const p of paras) for (const s of (p.match(/[^.!?…]+(?:[.!?…]+["”’')\]]*|$)/g) || [])) { const x = s.trim(); if (x.length > 1) sents.push(x); }
  const lens = sents.map(wc).filter(n => n > 0), n = lens.length; if (n < 40) return null;
  const mean = lens.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / n), share = f => lens.filter(f).length / n;
  const toks = t.toLowerCase().match(/[a-z]+(?:['’][a-z]+)?/g) || [], total = toks.length; if (total < 800) return null;
  const rate = (re, per) => toks.filter(w => re.test(w)).length / total * per;
  const past = toks.filter(w => /^(was|were|had|did|said|went|came|looked|felt|knew|thought)$/.test(w)).length, pres = toks.filter(w => /^(is|are|am|has|does|says|goes|comes|looks|feels|knows|thinks)$/.test(w)).length;
  const first = toks.filter(w => /^(i|me|my|we|our|myself)$/.test(w)).length, third = toks.filter(w => /^(he|she|they|his|her|their|him|them)$/.test(w)).length;
  const dlg = (t.match(/["“][^"”\n]{1,500}["”]/g) || []).reduce((a, s) => a + s.length, 0) / t.length;
  const per1k = re => (t.match(re) || []).length / total * 1000, ends = c => sents.filter(s => new RegExp('\\' + c + '["”’\')\\]]*$').test(s)).length / n;
  const pl = paras.map(wc), head = toks.slice(0, 20000), cnt = {};
  const STOP = new Set(['and', 'but', 'the', 'he', 'she', 'i', 'it', 'then', 'when', 'as', 'with', 'they', 'we', 'you', 'his', 'her', 'there', 'so', 'if', 'now', 'after', 'at', 'in', 'on', 'for', 'what', 'that', 'this', 'one', 'a']);
  sents.forEach(s => { const w = (s.replace(/^["“'‘\s—-]+/, '').match(/^[A-Za-z]+/) || [''])[0].toLowerCase(); if (STOP.has(w)) cnt[w] = (cnt[w] || 0) + 1; });
  return { total, mean, sd, short: share(x => x <= 5), long: share(x => x >= 30), dlg, past: past / (past + pres + 1), first: first / (first + third + 1),
    contr: rate(/(n['’]t|['’](re|ve|ll|d|m))$/, 100), ly: rate(/^(?!(only|family|early|family|lonely|rely|reply|supply|italy|july)$).{3,}ly$/, 100),
    dash: per1k(/—|--/g), semi: per1k(/;/g), q: ends('?'), ex: ends('!'), para: pl.reduce((a, b) => a + b, 0) / pl.length, vocab: new Set(head).size / head.length,
    openers: Object.entries(cnt).filter(([, c]) => c / n >= 0.04).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]) };
}
function styleGuide(p) {
  const pc = x => Math.round(x * 100) + '%', g = [];
  g.push(`Sentences average about ${Math.round(p.mean)} words; ${p.sd > p.mean * .7 ? 'the rhythm varies a lot, mixing very short and long sentences' : p.sd > p.mean * .45 ? 'the rhythm varies moderately' : 'the rhythm is fairly even'}.` + (p.short > .22 ? ` About ${pc(p.short)} are very short (5 words or fewer), used for punch.` : '') + (p.long > .08 ? ` Roughly ${pc(p.long)} run past 30 words.` : ''));
  g.push(p.dlg > .35 ? `Dialogue-heavy (about ${pc(p.dlg)} of the text is speech).` : p.dlg > .12 ? `Balances dialogue (${pc(p.dlg)}) with narration.` : `Mostly narration with little dialogue (${pc(p.dlg)}).`);
  g.push(`${p.first > .6 ? 'First-person' : 'Third-person'} narration, ${p.past > .75 ? 'past tense' : p.past < .35 ? 'present tense' : 'mostly past tense'}.`);
  g.push(p.contr > 2.5 ? 'Casual and conversational, with frequent contractions.' : p.contr > 1 ? 'Natural register with contractions in moderation.' : 'Formal register with few contractions.');
  if (p.ly > 1.2) g.push('Uses many -ly adverbs.'); else if (p.ly < .4) g.push('Avoids -ly adverbs and leans on strong verbs.');
  const pu = []; if (p.dash > 6) pu.push('dashes'); if (p.semi > 4) pu.push('semicolons'); if (p.q > .06) pu.push('frequent questions'); if (p.ex > .04) pu.push('exclamations'); if (pu.length) g.push('Punctuation habits: ' + pu.join(', ') + '.');
  g.push(p.para < 35 ? 'Short paragraphs.' : p.para > 90 ? 'Long, dense paragraphs.' : 'Medium-length paragraphs.');
  g.push(p.vocab > .30 ? 'Rich, varied vocabulary.' : p.vocab < .2 ? 'Plain, everyday vocabulary.' : 'Moderately varied vocabulary.');
  if (p.openers.length) g.push(`Often opens sentences with: ${p.openers.join(', ')}.`);
  g.push('Imitate this rhythm and voice only. Never reuse its sentences, names or plot.');
  return g.join(' ');
}
async function vLab() {
  setBar('Style Lab', true); const st = await kget('styles', []), hum = await kget('human', true);
  $('#view').innerHTML = `<div class="card"><h3>Teach Pocket a writing style</h3><p class="mut">Pick a book you love (EPUB, DOCX, TXT or HTML). Pocket reads it on this phone and measures how it is written: rhythm, dialogue, voice and word choice. <b>It keeps only those measurements, never the book’s text.</b> The AI then follows that style for your own, original story.</p>
    <label>Name this style (optional)</label><input type="text" id="lnm" placeholder="e.g. Gritty detective"><label>Book file</label><input type="file" id="lbk" accept=".epub,.docx,.txt,.md,.html,.htm"><div id="lmsg" class="mut" style="margin-top:8px"></div></div>
    <div class="card"><label style="display:flex;gap:10px;align-items:center;margin:0;color:var(--ink);font-size:16px"><input type="checkbox" id="hum" ${hum ? 'checked' : ''}> Sound more human</label><p class="mut">Adds guidance that steers the AI away from stock phrases, tidy summaries and robotic rhythm. It applies to every story.</p></div>
    <h3>Your styles (${st.length})</h3>` + (st.map(s => `<div class="card"><h3>${esc(s.name)}</h3><div class="mut">From ${esc(s.book)} · ${s.words.toLocaleString()} words read</div><div class="mut" style="margin-top:6px">${esc(s.guide)}</div><div class="row" style="margin-top:8px"><button class="btn sm" data-lr="${s.id}">Rename</button><button class="btn sm danger" data-lx="${s.id}">Delete</button></div></div>`).join('') || '<p class="mut">None yet. Add a book above.</p>')
    + '<p class="mut">To use a style, open a story and tap <b>Learned style</b>. Styles stay on this phone.</p>';
  $('#hum').onchange = e => kset('human', e.target.checked);
  $('#lbk').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const msg = $('#lmsg'); msg.textContent = 'Reading ' + f.name + '…';
    try {
      let text = await readBook(f); if (text.length > 1300000) { const a = Math.floor(text.length * .05); text = text.slice(a, a + 1200000); }
      msg.textContent = 'Measuring the style…'; await new Promise(r => setTimeout(r, 30));
      const p = analyzeStyle(text); if (!p) throw new Error('That file has too little text to learn from. It needs at least a few pages.');
      st.push({ id: uid(), name: ($('#lnm').value.trim() || f.name.replace(/\.[^.]+$/, '')).slice(0, 60), book: f.name.slice(0, 80), words: p.total, guide: styleGuide(p), added: now() });
      await kset('styles', st); toast('Style learned'); vLab();
    } catch (er) { msg.innerHTML = '<span class="bad">' + esc(er.message || 'Could not read that file.') + '</span>'; }
  };
  $$('[data-lr]').forEach(b => b.onclick = async () => { const s = st.find(x => x.id === b.dataset.lr), t = await ask('Rename style', 'Name', s.name); if (t) { s.name = t.slice(0, 60); await kset('styles', st); vLab(); } });
  $$('[data-lx]').forEach(b => b.onclick = async () => { if (!await yes('Delete this style?', 'Stories using it go back to no learned style.', 'Delete')) return; await kset('styles', st.filter(x => x.id !== b.dataset.lx)); vLab(); });
}
async function buildCtx(w, c, castIds, cap) {
  const idx = c ? w.chapters.indexOf(c) : w.chapters.length, all_ = await all('assets'); let ids = castIds || (w.links || []).slice();
  if (!castIds) { const ps = charParts(all_), txt = (c ? c.text || '' : '') + ' ' + w.chapters.slice(Math.max(0, idx - 1), Math.max(0, idx)).map(x => x.text || '').join(' '); all_.forEach(a => { if (!ids.includes(a.id)) { const re = mentionRe(a, ps); if (re) { re.lastIndex = 0; if (re.test(txt)) ids.push(a.id); } } }); }
  const lim = cap || 2800;
  return { style: await styleFor(w), bible: w.bible || w.request || '',
    summary: w.chapters.slice(0, Math.max(0, idx)).map((x, i) => `Ch ${i + 1} ${x.title}: ${x.summary || (x.text || '').slice(0, 400)}`).join('\n'),
    recent: c ? (c.text || '').slice(-3000) : '',
    assets: all_.filter(a => ids.indexOf(a.id) >= 0).map(a => window.PocketGuide ? PocketGuide.facts(a, all_, idx, 700) : a.name).join('\n').slice(0, lim) };
}

/* contradictions between the asset pages and one chapter (offline) */
function assetChecks(w, c, assets) {
  const idx = w.chapters.indexOf(c), ps = charParts(assets), out = [];
  assets.filter(a => a.type === 'character').forEach(a => {
    const e = PocketGuide.effective(a, idx), re = mentionRe(e, ps); if (!re) return;
    PocketGuide.scan(e, [{ title: w.title, chapters: [{ title: c.title, text: c.text }] }], re).filter(x => x.differs).forEach(x => out.push({ msg: `${a.name}: the page says ${x.label.toLowerCase()} is “${(e.fields || {})[x.field]}”, but this chapter says “${x.value}”.`, quote: x.quote, hint: `Use “${(e.fields || {})[x.field]}” as on ${a.name}’s page`, auto: '', asset: { id: a.id, field: x.field, value: x.value, label: x.label, ch: idx + 1 } }));
  });
  return out;
}
function viaText(d) { return d.switched ? `${d.provider} (after ${(d.tried || []).map(t => t.name).join(', ')} failed)` : d.provider; }
function splitIdeas(t) { const x = String(t || '').replace(/\s+/g, ' ').trim(), m = x.match(/\d[.)]\s.+?(?=\s\d[.)]\s|$)/g); return m && m.length >= 2 ? m.map(s => s.replace(/^\d[.)]\s/, '').trim()) : (x ? [x] : []); }
const goSetup = () => { $('#modal').hidden = true; $('#modal').innerHTML = ''; show('settings'); };
function errBox(el, e) { el.innerHTML = `<div class="note bad" style="white-space:pre-wrap;word-break:break-word">${esc(e.message.replace(/ \| /g, "\n"))}</div>${e.setup ? '<button class="btn primary" id="gs">Open settings</button>' : ''}`; if (e.setup) $('#gs').onclick = goSetup; }

async function writeSheet(w, c, preset) {
  const assets = await all('assets'), linked = new Set(w.links || []);
  modal(`<h2>✨ Write next</h2><label>Steer it (optional)</label><textarea id="ws" placeholder="e.g. a tense argument, end on a surprise">${esc(preset || '')}</textarea>
    <label>Length</label><select id="wl"><option value="450">Short (about 250 words)</option><option value="800" selected>Medium (about 450 words)</option><option value="1400">Long (about 800 words)</option></select>
    ${assets.length ? `<label>Characters, places and things to include</label><div id="wc">${assets.slice(0, 14).map(a => `<label style="display:flex;gap:8px;align-items:center;margin:2px 0;color:var(--ink);font-size:15px"><input type="checkbox" value="${a.id}" ${linked.has(a.id) ? 'checked' : ''}> ${esc(a.name)} <span class="mut">${esc(a.type)}</span></label>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:12px"><button class="btn primary" id="wg">Write</button><button class="btn" data-a="x">Close</button></div><div id="wo" style="margin-top:10px"></div>`,
    (sh, close) => {
      let last = '';
      const go = async () => {
        const out = $('#wo', sh), stop = working(out, 'Writing'); $('#wg', sh).disabled = true;
        try {
          const steer = $('#ws', sh).value.trim(), len = parseInt($('#wl', sh).value, 10), cast = $$('#wc input:checked', sh).map(x => x.value);
          const prompt = `Write the next scene of this story, about ${Math.round(len / 1.8)} words. Write only story prose: no headings, notes or commentary. Continue naturally from the latest text.` + (steer ? `\nDirection for this scene: ${steer}` : '');
          const d = await cloud({ prompt, context: await buildCtx(w, c, cast), max_tokens: len }); stop(); last = (d.text || '').trim();
          out.innerHTML = `<div class="mut">Written by ${esc(viaText(d))}</div><div class="read" style="margin:8px 0">${last.split(/\n+/).map(p => '<p>' + esc(p) + '</p>').join('')}</div><div class="row"><button class="btn primary" id="wk">Keep</button><button class="btn" id="wt">Try again</button><button class="btn" id="wd">Discard</button></div>`;
          $('#wk', sh).onclick = async () => { c.versions = c.versions || []; if (c.text) c.versions.unshift({ at: now(), text: c.text, label: 'before Write next' }); c.versions = c.versions.slice(0, 5); c.text = (c.text ? c.text.replace(/\s+$/, '') + '\n\n' : '') + last; c.updated = now(); c.status = 'draft'; await saveWork(w); close(); toast('Added to the chapter'); vChapter(w.id, c.id); };
          $('#wt', sh).onclick = go; $('#wd', sh).onclick = () => { out.innerHTML = ''; $('#wg', sh).disabled = false; };
        } catch (e) { stop(); errBox(out, e); }
        $('#wg', sh).disabled = false;
      };
      $('#wg', sh).onclick = go; sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
    });
}
async function ideasSheet(w, c) {
  modal(`<h2>💡 Ideas</h2><p class="mut">Three ideas for what could happen next, from the cloud AI.</p><div class="row"><button class="btn primary" id="ig">Get ideas</button><button class="btn" data-a="x">Close</button></div><div id="io" style="margin-top:10px"></div>`,
    (sh, close) => {
      const go = async () => {
        const out = $('#io', sh), stop = working(out, 'Thinking'); $('#ig', sh).disabled = true;
        try {
          const d = await cloud({ prompt: 'Give exactly three short, specific ideas for what could happen next or how to improve this chapter. Number them 1., 2., 3. One or two sentences each. No preamble.', context: await buildCtx(w, c), max_tokens: 500 }); stop();
          const items = splitIdeas(d.text);
          out.innerHTML = `<div class="mut">From ${esc(viaText(d))}</div>` + items.map((t, i) => `<div class="card"><div>${esc(t)}</div><div class="row" style="margin-top:6px"><button class="btn sm primary" data-use="${i}">Use as direction</button><button class="btn sm" data-keep="${i}">Save to ideas</button></div></div>`).join('') + '<button class="btn" id="ia2">Different ideas</button>';
          $('#ia2', sh).onclick = go;
          $$('[data-use]', sh).forEach(b => b.onclick = () => { close(); writeSheet(w, c, items[b.dataset.use]); });
          $$('[data-keep]', sh).forEach(b => b.onclick = async () => { await put('inbox', { id: uid(), text: items[b.dataset.keep], created: now(), done: false, kind: 'idea', work_id: w.id }); b.disabled = true; toast('Saved to Ideas'); });
        } catch (e) { stop(); errBox(out, e); }
        $('#ig', sh).disabled = false;
      };
      $('#ig', sh).onclick = go; sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
    });
}
function surprise() {
  modal(`<h2>🎲 Surprise me</h2><p class="mut">The cloud AI invents a story and writes the opening. You can then keep writing it.</p><label>A mood or genre (optional)</label><input type="text" id="sh" placeholder="e.g. eerie sea mystery, cozy fantasy, heist">
    <div class="row" style="margin-top:12px"><button class="btn primary" id="sg">Surprise me</button><button class="btn" data-a="x">Cancel</button></div><div id="so" style="margin-top:10px"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      $('#sg', sh).onclick = async () => {
        const out = $('#so', sh), stop = working(out, 'Inventing a story'); $('#sg', sh).disabled = true;
        try {
          const hint = $('#sh', sh).value.trim();
          const d = await cloud({ prompt: `Invent an original, gripping story${hint ? ' in this spirit: ' + hint : ''}. Reply in exactly this format and nothing else:\nTITLE: <a title>\nPREMISE: <two sentences>\nTONE: <a few words>\nOPENING:\n<about 400 words of story prose that opens the story>`, context: { style: await styleFor(null) }, max_tokens: 1400 }); stop();
          const t = d.text || '', g = re => { const m = t.match(re); return m ? m[1].trim() : ''; };
          const title = g(/TITLE:\s*(.+)/) || 'Untitled surprise', premise = g(/PREMISE:\s*([\s\S]*?)\n\s*(?:TONE:|OPENING:)/), tone = g(/TONE:\s*(.+)/), opening = g(/OPENING:\s*([\s\S]*)$/) || t;
          const w = { id: uid(), title: title.replace(/^["“*#\s]+|["”*\s]+$/g, '').slice(0, 200), type: 'story', status: 'draft', genres: [], request: premise, tone: tone, bible: premise, format: 'prose', art_style: '', art_negative: '', created: now(), updated: now(), links: [],
            chapters: [{ id: uid(), title: 'Chapter 1', beat: '', text: opening, summary: '', status: 'draft', updated: now() }] };
          await put('works', w); close(); toast('New story: ' + w.title); nav(() => vWork(w.id));
        } catch (e) { stop(); errBox(out, e); }
        $('#sg', sh).disabled = false;
      };
    });
}

/* ---------- sync */
function stripWork(w) { return { id: w.id, title: w.title, type: w.type, status: w.status, genres: w.genres || [], request: w.request || '', tone: w.tone || '', bible: w.bible || '', format: w.format || 'prose', art_style: w.art_style || '', art_negative: w.art_negative || '', created: w.created, updated: w.updated, links: w.links || [],
  chapters: w.chapters.map(c => ({ id: c.id, title: c.title, beat: c.beat || '', text: c.text || '', summary: c.summary || '', status: c.status, updated: c.updated })) }; }
async function buildBundle() {
  const last = await kget('last_sync', 0); const works = (await all('works')).filter(w => !w.lib && (w.updated || 0) > last).map(stripWork);
  const as = (await all('assets')).filter(a => (a.updated || 0) > last).map(a => { const o = { id: a.id, type: a.type, name: a.name, summary: a.summary, aliases: a.aliases || [], fields: a.fields || {}, notes: a.notes || '', universe_id: a.universe_id || null, updated: a.updated, created: a.created };
    if (a.image && (a.img_changed || 0) > last) { if (a.fromLaptop) o.new_images = [a.image]; else o.image = a.image; } return o; });
  const unis = (await all('universes')).filter(u => (u.updated || u.created || 0) > last);
  return { v: 1, device: 'phone', made: now(), last_sync: last, works, assets: as, universes: unis, inbox: await all('inbox'), jobs: await all('jobs'), ack: await kget('acks', []) };
}
async function backupLocal(reason) {
  const dump = { works: (await all('works')).filter(w => !w.lib), assets: await all('assets'), universes: await all('universes'), inbox: await all('inbox') };
  await put('backups', { id: uid(), at: now(), reason, data: JSON.stringify(dump) });
  const bs = (await all('backups')).sort((x, y) => y.at - x.at); for (const b of bs.slice(3)) await del('backups', b.id);
}
async function applyLaptop(snap) {
  if (!snap || snap.v !== 1) throw new Error('That isn’t a Storyteller laptop file.');
  await backupLocal('before-sync'); const base = await kget('last_sync', 0); const rep = { works: 0, chapters: 0, assets: 0, conflicts: 0, results: 0 };
  for (const u of snap.universes || []) { const cur = await get('universes', u.id); if (!cur || (u.updated || u.created || 0) > (cur.updated || cur.created || 0)) await put('universes', u); }
  for (const a of snap.assets || []) { const cur = await get('assets', a.id); if (!cur || (a.updated || 0) > (cur.updated || 0)) { const n = Object.assign({}, a, { fromLaptop: true });
      if (cur && cur.image && !a.image) { n.image = cur.image; n.img_changed = cur.img_changed; } else if (a.image) { n.img_changed = 0; } await put('assets', n); rep.assets++; } }
  for (const lw of snap.works || []) { const cur = await get('works', lw.id);
    if (!cur) { await put('works', lw); rep.works++; continue; } let ch = false;
    for (const lc of lw.chapters || []) { const pc = cur.chapters.find(x => x.id === lc.id);
      if (!pc) { cur.chapters.push(lc); rep.chapters++; ch = true; continue; }
      if ((pc.text || '').trim() === (lc.text || '').trim()) continue;
      const phone = (pc.updated || 0) > base, desk = (lc.updated || 0) > base;
      if (desk && phone) { rep.conflicts++; pc.versions = pc.versions || []; const loser = (lc.updated || 0) >= (pc.updated || 0) ? { text: pc.text, label: 'phone' } : { text: lc.text, label: 'laptop' };
        pc.versions.unshift({ at: now(), text: loser.text, label: '★ ' + loser.label + ' copy kept aside at sync' }); if ((lc.updated || 0) >= (pc.updated || 0)) { pc.text = lc.text; pc.updated = lc.updated; } ch = true; }
      else if (desk) { pc.versions = pc.versions || []; pc.versions.unshift({ at: now(), text: pc.text, label: 'before laptop sync' }); pc.versions = pc.versions.slice(0, 5); pc.text = lc.text; pc.updated = lc.updated; rep.chapters++; ch = true; } }
    for (const k of ['title', 'bible', 'tone', 'request', 'art_style', 'art_negative']) if ((lw.updated || 0) > base && (lw.updated || 0) >= (cur.updated || 0) && lw[k] != null && lw[k] !== cur[k] && !((cur.updated || 0) > base)) { cur[k] = lw[k]; ch = true; }
    if (ch) { await put('works', cur); rep.works++; } }
  const have = new Set((await all('inbox')).map(i => i.id)); for (const i of snap.inbox || []) { const cur = await get('inbox', i.id); if (!cur) await put('inbox', i); else if (i.done && !cur.done) { cur.done = true; await put('inbox', cur); } }
  const acks = new Set(await kget('acks', []));
  for (const r of snap.results || []) { await put('results', { id: r.job_id, job_id: r.job_id, type: r.type, ok: r.ok, data: r.data || null, error: r.error || '', done: r.done }); acks.add(r.job_id); await del('jobs', r.job_id); rep.results++; }
  await kset('acks', Array.from(acks).slice(-200)); await kset('last_sync', snap.made || now()); return rep;
}
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
async function vSync() {
  setBar('Sync'); const last = await kget('last_sync', 0), cloud = await kget('cloud', {}), jobs = await all('jobs'), res = sortNew((await all('results')).map(r => Object.assign({ updated: r.done }, r)));
  $('#view').innerHTML = `<div class="card"><h3>How syncing works</h3><p class="mut">Your phone and laptop swap one encrypted file, using a passphrase only you know. Nothing goes through a server. Nothing is deleted by a sync, and a backup is made first.</p>
    <div class="mut">Last synced: ${last ? new Date(last * 1000).toLocaleString() : 'never'}</div></div>
    ${Bundle.available() ? '' : '<div class="note bad">Encryption needs a secure page. Open Pocket from its https address (or localhost), not plain http.</div>'}
    <label>Passphrase (8+ characters, same on both)</label><input type="password" id="pw" autocomplete="off">
    <div class="card" style="margin-top:12px"><h3>1. Send to laptop</h3><p class="mut">Makes a file with your new writing, ideas, assets and requests.</p><button class="btn primary" id="snd">Make the file</button></div>
    <div class="card"><h3>2. Open a file from the laptop</h3><p class="mut">Choose the .stpocket file your laptop made.</p><input type="file" id="rcv"></div><div id="srep"></div>
    <h3>Requests for the laptop (${jobs.length} waiting)</h3>${jobs.map(j => `<div class="card row sp"><span>${esc(j.type)}</span><button class="btn sm danger" data-jx="${j.id}">Cancel</button></div>`).join('') || '<p class="mut">None. Ask from inside a chapter.</p>'}
    ${jobs.length && cloud.url ? `<button class="btn" id="cj">☁️ Run these in the cloud now</button><p class="mut">Sends the request text to ${esc(cloud.url)}.</p>` : ''}
    <h3>Answers from the laptop</h3>${res.map(r => `<div class="card"><b>${esc(r.type)}</b> ${r.ok ? '' : '<span class="bad">failed: ' + esc(r.error) + '</span>'}${r.ok ? `${r.via ? '<div class="mut">Answered by ' + esc(r.via) + '</div>' : ''}<div>${renderResult(r)}</div>` : ''}</div>`).join('') || '<p class="mut">Nothing yet.</p>'}`;
  $$('[data-jx]').forEach(b => b.onclick = async () => { await del('jobs', b.dataset.jx); vSync(); });
  $$('[data-si]').forEach(b => b.onclick = async () => { await put('inbox', { id: uid(), text: b.dataset.si, created: now(), done: false, kind: 'idea', work_id: null }); b.disabled = true; toast('Saved to Ideas'); });
  $$('[data-rc]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.rc); toast('Copied'); } catch (e) { toast('Press and hold to copy.', true); } });
  if ($('#cj')) $('#cj').onclick = () => runCloud(jobs, cloud);
  $('#snd').onclick = async e => { const pw = $('#pw').value; e.target.disabled = true; try { const text = await Bundle.encrypt(await buildBundle(), pw); const d = new Date(), p = n => ('0' + n).slice(-2); const name = `Storyteller-from-phone-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.stpocket`;
      let shared = false; try { const f = new File([text], name, { type: 'application/json' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Storyteller sync file' }); shared = true; } } catch (er) { if (er && er.name === 'AbortError') shared = true; }
      if (!shared) download(name, text); $('#srep').innerHTML = '<div class="note">File ready. Send it to your laptop, then open it in Storyteller (Settings → Phone sync).</div>'; } catch (er) { toast(er.message, true); } e.target.disabled = false; };
  $('#rcv').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const snap = await Bundle.decrypt(await f.text(), $('#pw').value); const r = await applyLaptop(snap);
      toast('Synced'); await vSync(); $('#srep').innerHTML = `<div class="note ok">From the laptop: ${r.works} stories, ${r.chapters} chapters, ${r.assets} assets, ${r.results} answers.${r.conflicts ? ` ${r.conflicts} chapter(s) were edited on both; the newer text was kept and the other copy saved in that chapter’s history.` : ''} A backup was made first.</div>`; } catch (er) { toast(er.message, true); } e.target.value = ''; };
}
async function runCloud(jobs, cl) {
  if (!await yes('Send to the cloud?', 'The text of each waiting request will be sent to ' + cl.url + '. Continue?', 'Send')) return;
  let n = 0;
  for (const j of jobs) {
    try {
      const w = await get('works', j.payload.work_id), c = w && w.chapters.find(x => x.id === j.payload.chapter_id);
      const idx = w && c ? w.chapters.indexOf(c) : -1;
      const ctx = w ? { style: await styleFor(w), bible: w.bible || w.request || '',
        summary: w.chapters.slice(0, Math.max(0, idx)).map((x, i) => `Ch ${i + 1} ${x.title}: ${x.summary || (x.text || '').slice(0, 300)}`).join('\n'),
        recent: c ? (c.text || '').slice(-3000) : '', assets: (await all('assets')).filter(a => (w.links || []).indexOf(a.id) >= 0).map(a => `${a.name} (${a.type}): ${a.summary || ''}`).join('\n').slice(0, 1500) } : {};
      const prompt = j.type === 'ideas' ? 'Give exactly three short, specific ideas to improve or continue this chapter. Number them.'
        : `Write one precise image-generation prompt for this scene, then a line starting "Negative:" with things to avoid (extra fingers, bad anatomy):\n${(j.payload.text || '').slice(0, 3000)}`;
      const r = await fetch(cl.url + '/v1/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cl.token }, body: JSON.stringify({ prompt, context: ctx, max_tokens: 500 }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Cloud error');
      const via = d.switched ? `${d.provider} (switched from ${(d.tried || []).map(t => t.name).join(', ')})` : d.provider;
      const data = j.type === 'ideas' ? { suggestions: [{ title: 'Cloud ideas', body: d.text }] } : { prompt: d.text.split(/\nNegative:/)[0], negative: (d.text.split(/\nNegative:/)[1] || '').trim() };
      await put('results', { id: j.id, job_id: j.id, type: j.type, ok: true, data, via, done: now() }); await del('jobs', j.id); n++;
    } catch (e) { toast('Cloud: ' + e.message, true); break; }
  }
  if (n) toast(n + ' answered'); vSync();
}
function renderResult(r) {
  const d = r.data; if (!d) return '<span class="mut">Done.</span>';
  if (r.type === 'ideas' && Array.isArray(d.suggestions || d)) return (d.suggestions || d).map(s => { const txt = s.body || s.idea || s.text || (typeof s === 'string' ? s : ''); return splitIdeas(txt).map(i => `<div class="card"><div>${esc(i)}</div><button class="btn sm" data-si="${esc(i)}" style="margin-top:6px">Save to ideas</button></div>`).join(''); }).join('');
  if (r.type === 'prompt') { const t = d.prompt || ''; return `<pre class="prompt">${esc(t)}</pre>${d.negative ? '<div class="mut">Negative: ' + esc(d.negative) + '</div>' : ''}<button class="btn sm" data-rc="${esc(t)}">Copy</button>`; }
  if (r.type === 'surprise') return `<p>New story on the laptop: <b>${esc(d.title || '')}</b>. Sync again from the laptop to read it here.</p>`;
  return '<pre class="prompt">' + esc(JSON.stringify(d, null, 1)) + '</pre>';
}

/* ---------- settings */
async function vSettings() {
  setBar('More'); const wk = (await all('works')).filter(w => !w.lib); const bs = (await all('backups')).sort((x, y) => y.at - x.at); const th = await kget('theme', 'auto'), cl = await kget('cloud', {}), sm = await kget('startmode', 'resume');
  $('#view').innerHTML = `<div class="card prof"><div class="row"><div class="av">${BOOK}</div><div class="meta"><div class="t">Storyteller Pocket</div><div class="m">${wk.length} stor${wk.length === 1 ? 'y' : 'ies'} · ${wk.reduce((n, x) => n + words(x.chapters.map(c => c.text).join(' ')), 0).toLocaleString()} words</div></div></div><div class="row sp" style="margin-top:18px"><span class="mut">Version 1.21.0</span><button class="btn light sm" id="gosync">Sync</button></div></div>
    <div class="sec">Reading</div>
    <div class="mrow tap" id="rst"><svg class="ic" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg><span>Reading stats</span>${CHEV}</div>
    <div class="sec">Writing</div>
    <div class="mrow tap" id="lab"><svg class="ic" viewBox="0 0 24 24"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2"/><path d="M9 8h6M9 12h4"/></svg><span>Style Lab</span>${CHEV}</div>
    <div class="mrow tap" id="gl"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/></svg><span>Writing goal</span>${CHEV}</div>
    <div class="mrow tap" id="tx"><svg class="ic" viewBox="0 0 24 24"><path d="M4 20 10 4l6 16M6.5 14h7M17 20l3-8 3 8"/></svg><span>Reading and text</span>${CHEV}</div>
    <div class="mrow tap" id="vc"><svg class="ic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>Reading voice</span>${CHEV}</div>
    <div class="mrow tap" id="pal"><svg class="ic" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4-4-7.8-9-7.8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg><span>Colours</span>${CHEV}</div>
    <div class="mrow tap" id="pets"><svg class="ic" viewBox="0 0 24 24"><path d="M5 9 4 3l5 3h6l5-3-1 6a7 7 0 0 1-14 0z"/><path d="M10 13h.01M14 13h.01M11 16c.6.5 1.4.5 2 0"/></svg><span>Pixel companion</span>${CHEV}</div>
    <div class="mrow tap" id="srch"><svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span>Search everything</span>${CHEV}</div>
    <div class="mrow tap" id="upd"><svg class="ic" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7M21 4v5h-5"/></svg><span>Check for updates</span>${CHEV}</div>
    <div class="sec">Your data</div>
    <div class="mrow tap" id="bku"><svg class="ic" viewBox="0 0 24 24"><path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1 0 8z"/></svg><span>Back up and restore</span>${CHEV}</div>
    <div class="sec">Settings</div>
    <div class="card"><h3>Look</h3><label>Theme</label><select id="th">${['auto', 'light', 'dark'].map(x => `<option ${x === th ? 'selected' : ''}>${x}</option>`).join('')}</select><label>When Pocket opens</label><select id="smd"><option value="resume" ${sm === 'resume' ? 'selected' : ''}>Take me to where I left off</option><option value="home" ${sm === 'home' ? 'selected' : ''}>Show Home</option></select><label>Menu</label><select id="nvm"><option value="bar" ${NAV.mode === 'bar' ? 'selected' : ''}>Tab bar (always shown)</option><option value="bubble" ${NAV.mode === 'bubble' ? 'selected' : ''}>Round bubble (hold and drag to move it)</option></select><label>Reading voice speed</label><select id="rt">${[0.8, 1, 1.2, 1.5].map(x => `<option ${x === S.rate ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="card"><h3>Install on your home screen</h3><p class="mut">iPhone: Safari → Share → <b>Add to Home Screen</b>. Android: Chrome menu → <b>Install app</b>. After that it opens like a normal app, with no internet needed.</p><button class="btn" id="pst">Ask the phone to keep my data safe</button><div class="mut" id="pstn"></div></div>
    <div class="card"><h3>Safety copies</h3><p class="mut">A copy is made automatically before each sync (last 3 are kept).</p>${bs.map(b => `<div class="row sp"><span class="mut">${new Date(b.at * 1000).toLocaleString()} · ${esc(b.reason)}</span><button class="btn sm" data-rs="${b.id}">Restore</button></div>`).join('') || '<span class="mut">None yet.</span>'}<button class="btn" id="bk" style="margin-top:8px">Make a copy now</button></div>
    <div class="card"><h3>Cloud brain (optional)</h3><p class="mut">Off by default. If you have a Storyteller Cloud account, requests can run there when your laptop is off. <b>That sends the text of the request (for ideas, the chapter’s recent text) to that server.</b> Nothing is sent unless you press the button on the Sync page.</p><label>Server address (https)</label><input type="text" id="cu" value="${esc(cl.url || '')}" placeholder="https://…"><label>Access token</label><input type="password" id="ct" value="${esc(cl.token || '')}" autocomplete="off"><div class="row" style="margin-top:8px"><button class="btn" id="cs">Save</button><button class="btn" id="ctest">🩺 Test my AI providers</button></div></div>
    <div class="card"><h3>About</h3><p class="mut">Storyteller Pocket v1.21.0. Your stories live only in this browser on this phone. No account, no tracking. It only goes online if you set up the Cloud brain. Clearing site data erases it, so sync regularly.<br><br>AI writing happens on your laptop. This app can queue requests for it, which run at your next sync.</p></div>`;
  $('#nvm').onchange = async e => { NAV.mode = e.target.value; NAV.open = false; await kset('navmode', NAV.mode); navApply(); }; $('#pal').onclick = paletteSheet; $('#pets').onclick = petSheet; $('#lab').onclick = () => nav(vLab); $('#gl').onclick = goalSheet; $('#tx').onclick = () => prefSheet({ reader: true }); $('#vc').onclick = voiceSheet; $('#upd').onclick = updateSheet; $('#srch').onclick = searchSheet; $('#bku').onclick = backupSheet;
  $('#gosync').onclick = () => show('sync'); $('#rst').onclick = () => nav(vStats); $('#smd').onchange = e => kset('startmode', e.target.value);
  $('#th').onchange = async e => { await kset('theme', e.target.value); applyTheme(e.target.value); }; $('#rt').onchange = e => { S.rate = parseFloat(e.target.value); kset('rate', S.rate); };
  $('#pst').onclick = async () => { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; $('#pstn').textContent = ok ? 'Done: the phone won’t clear this app’s data when space runs low.' : 'The phone didn’t grant it. Installing to the home screen usually helps.'; };
  $('#ctest').onclick = providerTest; $('#cs').onclick = async () => { const u = $('#cu').value.trim().replace(/\/+$/, ''); if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return toast('The address must start with https://', true); await kset('cloud', { url: u, token: $('#ct').value.trim() }); toast('Saved'); };
  $('#bk').onclick = async () => { await backupLocal('manual'); toast('Copy saved'); vSettings(); };
  $$('[data-rs]').forEach(b => b.onclick = async () => { if (!await yes('Restore this copy?', 'Your current data is saved as another copy first.', 'Restore')) return; const b0 = await get('backups', b.dataset.rs); await backupLocal('before-restore'); const d = JSON.parse(b0.data);
    for (const n of ['works', 'assets', 'universes', 'inbox']) for (const o of d[n] || []) await put(n, o); toast('Restored'); vSettings(); });
}

/* ---------- 1.9.6: colour palettes and the pixel companion ---------- */
const PAL = (() => {
  const P = {};
  const add = (id, name, l, d) => { P[id] = { name, l, d }; };
  // [accent, accent2, bg, card, card2]
  add('ember', 'Ember', null, null);
  add('ocean', 'Ocean', ['#1f78c8', '#4aa0e6', '#f3f8fc', '#ffffff', '#e4eef7'], ['#5ab4ff', '#3d97e6', '#0e141b', '#151d27', '#1c2733']);
  add('forest', 'Forest', ['#2f8a4f', '#52b072', '#f4f8f3', '#ffffff', '#e5eee2'], ['#62d08a', '#3fb36b', '#0f1511', '#161e18', '#1d2820']);
  add('lavender', 'Lavender', ['#7a55d6', '#9a7ae8', '#f8f5fd', '#ffffff', '#ece6f8'], ['#b79cff', '#9a7aee', '#14111b', '#1c1826', '#251f33']);
  add('sakura', 'Sakura', ['#d6457a', '#ee6c9a', '#fdf4f7', '#ffffff', '#f7e4ea'], ['#ff86ae', '#ee6492', '#1a1115', '#241920', '#2e2128']);
  add('gold', 'Gold', ['#b9831a', '#d8a13a', '#fbf7ec', '#fffdf6', '#f1e8cf'], ['#f0c250', '#d9a62e', '#16130c', '#201c12', '#2a2518']);
  add('teal', 'Lagoon', ['#12968c', '#34b8ad', '#f1f9f8', '#ffffff', '#dff0ee'], ['#4fd9cc', '#2fbdb0', '#0d1514', '#142120', '#1a2c2a']);
  add('crimson', 'Crimson', ['#c8283c', '#e24c5e', '#fbf5f5', '#ffffff', '#f2e3e4'], ['#ff6b7d', '#ee4a5e', '#170f10', '#221617', '#2c1c1e']);
  add('sepia', 'Old paper', ['#8a5a2b', '#a9783f', '#f4ecd8', '#fbf5e6', '#eadfc4'], ['#d9a066', '#bf8545', '#17120c', '#211a12', '#2b2218']);
  add('midnight', 'Midnight', ['#4455cc', '#6678e6', '#f4f5fc', '#ffffff', '#e5e8f7'], ['#8a9bff', '#6b7df0', '#0b0d1a', '#12152a', '#1a1e38']);
  add('mono', 'Mono', ['#333333', '#555555', '#f6f6f6', '#ffffff', '#e8e8e8'], ['#e6e6e6', '#c8c8c8', '#111111', '#1a1a1a', '#242424']);
  add('amoled', 'Pure black', null, ['#ff8a57', '#ff6a3d', '#000000', '#0b0b0b', '#161616']);
  return P;
})();
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgba = (h, a) => { const c = hexRgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const lumOf = h => { const c = hexRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const PALVARS = ['--acc', '--acc2', '--accink', '--accsoft', '--bg', '--card', '--card2', '--line', '--bar', '--baron', '--bannerbg'];
function isDarkNow(t) { return t === 'dark' || (t !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
function applyPalette(id, theme) {
  const root = document.documentElement; PALVARS.forEach(v => root.style.removeProperty(v));
  const dark = isDarkNow(theme || root.getAttribute('data-theme') || 'auto'); const p = PAL[id], v = p && (dark ? p.d : p.l);
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  if (!v) { metas.forEach((m, i) => { m.setAttribute('content', i ? '#0f0e0d' : '#f7f4ee'); m.removeAttribute('media'); if (!m.dataset.m) m.dataset.m = '1'; }); if (metas[0]) { metas[0].setAttribute('media', '(prefers-color-scheme: light)'); } if (metas[1]) metas[1].setAttribute('media', '(prefers-color-scheme: dark)'); return; }
  const [acc, acc2, bg, card, card2] = v, set = (k, x) => root.style.setProperty(k, x);
  set('--acc', acc); set('--acc2', acc2); set('--accink', lumOf(acc) > .35 ? '#17110c' : '#ffffff'); set('--accsoft', rgba(acc, dark ? .16 : .12)); set('--bg', bg); set('--card', card); set('--card2', card2);
  set('--line', dark ? 'rgba(255,255,255,.09)' : 'rgba(30,20,10,.1)'); set('--bar', rgba(dark ? card2 : card, dark ? .74 : .8)); set('--baron', rgba(acc, dark ? .18 : .12)); set('--bannerbg', `linear-gradient(100deg,${card} 40%,${rgba(acc, dark ? .3 : .22)} 100%)`);
  metas.forEach(m => { m.removeAttribute('media'); m.setAttribute('content', bg); });
}
let PALID = 'ember';
async function loadPalette() { PALID = await kget('palette', 'ember'); if (!PAL[PALID]) PALID = 'ember'; applyPalette(PALID, await kget('theme', 'auto')); }
if (window.matchMedia) { const mq = matchMedia('(prefers-color-scheme: dark)'); const f = () => applyPalette(PALID, document.documentElement.getAttribute('data-theme') || 'auto'); mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener && mq.addListener(f); }
function paletteSheet() {
  const cur = PALID;
  const sw = id => { const p = PAL[id], dark = isDarkNow(document.documentElement.getAttribute('data-theme') || 'auto'), v = p.l || p.d, vd = p.d || p.l; const c = dark ? vd : v; const acc = c ? c[0] : (dark ? '#ff8a57' : '#d9502a'), bg = c ? c[2] : (dark ? '#121212' : '#faf8f4'), cd = c ? c[4] : (dark ? '#262422' : '#f0ece5'); return `<button class="swt ${id === PALID ? 'on' : ''}" data-p="${id}" style="background:${bg};border-color:${cd}"><i style="background:${acc}"></i><s style="background:${cd}"></s><span>${esc(p.name)}</span></button>`; };
  modal(`<h3>Colours</h3><p class="mut">Pick a look. It follows your Light / Dark setting.</p><div class="swgrid">${Object.keys(PAL).map(sw).join('')}</div><div class="row sp" style="margin-top:12px"><button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Save</button></div>`, (sheet, close) => {
    sheet.querySelectorAll('.swt').forEach(b => b.onclick = () => { PALID = b.dataset.p; applyPalette(PALID); sheet.querySelectorAll('.swt').forEach(x => x.classList.toggle('on', x === b)); });
    sheet.querySelector('[data-a=c]').onclick = () => { PALID = cur; applyPalette(cur); close(); };
    sheet.querySelector('[data-a=s]').onclick = async () => { await kset('palette', PALID); close(); toast('Colours saved'); };
  });
}
const HAIRW = { black: '#2a2430', dark: '#2a2430', brown: '#6a4328', chestnut: '#6a4328', auburn: '#8a3a22', blond: '#e8c46a', blonde: '#e8c46a', golden: '#e8c46a', yellow: '#e8c46a', red: '#c4492a', ginger: '#c4492a', crimson: '#b8283c', white: '#ece8e4', grey: '#9a9aa4', gray: '#9a9aa4', silver: '#c8ccd6', blue: '#4a6ed0', pink: '#e87aa8', green: '#4aa86a', purple: '#8a5ad0', violet: '#8a5ad0', teal: '#2aa5a0', orange: '#e8873a' };
const EYEW = { green: '#2f9a55', blue: '#3a78d0', brown: '#6a4328', grey: '#8a96a8', gray: '#8a96a8', amber: '#d8a020', golden: '#d8a020', gold: '#d8a020', hazel: '#8a6a2a', red: '#d03a3a', crimson: '#d03a3a', violet: '#8a5ad0', purple: '#8a5ad0', black: '#1c1b22', dark: '#1c1b22', silver: '#b8c2d0', yellow: '#e0c030', teal: '#2aa5a0' };
const CLOTHW = { red: '#c0392b', crimson: '#a8283c', blue: '#3a6fd0', navy: '#2a3f8a', green: '#3a8a55', black: '#35343f', white: '#e8e6e2', grey: '#808894', gray: '#808894', purple: '#7a55c0', violet: '#7a55c0', gold: '#c8a030', golden: '#c8a030', yellow: '#d8b830', orange: '#d8782a', pink: '#d8689a', brown: '#7a5535', teal: '#2a9a94', silver: '#aab4c4', crimson2: '#a8283c' };
function charLook(a) {
  const f = a.fields || {}, t = [f.appearance, a.summary, f.role].filter(Boolean).join('. ').toLowerCase(); let h = 0; for (const ch of String(a.name || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cols = Object.keys(CLOTHW), dflt = cols[h % cols.length], dflt2 = cols[(h >> 3) % cols.length];
  const word = (re, map) => { const m = t.match(re); return m && map[m[1]] ? map[m[1]] : null; };
  const hair = word(/(\w+)[ -]+(?:hair|haired)\b/, HAIRW) || word(/hair[^.]{0,24}?\b(black|brown|blond|blonde|golden|red|ginger|auburn|white|grey|gray|silver|blue|pink|green|purple|violet)\b/, HAIRW) || ['#2a2430', '#6a4328', '#e8c46a', '#c4492a'][h % 4];
  const eye = word(/(\w+)[ -]+eyes?\b/, EYEW) || word(/eyes?[^.]{0,20}?\b(green|blue|brown|grey|gray|amber|golden|hazel|red|violet|purple|black|silver|yellow)\b/, EYEW) || '#2f9a55';
  let skin = '#efc3a2'; if (/\b(pale|fair|ashen)\b/.test(t)) skin = '#f6d8c5'; else if (/\b(tan|olive|bronze)/.test(t)) skin = '#d9a173'; else if (/\b(dark[- ]skin|brown[- ]skin|ebony|deep[- ]brown skin)/.test(t) || /\bdark(?:ly)? (?:complexion|skinned)/.test(t)) skin = '#8a5632'; else if (/\bbrown(?:ed)?\b[^.]{0,12}\bskin/.test(t)) skin = '#a8693f';
  const cloth = word(/\b(\w+)[ -]+(?:coat|robe|dress|armou?r|jacket|shirt|tunic|uniform|hoodie|vest|gown)s?\b/, CLOTHW) || CLOTHW[dflt];
  const accent = word(/\b(\w+)[ -]+(?:cloak|cape|scarf|hat|cap|hood|sash)s?\b/, CLOTHW) || CLOTHW[dflt2];
  const lng = /\b(long|braid|ponytail|waist-length|flowing)\b[^.]{0,20}hair|\bhair[^.]{0,20}\b(long|braid|ponytail)/.test(t);
  const style = /bald|shaved head/.test(t) ? 'bald' : /\bponytail\b/.test(t) ? 'ponytail' : /\b(bun|topknot)\b/.test(t) ? 'bun' : /\bspik(y|ed)\b/.test(t) ? 'spiky' : (lng || (/\b(she|her)\b/.test(t) && !/short hair/.test(t) && h % 2 === 0)) ? 'long' : 'short';
  return { hair, eye, skin, cloth, accent, pants: '#3a3a52', hairStyle: style === 'bald' ? 'short' : style, bald: style === 'bald', cloak: /\b(cloak|cape|mantle)\b/.test(t), hat: /\b(witch|wizard|mage|sorcer)/.test(t) || /\bpointed hat\b/.test(t) ? 'wizard' : /\b(cap|hood|beret)\b/.test(t) ? 'cap' : '', glasses: /\b(glasses|spectacles|monocle)\b/.test(t), scarf: /\bscarf\b/.test(t), ears: /\b(elf|elven|elvish)\b/.test(t) ? 'elf' : '', horns: /\b(horns?|demon|oni)\b/.test(t), belt: true, item: /\b(sword|blade|katana)\b/.test(t) ? 'sword' : /\b(staff|wand)\b/.test(t) ? 'staff' : '' };
}
function charTraits(a) { const f = a.fields || {}, t = [f.personality, f.role, a.summary].filter(Boolean).join(' ').toLowerCase(); return { lively: /\b(energetic|cheerful|playful|reckless|bold|loud|excitable|mischiev)/.test(t), calm: /\b(calm|quiet|shy|gentle|reserved|stoic|serene)/.test(t), reads: /\b(scholar|bookish|reader|librarian|wizard|mage|studious|clever|scribe|writer)/.test(t), aloof: /\b(cold|cruel|aloof|hostile|ruthless|villain|menacing|dangerous|vampire|assassin)/.test(t) }; }
const PETCFG = { on: true, mode: 'pet', species: 'cat', fur: 'ginger', name: 'Mochi', sz: 2, energy: 'normal', where: 'both', follow: 'chapter', withPet: true, season: true, acc: 'auto' };
function petMigrate(c) { c = Object.assign({}, c); if (c.kind && !c.mode) { c.mode = c.kind === 'character' ? 'character' : 'pet'; delete c.kind; } if (c.sz == null) c.sz = c.size ? Math.max(1, Math.min(4, (c.size | 0) - 1)) : 2; delete c.size; return c; }
let PCACHE = { k: '', v: null };
async function petProvide(scope) {
  const cur = S.cur || S.rcur; if (!cur) return null; const w = await hydrate(await get('works', cur.w)); if (!w) return null;
  const chs = scope === 'book' ? w.chapters : w.chapters.filter(c => c.id === cur.c), text = chs.map(c => c.text || '').join('\n\n'), key = scope + '|' + cur.w + '|' + cur.c + '|' + text.length;
  if (PCACHE.k === key) return PCACHE.v;
  const list = (await all('assets')).filter(a => a.type === 'character'); const parts = charParts(list); let best = null, bn = 0;
  for (const a of list) { const re = mentionRe(a, parts); if (!re) continue; const n = (text.match(re) || []).length; if (n > bn) { bn = n; best = a; } }
  const v = best ? { name: best.name, look: charLook(best), traits: charTraits(best) } : { name: 'Storyteller', look: charLook({ name: w.title || 'Story', fields: {}, summary: '' }), traits: {} };
  PCACHE = { k: key, v }; return v;
}
async function petSheet() {
  const c = petMigrate(Object.assign({}, PETCFG, await kget('pet', {}))), old = Object.assign({}, c), PP = window.PocketPet;
  const opt = (arr, cur) => arr.map(([v, l]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${l}</option>`).join('');
  const furHtml = () => Object.keys(PP.COATS[c.species]).map(f => { const k = PP.COATS[c.species][f]; return `<button class="fur ${f === c.fur ? 'on' : ''}" data-f="${f}" style="background:linear-gradient(135deg,${k.L[0]} 55%,${k.L[1] === k.L[0] ? k.L[2] : k.L[1]} 55%)" aria-label="${k.name}"></button>`; }).join('');
  modal(`<h3>Pixel companion</h3><p class="mut">A tiny pixel friend who wanders your pages. It never blocks taps or typing. Tap it to say hi; press and hold to pet it.</p>
    <canvas id="ppv" style="display:block;margin:6px auto;image-rendering:pixelated"></canvas>
    <div class="row sp"><span>Show companion</span><input type="checkbox" id="pon" ${c.on ? 'checked' : ''} style="width:22px;height:22px"></div>
    <label>Who is it?</label><select id="pk">${opt([['pet', 'A pixel pet'], ['character:chapter', 'Main character of this chapter'], ['character:book', 'Main character of this book']], c.mode === 'pet' ? 'pet' : 'character:' + c.follow)}</select>
    <div id="pfw" ${c.mode === 'pet' ? 'hidden' : ''}><p class="mut" style="margin:8px 0 0">It reads your chapter, finds the character mentioned most, and dresses the sprite from their Assets page (hair, eyes, clothes, hats, cloaks, glasses…). Add those looks to the Appearance field to change it.</p><div class="row sp" style="margin-top:8px"><span>Bring a pet along</span><input type="checkbox" id="pwp" ${c.withPet ? 'checked' : ''} style="width:22px;height:22px"></div></div>
    <label>Pet</label><select id="psp">${opt(Object.keys(PP.SPECIES).map(k => [k, PP.SPECIES[k]]), c.species)}</select>
    <label>Fur</label><div class="furs" id="pfur">${furHtml()}</div>
    <label>Pet's name</label><input id="pnm" value="${esc(c.name)}" maxlength="16">
    <label>Size</label><select id="psz">${opt([[1, 'Tiny'], [2, 'Small'], [3, 'Medium'], [4, 'Large']], c.sz)}</select>
    <label>How lively</label><select id="pen">${opt([['calm', 'Calm (naps a lot)'], ['normal', 'Normal'], ['playful', 'Playful']], c.energy)}</select>
    <label>Where</label><select id="pwh">${opt([['both', 'Reading and writing'], ['reading', 'Reading only'], ['writing', 'Writing only'], ['everywhere', 'Everywhere in the app']], c.where)}</select>
    <label>Accessory (earned by reading)</label><select id="pac">${[['auto', 'Best one I have earned'], ['none', 'None'], ...PP.ACCS.map(a => [a[0], (PP.unlocked().indexOf(a[0]) >= 0 ? '' : '🔒 ') + a[0][0].toUpperCase() + a[0].slice(1) + ' · ' + a[1] + ' h of reading'])].map(([v, l]) => `<option value="${v}" ${v === (c.acc || 'auto') ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="row sp" style="margin-top:8px"><span>Festive hats in December</span><input type="checkbox" id="pse" ${c.season ? 'checked' : ''} style="width:22px;height:22px"></div>
    <div class="row sp" style="margin-top:12px"><button class="btn" data-a="c">Cancel</button><button class="btn primary" data-a="s">Save</button></div>`, (sheet, close) => {
    const prev = () => { const cv = sheet.querySelector('#ppv'); try { PP.preview(cv, { kind: 'pet', species: c.species, fur: c.fur, pose: 'sit', scale: 3, acc: c.acc === 'none' ? null : (c.acc && c.acc !== 'auto' ? (PP.unlocked().indexOf(c.acc) >= 0 ? c.acc : null) : (PP.unlocked().slice(-1)[0] || null)) }); } catch (e) { } };
    const live = () => { const k = sheet.querySelector('#pk').value; c.on = sheet.querySelector('#pon').checked; c.mode = k === 'pet' ? 'pet' : 'character'; if (k !== 'pet') c.follow = k.split(':')[1]; c.withPet = sheet.querySelector('#pwp').checked; c.name = (sheet.querySelector('#pnm').value || 'Mochi').trim(); c.sz = +sheet.querySelector('#psz').value; c.energy = sheet.querySelector('#pen').value; c.where = sheet.querySelector('#pwh').value; c.season = sheet.querySelector('#pse').checked; c.acc = sheet.querySelector('#pac').value; sheet.querySelector('#pfw').hidden = c.mode === 'pet'; prev(); PP.apply(c); };
    sheet.querySelectorAll('select,input').forEach(x => { x.onchange = live; x.oninput = live; });
    const wireFur = () => sheet.querySelectorAll('.fur').forEach(b => b.onclick = () => { c.fur = b.dataset.f; sheet.querySelectorAll('.fur').forEach(x => x.classList.toggle('on', x === b)); live(); });
    sheet.querySelector('#psp').onchange = () => { c.species = sheet.querySelector('#psp').value; c.fur = Object.keys(PP.COATS[c.species])[0]; sheet.querySelector('#pfur').innerHTML = furHtml(); wireFur(); live(); };
    wireFur(); prev();
    sheet.querySelector('[data-a=c]').onclick = () => { PP.apply(old); close(); };
    sheet.querySelector('[data-a=s]').onclick = async () => { live(); Object.assign(PETCFG, c); await kset('pet', c); close(); toast(c.on ? (c.mode === 'pet' ? c.name + ' is on the page' : 'Companion saved') : 'Companion hidden'); };
  });
}
async function loadPet() { Object.assign(PETCFG, petMigrate(await kget('pet', {}))); if (window.PocketPet) { window.PocketPet.provide = petProvide; window.PocketPet.start(PETCFG); } }

function applyTheme(t) { if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t); applyPalette(PALID, t); }

/* ---------- 1.9: fonts, reading mode, goals, resume, rewrite, checks, recaps, export, covers, backup */
const FONTS = [
  ['ny', 'New York', "ui-serif,'New York',Georgia,serif"], ['georgia', 'Georgia', "Georgia,serif"], ['palatino', 'Palatino', "Palatino,'Palatino Linotype',serif"],
  ['charter', 'Charter', "Charter,'Bitstream Charter',Georgia,serif"], ['iowan', 'Iowan Old Style', "'Iowan Old Style',Georgia,serif"], ['baskerville', 'Baskerville', "Baskerville,'Baskerville Old Face',Georgia,serif"],
  ['times', 'Times', "'Times New Roman',Times,serif"], ['sf', 'San Francisco', "-apple-system,BlinkMacSystemFont,'SF Pro Text',system-ui,sans-serif"], ['avenir', 'Avenir Next', "'Avenir Next',Avenir,sans-serif"],
  ['helv', 'Helvetica Neue', "'Helvetica Neue',Helvetica,Arial,sans-serif"], ['verdana', 'Verdana', "Verdana,Geneva,sans-serif"], ['rounded', 'Rounded', "ui-rounded,'SF Pro Rounded','Avenir Next Rounded',sans-serif"],
  ['courier', 'Typewriter', "'Courier New',Courier,monospace"]];
const MODES = [['scroll', 'Scroll', 'Move through the text by scrolling, like a web page.'], ['swipe', 'Swipe pages', 'Real pages. Swipe left or right to turn.'], ['tap', 'Tap pages', 'Real pages. Tap the left or right edge to turn.'], ['auto', 'Auto-scroll', 'The text moves by itself. Tap to pause.']];
const RTHEMES = [['auto', 'Auto'], ['paper', 'Paper'], ['sepia', 'Sepia'], ['night', 'Night'], ['black', 'Black']];
const SPEEDS = [15, 30, 50, 80, 120], SPNAME = ['Slow', 'Gentle', 'Medium', 'Fast', 'Very fast'];
const P = { font: 'ny', lh: 1.8, mode: 'scroll', rtheme: 'auto', speed: 1, anim: true, br: 1, autohide: true };
const RS = { sleep: 0, t: 0 };
async function loadPrefs() { Object.assign(P, await kget('prefs', {})); VOICE = await kget('voice', null); applyType(); }
const savePrefs = () => kset('prefs', P);
function applyType() { const f = FONTS.find(x => x[0] === P.font) || FONTS[0], r = document.documentElement.style; r.setProperty('--rf', f[2]); r.setProperty('--lh', P.lh); r.setProperty('--fs', S.size + 'px'); }
function setSleep(min) { clearTimeout(RS.t); RS.sleep = min; if (min) RS.t = setTimeout(() => { stopSpeak(); RS.sleep = 0; document.dispatchEvent(new Event('rd-sleep')); toast('Sleep timer finished'); }, min * 60000); }

/* text and reading options sheet (fonts, size, spacing; in the reader also page movement, theme, sleep timer) */
function prefSheet(o) {
  o = o || {};
  const chip = (on, attr, v, label) => `<button class="chip ${on ? 'on' : ''}" ${attr}="${v}">${label}</button>`;
  const body = () => (o.reader ? `<label>Page movement</label><div class="modes">${MODES.map(m => `<button class="mopt ${P.mode === m[0] ? 'on' : ''}" data-md="${m[0]}"><b>${m[1]}</b><span>${m[2]}</span></button>`).join('')}</div>`
      + (P.mode === 'swipe' || P.mode === 'tap' ? `<label>Page turn</label><div class="row">${chip(P.anim, 'data-an', 1, 'Slide')}${chip(!P.anim, 'data-an', 0, 'Instant')}</div>` : '')
      + `<label>Controls while scrolling</label><div class="row">${chip(P.autohide !== false, 'data-ah', 1, 'Hide automatically')}${chip(P.autohide === false, 'data-ah', 0, 'Always show')}</div>`
      + (P.mode === 'auto' ? `<label>Scroll speed</label><div class="row">${SPNAME.map((n, i) => chip(P.speed === i, 'data-sp', i, n)).join('')}</div>` : '') : '')
    + `<label>Font</label><div class="fonts">${FONTS.map(f => `<button class="fopt ${P.font === f[0] ? 'on' : ''}" data-ft="${f[0]}" style="font-family:${f[2]}">${f[1]}</button>`).join('')}</div>`
    + `<label>Size</label><div class="row"><button class="btn sm" data-sz="-1">A−</button><b style="min-width:34px;text-align:center">${S.size}</b><button class="btn sm" data-sz="1">A+</button></div>`
    + `<label>Line spacing</label><div class="row">${[['1.5', 'Tight'], ['1.8', 'Normal'], ['2', 'Relaxed'], ['2.2', 'Airy']].map(a => chip(String(P.lh) === a[0], 'data-lh', a[0], a[1])).join('')}</div>`
    + (o.reader ? `<label>Page colour</label><div class="row">${RTHEMES.map(t => chip(P.rtheme === t[0], 'data-rt', t[0], t[1])).join('')}</div><label>Sleep timer (stops read-aloud and auto-scroll)</label><div class="row">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '60 min']].map(t => chip(RS.sleep === t[0], 'data-sl', t[0], t[1])).join('')}</div>` : '')
    + `<div class="read prev"><p>The lamp had burned for forty years. Tonight it flickered, and the sea seemed to listen.</p></div><button class="btn primary" data-a="x" style="width:100%">Done</button>`;
  modal(`<h2>${o.reader ? 'Reading options' : 'Text'}</h2><div id="pf"></div>`, (sh, close) => {
    const draw = () => { const sc = sh.scrollTop; $('#pf', sh).innerHTML = body(); sh.scrollTop = sc; }; draw();
    sh.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.a === 'x') return close();
      if (d.ft) P.font = d.ft; else if (d.lh) P.lh = parseFloat(d.lh); else if (d.sz) { S.size = Math.max(13, Math.min(34, S.size + parseInt(d.sz, 10))); await kset('size', S.size); }
      else if (d.md) P.mode = d.md; else if (d.rt) P.rtheme = d.rt; else if (d.an) P.anim = d.an === '1'; else if (d.ah !== undefined) P.autohide = d.ah === '1'; else if (d.sp) P.speed = parseInt(d.sp, 10); else if (d.sl !== undefined) setSleep(parseInt(d.sl, 10)); else return;
      applyType(); await savePrefs(); draw(); if (o.after) o.after(d);
    };
  });
}

async function defineWord(word) {
  word = (word || '').toLowerCase(); if (!word) return;
  modal(`<h3>${esc(word)}</h3><div id="df" class="mut">Looking it up…</div><div class="row sp" style="margin-top:12px"><a class="btn sm" target="_blank" rel="noopener" href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}">Open in Wiktionary</a><button class="btn primary" data-a="x">Close</button></div>`, (sh, close) => {
    sh.querySelector('[data-a=x]').onclick = close;
    fetch('https://api.dictionaryapi.dev/v2/entries/en/' + encodeURIComponent(word)).then(r => r.ok ? r.json() : Promise.reject()).then(j => { const e = j[0], ms = (e.meanings || []).slice(0, 3); $('#df', sh).innerHTML = (e.phonetic ? `<p class="mut">${esc(e.phonetic)}</p>` : '') + ms.map(m => `<p><i>${esc(m.partOfSpeech)}</i> ${(m.definitions || []).slice(0, 2).map(d => '<br>• ' + esc(d.definition)).join('')}</p>`).join(''); $('#df', sh).classList.remove('mut'); })
      .catch(() => { $('#df', sh).textContent = 'No definition found, or you are offline. Only this one word is sent when you look it up.'; });
  });
}

/* ---------- quote-mark colours: a character's quote marks take their colour, only when the speaker is clear from the text */
const THINKV = /\b(?:thought|wondered|mused|realized|realised|reflected|considered|told (?:herself|himself|themself|themselves))\b/i;
async function tintCast(w) {
  const list = await all('assets'), ps = charParts(list), ids = new Set(w.links || []);
  S.tint = list.filter(a => a.type === 'character').map(a => ({ id: a.id, color: PocketGuide.colorOf(a), re: mentionRe(a, ps), linked: ids.has(a.id) })).filter(c => c.re && (c.linked || usageFor(list.find(a => a.id === c.id), [w], ps).length));
}
const lift = h => { const n = parseInt(h.slice(1), 16), f = v => Math.round(v + (255 - v) * .55).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
function tintWho(win) {
  if (!S.tint || !S.tint.length || !(SAYV.test(win) || THINKV.test(win))) return null; const hit = new Set();
  S.tint.forEach(c => { c.re.lastIndex = 0; if (c.re.test(win)) hit.add(c); });
  return hit.size === 1 ? [...hit][0] : null;
}
function tintPara(p) {
  const T = String(p), re = /[“"][^”"]{1,900}[”"]/g, ms = []; let m; while ((m = re.exec(T))) ms.push({ a: m.index, b: m.index + m[0].length });
  if (!ms.length || !S.tint || !S.tint.length) return esc(T);
  let out = '', last = 0;
  ms.forEach((q, i) => {
    const after = T.slice(q.b, i + 1 < ms.length ? ms[i + 1].a : T.length).slice(0, 90).split(/[.!?\n]/)[0], before = T.slice(i ? ms[i - 1].b : 0, q.a).slice(-90).split(/[.!?]\s+/).pop();
    const c = tintWho(after) || tintWho(before), cc = c ? (S.tintDark ? lift(c.color) : c.color) : ''; out += esc(T.slice(last, q.a));
    const o = T.charAt(q.a), cl = T.charAt(q.b - 1), body = esc(T.slice(q.a + 1, q.b - 1));
    out += c ? `<span class="qm" style="color:${cc}">${esc(o)}</span>${body}<span class="qm" style="color:${cc}">${esc(cl)}</span>` : esc(o) + body + esc(cl); last = q.b;
  });
  return out + esc(T.slice(last));
}
const tintText = t => String(t || '').split(/\n+/).map(p => '<p>' + tintPara(p) + '</p>').join('');
/* ---------- reading mode */
function openReader(w, startIdx, startRatio) {
  S.rcur = { w: w.id, c: (w.chapters[startIdx] || {}).id }; S.rdOpen = () => { const b = $('#rx'); if (b) b.click(); };
  castFor(w).then(x => { S.cast = x; }); const tintDone = tintCast(w).catch(() => { S.tint = []; });
  let idx = startIdx, page = 0, pages = 1, W = 0, playing = false, raf = 0, lastT = 0, acc = 0, sx = 0, sy = 0, swiped = false, svt = 0, cur = startRatio || 0, rz = 0, act = Date.now(), rdSec = 0, rdW = 0, lastR = null, lastTop = 0, fin = false, statT = 0, selT = 0;
  const el = document.createElement('div'); el.id = 'reader'; document.body.appendChild(el);
  let rb = null, pgs = null; const ch = () => w.chapters[idx], paged = () => P.mode === 'swipe' || P.mode === 'tap';
  const ratio = () => { if (!rb) return cur; if (paged()) return pages > 1 ? page / (pages - 1) : 0; const a = pgs.querySelector('.read[data-ci="' + idx + '"]'); if (!a) return 0; const top = a.getBoundingClientRect().top - rb.getBoundingClientRect().top, m = a.offsetHeight - rb.clientHeight; return m > 0 ? Math.max(0, Math.min(1, -top / m)) : (rb.scrollTop + rb.clientHeight >= rb.scrollHeight - 2 && hi >= w.chapters.length - 1 ? 1 : 0); };
  /* continuous scroll: neighbouring chapters are attached as you near either end, so the book reads like one long page */
  let lo = startIdx, hi = startIdx;
  const artEl = i => { const c = w.chapters[i]; return '<article class="read" data-ci="' + i + '">' + (c.text ? tintText(c.text) : '<p class="mut">This chapter is empty.</p>') + '</article>'; };
  const divEl = i => '<div class="chdiv"><span>' + esc(w.chapters[i].title) + '</span></div>';
  const mk = a => { const i = +a.dataset.ci, id = w.chapters[i].id; (w.marks || []).filter(m => m.c === id && m.kind === 'highlight').forEach(m => { try { hlQuote(a, m.quote, 'hlt', false); } catch (e) { } }); };
  const endNote = () => { const t = $('#rtail', el); if (t) t.innerHTML = hi >= w.chapters.length - 1 ? '<div class="rdend">The end</div>' : ''; };
  const appendNext = () => { if (hi >= w.chapters.length - 1) return false; hi++; $('#rtail', el).insertAdjacentHTML('beforebegin', divEl(hi) + artEl(hi)); mk($('#rtail', el).previousElementSibling); endNote(); return true; };
  const prependPrev = () => { if (lo <= 0) return false; const h0 = rb.scrollHeight, t0 = rb.scrollTop; lo--; pgs.insertAdjacentHTML('afterbegin', artEl(lo) + divEl(lo + 1)); mk(pgs.firstElementChild); rb.scrollTop = t0 + (rb.scrollHeight - h0); return true; };
  const fill = () => { if (paged() || !rb) return; let n = 0; while (rb.scrollTop + rb.clientHeight > rb.scrollHeight - 1.6 * rb.clientHeight && n++ < 4 && appendNext()); n = 0; while (rb.scrollTop < 1.2 * rb.clientHeight && n++ < 4 && prependPrev()); };
  const activeIdx = () => { const t0 = rb.getBoundingClientRect().top, y = rb.clientHeight * .3; let ai = lo; $$('.read', pgs).forEach(a => { if (a.getBoundingClientRect().top - t0 <= y) ai = +a.dataset.ci; }); return ai; };
  const flush = () => { const a = rdSec, b = rdW; rdSec = 0; rdW = 0; if (a > 0 || b > 0) logRead(a, b, w.id); };
  const finCheck = () => { if (fin || idx !== w.chapters.length - 1 || cur < .96) return; fin = true; if (w.shelf !== 'done') { w.shelf = 'done'; (w.lib ? putLib(w) : saveWork(w, false)).catch(() => { }); toast('🎉 Finished ' + w.title); if (window.PocketPet) PocketPet.event('goal'); } };
  const progress = () => { if (!paged() && rb) { const ai = activeIdx(); if (ai !== idx) { idx = ai; lastR = null; const sp = $('.rdt span', el); if (sp) sp.textContent = ch().title; S.rcur = { w: w.id, c: ch().id }; if (window.PocketPet) PocketPet.event('goal'); } } cur = ratio(); { const cw = words(ch().text || ''); if (lastR !== null) { const d = cur - lastR; if (d > 0 && d < .25) rdW += d * cw; } lastR = cur; act = Date.now(); finCheck(); const th = $('#rbi2', el); if (th) th.style.width = Math.round((paged() ? (page + 1) / pages : cur) * 100) + '%'; } const i = $('#rbi', el), p = $('#rpc', el); if (i) i.style.width = Math.round((paged() ? (page + 1) / pages : cur) * 100) + '%'; if (p) p.textContent = paged() ? (page + 1) + ' / ' + pages : Math.round(cur * 100) + '%'; };
  const save = () => { clearTimeout(svt); svt = setTimeout(() => { kset('resume', { w: w.id, c: ch().id, r: cur, at: now(), rd: 1 }); kset('prog_' + w.id, { c: ch().id, r: cur, at: now() }); }, 300); };
  const stopAuto = () => { playing = false; cancelAnimationFrame(raf); const b = $('#rp', el); if (b) b.textContent = '▶'; };
  const startAuto = () => { if (P.mode !== 'auto') return; playing = true; acc = 0; lastT = 0; const b = $('#rp', el); if (b) b.textContent = '⏸'; raf = requestAnimationFrame(tick); };
  const toggleAuto = () => { if (playing) { stopAuto(); el.classList.remove('nobars'); } else { startAuto(); el.classList.add('nobars'); } };
  function tick(t) {
    if (!playing) return; if (!lastT) lastT = t; acc += SPEEDS[P.speed] * Math.min(0.2, (t - lastT) / 1000); lastT = t; const st = Math.floor(acc);
    if (st > 0) { acc -= st; rb.scrollTop += st; }
    fill(); if (rb.scrollTop >= rb.scrollHeight - rb.clientHeight - 1 && hi >= w.chapters.length - 1) { stopAuto(); el.classList.remove('nobars'); toast('End of chapter'); } else raf = requestAnimationFrame(tick);
  }
  function layout() {
    const cs = getComputedStyle(rb), pad = 22; W = rb.clientWidth; const H = rb.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    pgs.style.height = H + 'px'; pgs.style.columnWidth = (W - 2 * pad) + 'px'; pgs.style.columnGap = (2 * pad) + 'px'; pgs.style.padding = '0 ' + pad + 'px';
    pages = Math.max(1, Math.round(pgs.scrollWidth / W));
  }
  function goPage(n, anim) {
    if (n < 0) return prevChapter(true); if (n >= pages) return nextChapter();
    page = n; pgs.style.transition = anim && P.anim ? '' : 'none'; pgs.style.transform = 'translateX(' + (-page * W) + 'px)'; progress(); save();
  }
  const nextChapter = () => { if (idx < w.chapters.length - 1) { idx++; lastR = null; if (window.PocketPet) PocketPet.event('goal'); render(0); } else toast('End of the story'); };
  const prevChapter = end => { if (idx > 0) { idx--; render(end ? 1 : 0); } else toast('This is the first chapter'); };
  function place(r) {
    if (paged()) { layout(); goPage(Math.max(0, Math.min(pages - 1, Math.round(r * (pages - 1)))), false); }
    else { const a = pgs.querySelector('.read[data-ci="' + idx + '"]'); if (a) { const at = a.getBoundingClientRect().top - rb.getBoundingClientRect().top + rb.scrollTop, m = Math.max(0, a.offsetHeight - rb.clientHeight); rb.scrollTop = at + r * m; } fill(); progress(); }
  }
  function render(r) {
    stopAuto(); const c = ch();
    el.className = 'rd rd-' + P.rtheme + ' m-' + P.mode; S.tintDark = (m => m ? (.2126 * m[0] + .7152 * m[1] + .0722 * m[2]) / 255 < .4 : false)((getComputedStyle(el).backgroundColor.match(/\d+/g) || []).map(Number));
    lo = idx; hi = idx; const paras = c.text ? tintText(c.text) : '<p class="mut">This chapter is empty.</p>';
    el.innerHTML = `<header class="rdbar"><button class="ib" id="rx" aria-label="Close reader"><svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="rdt"><b>${esc(w.title)}</b><span>${esc(c.title)}</span></div><button class="ib aa" id="ra" aria-label="Reading options">Aa</button></header>
      <div class="rq" id="rq" hidden><div class="rqr"><small>A</small><input type="range" id="rqs" min="14" max="32" step="1" value="${S.size}"><big>A</big></div><div class="rqr"><span>🔅</span><input type="range" id="rqb" min="35" max="110" step="1" value="${Math.round((P.br || 1) * 100)}"><span>🔆</span></div><div class="rqr rqc">${RTHEMES.map(t => `<button class="chip ${P.rtheme === t[0] ? 'on' : ''}" data-rqt="${t[0]}">${t[1]}</button>`).join('')}</div><button class="btn sm" id="rqm" style="width:100%">More reading options…</button></div><div class="rthin"><i id="rbi2"></i></div>
      <div class="rdbody" id="rb"><div class="pgs" id="pgs"><article class="read" data-ci="${idx}">${paras}</article>${paged() ? '' : `<div id="rtail"></div><div class="rdnav" hidden><button class="btn" id="cp" ${idx ? '' : 'disabled'}>‹ Previous</button><span class="mut">Chapter ${idx + 1} of ${w.chapters.length}</span><button class="btn primary" id="cn" ${idx < w.chapters.length - 1 ? '' : 'disabled'}>Next ›</button></div>`}</div></div>
      <footer class="rdfoot"><button class="ib" id="rl" aria-label="${paged() ? 'Previous page' : 'Previous chapter'}">‹</button><div class="rbar"><i id="rbi"></i></div><span id="rpc" class="rpc"></span>${P.mode === 'auto' ? '<button class="ib" id="rp" aria-label="Play or pause">▶</button>' : ''}<button class="ib" id="rs" aria-label="Read aloud">🔊</button><button class="ib" id="rn" aria-label="${paged() ? 'Next page' : 'Next chapter'}">›</button></footer>`;
    rb = $('#rb', el); pgs = $('#pgs', el);
    $('#rx', el).onclick = close; el.style.filter = (P.br && P.br < 1) || P.br > 1 ? 'brightness(' + P.br + ')' : '';
    const rq = $('#rq', el), openOpts = () => prefSheet({ reader: true, after: d => { if (d.sl !== undefined || d.sp !== undefined) return; render(cur); } });
    $('#ra', el).onclick = () => { rq.hidden = !rq.hidden; el.classList.remove('nobars'); };
    $('#rqm', el).onclick = () => { rq.hidden = true; openOpts(); };
    $('#rqs', el).oninput = e => { const r0 = ratio(); S.size = +e.target.value; applyType(); if (!paged()) { place(r0); } else { clearTimeout(rz); rz = setTimeout(() => render(r0), 250); } };
    $('#rqs', el).onchange = () => kset('size', S.size);
    $('#rqb', el).oninput = e => { P.br = +e.target.value / 100; el.style.filter = P.br === 1 ? '' : 'brightness(' + P.br + ')'; }; $('#rqb', el).onchange = savePrefs;
    $$('[data-rqt]', el).forEach(b => b.onclick = () => { P.rtheme = b.dataset.rqt; savePrefs(); render(cur); });
    $('#rl', el).onclick = () => paged() ? goPage(page - 1, true) : prevChapter(); $('#rn', el).onclick = () => paged() ? goPage(page + 1, true) : nextChapter();
    if ($('#cp', el)) { $('#cp', el).onclick = () => prevChapter(); $('#cn', el).onclick = () => nextChapter(); }
    if ($('#rp', el)) $('#rp', el).onclick = toggleAuto;
    $('#rs', el).onclick = () => S.speaking ? stopSpeak() : speak(ch().text || '');
    rb.onscroll = () => { if (!paged()) { fill(); progress(); save(); const t = rb.scrollTop, d = t - lastTop; if (P.autohide !== false && !playing) { if (d > 14 && t > 80) { el.classList.add('nobars'); rq.hidden = true; } else if (d < -22) el.classList.remove('nobars'); } lastTop = t; } };
    $$('.read', el).forEach(mk); lastR = null; endNote();
    rb.onclick = e => {
      if (swiped) { swiped = false; return; } if (e.target.closest('button')) return; if (!rq.hidden) { rq.hidden = true; return; } { const sl = window.getSelection(); if (sl && !sl.isCollapsed) return; } const x = e.clientX / window.innerWidth;
      if (P.mode === 'tap') { if (x < 0.33) return goPage(page - 1, true); if (x > 0.67) return goPage(page + 1, true); }
      if (P.mode === 'auto') return toggleAuto(); el.classList.toggle('nobars');
    };
    rb.onpointerdown = e => { sx = e.clientX; sy = e.clientY; };
    rb.onpointerup = e => { if (P.mode !== 'swipe') return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; goPage(page + (dx < 0 ? 1 : -1), true); setTimeout(() => { swiped = false; }, 350); } };
    requestAnimationFrame(() => { place(r); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (rb && el.isConnected) place(cur); }); });
  }
  const onResize = () => { clearTimeout(rz); rz = setTimeout(() => { if (el.isConnected) render(cur); }, 200); };
  function close() { stopAuto(); stopSpeak(); flush(); clearInterval(statT); document.removeEventListener('selectionchange', selFn); window.removeEventListener('resize', onResize); clearTimeout(svt); const saved = Promise.all([kset('resume', { w: w.id, c: ch().id, r: cur, at: now(), rd: 1 }), kset('prog_' + w.id, { c: ch().id, r: cur, at: now() })]).catch(() => { }), cid = ch().id; el.remove(); S.rdOpen = null; S.rcur = null; saved.then(() => { if (S.cur) vChapter(w.id, cid); else if (S.tab === 'library') { if (S.stack.length) { const f = S.stack[S.stack.length - 1]; f(); } else vLibrary(); } else if (S.tab === 'stories' && !S.stack.length) vStories(); }); }
  window.addEventListener('resize', onResize); el.addEventListener('pointerdown', () => { act = Date.now(); });
  statT = setInterval(() => { if (document.hidden) return; if (Date.now() - act < 45000 || playing || S.speaking) rdSec += 5; if (rdSec >= 30) flush(); }, 5000);
  /* select a word or phrase: highlight, note, define, copy */
  const selFn = () => { clearTimeout(selT); selT = setTimeout(() => {
    const sel = window.getSelection(); let root = null; { const n = sel && sel.anchorNode; const pe = n && (n.nodeType === 1 ? n : n.parentElement); root = pe && pe.closest ? pe.closest('.read') : null; if (root && !el.contains(root)) root = null; } let b = $('#rsel', el); const q = sel ? sel.toString().trim().replace(/\s+/g, ' ') : '';
    if (!root || !sel || sel.isCollapsed || q.length < 2 || q.length > 600) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'rsel'; el.appendChild(b); }
    const one = q.split(' ').length <= 2;
    b.innerHTML = '<button id="rs1">🖍 Highlight</button><button id="rs2">📝 Note</button>' + (one ? '<button id="rs3">📖 Define</button>' : '') + '<button id="rs6">＋ Event</button><button id="rs5">＋ Asset</button><button id="rs4">Copy</button>';
    const r = sel.getRangeAt(0).getBoundingClientRect(), bw = b.offsetWidth || 260; b.style.left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)) + 'px'; b.style.top = Math.max(70, r.top - 52) + 'px';
    b.querySelectorAll('button').forEach(x => { x.onmousedown = x.ontouchstart = ev => ev.preventDefault(); });
    const mark = async note => { w.marks = w.marks || []; w.marks.push({ id: uid(), kind: 'highlight', c: w.chapters[+root.dataset.ci].id, quote: q, note: note || '', at: now() }); await (w.lib ? putLib(w) : saveWork(w, false)); sel.removeAllRanges(); b.remove(); try { hlQuote(root, q, 'hlt', false); } catch (e) { } toast(note ? 'Note saved' : 'Highlighted'); };
    $('#rs1', b).onclick = () => mark('');
    $('#rs2', b).onclick = async () => { const n = await ask('Note', 'Your note on “' + (q.length > 40 ? q.slice(0, 40) + '…' : q) + '”', '', true); if (n) mark(n); };
    if ($('#rs3', b)) $('#rs3', b).onclick = () => { const wd = q.replace(/[^\p{L}'’-]/gu, ''); sel.removeAllRanges(); b.remove(); defineWord(wd); };
    $('#rs6', b).onclick = async () => { const ci = +root.dataset.ci; sel.removeAllRanges(); b.remove(); try { const as = await all('assets'); if (!w.plot || !w.plot.built) { const ps2 = charParts(as); w.plot = PocketPlot.build(w, as, (a, t) => { const re = mentionRe(a, ps2); if (!re) return 0; re.lastIndex = 0; const m = String(t).match(re); return m ? m.length : 0; }, w.plot); } const chs = as.filter(a => a.type === 'character'); eventSheet(w, { id: uid(), ch: ci + 1, title: '', text: q.slice(0, 400), kind: 'event', who: [], tension: 5, manual: true, major: true, _new: true, _autofill: true }, chs, async () => { await (w.lib ? putLib(w) : saveWork(w, false)); }, () => toast('Event added to the outline')); } catch (er) { toast(er.message, true); } };
    $('#rs5', b).onclick = () => { const pe = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement), para = pe && pe.closest ? (pe.closest('p,div') || {}).textContent || '' : ''; sel.removeAllRanges(); b.remove(); genSheet({ name: q.split(' ').length <= 4 ? q : '', prompt: para.slice(0, 300), stay: true }); };
    $('#rs4', b).onclick = () => { try { navigator.clipboard.writeText(q); toast('Copied'); } catch (e) { } sel.removeAllRanges(); b.remove(); };
  }, 260); };
  document.addEventListener('selectionchange', selFn);
  tintDone.then(() => { if (el.isConnected) render(startRatio || 0); });
  return { close };
}

/* ---------- writing goal, streak, resume */
const p2 = n => ('0' + n).slice(-2), dayKey = d => { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
async function logWords(n) {
  if (!(n > 0)) return; const lg = await kget('log', {}), k = dayKey(), prev = lg[k] || 0, goal = await kget('goal', 300); lg[k] = prev + n; await kset('log', lg);
  if (goal && prev < goal && prev + n >= goal) { toast('🎉 Daily goal reached!'); if (window.PocketPet) window.PocketPet.event('goal'); }
}
function streakOf(lg, goal) { let n = 0; const d = new Date(), ok = k => (lg[k] || 0) >= Math.max(1, goal || 1); if (!ok(dayKey(d))) d.setDate(d.getDate() - 1); while (ok(dayKey(d)) && n < 3650) { n++; d.setDate(d.getDate() - 1); } return n; }
async function goalCardHtml() {
  const goal = await kget('goal', 300), lg = await kget('log', {}), today = lg[dayKey()] || 0, st = streakOf(lg, goal), pct = goal ? Math.min(100, Math.round(today / goal * 100)) : 0;
  return `<div class="goal tap" id="goal"><div class="ring" style="--p:${pct}"><b>${goal ? pct + '%' : '–'}</b></div><div class="meta"><div class="t">${goal ? today.toLocaleString() + ' / ' + goal.toLocaleString() + ' words today' : today.toLocaleString() + ' words today'}</div><div class="m">${st ? '🔥 ' + st + '-day streak' : goal ? 'Write ' + goal + ' words to start a streak' : 'Set a daily goal'}</div></div>${CHEV}</div>`;
}
function goalSheet() {
  kget('goal', 300).then(g => modal(`<h2>🎯 Daily writing goal</h2><p class="mut">Words you type or dictate count. Text written by the AI doesn’t.</p><div class="row">${[0, 100, 200, 300, 500, 1000].map(n => `<button class="chip ${g === n ? 'on' : ''}" data-g="${n}">${n ? n + ' words' : 'Off'}</button>`).join('')}</div><button class="btn" data-a="x" style="margin-top:14px">Close</button>`,
    (sh, close) => { sh.onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return close(); await kset('goal', parseInt(b.dataset.g, 10)); close(); if (S.tab === 'stories' && !S.stack.length) vStories(); }; }));
}
async function openResume(rs) {
  const w = await get('works', rs.w), c = w && w.chapters.find(x => x.id === rs.c); if (!c) return toast('That chapter is gone.', true);
  S.pendR = rs.r || 0; S.autoReader = !!rs.rd; S.stack.push(() => vWork(w.id)); nav(() => vChapter(w.id, c.id));
}

/* ---------- AI helpers: rewrite, check, recap */
const ctxFor = async (w, c, allAssets) => { const ctx = await buildCtx(w, c, allAssets ? (await all('assets')).map(a => a.id) : null, allAssets ? 3200 : 0); ctx.recent = ''; return ctx; };
const RW = [['polish', '🎙️ Clean up my dictation', 'Fix punctuation, paragraphs and speech-to-text slips. Keeps your words.', 'Clean up this dictated text: fix punctuation, capitalisation, paragraph breaks and obvious speech-to-text mistakes. Keep my wording and meaning. Do not add or remove ideas.'],
  ['tighten', '✂️ Tighten', 'Cut filler and repetition.', 'Tighten it: cut filler, repetition and weak qualifiers while keeping my voice and every plot point.'],
  ['vivid', '🎨 More vivid', 'Concrete, sensory detail.', 'Make it more vivid with concrete, specific, sensory detail. Keep the length close to the original.'],
  ['human', '🧑 Sound more human', 'Replace stock phrases and robotic rhythm.', 'Make it sound like a real person wrote it: vary the rhythm, replace clichés and stock phrases with specific details, trim neat summary lines. Keep the plot exactly the same.']];
function rewriteSheet(w, c, ta) {
  const s0 = ta.selectionStart, e0 = ta.selectionEnd, hasSel = e0 - s0 > 1, text = hasSel ? ta.value.slice(s0, e0) : ta.value;
  if (!text.trim()) return toast('Write something first.', true);
  if (text.length > 6000) return toast('That’s a lot at once. Select a part (up to about 1,000 words) and try again.', true);
  modal(`<h2>✨ Rewrite</h2><p class="mut">${hasSel ? 'Your selection, ' : 'The whole chapter, '}${words(text).toLocaleString()} words.${hasSel ? '' : ' Select a passage first to rewrite just that.'}</p>
    <div class="modes" id="rwl">${RW.map(r => `<button class="mopt" data-rw="${r[0]}"><b>${r[1]}</b><span>${r[2]}</span></button>`).join('')}<button class="mopt" data-rw="mood"><b>🎭 Change the mood</b><span>Say the mood you want.</span></button></div>
    <div id="rwm" hidden><label>Mood</label><input type="text" id="rwi" placeholder="e.g. tense, tender, darkly funny"><button class="btn primary" id="rwg" style="margin-top:8px">Rewrite</button></div>
    <div id="rwo" style="margin-top:10px"></div><button class="btn" data-a="x" style="margin-top:8px">Cancel</button>`,
    (sh, close) => {
      let kind = '', res = '';
      const run = async () => {
        const out = $('#rwo', sh), stop = working(out, 'Rewriting'); let instr;
        if (kind === 'mood') { const m = $('#rwi', sh).value.trim(); if (!m) { stop(); out.innerHTML = '<div class="note bad">Say which mood you want.</div>'; return; } instr = `Rewrite it in a ${m} mood, keeping the same events.`; } else instr = RW.find(r => r[0] === kind)[3];
        try {
          const d = await cloud({ prompt: `${instr} Keep the same point of view, tense and names. Reply with the rewritten text only, no notes or quotation marks.\n\nTEXT:\n${text}`, context: await ctxFor(w, c), max_tokens: Math.min(2200, Math.ceil(words(text) * 1.7) + 200) }); stop(); res = (d.text || '').trim();
          out.innerHTML = `<div class="mut">Rewritten by ${esc(viaText(d))}</div><div class="read" style="margin:8px 0">${res.split(/\n+/).map(p => '<p>' + esc(p) + '</p>').join('')}</div><div class="row"><button class="btn primary" id="rwk">Replace</button><button class="btn" id="rwt">Try again</button></div>`;
          $('#rwk', sh).onclick = () => { c.versions = c.versions || []; c.versions.unshift({ at: now(), text: ta.value, label: 'before Rewrite' }); c.versions = c.versions.slice(0, 5); ta.setRangeText(res, hasSel ? s0 : 0, hasSel ? e0 : ta.value.length, 'end'); ta.dispatchEvent(new Event('input')); close(); toast('Replaced'); };
          $('#rwt', sh).onclick = run;
        } catch (e) { stop(); errBox(out, e); }
      };
      sh.onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.a === 'x') return close(); if (d.rw) { kind = d.rw; $$('.mopt', sh).forEach(x => x.classList.toggle('on', x === b)); if (kind === 'mood') { $('#rwm', sh).hidden = false; $('#rwg', sh).onclick = run; $('#rwi', sh).focus(); } else { $('#rwm', sh).hidden = true; run(); } } };
    });
}
/* Offline checks: no AI needed. Finds writing slips like a repeated or cut-off line. */
function localChecks(text) {
  const out = [], T = String(text || ''), norm = x => x.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const q = s => '“' + (s.length > 90 ? s.slice(0, 90).trim() + '…' : s.trim()) + '”', add = (msg, quote, auto, extra) => out.push(Object.assign({ msg, quote, auto: auto || '' }, extra || {}));
  const paras = T.split(/\n+/).map(x => x.trim()).filter(Boolean), segs = [], cutDone = new Set();
  paras.forEach(p => (p.match(/[^.!?…]+(?:[.!?…]+["”’']?|$)\s*/g) || [p]).forEach(x => { if (x.trim()) segs.push(x.trim()); }));
  const seen = new Map();
  segs.forEach((x, i) => { const n = norm(x); if (n.split(' ').length >= 6) { if (seen.has(n)) add('Repeated line: ' + q(x), x, 'dup', { last: true }); else seen.set(n, i); } });
  for (let i = 0; i < segs.length - 1; i++) {
    const a = norm(segs[i]), b = norm(segs[i + 1]); if (a.length >= 20 && b.length > a.length && b.startsWith(a)) { add('A line is cut off and then written again in full: ' + q(segs[i]), segs[i], 'dupcut'); cutDone.add(segs[i]); }
  }
  paras.forEach(p => {
    if (/[-‐‑–—]$/.test(p) && !/[.!?"”’']$/.test(p)) { if (!cutDone.has(p)) add('A line stops in the middle of a word or thought: ' + q(p.slice(-70)), p.slice(-70)); }
    else if (/[\p{L}\p{N}]$/u.test(p) && p.length > 60) add('A paragraph ends without punctuation: ' + q(p.slice(-70)), p.slice(-70));
    const qd = (p.match(/"/g) || []).length, lo = (p.match(/“/g) || []).length, lc = (p.match(/”/g) || []).length; if (qd % 2 || lo !== lc) add('Quote marks do not match: ' + q(p.slice(0, 70)), p.slice(0, 70));
  });
  const rw = T.match(/\b([A-Za-z]{2,})\s+\1\b/gi); if (rw) [...new Set(rw)].slice(0, 5).forEach(x => { if (!/^(had had|that that)$/i.test(x)) add('Word repeated: “' + x + '”', x, 'dupword'); });
  const seenQ = new Set(); return out.filter(f => { const k = f.auto + f.quote; if (seenQ.has(k)) return false; seenQ.add(k); return true; }).slice(0, 12);
}
const CHECK_RULES = `You are a careful continuity editor. Read the CHAPTER TEXT slowly, twice. Hunt for real problems inside the text itself AND against the story notes, characters/places/things list and earlier chapters (if any are given; they may be empty).
Look for:
1. Facts that clash: names, ages, looks, abilities, places, weapons, time of day, weather.
2. Knowledge slips: a character acts as if they know someone and later asks who they are (or the reverse); someone knows something they were never told.
3. Body and object continuity: who is holding, touching or wearing what. Flag it when a hand, weapon or object is in one place and then used somewhere else with no change shown.
4. Position and movement: characters who are in two places, move without a transition, or speak from where they could not.
5. Speaker problems: lines where it is unclear who is talking, or a reply that does not answer what was said.
6. Wording that contradicts itself (a cold night with a firestorm is fine; breath fogging on a character who is shown not to breathe is not).
7. A passage repeated, cut off, or restarted.
Rules: copy the exact few words from the chapter inside straight double quotes, then say what is wrong, then give a short fix. One line per problem, in exactly this form: - "exact words from the chapter" — problem. Fix: short fix
Report only real problems you can point to. Do not invent problems and do not comment on style or quality. Do not rewrite the chapter. If, after two careful reads, you really find nothing, reply exactly: No problems found.`;
function checkChunks(t) { const out = []; let i = 0; while (i < t.length && out.length < 6) { let e = Math.min(t.length, i + 5500); if (e < t.length) { const k = t.lastIndexOf('\n', e); if (k > i + 3000) e = k; } out.push(t.slice(Math.max(0, i - 400), e)); i = e; } return out; }
function parseFindings(txt) {
  return String(txt || '').split(/\n+/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(x => x.length > 8).map(x => {
    const m = x.match(/^["“'‘](.{3,}?)["”'’]\s*(?:[—–:-]+|\.\.\.)\s*(.*)$/s); let quote = '', rest = x;
    if (m) { quote = m[1].trim(); rest = m[2].trim(); }
    const fx = rest.match(/^(.*?)\s*Fix:\s*(.*)$/is); const msg = (fx ? fx[1] : rest).trim() || x, hint = fx ? fx[2].trim() : '';
    return { msg, quote, hint, auto: '' };
  });
}
/* Finding a quote inside the chapter, forgiving about curly quotes, dashes and spacing. */
const NQ = { '“': '"', '”': '"', '‘': "'", '’': "'", '‑': '-', '‐': '-', '–': '-', '—': '-', '\u00a0': ' ' };
function normMap(t) { let s = '', map = [], sp = false; for (let i = 0; i < t.length; i++) { let ch = NQ[t[i]] || t[i]; if (/\s/.test(ch)) { if (sp) continue; ch = ' '; sp = true; } else sp = false; s += ch.toLowerCase(); map.push(i); } return { s, map }; }
function findQuote(text, quote, last) {
  let q = String(quote || '').trim().replace(/^["“'‘]+|["”'’]+$/g, '').replace(/(\.\.\.|…)$/, '').trim(); if (q.length < 4) return null;
  const T = normMap(text), Q = normMap(q).s.trim(); let k = last ? T.s.lastIndexOf(Q) : T.s.indexOf(Q), len = Q.length;
  if (k < 0 && Q.length > 40) { const h = Q.slice(0, 40); k = T.s.indexOf(h); len = h.length; }
  if (k < 0) return null; return { s: T.map[k], e: T.map[Math.min(T.map.length - 1, k + len - 1)] + 1 };
}
function hlQuote(root, quote, cls, scroll) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; let full = ''; while (w.nextNode()) { const cn = w.currentNode, pp = cn.parentNode && cn.parentNode.closest ? cn.parentNode.closest('p') : null; nodes.push({ n: cn, at: full.length }); full += cn.nodeValue; const nx = w.nextNode(); if (nx) { w.previousNode(); const np = nx.parentNode && nx.parentNode.closest ? nx.parentNode.closest('p') : null; if (np !== pp) full += '\n'; } else full += '\n'; }
  const f = findQuote(full, quote); if (!f) return null; const segs = [];
  nodes.forEach(o => { const a = Math.max(f.s, o.at), b = Math.min(f.e, o.at + o.n.nodeValue.length); if (b > a) segs.push({ n: o.n, a: a - o.at, b: b - o.at }); });
  let first = null; segs.reverse().forEach(s => { const r = document.createRange(); r.setStart(s.n, s.a); r.setEnd(s.n, s.b); const m = document.createElement('mark'); m.className = cls || 'hit'; r.surroundContents(m); first = m; });
  if (first && scroll !== false) first.scrollIntoView({ block: 'center', behavior: 'smooth' }); return first;
}
function hlBar(html, wire) { const o = document.getElementById('hlbar'); if (o) o.remove(); const b = document.createElement('div'); b.id = 'hlbar'; b.innerHTML = html; document.body.appendChild(b); wire(b, () => b.remove()); }
/* Working out a fix: returns {from, to, text, old}. Mechanical slips are fixed offline; the rest ask the AI to rewrite just that passage. */
function cutOut(T, s, e) { let ps = T.lastIndexOf('\n', s - 1) + 1, pe = T.indexOf('\n', e); if (pe < 0) pe = T.length; if (T.slice(ps, pe).trim() === T.slice(s, e).trim()) { while (pe < T.length && T[pe] === '\n') pe++; return { from: ps, to: pe, text: '', old: T.slice(ps, pe).trim() }; } let to = e; if (T[to] === ' ') to++; return { from: s, to, text: '', old: T.slice(s, e) }; }
async function proposeFix(w, c, f) {
  const T = c.text || '', loc = findQuote(T, f.quote, f.last); if (!loc) throw new Error('I could not find that line in the chapter. It may have been edited. Run the check again.');
  if (f.auto === 'dup' || f.auto === 'dupcut') return cutOut(T, loc.s, loc.e);
  if (f.auto === 'dupword') return { from: loc.s, to: loc.e, text: T.slice(loc.s, loc.e).split(/\s+/)[0], old: T.slice(loc.s, loc.e) };
  let ps = T.lastIndexOf('\n', loc.s - 1) + 1, pe = T.indexOf('\n', loc.e); if (pe < 0) pe = T.length;
  if (pe - ps > 1800) { let a = Math.max(ps, loc.s - 700), b = Math.min(pe, loc.e + 700); const sa = T.slice(a, loc.s).search(/[.!?”"]\s+[^.!?]*$/); if (a > ps && sa >= 0) a += sa + 2; const sb = T.slice(loc.e, b).lastIndexOf('. '); if (b < pe && sb >= 0) b = loc.e + sb + 1; ps = a; pe = b; }
  const old = T.slice(ps, pe).trim(), lead = T.slice(ps, pe).search(/\S/), from = ps + Math.max(0, lead), to = from + old.length;
  const d = await cloud({ prompt: `You are fixing one continuity or writing problem in a story passage.\nPROBLEM: ${f.msg}\n${f.hint ? 'SUGGESTED FIX: ' + f.hint + '\n' : ''}Rewrite ONLY this passage so the problem is gone. Change as little as possible. Keep the same voice, tense, names and plot facts, and roughly the same length. Do not add new events. Reply with the corrected passage only: no quotation marks around it, no notes, no label.\n\nPASSAGE:\n${old}`, context: await ctxFor(w, c, true), max_tokens: 700 });
  let t = (d.text || '').trim().replace(/^(corrected passage|passage|rewritten passage)\s*:\s*/i, '').replace(/^```\w*\n?|\n?```$/g, '').trim();
  if (t.length < old.length * 0.3 || t.length > old.length * 2.2 + 200) throw new Error('The AI gave an answer that does not look right. Try again.');
  return { from, to, text: t, old, via: viaText(d) };
}
function fixSheet(w, c, f, done, opts) {
  opts = opts || {};
  modal(`<h2>🪄 ${esc(opts.label || 'Fix it')}</h2><p class="mut">${esc(f.msg)}</p><div id="fxo"><div class="note">Working out a fix…</div></div><div class="row" style="margin-top:10px"><button class="btn primary" id="fxa" disabled>Accept fix</button><button class="btn" id="fxr" style="display:none">Try again</button>${opts.onSkip ? '<button class="btn" id="fxs">Skip</button>' : ''}<button class="btn" data-a="x">${opts.onSkip ? 'Stop' : 'Cancel'}</button></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); }); let p = null;
      const run = async () => {
        const o = $('#fxo', sh); p = null; $('#fxa', sh).disabled = true; const stop = working(o, 'Writing the fix');
        try { p = await proposeFix(w, c, f); stop(); const lim = x => esc(x.length > 1400 ? x.slice(0, 1400) + '…' : x);
          o.innerHTML = `<div class="mut">Before</div><div class="dif old">${lim(p.old)}</div><div class="mut">After${p.via ? ' · ' + esc(p.via) : ''}</div><div class="dif new">${p.text ? lim(p.text) : '<i>(this line is removed)</i>'}</div>`; $('#fxa', sh).disabled = false; $('#fxr', sh).style.display = f.auto ? 'none' : '';
        } catch (e) { stop(); errBox(o, e); $('#fxr', sh).style.display = f.auto ? 'none' : ''; }
      };
      $('#fxr', sh).onclick = run; if (opts.onSkip) $('#fxs', sh).onclick = () => { close(); opts.onSkip(); };
      $('#fxa', sh).onclick = async () => {
        if (!p) return; const cur = c.text || ''; if (cur.slice(p.from, p.to).trim() !== p.old.trim()) return toast('The chapter changed. Run the check again.', true);
        const before = cur; c.versions = c.versions || []; c.versions.unshift({ at: now(), text: before }); c.versions = c.versions.slice(0, 5);
        c.text = (cur.slice(0, p.from) + p.text + cur.slice(p.to)).replace(/\n{3,}/g, '\n\n'); c.updated = now(); await saveWork(w, true); close(); done(before);
      };
      run();
    });
}
/* Phrase finder (offline): stock phrases, comparisons piled up, overused words, repeated sentence openers. */
const STOCK = [/shivers? (?:ran|raced|crawled|went|danced) (?:down|up|along)/i, /sent a shiver/i, /heart (?:pounded|hammered|raced|skipped a beat|sank|thundered)/i, /(?:breath|breathe) (?:he|she|they|I) (?:didn['’]t|hadn['’]t) (?:know|realized)/i, /eyes (?:glinted|glittered|sparkled|flashed|gleamed)/i, /\borbs\b/i, /barely above a whisper/i, /in the blink of an eye/i, /time (?:seemed to|seemingly) (?:slow|stop|freeze)/i, /(?:air|silence) (?:was|hung) (?:thick|heavy) (?:with|between)/i, /thick with tension/i, /couldn['’]t help but/i, /let out a (?:breath|sigh)/i, /smile tugged/i, /tugged at the corner/i, /blood (?:ran|turned) cold/i, /knuckles (?:turned|went|were) white/i, /\ba wave of (?:\w+ )?(?:washed|crashed|swept|rolled)/i, /little did (?:he|she|they|I) know/i, /voice (?:low|rough|soft|cold) as/i, /(?:grin|smile) was a (?:scar|blade|knife)/i, /a (?:mixture|mix) of (?:fear|anger|relief|excitement)/i, /the weight of the world/i, /like a (?:shadow|ghost|predator) /i, /for what felt like (?:an eternity|hours|forever)/i];
const STOPW = new Set('about above after again against almost along already also although always among another around because before behind being below between both could does doing down during each either else enough even ever every from further have having here herself himself into itself just know like made make many might more most much must myself never next none once only other ought over same should since some still such than that their them then there these they thing think this those though through thus under until upon very want were what when where which while whom whose will with within without would your yourself said says looked back came went take took said'.split(' '));
function phraseChecks(text) {
  const T = String(text || ''), out = [], wc = words(T) || 1, add = (msg, quote, extra) => out.push(Object.assign({ msg, quote: quote || '', auto: '', style: true }, extra || {}));
  STOCK.forEach(re => { const g = new RegExp(re.source, 'gi'), m = T.match(g); if (m) add('Stock phrase' + (m.length > 1 ? ' (used ' + m.length + ' times)' : '') + '. Replace it with a fresh, specific detail only this story would have.', m[0]); });
  const sim = T.match(/\b(?:like|as) (?:a|an|the) \p{L}+(?: \p{L}+){0,3}/giu) || [];
  if (sim.length >= 4 && sim.length / wc * 1000 >= 7) add('Many comparisons (' + sim.length + ' “like a…” lines). Keep the best two or three and say the rest plainly.', sim[0]);
  const cnt = {}, cap = {}; (T.match(/\p{L}{5,}/gu) || []).forEach(x => { const k = x.toLowerCase(); cnt[k] = (cnt[k] || 0) + 1; if (/^\p{Lu}/u.test(x)) cap[k] = (cap[k] || 0) + 1; });
  const top = Object.keys(cnt).filter(k => !STOPW.has(k) && cnt[k] >= Math.max(5, wc * 0.009) && (cap[k] || 0) / cnt[k] < 0.6).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4);
  if (top.length) add('Overused words: ' + top.map(k => `“${k}” ×${cnt[k]}`).join(', ') + '. Try varying them.', '');
  const ss = (T.match(/[^.!?\n]+[.!?]+["”’']?/g) || []).map(x => x.trim()); let run = 1;
  for (let i = 1; i < ss.length; i++) { const a = ss[i - 1].replace(/^["“‘']/, '').split(/\s+/)[0].toLowerCase(), b = ss[i].replace(/^["“‘']/, '').split(/\s+/)[0].toLowerCase(); if (a && a === b && /^(he|she|they|i|it|the)$/.test(a)) { run++; if (run === 3) add('Three sentences in a row start with “' + a + '”. Vary how they begin.', ss[i - 2].slice(0, 60)); } else run = 1; }
  return out.slice(0, 14);
}
function reviewFixes(w, c, list) {
  const q = list.filter(f => f.quote); let i = 0, fixed = 0; if (!q.length) return toast('Nothing to fix one by one.', true);
  const step = () => { if (i >= q.length) { toast(fixed ? 'Fixed ' + fixed + ' problem' + (fixed > 1 ? 's' : '') : 'Review finished'); vChapter(w.id, c.id); return; }
    fixSheet(w, c, q[i], () => { fixed++; i++; setTimeout(step, 250); }, { label: `Problem ${i + 1} of ${q.length}`, onSkip: () => { i++; setTimeout(step, 250); } }); };
  step();
}
function checkSheet(w, c) {
  if (!(c.text || '').trim()) return toast('This chapter is empty.', true);
  modal(`<h2>🔎 Consistency check</h2><p class="mut">Finds slips inside this chapter (repeated or cut-off lines, who knows whom, who is holding what, who is where) and clashes with your story notes, characters and earlier chapters. Each problem can be shown in the chapter and fixed for you.</p><div class="row"><button class="btn primary" id="ckg">Check this chapter</button><button class="btn" data-a="x">Close</button></div><div id="cko" style="margin-top:10px"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      let items = [];
      const card = (f, i) => `<div class="card">${f.quote ? `<div class="mut" style="font-style:italic">“${esc(f.quote.length > 110 ? f.quote.slice(0, 110) + '…' : f.quote)}”</div>` : ''}<div>${esc(f.msg)}</div>${f.hint ? `<div class="mut">Suggested: ${esc(f.hint)}</div>` : ''}<div class="row" style="margin-top:8px;flex-wrap:wrap;gap:6px">${f.quote ? `<button class="btn sm" data-sh="${i}">📍 Show</button><button class="btn sm primary" data-fx="${i}">🪄 ${f.asset ? 'Fix the story' : 'Fix'}</button>` : ''}${f.asset ? `<button class="btn sm" data-up="${i}">📝 Update the page</button><button class="btn sm" data-upc="${i}">📝 Page: from ch. ${f.asset.ch}</button>` : ''}<button class="btn sm" data-ci="${i}">Save as idea</button></div></div>`;
      const wire = () => {
        $$('[data-ci]', sh).forEach(b => b.onclick = async () => { await put('inbox', { id: uid(), text: 'Fix: ' + items[+b.dataset.ci].msg, created: now(), done: false, kind: 'idea', work_id: w.id }); b.disabled = true; toast('Saved to Ideas'); });
        const upd = async (i, fromHere) => { const f = items[i], a = await get('assets', f.asset.id); if (!a) return; if (fromHere) { a.changes = (a.changes || []).filter(x => !(x.ch === f.asset.ch && x.field === f.asset.field)).concat({ id: uid(), ch: f.asset.ch, field: f.asset.field, value: f.asset.value }); } else { a.fields = a.fields || {}; a.fields[f.asset.field] = f.asset.value; if (a.gen) delete a.gen[f.asset.field]; } a.updated = now(); await put('assets', a); toast(fromHere ? 'Page changed from chapter ' + f.asset.ch : 'Page updated'); };
        $$('[data-up]', sh).forEach(b => b.onclick = async () => { await upd(+b.dataset.up, false); b.disabled = true; });
        $$('[data-upc]', sh).forEach(b => b.onclick = async () => { await upd(+b.dataset.upc, true); b.disabled = true; });
        $$('[data-sh]', sh).forEach(b => b.onclick = () => { const f = items[+b.dataset.sh]; close(); setTimeout(() => showHit(w, c, f), 250); });
        $$('[data-fx]', sh).forEach(b => b.onclick = () => { const f = items[+b.dataset.fx]; close(); setTimeout(() => startFix(w, c, f), 250); });
      };
      $('#ckg', sh).onclick = async () => {
        const out = $('#cko', sh), loc = localChecks(c.text).concat(assetChecks(w, c, await all('assets'))), sty = phraseChecks(c.text); items = loc.concat(sty);
        out.innerHTML = (loc.length ? `<div class="mut">Found without the AI</div>` + loc.map((f, i) => card(f, i)).join('') : '') + (sty.length ? `<div class="mut" style="margin-top:10px">Phrases to vary (no AI needed)</div>` + sty.map((f, i) => card(f, loc.length + i)).join('') : ''); wire(); const box = document.createElement('div'); out.appendChild(box); const stop = working(box, 'Checking'); $('#ckg', sh).disabled = true;
        try {
          const ctx = await ctxFor(w, c, true), parts = checkChunks(c.text), found = []; let via = '';
          for (let k = 0; k < parts.length; k++) {
            const d = await cloud({ prompt: `${CHECK_RULES}\n\nCHAPTER TEXT${parts.length > 1 ? ` (part ${k + 1} of ${parts.length})` : ''}:\n${parts[k]}`, context: ctx, max_tokens: 900 }); via = viaText(d);
            if (!/no problems found|no contradictions found/i.test(d.text || '')) parseFindings(d.text).forEach(x => { if (!found.some(y => y.msg.slice(0, 40) === x.msg.slice(0, 40))) found.push(x); });
          }
          stop(); const base = items.length; items = items.concat(found);
          const rv = () => items.filter(f => f.quote && !f.style).length >= 2 ? `<button class="btn primary" id="rvw" style="margin-top:10px;width:100%">🪄 Fix them one by one</button>` : '';
          box.innerHTML = found.length ? `<div class="mut">Checked by ${esc(via)}</div>` + found.map((f, i) => card(f, base + i)).join('') : (loc.length || sty.length ? `<div class="note">The AI found nothing more${via ? ' (' + esc(via) + ')' : ''}.</div>` : '<div class="note">✅ No problems found.</div>'); box.insertAdjacentHTML('beforeend', rv()); wire(); if ($('#rvw', sh)) $('#rvw', sh).onclick = () => { const L = items.filter(f => f.quote && !f.style); close(); setTimeout(() => reviewFixes(w, c, L), 250); };
        } catch (e) { stop(); errBox(box, e); }
        $('#ckg', sh).disabled = false;
      };
    });
}
function showHit(w, c, f) {
  const root = $('.read'); if (!root) return toast('Open the chapter to see where it is.', true);
  const m = hlQuote(root, f.quote); if (!m) return toast('I could not find that line in the chapter.', true);
  hlBar(`<div class="hl-t">${esc(f.msg)}</div><div class="row" style="margin-top:8px"><button class="btn sm primary" id="hlf">🪄 Fix it</button><button class="btn sm" id="hlx">Close</button></div>`, (b, rm) => { $('#hlx', b).onclick = () => { rm(); $$('mark.hit').forEach(x => x.replaceWith(...x.childNodes)); }; $('#hlf', b).onclick = () => { rm(); startFix(w, c, f); }; });
}
function startFix(w, c, f) {
  fixSheet(w, c, f, before => {
    toast('Fixed'); vChapter(w.id, c.id);
    setTimeout(() => hlBar(`<div class="hl-t">✅ Fixed. Your earlier version is kept in version history.</div><div class="row" style="margin-top:8px"><button class="btn sm" id="hlu">↩ Undo</button><button class="btn sm primary" id="hlc">🔎 Check again</button><button class="btn sm" id="hlx">Close</button></div>`, (b, rm) => {
      $('#hlx', b).onclick = rm; $('#hlc', b).onclick = () => { rm(); checkSheet(w, c); };
      $('#hlu', b).onclick = async () => { c.text = before; c.updated = now(); await saveWork(w, true); rm(); toast('Undone'); vChapter(w.id, c.id); };
    }), 500);
  });
}
async function recapText(w, c) {
  const d = await cloud({ prompt: `Summarise this chapter in two sentences (under 60 words) as story-so-far memory: who is involved, what changed, and any open thread. Plain prose only, no preamble.\n\n${(c.text || '').slice(0, 6000)}`, context: {}, max_tokens: 160 });
  return (d.text || '').trim().replace(/^["“]|["”]$/g, '');
}
function recapSheet(w, c) {
  modal(`<h2>📝 Chapter recap</h2><p class="mut">A short summary the AI reads to remember this chapter in long stories.</p><textarea id="rcx" placeholder="No recap yet">${esc(c.summary || '')}</textarea>
    <div class="row" style="margin-top:10px"><button class="btn primary" id="rcs">Save</button><button class="btn" id="rcw">✨ Write it for me</button><button class="btn" data-a="x">Close</button></div><div id="rco" style="margin-top:10px"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      $('#rcs', sh).onclick = async () => { c.summary = $('#rcx', sh).value.trim().slice(0, 600); await saveWork(w, false); close(); toast('Saved'); };
      $('#rcw', sh).onclick = async () => {
        if (!(c.text || '').trim()) return toast('This chapter is empty.', true); const out = $('#rco', sh), stop = working(out, 'Summarising');
        try { const t = await recapText(w, c); stop(); out.innerHTML = ''; $('#rcx', sh).value = t; } catch (e) { stop(); errBox(out, e); }
      };
    });
}
function recapAll(w) {
  const todo = w.chapters.filter(c => (c.text || '').trim() && !c.summary);
  if (!todo.length) return toast('Every chapter with text already has a recap.');
  modal(`<h2>📝 Recap all chapters</h2><p class="mut">${todo.length} chapter${todo.length === 1 ? '' : 's'} need a recap. Each one is a short request to the cloud AI.</p><div class="row"><button class="btn primary" id="rag">Write them</button><button class="btn" data-a="x">Close</button></div><div id="rao" style="margin-top:10px"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      $('#rag', sh).onclick = async () => {
        $('#rag', sh).disabled = true; const out = $('#rao', sh); let n = 0;
        try { for (const c of todo) { out.innerHTML = `<div class="note">Recap ${n + 1} of ${todo.length}…</div>`; c.summary = (await recapText(w, c)).slice(0, 600); await saveWork(w, false); n++; } out.innerHTML = `<div class="note">✅ ${n} recap${n === 1 ? '' : 's'} saved.</div>`; vWork(w.id); }
        catch (e) { errBox(out, e); if (n) vWork(w.id); } $('#rag', sh).disabled = false;
      };
    });
}

/* ---------- export (TXT, DOCX, EPUB) */
const te = new TextEncoder();
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255], parts = [], cen = []; let off = 0;
  for (const f of files) {
    const name = te.encode(f.name), data = typeof f.data === 'string' ? te.encode(f.data) : f.data, crc = crc32(data);
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0, 0]);
    parts.push(lh, name, data);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off)]), name);
    off += lh.length + name.length + data.length;
  }
  const cdSize = cen.reduce((a, p) => a + p.length, 0);
  return new Blob([...parts, ...cen, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), 0, 0])]);
}
const xe = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const paras = t => String(t || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
const safeName = s => (String(s).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'story').slice(0, 60);
function buildTxt(w) { return w.title + '\n' + '='.repeat(Math.min(40, w.title.length)) + '\n\n' + w.chapters.map(c => c.title + '\n\n' + paras(c.text).join('\n\n')).join('\n\n\n') + '\n'; }
function buildDocx(w) {
  const P_ = (t, o) => `<w:p>${o ? `<w:pPr>${o.pb ? '<w:pageBreakBefore/>' : ''}${o.c ? '<w:jc w:val="center"/>' : ''}</w:pPr>` : ''}<w:r>${o && o.b ? `<w:rPr><w:b/><w:sz w:val="${o.sz || 24}"/></w:rPr>` : ''}<w:t xml:space="preserve">${xe(t)}</w:t></w:r></w:p>`;
  const body = P_(w.title, { b: 1, sz: 52, c: 1 }) + w.chapters.map(c => P_(c.title, { b: 1, sz: 34, pb: 1 }) + paras(c.text).map(t => P_(t)).join('')).join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zipStore([{ name: '[Content_Types].xml', data: X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
    { name: '_rels/.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
    { name: 'word/document.xml', data: X + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '</w:body></w:document>' }]);
}
function buildEpub(w) {
  const X = '<?xml version="1.0" encoding="UTF-8"?>', H = t => X + '<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="en"><head><meta charset="utf-8"/><title>' + xe(t) + '</title></head><body>', img = w.cover && w.cover.img && /^data:image\/jpeg;base64,/.test(w.cover.img) ? Uint8Array.from(atob(w.cover.img.split(',')[1]), ch => ch.charCodeAt(0)) : null;
  const files = [{ name: 'mimetype', data: 'application/epub+zip' }, { name: 'META-INF/container.xml', data: X + '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>' }];
  w.chapters.forEach((c, i) => files.push({ name: `OEBPS/ch${i + 1}.xhtml`, data: H(c.title) + `<h2>${xe(c.title)}</h2>` + paras(c.text).map(t => '<p>' + xe(t) + '</p>').join('') + '</body></html>' }));
  files.push({ name: 'OEBPS/nav.xhtml', data: X + '<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><meta charset="utf-8"/><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol>' + w.chapters.map((c, i) => `<li><a href="ch${i + 1}.xhtml">${xe(c.title)}</a></li>`).join('') + '</ol></nav></body></html>' });
  if (img) files.push({ name: 'OEBPS/cover.jpg', data: img });
  files.push({ name: 'OEBPS/content.opf', data: X + `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:${w.id}</dc:identifier><dc:title>${xe(w.title)}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${img ? '<item id="cover" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>' : ''}${w.chapters.map((c, i) => `<item id="c${i + 1}" href="ch${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${w.chapters.map((c, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine></package>` });
  return zipStore(files);
}
async function deliver(blob, name, type) {
  const f = new File([blob], name, { type });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return 'shared'; } } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return 'download';
}
function exportSheet(w) {
  const total = words(w.chapters.map(c => c.text).join(' '));
  modal(`<h2>⬇️ Export “${esc(w.title)}”</h2><p class="mut">${w.chapters.length} chapter${w.chapters.length === 1 ? '' : 's'}, ${total.toLocaleString()} words. Choose a format, then Save to Files, AirDrop or send it anywhere.</p>
    <div class="modes"><button class="mopt" data-ex="epub"><b>EPUB</b><span>An ebook for Books, Kindle apps and e-readers.</span></button><button class="mopt" data-ex="docx"><b>Word (DOCX)</b><span>Opens in Word, Pages and Google Docs.</span></button><button class="mopt" data-ex="txt"><b>Plain text</b><span>Works everywhere.</span></button></div><div id="exo" class="mut" style="margin-top:8px"></div><button class="btn" data-a="x" style="margin-top:10px">Close</button>`,
    (sh, close) => {
      sh.onclick = async e => {
        const b = e.target.closest('button'); if (!b) return; if (b.dataset.a) return close(); const k = b.dataset.ex; if (!k) return; const nm = safeName(w.title);
        try {
          const r = k === 'txt' ? await deliver(new Blob([buildTxt(w)], { type: 'text/plain' }), nm + '.txt', 'text/plain') : k === 'docx' ? await deliver(buildDocx(w), nm + '.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') : await deliver(buildEpub(w), nm + '.epub', 'application/epub+zip');
          $('#exo', sh).textContent = r === 'cancel' ? '' : r === 'shared' ? 'Sent to the share sheet.' : 'Downloaded. Look in your Downloads or Files.';
        } catch (er) { $('#exo', sh).innerHTML = '<span class="bad">' + esc(er.message || 'Could not export.') + '</span>'; }
      };
    });
}

/* ---------- covers */
const HUES = [8, 28, 48, 150, 190, 215, 265, 320];
const covBg = w => { const c = w.cover || {}; if (c.img) return `background:url(${c.img}) center/cover`; const h = c.h != null ? c.h : hueOf(w.title); return `--c1:hsl(${h} 62% 46%);--c2:hsl(${(h + 40) % 360} 58% 24%)`; };
const covCls = w => (w.cover && w.cover.pat && !w.cover.img ? ' pat-' + w.cover.pat : '');
const covLetter = w => w.cover && w.cover.img ? '' : esc((w.title.trim()[0] || '?').toUpperCase());
function coverSheet(w) {
  w.cover = w.cover || {};
  const body = () => { const c = w.cover; return `<div class="cvprev"><div class="pcov${covCls(w)}" style="${covBg(w)}">${c.img ? '' : `<span>${esc(w.title)}</span>`}</div></div>
    <label>Colour</label><div class="row">${HUES.map(h => `<button class="sw ${c.h === h && !c.img ? 'on' : ''}" data-ch="${h}" style="background:hsl(${h} 62% 46%)" aria-label="Colour ${h}"></button>`).join('')}</div>
    <label>Pattern</label><div class="row">${[['', 'Plain'], ['lines', 'Lines'], ['dots', 'Dots'], ['rays', 'Rays']].map(p => `<button class="chip ${(c.pat || '') === p[0] && !c.img ? 'on' : ''}" data-cp="${p[0]}">${p[1]}</button>`).join('')}</div>
    <label>Or use a picture</label><input type="file" id="cvf" accept="image/*">${c.img ? '<button class="btn sm danger" data-cx="1" style="margin-top:8px">Remove picture</button>' : ''}
    <div class="row" style="margin-top:14px"><button class="btn" data-cg="1">🖼️ Get a cover prompt</button><button class="btn primary" data-a="x">Done</button></div><div id="cvo" style="margin-top:10px"></div>`; };
  modal('<h2>🖼️ Cover</h2><div id="cvb"></div>', (sh, close) => {
    const draw = () => { $('#cvb', sh).innerHTML = body(); $('#cvf', sh).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { w.cover.img = await downscale(f, 500); await saveWork(w, false); draw(); } catch (er) { toast(er.message, true); } }; };
    draw();
    sh.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.a === 'x') { close(); if (S.stack.length) vWork(w.id); else vStories(); return; }
      if (d.ch) { w.cover.h = parseInt(d.ch, 10); delete w.cover.img; } else if (d.cp !== undefined) { w.cover.pat = d.cp; delete w.cover.img; } else if (d.cx) delete w.cover.img;
      else if (d.cg) {
        const out = $('#cvo', sh), stop = working(out, 'Writing a cover prompt');
        try { const dd = await cloud({ prompt: `Write one precise image-generation prompt for a book cover for this story: subject, composition, lighting, colour palette and art style, with empty space for the title. Then a line starting "Negative:" listing things to avoid (extra fingers, bad anatomy, text artifacts). Title: ${w.title}.`, context: await ctxFor(w, null), max_tokens: 350 }); stop();
          out.innerHTML = `<pre class="prompt">${esc(dd.text || '')}</pre><button class="btn sm" id="cvc">Copy</button>`; $('#cvc', sh).onclick = async () => { try { await navigator.clipboard.writeText(dd.text || ''); toast('Copied'); } catch (er) { toast('Press and hold to copy.', true); } }; } catch (er) { stop(); errBox(out, er); }
        return;
      } else return;
      await saveWork(w, false); draw();
    };
  });
}

/* ---------- backup and restore */
async function makeBackup() {
  const kv = {}; for (const k of ['styles', 'goal', 'log', 'prefs', 'human', 'size', 'rate', 'theme', 'autoscan', 'palette', 'pet']) { const v = await kget(k, undefined); if (v !== undefined) kv[k] = v; }
  return { kind: 'pocket-backup', v: 1, at: now(), works: (await all('works')).filter(w => !w.lib), assets: await all('assets'), universes: await all('universes'), inbox: await all('inbox'), kv };
}
async function restoreBackup(o) {
  await backupLocal('before-restore-file'); let n = 0;
  for (const s of ['works', 'assets', 'universes', 'inbox']) for (const x of o[s] || []) { await put(s, x); n++; }
  const kv = o.kv || {};
  for (const k of Object.keys(kv)) {
    if (k === 'styles') { const cur = await kget('styles', []), ids = new Set(cur.map(x => x.id)); await kset('styles', cur.concat((kv.styles || []).filter(x => !ids.has(x.id)))); }
    else if (k === 'log') { const cur = await kget('log', {}); for (const d of Object.keys(kv.log || {})) cur[d] = Math.max(cur[d] || 0, kv.log[d]); await kset('log', cur); }
    else await kset(k, kv[k]);
  }
  S.size = await kget('size', 18); S.rate = await kget('rate', 1); await loadPrefs(); applyTheme(await kget('theme', 'auto')); await loadPalette(); await loadPet(); return n;
}
function backupSheet() {
  modal(`<h2>☁️ Back up and restore</h2><p class="mut">One file with all your stories, assets, ideas, learned styles, goals and settings. Keep it in Files or iCloud Drive, or send it to yourself. Your Cloud token is never included.</p>
    <label>Passphrase (optional: 8+ characters encrypts the file)</label><input type="password" id="bkp" autocomplete="off"><button class="btn primary" id="bkg" style="margin-top:10px;width:100%">Save a backup file</button>
    <label>Restore from a backup file</label><input type="file" id="bkr"><p class="mut">Restoring adds and updates. It never deletes anything, and a safety copy is made first.</p><div id="bkm" style="margin-top:8px"></div><button class="btn" data-a="x" style="margin-top:10px">Close</button>`,
    (sh, close) => {
      const msg = (t, bad) => { if (!$('#bkm', sh) || !sh.isConnected) return toast(t, bad); $('#bkm', sh).innerHTML = `<div class="note ${bad ? 'bad' : ''}">${esc(t)}</div>`; };
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      $('#bkg', sh).onclick = async () => {
        try {
          const pw = $('#bkp', sh).value; if (pw && pw.length < 8) return msg('Use at least 8 characters, or leave it empty for no encryption.', true);
          const o = await makeBackup(), text = pw ? await Bundle.encrypt(o, pw) : JSON.stringify(o), d = new Date(), nm = `Pocket-backup-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}.stbackup`;
          const r = await deliver(new Blob([text], { type: 'application/json' }), nm, 'application/json'); if (r === 'cancel') return; await kset('lastbk', now()); msg(r === 'shared' ? 'Saved. Choose “Save to Files” to keep it.' : 'Downloaded. Look in your Downloads or Files.');
        } catch (e) { msg(e.message || 'Could not make the backup.', true); }
      };
      $('#bkr', sh).onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const text = await f.text(); let o; try { o = JSON.parse(text); } catch (er) { throw new Error('That is not a Pocket backup file.'); }
          if (o && o.salt && o.data) { const pw = await ask('Passphrase', 'This backup is encrypted. Enter its passphrase.'); if (!pw) return; o = await Bundle.decrypt(text, pw); }
          if (!o || o.kind !== 'pocket-backup') throw new Error('That is not a Pocket backup file.');
          const n = await restoreBackup(o); msg(`Restored ${n} item${n === 1 ? '' : 's'}.`); toast('Restored');
        } catch (er) { msg(er.message || 'Could not restore.', true); }
      };
    });
}


/* ---------- ElevenLabs voice */
async function voiceSheet() {
  const v0 = await kget('voice', {}), v = Object.assign({ on: false, key: '', id: '', name: '', model: 'eleven_flash_v2_5', speed: 1 }, v0);
  modal(`<h2>🎙️ Reading voice</h2><p class="mut">Use a natural ElevenLabs voice instead of the phone’s robot voice. It needs internet and your own free ElevenLabs account. The text you read is sent to ElevenLabs. Your key stays on this phone only and is never put in backups or sync.</p>
    <label>ElevenLabs API key</label><input type="password" id="vk" autocomplete="off" placeholder="paste it here, nowhere else" value="${esc(v.key)}"><button class="btn" id="vl" style="margin-top:8px;width:100%">Load my voices</button>
    <label>Voice</label><select id="vs"><option value="${esc(v.id)}">${esc(v.name || 'Load voices first')}</option></select>
    <label>Speed</label><div class="row" id="vsp">${[0.8, 0.9, 1, 1.1, 1.2].map(x => `<button class="chip ${v.speed === x ? 'on' : ''}" data-sp="${x}">${x}×</button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><button class="btn" id="vp">▶ Preview</button><button class="btn primary" id="vsv">Save and use it</button></div>
    <div id="vm" style="margin-top:8px"></div><button class="btn" id="voff" style="margin-top:8px;width:100%">${v.on ? 'Switch back to the phone voice' : 'Remove key'}</button><button class="btn" data-a="x" style="margin-top:8px;width:100%">Close</button>`,
    (sh, close) => {
      const msg = (t, bad) => { $('#vm', sh).innerHTML = `<div class="note ${bad ? 'bad' : ''}">${esc(t)}</div>`; }; let sp = v.speed;
      const cur = () => { const o = $('#vs', sh).selectedOptions[0]; return Object.assign({}, v, { key: $('#vk', sh).value.trim(), id: o ? o.value : '', name: o ? o.textContent : '', speed: sp }); };
      $('#vsp', sh).onclick = e => { const b = e.target.closest('[data-sp]'); if (!b) return; sp = parseFloat(b.dataset.sp); $$('#vsp .chip', sh).forEach(c => c.classList.toggle('on', c === b)); };
      $('#vl', sh).onclick = async () => {
        const k = $('#vk', sh).value.trim(); if (!k) return msg('Paste your ElevenLabs key first.', true); msg('Loading…');
        try {
          const r = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': k } }); if (!r.ok) throw new Error(r.status === 401 ? 'That key was not accepted.' : 'ElevenLabs problem (' + r.status + ').');
          const j = await r.json(), list = (j.voices || []).sort((a, b) => a.name.localeCompare(b.name)); if (!list.length) throw new Error('No voices found on that account.');
          kset('voicelist', list.map(x => ({ id: x.voice_id, name: x.name }))); $('#vs', sh).innerHTML = list.map(x => `<option value="${esc(x.voice_id)}" ${x.voice_id === v.id ? 'selected' : ''}>${esc(x.name)}${x.labels && (x.labels.accent || x.labels.description) ? ' · ' + esc([x.labels.gender, x.labels.accent, x.labels.description].filter(Boolean).join(', ')) : ''}</option>`).join(''); msg(list.length + ' voices loaded. Pick one and press Preview.');
        } catch (e) { msg(e.message || 'Could not load voices. Check your internet.', true); }
      };
      $('#vp', sh).onclick = async () => {
        const c = cur(); if (!c.key || !c.id) return msg('Load your voices and pick one first.', true); msg('Getting a sample…');
        try { const url = await elFetch(c, 'The harbour was quiet, and Mara counted the coins one more time before she dared to hope.'); if (!EL.a) EL.a = new Audio(); EL.a.src = url; await EL.a.play(); msg('Playing.'); } catch (e) { msg(e.message, true); }
      };
      $('#vsv', sh).onclick = async () => { const c = cur(); if (!c.key || !c.id) return msg('Load your voices and pick one first.', true); c.on = true; await kset('voice', c); VOICE = c; toast('Voice saved'); close(); };
      $('#voff', sh).onclick = async () => { if (v.on) { VOICE = Object.assign({}, v, { on: false }); await kset('voice', VOICE); } else { VOICE = null; await kset('voice', null); } toast(v.on ? 'Using the phone voice' : 'Key removed'); close(); };
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
    });
}



/* ---------- cloud health check */
async function providerTest() {
  modal(`<h2>🩺 AI provider check</h2><p class="mut">Sends one tiny test message to each AI service your cloud uses and shows which work. It uses almost none of your free allowance.</p><div id="pto"></div><button class="btn" data-a="x" style="margin-top:10px;width:100%">Close</button>`,
    async (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      const o = $('#pto', sh), stop = working(o, 'Testing each provider'); const cl = await kget('cloud', {});
      try {
        if (!cl.url || !cl.token) { const e = new Error('Set up the Cloud brain first: save the server address and token.'); throw e; }
        const r = await fetch(cl.url + '/v1/providers/test', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cl.token }, body: '{}' }); let d = {}; try { d = await r.json(); } catch (e) { }
        if (r.status === 404) throw new Error('Your cloud server is an older version without this test. Upload the newest server.py to your Render repo.');
        if (!r.ok) throw new Error(d.error || ('The cloud answered with an error (' + r.status + ').'));
        stop(); const L = d.results || [];
        o.innerHTML = L.length ? L.map(x => `<div class="card"><div><b>${x.ok ? '✅' : '❌'} ${esc(x.name)}</b> <span class="mut">${esc(x.model || '')}${x.ok ? ' · ' + x.ms + ' ms' : ''}</span></div>${x.ok ? '' : `<div class="mut" style="word-break:break-word">${esc(x.error || '')}</div><div class="mut">${esc(providerHint(x.error || ''))}</div>`}</div>`).join('') + (L.some(x => x.ok) ? '<div class="note">At least one provider works, so writing will work.</div>' : '<div class="note bad">None are working right now.</div>') : '<div class="note bad">No providers are set up on the server. Add keys in Render, under Environment.</div>';
      } catch (e) { stop(); if (e instanceof TypeError) e.message = 'Couldn’t reach the cloud. If Render was asleep, wait a minute and try again.'; errBox(o, e); }
    });
}
function providerHint(e) {
  if (/HTTP 401|HTTP 403/.test(e)) return 'The key was refused. Check the key in Render, under Environment.';
  if (/HTTP 404/.test(e)) return 'The model name is no longer valid. A newer server file or providers.json may be needed.';
  if (/HTTP 429/.test(e)) return 'You hit this service’s free limit for now. It recovers by itself.';
  if (/HTTP 5\d\d/.test(e)) return 'The service is having trouble. Try again later.';
  return '';
}

/* ---------- update check */
window.PocketTest = { buildCtx: (...x) => buildCtx(...x), assetChecks: (...x) => assetChecks(...x) };
const APP_VERSION = '1.21.0';
const vnum = v => String(v).split('.').map(n => parseInt(n, 10) || 0), newer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
async function reloadFresh() { try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } catch (e) { } try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) { } location.reload(); }
function updateSheet() {
  modal(`<h2>🔄 Check for updates</h2><p class="mut">You have version <b>${APP_VERSION}</b>.</p><div id="um" style="margin:10px 0"><div class="note">Checking…</div></div><div class="row"><button class="btn primary" id="ur" style="display:none">Update now</button><button class="btn" id="uf">Reload fresh copy</button></div><p class="mut">Your stories stay on this phone when you update.</p><button class="btn" data-a="x" style="margin-top:8px;width:100%">Close</button>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); }); $('#uf', sh).onclick = reloadFresh; $('#ur', sh).onclick = reloadFresh;
      (async () => {
        const m = t => { $('#um', sh).innerHTML = `<div class="note">${esc(t)}</div>`; };
        try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; const j = await r.json();
          if (newer(j.version, APP_VERSION)) { m('Version ' + j.version + ' is ready.' + (j.notes ? ' ' + j.notes : '')); $('#ur', sh).style.display = ''; } else m('You have the newest version.'); }
        catch (e) { m('Could not check. You may be offline.'); }
      })();
    });
}

/* ---------- assets: auto-fill, races, and where each one is used */
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function namesOf(a, partCount) {
  const n = [a.name].concat(a.aliases || []).map(x => String(x || '').trim()).filter(x => x.length >= 2);
  if (a.type === 'character') String(a.name || '').split(/\s+/).forEach(p => { if (p.length >= 3 && /^\p{Lu}/u.test(p) && (!partCount || partCount[p.toLowerCase()] === 1)) n.push(p); });
  return [...new Set(n)];
}
function charParts(list) { const m = {}; list.filter(a => a.type === 'character').forEach(a => { new Set(String(a.name || '').split(/\s+/).filter(p => p.length >= 3).map(p => p.toLowerCase())).forEach(p => { m[p] = (m[p] || 0) + 1; }); }); return m; }
function mentionRe(a, parts) { const ns = namesOf(a, parts).sort((x, y) => y.length - x.length); return ns.length ? new RegExp('(?:^|[^\\p{L}\\p{N}])(' + ns.map(reEsc).join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null; }
function usageFor(a, works, parts) {
  const re = mentionRe(a, parts), out = []; if (!re) return out;
  works.forEach(w => { const ch = []; w.chapters.forEach((c, i) => { re.lastIndex = 0; const m = (c.text || '').match(re); if (m && m.length) { re.lastIndex = 0; const f = re.exec(c.text); ch.push({ c, idx: i, n: m.length, first: f ? f[1] : a.name }); } }); if (ch.length) out.push({ w, ch, total: ch.reduce((x, y) => x + y.n, 0) }); });
  return out;
}
function jumpTo(wid, cid, quote) { S.pendHit = quote || null; S.stack.push(() => vWork(wid)); nav(() => vChapter(wid, cid)); }
async function autoLink(w) { const list = await all('assets'), parts = charParts(list), have = new Set(w.links || []); let n = 0; list.forEach(a => { if (!have.has(a.id) && usageFor(a, [w], parts).length) { (w.links = w.links || []).push(a.id); n++; } }); if (n) await saveWork(w, false); return n; }
const AFIELDS = { character: 'age, role, appearance, personality, abilities, relationships', setting: 'kind, description, atmosphere, rules', creature: 'appearance, abilities, habitat, weaknesses', technology: 'function, how, limits, cost', weapon: 'appearance, power, wielder, limits', faction: 'goals, structure, methods, members', race: 'appearance, lifespan, abilities, culture, homeland, relations, weaknesses', detail: 'description, significance' };
const akey = s => String(s || '').toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
function parseAssetJson(txt) {
  let t = String(txt || '').replace(/```(?:json)?/gi, ''); const a = t.indexOf('['), b = t.lastIndexOf(']'); if (a < 0 || b <= a) return [];
  let arr; try { arr = JSON.parse(t.slice(a, b + 1)); } catch (e) { try { arr = JSON.parse(t.slice(a, b + 1).replace(/,\s*([\]}])/g, '$1')); } catch (e2) { return []; } }
  return (Array.isArray(arr) ? arr : []).filter(x => x && typeof x.name === 'string' && x.name.trim().length > 1).slice(0, 20).map(x => ({ type: TYPES.some(t => t.id === x.type) ? x.type : 'detail', name: x.name.trim().slice(0, 80), aliases: (Array.isArray(x.aliases) ? x.aliases : []).map(s => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 6), summary: String(x.summary || '').trim().slice(0, 160), fields: x.fields && typeof x.fields === 'object' ? x.fields : {} }));
}
function mergeItem(list, item, src) {
  const k = akey(item.name), ks = new Set([k].concat(item.aliases.map(akey)).filter(Boolean)); let hit = list.find(a => [a.name].concat(a.aliases || []).some(n => ks.has(akey(n))));
  if (!hit && item.type === 'character') { const f = k.split(' ')[0]; if (f.length >= 3) { const c = list.filter(a => a.type === 'character' && (akey(a.name).split(' ')[0] === f)); if (c.length === 1 && (k.split(' ').length === 1 || akey(c[0].name).split(' ').length === 1 || akey(c[0].name) === k)) hit = c[0]; } }
  const allowed = (TYPES.find(t => t.id === item.type) || { fields: [] }).fields.map(f => f.id);
  if (hit) {
    let ch = false; const fl = hit.fields = hit.fields || {};
    allowed.forEach(f => { const v = item.fields[f]; if (v && typeof v === 'string' && !(fl[f] || '').trim()) { fl[f] = v.trim().slice(0, 400); ch = true; } });
    if (!hit.summary && item.summary) { hit.summary = item.summary; ch = true; }
    const have = new Set([hit.name].concat(hit.aliases || []).map(akey)); item.aliases.concat(akey(item.name) !== akey(hit.name) ? [item.name] : []).forEach(n => { if (!have.has(akey(n))) { (hit.aliases = hit.aliases || []).push(n); have.add(akey(n)); ch = true; } });
    if (ch) { hit.updated = now(); hit.auto_seen = src; } return { a: hit, isNew: false, changed: ch };
  }
  const fields = {}; allowed.forEach(f => { const v = item.fields[f]; if (v && typeof v === 'string') fields[f] = v.trim().slice(0, 400); });
  const a = { id: uid(), type: item.type, name: item.name, summary: item.summary, fields, notes: '', aliases: item.aliases.filter(n => akey(n) !== k), universe_id: '', auto: true, created: now(), updated: now(), auto_seen: src }; list.push(a); return { a, isNew: true, changed: true };
}
async function scanChapter(w, c, o) {
  o = o || {}; const text = c.text || ''; if (words(text) < 40) return { added: [], updated: 0 };
  const list = await all('assets'), known = list.map(a => a.name).slice(0, 60).join(', '), parts = checkChunks(text).slice(0, o.maxParts || 3), added = [], touched = new Set(); let upd = 0;
  const kinds = Object.keys(AFIELDS).map(k => `${k}: ${AFIELDS[k]}`).join('; ');
  for (let i = 0; i < parts.length; i++) {
    if (i && o.pause) await new Promise(r => setTimeout(r, o.pause));
    const d = await cloud({ prompt: `Read this story text and list its named people, places, creatures, magic or technology, weapons or items, factions (groups, orders, clans, armies, guilds), races or species, and other important named details.\nReturn ONLY a JSON array and nothing else. Each item: {"type":"character|setting|creature|technology|weapon|faction|race|detail","name":"main name","aliases":["other names or titles the text uses for it"],"summary":"one short line, under 110 characters","fields":{"key":"fact"}}\nFor "fields" use only these keys per type, and only facts the text states (never invent): ${kinds}.\nSkip generic things (a door, a street) and unnamed extras. At most 14 items.\n${known ? 'Already known (reuse these exact names if the text means them): ' + known + '\n' : ''}\nTEXT:\n${parts[i]}`, context: {}, max_tokens: 1400 });
    parseAssetJson(d.text).forEach(it => { const r = mergeItem(list, it, { w: w.id, c: c.id }); if (r.isNew) added.push(r.a.name); if (r.changed && !touched.has(r.a.id)) { touched.add(r.a.id); if (!r.isNew) upd++; } });
  }
  for (const a of list) if (touched.has(a.id)) { await put('assets', a); if ((w.links || []).indexOf(a.id) < 0) (w.links = w.links || []).push(a.id); }
  c.scan = { at: now(), words: words(text) }; await saveWork(w, false); return { added, updated: upd };
}
async function scanWork(w, o) {
  o = o || {}; const res = { added: [], updated: 0 }; const todo = w.chapters.filter(c => words(c.text) >= 40 && (o.force || !c.scan || words(c.text) - (c.scan.words || 0) >= 150));
  for (let i = 0; i < todo.length; i++) { if (o.progress) o.progress(i + 1, todo.length, todo[i]); const r = await scanChapter(w, todo[i], { maxParts: o.maxParts || 3, pause: 2500 }); res.added.push(...r.added); res.updated += r.updated; }
  await autoLink(w); res.chapters = todo.length; return res;
}
async function autoScanAfterEdit(w, c) {
  try {
    if (S.scanning || (await kget('autoscan', true)) === false) return; const cl = await kget('cloud', {}); if (!cl.url || !cl.token) return;
    if (words(c.text) < 80 || (c.scan && words(c.text) - (c.scan.words || 0) < 150)) { await autoLink(w); return; }
    S.scanning = true; const r = await scanChapter(w, c, { maxParts: 2 }); await autoLink(w);
    if (r.added.length) toast('✨ Added ' + r.added.length + ' asset' + (r.added.length > 1 ? 's' : '') + ': ' + r.added.slice(0, 3).join(', ') + (r.added.length > 3 ? '…' : '')); else if (r.updated) toast('✨ Updated ' + r.updated + ' asset' + (r.updated > 1 ? 's' : ''));
  } catch (e) { /* quiet: it can be run by hand from the story's Assets button */ } finally { S.scanning = false; }
}
async function assetsSheet(w) {
  const list = await all('assets'), parts = charParts(list), used = list.map(a => ({ a, u: usageFor(a, [w], parts) })).filter(x => x.u.length).sort((x, y) => y.u[0].total - x.u[0].total), auto = (await kget('autoscan', true)) !== false;
  const grp = {}; used.forEach(x => (grp[x.a.type] = grp[x.a.type] || []).push(x));
  modal(`<h2>🧩 Assets in this story</h2><p class="mut">Characters, places, creatures, factions, races and more found in your chapters, with how often each appears.</p>
    <div class="row"><button class="btn primary" id="sca">✨ Find assets in this story</button><button class="btn" data-a="x">Close</button></div><div id="scp" class="mut"></div><div id="sco" style="margin:8px 0"></div>
    <label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="sau" ${auto ? 'checked' : ''} style="width:auto"> Add assets automatically when I finish editing a chapter</label>
    ${TYPES.filter(t => grp[t.id]).map(t => `<div class="sec">${esc(ASHORT[t.id] || t.label)}s</div>` + grp[t.id].map(x => `<div class="lrow tap" data-ao="${x.a.id}"><div class="meta"><div class="t">${esc(x.a.name)}${x.a.auto ? ' <span class="mut">· auto</span>' : ''}</div><div class="m">${x.u[0].total} mention${x.u[0].total > 1 ? 's' : ''} in ${x.u[0].ch.length} chapter${x.u[0].ch.length > 1 ? 's' : ''}</div></div></div>`).join('')).join('') || '<p class="mut">Nothing yet. Tap “Find assets in this story”.</p>'}`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      $('#sau', sh).onchange = e => kset('autoscan', e.target.checked); $$('[data-ao]', sh).forEach(r => r.onclick = () => { close(); nav(() => vAsset(r.dataset.ao)); });
      $('#sca', sh).onclick = async () => {
        const o = $('#sco', sh), stop = working(o, 'Reading your chapters'); $('#sca', sh).disabled = true; S.scanning = true;
        try { const r = await scanWork(w, { force: true, maxParts: 3, progress: (i, n) => { $('#scp', sh).textContent = `Reading chapter ${i} of ${n}…`; } }); stop(); o.innerHTML = `<div class="note">✅ Added ${r.added.length}, updated ${r.updated}. ${r.added.length ? esc(r.added.slice(0, 6).join(', ')) : ''}</div>`; setTimeout(() => { if (!$('#sco', sh)) return; close(); assetsSheet(w); }, 1800); }
        catch (e) { stop(); errBox(o, e); }
        S.scanning = false; $('#sca', sh).disabled = false;
      };
    });
}

/* ---------- plot threads */
async function threadsSheet(w) {
  w.threads = w.threads || []; const open = () => w.threads.filter(t => t.s !== 'done'), n = i => w.chapters.length ? 'chapter ' + (i + 1) : '';
  modal(`<h2>🧵 Plot threads</h2><p class="mut">Questions, promises and mysteries your story has raised and not yet answered. Tap one to mark it resolved.</p><div class="row"><input type="text" id="thn" placeholder="Add a thread, e.g. Who really took the Core?" style="flex:1"><button class="btn primary" id="tha">Add</button></div><div class="row" style="margin-top:8px"><button class="btn" id="thf">✨ Find threads with AI</button><button class="btn" data-a="x">Close</button></div><div id="tho" style="margin:8px 0"></div><div id="thl"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      const save = () => saveWork(w, false), draw = () => {
        const L = w.threads.slice().sort((a, b) => (a.s === 'done') - (b.s === 'done')), late = w.chapters.length - 1;
        $('#thl', sh).innerHTML = L.length ? L.map(t => `<div class="lrow"><div class="meta tap" data-tt="${t.id}"><div class="t" style="${t.s === 'done' ? 'text-decoration:line-through;opacity:.6' : ''}">${t.s === 'done' ? '✅' : '🧵'} ${esc(t.text)}</div><div class="m">${t.s === 'done' ? 'Resolved' : 'Open since ' + n(t.ch || 0) + ((late - (t.ch || 0)) >= 3 ? ' · ⚠ still open after ' + (late - (t.ch || 0)) + ' chapters' : '')}</div></div><button class="btn sm" data-td="${t.id}" aria-label="Delete">✕</button></div>`).join('') : '<p class="mut">No threads yet.</p>';
        $$('[data-tt]', sh).forEach(b => b.onclick = async () => { const t = w.threads.find(x => x.id === b.dataset.tt); t.s = t.s === 'done' ? 'open' : 'done'; await save(); draw(); });
        $$('[data-td]', sh).forEach(b => b.onclick = async () => { w.threads = w.threads.filter(x => x.id !== b.dataset.td); await save(); draw(); });
      };
      const add = async txt => { txt = String(txt).trim().slice(0, 200); if (!txt || w.threads.some(t => akey(t.text) === akey(txt))) return false; w.threads.push({ id: uid(), text: txt, s: 'open', ch: Math.max(0, w.chapters.length - 1) }); return true; };
      $('#tha', sh).onclick = async () => { if (await add($('#thn', sh).value)) { $('#thn', sh).value = ''; await save(); draw(); } };
      $('#thf', sh).onclick = async () => {
        const o = $('#tho', sh), stop = working(o, 'Reading your story'); $('#thf', sh).disabled = true;
        try {
          const body = w.chapters.map((c, i) => `Chapter ${i + 1}: ${(c.summary || (c.text || '').slice(0, 700))}`).join('\n').slice(-3500), tail = (w.chapters[w.chapters.length - 1].text || '').slice(-2000);
          const d = await cloud({ prompt: `List the unresolved plot threads in this story: questions raised, promises made, mysteries and set-ups that have not been paid off yet. Return ONLY a JSON array of up to 8 short strings (each under 100 characters), most important first.\n\nSTORY SO FAR:\n${body}\n\nLATEST TEXT:\n${tail}`, context: {}, max_tokens: 500 });
          const a = d.text.indexOf('['), b = d.text.lastIndexOf(']'); let arr = []; try { arr = JSON.parse(d.text.slice(a, b + 1)); } catch (e) { arr = d.text.split(/\n+/).map(x => x.replace(/^[-*\d.)\s"]+|[",]+$/g, '')).filter(x => x.length > 5); }
          let k = 0; for (const t of arr) if (typeof t === 'string' && await add(t)) k++; await save(); stop(); o.innerHTML = `<div class="note">${k ? 'Added ' + k + ' thread' + (k > 1 ? 's' : '') + '.' : 'Nothing new found.'}</div>`; draw();
        } catch (e) { stop(); errBox(o, e); }
        $('#thf', sh).disabled = false;
      };
      draw();
    });
}
/* ---------- outline and beats */
function outlineSheet(w) {
  w.outline = w.outline || [];
  modal(`<h2>🗺️ Outline</h2><p class="mut">Plan your chapters as beats. Each beat shows how far the matching chapter has got toward its word target.</p><div class="row"><button class="btn primary" id="otn">＋ Add a beat</button><button class="btn" id="ots">✨ Suggest</button><input type="number" id="otk" value="8" min="2" max="30" style="width:76px;flex:none" aria-label="How many chapters"><button class="btn" data-a="x">Close</button></div><div id="oto" style="margin:8px 0"></div><div id="otl2"></div>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      const save = () => saveWork(w, false), draw = () => {
        $('#otl2', sh).innerHTML = w.outline.length ? w.outline.map((b, i) => { const c = w.chapters[i], have = c ? words(c.text) : 0, pct = Math.min(100, Math.round(have / (b.target || 1000) * 100)); return `<div class="card"><div><b>${i + 1}. ${esc(b.title)}</b></div><div class="mut">${esc(b.beat || '')}</div><div class="mut" style="margin:4px 0">${have.toLocaleString()} / ${(b.target || 1000).toLocaleString()} words${c ? '' : ' · no chapter yet'}</div><div style="height:6px;background:var(--line);border-radius:3px"><div style="width:${pct}%;height:6px;background:var(--acc);border-radius:3px"></div></div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px"><button class="btn sm primary" data-ow="${i}">✨ Write this beat</button><button class="btn sm" data-oe="${i}">Edit</button><button class="btn sm" data-ou="${i}">↑</button><button class="btn sm" data-od="${i}">↓</button><button class="btn sm" data-ox="${i}">✕</button></div></div>`; }).join('') + `<button class="btn" id="otc" style="width:100%;margin-top:8px">Create the missing chapters</button>` : '<p class="mut">No beats yet. Add one, or let the AI suggest an outline from your story notes.</p>';
        $$('[data-ox]', sh).forEach(b => b.onclick = async () => { w.outline.splice(+b.dataset.ox, 1); await save(); draw(); });
        $$('[data-ou]', sh).forEach(b => b.onclick = async () => { const i = +b.dataset.ou; if (i > 0) { [w.outline[i - 1], w.outline[i]] = [w.outline[i], w.outline[i - 1]]; await save(); draw(); } });
        $$('[data-od]', sh).forEach(b => b.onclick = async () => { const i = +b.dataset.od; if (i < w.outline.length - 1) { [w.outline[i + 1], w.outline[i]] = [w.outline[i], w.outline[i + 1]]; await save(); draw(); } });
        $$('[data-oe]', sh).forEach(b => b.onclick = () => edit(+b.dataset.oe));
        $$('[data-ow]', sh).forEach(b => b.onclick = async () => { const i = +b.dataset.ow; await mkChapters(i + 1); close(); setTimeout(() => writeSheet(w, w.chapters[i], `Chapter ${i + 1}: ${w.outline[i].title}. ${w.outline[i].beat || ''}`), 250); });
        if ($('#otc', sh)) $('#otc', sh).onclick = async () => { const k = await mkChapters(w.outline.length); toast(k ? 'Created ' + k + ' chapter' + (k > 1 ? 's' : '') : 'All chapters exist'); draw(); };
      };
      const mkChapters = async upto => { let k = 0; while (w.chapters.length < upto) { const i = w.chapters.length; w.chapters.push({ id: uid(), title: (w.outline[i] || {}).title || 'Chapter ' + (i + 1), text: '', created: now(), updated: now() }); k++; } if (k) await save(); return k; };
      const edit = i => { const b = i >= 0 ? w.outline[i] : { title: '', beat: '', target: 1500 };
        $('#oto', sh).innerHTML = `<div class="card"><label>Beat title</label><input type="text" id="oi1" value="${esc(b.title)}" placeholder="e.g. The harbour heist"><label>What happens?</label><textarea id="oi2" style="min-height:60px">${esc(b.beat || '')}</textarea><label>Word target</label><input type="number" id="oi3" value="${b.target || 1500}"><div class="row" style="margin-top:8px"><button class="btn primary" id="ois">Save</button><button class="btn" id="oic">Cancel</button></div></div>`;
        $('#oic', sh).onclick = () => { $('#oto', sh).innerHTML = ''; };
        $('#ois', sh).onclick = async () => { const t = $('#oi1', sh).value.trim(); if (!t) return toast('Give the beat a title.', true); const nb = { title: t.slice(0, 80), beat: $('#oi2', sh).value.trim().slice(0, 400), target: Math.max(200, parseInt($('#oi3', sh).value, 10) || 1500) }; if (i >= 0) w.outline[i] = nb; else w.outline.push(nb); await save(); $('#oto', sh).innerHTML = ''; draw(); }; };
      $('#otn', sh).onclick = () => edit(-1);
      $('#ots', sh).onclick = async () => {
        const n = Math.min(30, Math.max(2, parseInt($('#otk', sh).value, 10) || 8)), o = $('#oto', sh), stop = working(o, 'Planning'); $('#ots', sh).disabled = true;
        try { const d = await cloud({ prompt: `Suggest an outline of exactly ${n} chapters for this story${w.outline.length ? ', continuing after the beats already planned' : ''}. Return ONLY a JSON array; each item {"title":"short chapter title","beat":"one or two sentences on what happens","target":1500}. Build on what is already written; do not repeat it.`, context: await ctxFor(w, null, true), max_tokens: 1500 });
          const a = d.text.indexOf('['), b = d.text.lastIndexOf(']'); let arr = []; try { arr = JSON.parse(d.text.slice(a, b + 1)).filter(x => x && x.title).slice(0, 30); } catch (e) { } if (!arr.length) throw new Error('The AI did not return an outline. Try again.');
          arr.forEach(x => w.outline.push({ title: String(x.title).slice(0, 80), beat: String(x.beat || '').slice(0, 300), target: Math.max(200, parseInt(x.target, 10) || 1500) })); await save(); stop(); o.innerHTML = ''; draw();
        } catch (e) { stop(); errBox(o, e); }
        $('#ots', sh).disabled = false;
      };
      draw();
    });
}
/* ---------- bookmarks and highlights */
function bookmarksSheet(w) {
  w.marks = w.marks || [];
  modal(`<h2>🔖 Bookmarks and highlights</h2><p class="mut">Select words while reading a chapter to highlight them or bookmark the spot. Tap one to jump back.</p><div id="bml"></div><button class="btn" data-a="x" style="margin-top:10px;width:100%">Close</button>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); });
      const draw = () => { const L = w.marks.slice().sort((a, b) => b.at - a.at); $('#bml', sh).innerHTML = L.length ? L.map(m => { const c = w.chapters.find(x => x.id === m.c); return `<div class="lrow"><div class="meta tap" data-bj="${m.id}"><div class="t">${m.kind === 'highlight' ? '🖍' : '🔖'} ${esc(m.quote.length > 90 ? m.quote.slice(0, 90) + '…' : m.quote)}</div><div class="m">${esc(c ? c.title : 'Chapter')}${m.note ? ' · ' + esc(m.note) : ''}</div></div><button class="btn sm" data-bd="${m.id}" aria-label="Delete">✕</button></div>`; }).join('') : '<p class="mut">Nothing saved yet.</p>';
        $$('[data-bj]', sh).forEach(b => b.onclick = () => { const m = w.marks.find(x => x.id === b.dataset.bj); close(); setTimeout(() => jumpTo(w.id, m.c, m.quote), 250); });
        $$('[data-bd]', sh).forEach(b => b.onclick = async () => { w.marks = w.marks.filter(x => x.id !== b.dataset.bd); await saveWork(w, false); draw(); }); };
      draw();
    });
}
function applyMarks(w, c) { (w.marks || []).filter(m => m.c === c.id && m.kind === 'highlight').forEach(m => { try { hlQuote($('.read'), m.quote, 'hlt', false); } catch (e) { } }); }
function wireSelection(w, c) {
  const old = S.selFn; if (old) document.removeEventListener('selectionchange', old);
  const bar = () => document.getElementById('selbar');
  S.selFn = () => {
    const sel = window.getSelection(), root = $('.read'); let b = bar();
    if (!root || !sel || sel.isCollapsed || !root.contains(sel.anchorNode) || sel.toString().trim().length < 3 || sel.toString().length > 500) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'selbar'; b.innerHTML = '<button class="btn sm primary" id="sbh">🖍 Highlight</button><button class="btn sm" id="sbb">🔖 Bookmark</button>'; document.body.appendChild(b); }
    const q = sel.toString().trim().replace(/\s+/g, ' ');
    $('#sbh').onmousedown = $('#sbh').ontouchstart = e => e.preventDefault(); $('#sbb').onmousedown = $('#sbb').ontouchstart = e => e.preventDefault();
    $('#sbh').onclick = async () => { w.marks = w.marks || []; w.marks.push({ id: uid(), kind: 'highlight', c: c.id, quote: q, note: '', at: now() }); await saveWork(w, false); sel.removeAllRanges(); b.remove(); try { hlQuote($('.read'), q, 'hlt', false); } catch (e) { } toast('Highlighted'); };
    $('#sbb').onclick = async () => { const note = await ask('Bookmark', 'A note (optional)', ''); w.marks = w.marks || []; w.marks.push({ id: uid(), kind: 'bookmark', c: c.id, quote: q, note: note || '', at: now() }); await saveWork(w, false); sel.removeAllRanges(); b.remove(); toast('Bookmarked'); };
  };
  document.addEventListener('selectionchange', S.selFn);
}
/* ---------- search everything */
function searchSheet() {
  modal(`<h2>🔎 Search</h2><input type="search" id="sq" placeholder="Search stories, chapters, assets, ideas…" autocomplete="off" style="width:100%"><div id="sr" style="margin-top:10px"></div><button class="btn" data-a="x" style="margin-top:10px;width:100%">Close</button>`,
    (sh, close) => {
      sh.addEventListener('click', e => { if (e.target.dataset && e.target.dataset.a) close(); }); let t = null; setTimeout(() => $('#sq', sh).focus(), 300);
      const snip = (txt, i, n) => { const a = Math.max(0, i - 40); return (a ? '…' : '') + txt.slice(a, i + n + 60).replace(/\s+/g, ' ') + '…'; };
      const run = async () => {
        const q = $('#sq', sh).value.trim(), o = $('#sr', sh); if (q.length < 2) { o.innerHTML = ''; return; } const ql = q.toLowerCase(), R = [];
        const ws = await all('works'), as = await all('assets'), ib = await all('inbox');
        ws.forEach(w => { if ((w.title || '').toLowerCase().includes(ql)) R.push({ k: 'Story', t: w.title, m: '', go: () => nav(() => vWork(w.id)) }); w.chapters.forEach(c => { const tx = c.text || '', lo = tx.toLowerCase(); let i = lo.indexOf(ql), k = 0; while (i >= 0 && k < 2) { R.push({ k: 'Chapter', t: w.title + ' · ' + c.title, m: snip(tx, i, q.length), go: () => jumpTo(w.id, c.id, tx.slice(i, i + q.length)) }); k++; i = lo.indexOf(ql, i + q.length); } }); });
        as.forEach(a => { const hay = [a.name, a.summary, a.notes, (a.aliases || []).join(' '), Object.values(a.fields || {}).join(' ')].join(' ').toLowerCase(); if (hay.includes(ql)) R.push({ k: ASHORT[a.type] || 'Asset', t: a.name, m: a.summary || '', go: () => { S.tab = 'assets'; show('assets'); nav(() => vAsset(a.id)); } }); });
        ib.forEach(x => { if ((x.text || '').toLowerCase().includes(ql)) R.push({ k: 'Idea', t: x.text.slice(0, 90), m: '', go: () => show('ideas') }); });
        o.innerHTML = R.length ? R.slice(0, 40).map((r, i) => `<div class="lrow tap" data-rs="${i}"><div class="meta"><div class="t">${esc(r.t)}</div><div class="m">${esc(r.k)}${r.m ? ' · ' + esc(r.m) : ''}</div></div></div>`).join('') : '<p class="mut">Nothing found.</p>';
        $$('[data-rs]', sh).forEach(b => b.onclick = () => { const r = R[+b.dataset.rs]; close(); setTimeout(r.go, 250); });
      };
      $('#sq', sh).oninput = () => { clearTimeout(t); t = setTimeout(run, 250); };
    });
}

/* ---------- first run + start */
function intro() {
  modal(`<h2>Welcome to Pocket</h2><p>Read your stories (even aloud), jot ideas, build characters with photos, and write on the go. It all works with no internet.</p><p>To move work between this phone and your laptop, use <b>Sync</b>: one encrypted file, one passphrase, nothing uploaded anywhere.</p><div class="note">The AI writer lives on your laptop. From here you can queue a request and it runs at the next sync.</div><button class="btn primary" data-a="x">Let’s go</button>`,
    (s, close) => { s.onclick = e => { if (e.target.dataset.a) { close(); kset('intro', true); } }; });
}

/* ---------- swipe back from the edge stays inside the app (never leaves to the website you came from) */
function appBack() {
  const m = $('#modal');
  if (S.rdOpen && $('#reader')) return S.rdOpen();
  if (m && !m.hidden && S.mclose) return S.mclose();
  if (NAV.mode === 'bubble' && NAV.open) { NAV.open = false; navApply(); return; }
  if (S.stack.length) return pop();
  if (S.tab !== 'home') return show('home');
}
function guardHistory() {
  try { history.replaceState({ pk: 0 }, ''); history.pushState({ pk: 1 }, ''); } catch (e) { return; }
  window.addEventListener('popstate', () => { try { history.pushState({ pk: 1 }, ''); } catch (e) { } appBack(); });
  /* browsers skip history entries made without a tap, so add one more guard entry on the first touch */
  let armed = 0; const arm = () => { if (armed) return; armed = 1; try { history.pushState({ pk: 1 }, ''); } catch (e) { } };
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, arm, { passive: true }));
  /* edge swipes belong to the app: block the browser's own back/forward swipe and go back inside Pocket instead */
  let ex = null; const EDGE = 18;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1 && (t.clientX <= EDGE || t.clientX >= window.innerWidth - EDGE) && !(e.target.closest && e.target.closest('#bub,#tabs,input,textarea'))) { ex = { x: t.clientX, y: t.clientY, left: t.clientX <= EDGE, done: 0 }; if (e.cancelable) e.preventDefault(); } else ex = null; }, { passive: false });
  document.addEventListener('touchmove', e => { if (!ex) return; if (e.cancelable) e.preventDefault(); const t = e.touches[0], dx = t.clientX - ex.x; if (!ex.done && Math.abs(dx) > 55 && Math.abs(t.clientY - ex.y) < Math.abs(dx)) { ex.done = 1; if ((ex.left && dx > 0) || (!ex.left && dx < 0)) appBack(); } }, { passive: false });
  document.addEventListener('touchend', () => { ex = null; }); document.addEventListener('touchcancel', () => { ex = null; });
}

async function start() {
  try { await openDB(); } catch (e) { S.mem = true; }
  S.size = await kget('size', 18); S.rate = await kget('rate', 1); applyTheme(await kget('theme', 'auto')); await loadPalette(); loadPet(); await loadPrefs();
  { let rt = 0; $('#view').addEventListener('scroll', () => { if (!S.cur) return; clearTimeout(rt); rt = setTimeout(() => { const v = $('#view'), m = v.scrollHeight - v.clientHeight; if (S.cur) kset('resume', { w: S.cur.w, c: S.cur.c, r: m > 0 ? v.scrollTop / m : 0, at: now(), rd: 0 }); }, 400); }); }
  $$('#tabs button[data-tab]').forEach(b => b.onclick = () => show(b.dataset.tab)); $('#back').onclick = pop; await navInit();
  guardHistory(); show('home'); petHours();
  if (S.mem) toast('Private mode: nothing will be saved after you close this page.', true);
  else if (!await kget('intro', false)) intro();
  else if (await kget('startmode', 'resume') === 'resume') { try { const rs = await kget('resume', null); if (rs && now() - rs.at < 3 * 86400) { const w = await get('works', rs.w); if (w) { if (rs.rd) await openBook(rs.w, true); else await openResume(rs); } } } catch (e) { } }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
start();
})();
