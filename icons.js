/* Replaces emoji in the interface with thin-line icons (Pocket 1.20). Runs on whatever the app draws; story text and inputs are left alone. */
(function () {
  const P = {
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    books: '<path d="M5 4v16M10 4v16"/><path d="M14.5 5.5l4-1 2 14.5-4 1z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
    sparkle: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 15v5M16.5 17.5h5"/>',
    puzzle: '<path d="M5 9h3.5a2 2 0 114 0H16v3.5a2 2 0 110 4V20H5z"/>',
    pencil: '<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',
    note: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 11h6M9 15h6"/>',
    trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    book: '<path d="M12 6c-2-1.5-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.5 12 6zM12 6v13.5"/>',
    download: '<path d="M12 4v11M7.5 11L12 15.5 16.5 11M5 20h14"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r=".8" fill="currentColor"/><circle cx="15" cy="15" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.8c.6.5 1 1.2 1 2.2h5c0-1 .4-1.7 1-2.2A6 6 0 0012 3z"/>',
    palette: '<path d="M12 4a8 8 0 100 16c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3c0-5-3.5-9-8-9z"/><circle cx="8" cy="11" r=".9"/><circle cx="12" cy="8" r=".9"/><circle cx="16" cy="11" r=".9"/>',
    thread: '<path d="M7 5h10M7 19h10M8 5v14M16 5v14M8 9l8 2M8 13l8 2"/>',
    map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>',
    tree: '<path d="M12 21v-8M12 13l-4.5-3.5M12 13l4.5-3.5M12 16l-3-2M12 16l3-2M12 13V4M12 8L8.5 5.500M12 8l3.500-2.500"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M5 18l5-5 3 3 3-3 3 3"/>',
    monitor: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
    refresh: '<path d="M19 8a7.5 7.5 0 00-13-1.5L4 9M4 4v5h5M5 16a7.5 7.5 0 0013 1.5L20 15M20 20v-5h-5"/>',
    pin: '<path d="M12 21s6-5.5 6-11a6 6 0 10-12 0c0 5.5 6 11 6 11z"/><circle cx="12" cy="10" r="2"/>',
    star: '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.2 7.2 18.9l1-5.4-4-3.8 5.4-.7z"/>',
    cloud: '<path d="M7 18a4 4 0 01-.5-8 5.5 5.5 0 0110.5 1.5A3.3 3.3 0 0117 18z"/>',
    pulse: '<path d="M3 12h4l2-5 3 10 2-5h7"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    dim: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
    bright: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
    scissors: '<circle cx="7" cy="7" r="2.5"/><circle cx="7" cy="17" r="2.5"/><path d="M9 8.5L20 18M9 15.5L20 6"/>',
    person: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0114 0"/>',
    masks: '<path d="M4 5h16v6a8 8 0 01-16 0z"/><path d="M9 10v1M15 10v1M9 14c1.5 1.5 4.5 1.5 6 0"/>',
    wand: '<path d="M5 19L16 8"/><path d="M15 3.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>',
    undo: '<path d="M9 8L4 12.5 9 17M4 12.5h10a5 5 0 010 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    list: '<path d="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01"/>',
    recap: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    sort: '<path d="M8 20V5M5 8l3-3 3 3M16 4v15M13 16l3 3 3-3"/>'
  };
  const M = { '🔊': 'sound', '🎤': 'mic', '🎙': 'mic', '📚': 'books', '🔎': 'search', '🔍': 'search', '🔖': 'bookmark', '✨': 'sparkle', '🎉': 'sparkle', '🧩': 'puzzle', '✏': 'pencil', '✎': 'pencil', '✍': 'pencil', '🖍': 'pencil', '📝': 'note', '🗑': 'trash', '🔥': 'flame', '📖': 'book', '📥': 'download', '⬇': 'download', '🎲': 'dice', '💡': 'bulb', '🎨': 'palette', '🧵': 'thread', '🗺': 'map', '🌳': 'tree', '🖼': 'image', '🖥': 'monitor', '✅': 'check', '✓': 'check', '⚠': 'warn', '↻': 'refresh', '🔄': 'refresh', '↺': 'refresh', '📍': 'pin', '★': 'star', '☁': 'cloud', '🩺': 'pulse', '🔒': 'lock', '🔅': 'dim', '🔆': 'bright', '🎯': 'target', '✂': 'scissors', '🧑': 'person', '🎭': 'masks', '🪄': 'wand', '↩': 'undo', '❌': 'x', '✕': 'x', '⇅': 'sort' };
  const keys = Object.keys(M).join('|'), RE = new RegExp('(?:' + keys + ')[\\uFE0F\\u200D]*', 'gu'), TEST = new RegExp(keys, 'u');
  const svg = n => '<svg class="ei" viewBox="0 0 24 24" aria-hidden="true">' + P[n] + '</svg>';
  const SKIP = 'script,style,textarea,input,.read,.noemo,[contenteditable],svg';
  function fix(root) {
    if (!root) return; const doc = root.ownerDocument || document;
    if (root.nodeType === 1 && root.matches && root.matches('[placeholder],[title],[aria-label]')) attrs(root);
    if (root.querySelectorAll) root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(attrs);
    const base = root.nodeType === 3 ? root.parentNode : root; if (!base || (base.closest && base.closest(SKIP))) return;
    const w = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT), hit = []; if (root.nodeType === 3) { if (TEST.test(root.nodeValue)) hit.push(root); } else while (w.nextNode()) if (TEST.test(w.currentNode.nodeValue)) hit.push(w.currentNode);
    hit.forEach(t => { const p = t.parentNode; if (!p || (p.closest && p.closest(SKIP))) return; const v = t.nodeValue;
      if (p.nodeName === 'OPTION') { t.nodeValue = v.replace(RE, '').replace(/^\s+/, ''); return; }
      const f = doc.createDocumentFragment(); let last = 0, m; RE.lastIndex = 0;
      while ((m = RE.exec(v))) { if (m.index > last) f.appendChild(doc.createTextNode(v.slice(last, m.index))); const s = doc.createElement('span'); s.className = 'eiw'; s.innerHTML = svg(M[m[0].replace(/[\uFE0F\u200D]/g, '')]); f.appendChild(s); last = m.index + m[0].length; }
      if (last < v.length) f.appendChild(doc.createTextNode(v.slice(last))); p.replaceChild(f, t); });
  }
  function attrs(el) { ['placeholder', 'title', 'aria-label'].forEach(a => { const v = el.getAttribute(a); if (v && TEST.test(v)) el.setAttribute(a, v.replace(RE, '').trim()); }); }
  const st = document.createElement('style'); st.textContent = '.eiw{display:inline-flex;vertical-align:-.2em;line-height:0}.ei{width:1.15em;height:1.15em;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}'; document.head.appendChild(st);
  let busy = false; const mo = new MutationObserver(ms => { if (busy) return; busy = true; try { ms.forEach(m => { m.addedNodes.forEach(n => { if (n.nodeType === 1 || n.nodeType === 3) fix(n); }); if (m.type === 'characterData') fix(m.target); }); } finally { busy = false; } });
  const start = () => { fix(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.PocketIcons = { fix: fix, names: Object.keys(P), svg: n => svg(n) };
})();
