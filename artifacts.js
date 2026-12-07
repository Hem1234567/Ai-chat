/* Artifacts: parse model output into text / thinking / artifact segments,
   build sandboxed previews, download files (single and .zip) and drive the side panel. */
(function () {
'use strict';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* ---------------- types ---------------- */

const TYPES = {
  'text/html':                 { label: 'HTML',     ext: 'html', lang: 'html', preview: true },
  'image/svg+xml':             { label: 'SVG',      ext: 'svg',  lang: 'xml',  preview: true },
  'text/markdown':             { label: 'Document', ext: 'md',   lang: 'md',   preview: true },
  'application/vnd.ant.react': { label: 'React',    ext: 'jsx',  lang: 'jsx',  preview: true },
  'application/vnd.ant.mermaid': { label: 'Diagram', ext: 'mmd', lang: 'mermaid', preview: true },
  'application/vnd.ant.code':  { label: 'Code',     ext: 'txt',  lang: '',     preview: false }
};

function typeInfo(type, language) {
  const base = TYPES[type] || TYPES['application/vnd.ant.code'];
  if (base === TYPES['application/vnd.ant.code'] && language) {
    const ext = (window.Markdown && Markdown.EXT[language.toLowerCase()]) || language.toLowerCase();
    return { label: language.charAt(0).toUpperCase() + language.slice(1), ext, lang: language.toLowerCase(), preview: false };
  }
  return base;
}

const slug = (s) => String(s || 'artifact').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'artifact';

function attrs(raw) {
  const out = {};
  String(raw).replace(/([\w-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, k, __, a, b) => { out[k.toLowerCase()] = a !== undefined ? a : b; return ''; });
  return out;
}

function stripFence(text) {
  let t = text.replace(/^\s*\n/, '');
  const m = t.match(/^```[\w+-]*[ \t]*\n([\s\S]*?)(\n```[ \t]*)?\s*$/);
  return m ? m[1] : t;
}

/* ---------------- parsing ---------------- */

const OPEN = /<(think|thinking|antArtifact|artifact)\b([^>]*)>/i;
const HOLD = ['<think>', '<thinking>', '<antartifact', '<artifact', '</think', '</antartifact', '</artifact'];

/* hold back a trailing "<ant" style fragment so it never flashes on screen while streaming */
function holdTail(text) {
  const i = text.lastIndexOf('<');
  if (i < 0 || i < text.length - 14) return text;
  const tail = text.slice(i).toLowerCase();
  if (HOLD.some((h) => h.startsWith(tail))) return text.slice(0, i);
  return text;
}

function parse(source, streaming) {
  const segs = [];
  let rest = String(source || '');
  let guard = 0;
  while (rest && guard++ < 200) {
    const m = OPEN.exec(rest);
    if (!m) {
      segs.push({ type: 'text', text: streaming ? holdTail(rest) : rest });
      break;
    }
    if (m.index > 0) segs.push({ type: 'text', text: rest.slice(0, m.index) });
    const tag = m[1].toLowerCase();
    const after = rest.slice(m.index + m[0].length);
    const closeRe = tag.startsWith('think') ? /<\/think(?:ing)?>/i : /<\/(?:ant)?artifact>/i;
    const c = closeRe.exec(after);
    const body = c ? after.slice(0, c.index) : after;
    const complete = !!c;
    if (tag.startsWith('think')) {
      segs.push({ type: 'think', text: body.trim(), complete });
    } else {
      const a = attrs(m[2]);
      const info = typeInfo(a.type || 'text/html', a.language);
      segs.push({
        type: 'artifact',
        id: slug(a.identifier || a.title || 'artifact'),
        title: a.title || 'Untitled',
        mime: a.type || 'text/html',
        language: a.language || '',
        content: stripFence(streaming && !complete ? holdTail(body) : body).replace(/\s+$/, complete ? '' : ' ') ,
        complete,
        info
      });
    }
    rest = c ? after.slice(c.index + c[0].length) : '';
  }

  /* an unfinished opening tag such as "<antArtifact identifier=..." */
  if (streaming && segs.length) {
    const last = segs[segs.length - 1];
    if (last.type === 'text') {
      const p = /<(?:ant)?artifact\b[^>]*$/i.exec(last.text);
      if (p) {
        last.text = last.text.slice(0, p.index);
        segs.push({ type: 'artifact', id: 'pending', title: 'Creating', mime: 'text/html', content: '', complete: false, info: TYPES['text/html'], pending: true });
      }
    }
  }

  /* fallback: a full HTML page or SVG inside a plain code fence is promoted to an artifact */
  const out = [];
  let auto = 0;
  segs.forEach((seg) => {
    if (seg.type !== 'text') { out.push(seg); return; }
    const re = /```(html|svg)[ \t]*\n([\s\S]*?)(?:\n```|$)/gi;
    let cursor = 0;
    let f;
    let pushed = false;
    while ((f = re.exec(seg.text))) {
      const closed = /\n```\s*$/.test(f[0]) || /```\s*$/.test(f[0]) && f[0].trim().endsWith('```') && f[0].length > 8 + f[1].length;
      const body = f[2];
      const looksFull = /^\s*(<!doctype|<html|<svg)/i.test(body) && (body.split('\n').length >= 8 || !closed);
      if (!looksFull) continue;
      if (f.index > cursor) out.push({ type: 'text', text: seg.text.slice(cursor, f.index) });
      auto += 1;
      const isSvg = f[1].toLowerCase() === 'svg';
      out.push({
        type: 'artifact', id: (isSvg ? 'svg-' : 'page-') + auto, title: isSvg ? 'Drawing' : 'Web page',
        mime: isSvg ? 'image/svg+xml' : 'text/html', content: body, complete: closed || !streaming,
        info: TYPES[isSvg ? 'image/svg+xml' : 'text/html'], auto: true
      });
      cursor = f.index + f[0].length;
      pushed = true;
    }
    if (!pushed) out.push(seg);
    else if (cursor < seg.text.length) out.push({ type: 'text', text: seg.text.slice(cursor) });
  });
  return out;
}

/* ---------------- previews ---------------- */

const BASE_CSS =
  'html,body{margin:0;min-height:100%;}body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}';

function reactDoc(code) {
  let src = String(code);
  src = src.replace(/^\s*import\s+[^;]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  src = src.replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');
  let name = 'App';
  let m = /export\s+default\s+(?:async\s+)?function\s+(\w+)/.exec(src);
  if (m) { name = m[1]; src = src.replace(/export\s+default\s+/, ''); }
  else if ((m = /export\s+default\s+class\s+(\w+)/.exec(src))) { name = m[1]; src = src.replace(/export\s+default\s+/, ''); }
  else if ((m = /export\s+default\s+(\w+)\s*;?\s*$/m.exec(src))) { name = m[1]; src = src.replace(/export\s+default\s+\w+\s*;?\s*$/m, ''); }
  else if (/export\s+default\s+/.test(src)) { name = '__Default'; src = src.replace(/export\s+default\s+/, 'const __Default = '); }
  src = src.replace(/^\s*export\s+(?=(const|let|function|class))/gm, '');
  const safe = src.replace(/<\/script/gi, '<\\/script');
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>' + BASE_CSS + '</style>' +
    '<script src="https://cdn.tailwindcss.com"></script>' +
    '<script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>' +
    '<script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>' +
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.24.7/babel.min.js"></script>' +
    '</head><body><div id="root"></div>' +
    '<script>window.addEventListener("error",function(e){var r=document.getElementById("root");' +
    'if(r&&!r.children.length){r.innerHTML="<pre style=\\"color:#b3261e;padding:16px;white-space:pre-wrap\\">"+String(e.message).replace(/</g,"&lt;")+"</pre>"}});</script>' +
    '<script type="text/babel" data-presets="react">' +
    'const {useState,useEffect,useRef,useMemo,useCallback,useReducer,useContext,createContext,Fragment,useLayoutEffect}=React;\n' +
    safe + '\nReactDOM.createRoot(document.getElementById("root")).render(React.createElement(' + name + '));' +
    '</script></body></html>';
}

function previewDoc(mime, content) {
  const c = String(content || '');
  if (mime === 'image/svg+xml') {
    return '<!doctype html><html><head><meta charset="utf-8"><style>' + BASE_CSS +
      'body{display:grid;place-items:center;min-height:100vh;background:#fff}svg{max-width:100%;max-height:96vh;height:auto}</style></head><body>' + c + '</body></html>';
  }
  if (mime === 'text/markdown') {
    return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + BASE_CSS +
      'body{background:#fff;color:#1f1e1d;padding:32px clamp(18px,5vw,56px);line-height:1.7;font-size:16px;max-width:760px;margin:0 auto}' +
      'h2,h3,h4{line-height:1.25;margin:1.6em 0 .5em}h2{font-size:1.7em}code{background:#f0eee6;padding:2px 5px;border-radius:5px;font-size:.9em}' +
      'pre{background:#f5f4ee;padding:14px;border-radius:10px;overflow:auto}.code-head{display:none}table{border-collapse:collapse;width:100%}' +
      'td,th{border:1px solid #ddd;padding:6px 10px;text-align:left}blockquote{margin:0;padding-left:14px;border-left:3px solid #d97757;color:#555}' +
      '.tok-c{color:#8a8a80}.tok-s{color:#2a7a45}.tok-k{color:#a33d8f}.tok-n{color:#b45309}.tok-f{color:#1d5fb4}</style></head><body>' +
      Markdown.render(c) + '</body></html>';
  }
  if (mime === 'application/vnd.ant.mermaid') {
    return '<!doctype html><html><head><meta charset="utf-8"><style>' + BASE_CSS + 'body{background:#fff;display:grid;place-items:center;min-height:100vh;padding:16px}</style>' +
      '<script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script></head><body>' +
      '<pre class="mermaid">' + esc(c) + '</pre><script>mermaid.initialize({startOnLoad:true,securityLevel:"strict"})</script></body></html>';
  }
  if (mime === 'application/vnd.ant.react') return reactDoc(c);
  if (/<html[\s>]|<!doctype/i.test(c)) return c;
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + BASE_CSS + '</style></head><body>' + c + '</body></html>';
}

/* ---------------- download / zip ---------------- */

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function fileName(art, content) {
  const info = typeInfo(art.type, art.language);
  return slug(art.title) + '.' + info.ext;
}

let CRC_TABLE = null;
function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i += 1) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeZip(files) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  files.forEach((f) => {
    const name = enc.encode(f.name);
    const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  });
  const size = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

function downloadAll(chat) {
  const keys = Object.keys(chat.artifacts || {});
  if (!keys.length) { Shell.flash('No files in this chat yet'); return; }
  const used = {};
  const files = keys.map((k) => {
    const art = chat.artifacts[k];
    let name = fileName(art);
    if (used[name]) { used[name] += 1; name = name.replace(/(\.[^.]+)$/, '-' + used[name] + '$1'); } else used[name] = 1;
    return { name, data: art.versions[art.versions.length - 1].content };
  });
  saveBlob(makeZip(files), slug(chat.title) + '-files.zip');
  Shell.flash('Downloaded ' + files.length + (files.length === 1 ? ' file' : ' files') + ' as .zip');
}

/* ---------------- side panel ---------------- */

const Panel = {
  els: null,
  state: null,   // { chat, key, vIndex, tab, live }
  lastLive: 0,
  onClose: null,

  init(els) {
    Panel.els = els;
    els.close.addEventListener('click', () => Panel.close());
    els.tabs.forEach((t) => t.addEventListener('click', () => Panel.setTab(t.dataset.tab)));
    els.copy.addEventListener('click', Panel.copy);
    els.download.addEventListener('click', Panel.download);
    els.full.addEventListener('click', () => {
      const on = els.root.classList.toggle('is-full');
      els.full.setAttribute('aria-pressed', String(on));
    });
    els.reload.addEventListener('click', () => Panel.renderPreview(true));
    els.version.addEventListener('change', () => {
      if (!Panel.state) return;
      Panel.state.vIndex = Number(els.version.value);
      Panel.render();
    });
    els.more.addEventListener('click', (e) => { e.stopPropagation(); els.menu.hidden = !els.menu.hidden; });
    document.addEventListener('click', (e) => { if (!els.menu.hidden && !els.menu.contains(e.target)) els.menu.hidden = true; });
    els.menu.addEventListener('click', (e) => {
      const act = e.target.closest('[data-pm]');
      if (!act) return;
      els.menu.hidden = true;
      const s = Panel.state;
      if (!s) return;
      if (act.dataset.pm === 'zip') downloadAll(s.chat);
      if (act.dataset.pm === 'tab') Panel.openTab();
      if (act.dataset.pm === 'print') {
        const w = els.frame.contentWindow;
        if (w) { try { w.focus(); w.print(); } catch (err) {} }
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && Panel.state && !els.root.hidden) {
        if (els.root.classList.contains('is-full')) els.full.click(); else Panel.close();
      }
    });
  },

  art() {
    const s = Panel.state;
    return s ? s.chat.artifacts[s.key] : null;
  },

  content() {
    const s = Panel.state;
    if (!s) return '';
    if (s.live !== undefined && s.live !== null && s.vIndex === 'live') return s.live;
    const art = Panel.art();
    if (!art) return s.live || '';
    const v = art.versions[Math.min(s.vIndex, art.versions.length - 1)];
    return v ? v.content : '';
  },

  open(chat, key, vIndex) {
    const art = chat.artifacts[key];
    if (!art) return;
    const idx = vIndex === undefined || vIndex === null ? art.versions.length - 1 : vIndex;
    Panel.state = { chat, key, vIndex: idx, tab: typeInfo(art.type, art.language).preview ? 'preview' : 'code', live: null };
    Panel.els.root.hidden = false;
    document.querySelector('.app').classList.add('has-panel');
    requestAnimationFrame(() => Panel.els.root.classList.add('is-open'));
    Panel.render();
  },

  /* streaming: show code as it is written */
  startLive(chat, key, seg) {
    const info = seg.info;
    if (!chat.artifacts[key]) chat.artifacts[key] = { title: seg.title, type: seg.mime, language: seg.language || '', versions: [] };
    Panel.state = { chat, key, vIndex: 'live', tab: 'code', live: seg.content, liveSeg: seg };
    Panel.els.root.hidden = false;
    document.querySelector('.app').classList.add('has-panel');
    requestAnimationFrame(() => Panel.els.root.classList.add('is-open'));
    Panel.els.root.classList.add('is-writing');
    Panel.render();
  },

  live(key, seg) {
    const s = Panel.state;
    if (!s || s.vIndex !== 'live' || s.key !== key) return;
    s.live = seg.content;
    s.liveSeg = seg;
    const now = performance.now();
    if (now - Panel.lastLive < 120) return;
    Panel.lastLive = now;
    Panel.renderCode(true);
  },

  finishLive(chat, key, vIndex) {
    const s = Panel.state;
    Panel.els.root.classList.remove('is-writing');
    if (!s || s.key !== key || s.vIndex !== 'live') return;
    const art = chat.artifacts[key];
    s.vIndex = vIndex;
    s.live = null;
    s.tab = typeInfo(art.type, art.language).preview ? 'preview' : 'code';
    Panel.render();
  },

  close() {
    const { root } = Panel.els;
    root.classList.remove('is-open', 'is-full', 'is-writing');
    Panel.state = null;
    document.querySelector('.app').classList.remove('has-panel');
    document.querySelectorAll('.artifact-card.is-open').forEach((c) => c.classList.remove('is-open'));
    setTimeout(() => { if (!Panel.state) { root.hidden = true; Panel.els.frame.srcdoc = ''; } }, 260);
    if (Panel.onClose) Panel.onClose();
  },

  setTab(tab) {
    if (!Panel.state) return;
    Panel.state.tab = tab;
    Panel.render();
  },

  render() {
    const s = Panel.state;
    const { els } = Panel;
    if (!s) return;
    const art = Panel.art();
    const info = typeInfo(art.type, art.language);
    els.title.textContent = art.title;
    els.kind.textContent = info.label;

    const live = s.vIndex === 'live';
    els.version.hidden = live || art.versions.length < 2;
    if (!els.version.hidden) {
      els.version.innerHTML = art.versions.map((v, i) => '<option value="' + i + '">Version ' + (i + 1) + (i === art.versions.length - 1 ? ' (latest)' : '') + '</option>').join('');
      els.version.value = String(s.vIndex);
    }

    els.tabs.forEach((t) => {
      const isPrev = t.dataset.tab === 'preview';
      t.hidden = isPrev && !info.preview;
      t.classList.toggle('is-active', t.dataset.tab === s.tab);
      t.setAttribute('aria-selected', String(t.dataset.tab === s.tab));
    });
    els.reload.hidden = !(info.preview && s.tab === 'preview');
    els.menu.querySelector('[data-pm="tab"]').hidden = !info.preview;
    els.menu.querySelector('[data-pm="print"]').hidden = !(info.preview && s.tab === 'preview');
    els.menu.querySelector('[data-pm="zip"]').hidden = Object.keys(s.chat.artifacts).length < 1;

    els.previewPane.hidden = s.tab !== 'preview';
    els.codePane.hidden = s.tab !== 'code';
    if (s.tab === 'preview') Panel.renderPreview(); else Panel.renderCode(false);

    document.querySelectorAll('.artifact-card').forEach((c) => c.classList.toggle('is-open', c.dataset.art === s.key));
  },

  renderPreview(force) {
    const s = Panel.state;
    if (!s) return;
    const art = Panel.art();
    const code = Panel.content();
    const doc = previewDoc(art.type, code);
    if (force || Panel.els.frame.dataset.sig !== String(doc.length) + ':' + s.key + ':' + s.vIndex) {
      Panel.els.frame.dataset.sig = String(doc.length) + ':' + s.key + ':' + s.vIndex;
      Panel.els.frame.srcdoc = doc;
    }
  },

  renderCode(keepScroll) {
    const s = Panel.state;
    if (!s) return;
    const art = Panel.art();
    const info = typeInfo(art.type, art.language);
    const code = Panel.content();
    const pre = Panel.els.codeBody;
    const atEnd = pre.scrollHeight - pre.scrollTop - pre.clientHeight < 60;
    const lines = code.split('\n').length;
    Panel.els.codeNums.textContent = Array.from({ length: Math.min(lines, 4000) }, (_, i) => i + 1).join('\n');
    Panel.els.codeText.innerHTML = Markdown.highlight(code, info.lang) + (Panel.els.root.classList.contains('is-writing') ? '<span class="stream-caret"></span>' : '');
    if (keepScroll && atEnd) pre.scrollTop = pre.scrollHeight;
  },

  async copy() {
    const text = Panel.content();
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const a = document.createElement('textarea');
      a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.appendChild(a); a.select();
      try { ok = document.execCommand('copy'); } catch (err) {}
      a.remove();
    }
    Panel.els.copy.classList.add('is-done');
    Panel.els.copy.querySelector('span').textContent = ok ? 'Copied' : 'Failed';
    setTimeout(() => { Panel.els.copy.classList.remove('is-done'); Panel.els.copy.querySelector('span').textContent = 'Copy'; }, 1500);
  },

  download() {
    const art = Panel.art();
    if (!art) return;
    const name = fileName(art);
    saveBlob(new Blob([Panel.content()], { type: 'text/plain;charset=utf-8' }), name);
    Shell.flash('Downloaded ' + name);
  },

  openTab() {
    const art = Panel.art();
    if (!art) return;
    const blob = new Blob([previewDoc(art.type, Panel.content())], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
};

window.Artifacts = { parse, typeInfo, previewDoc, downloadAll, makeZip, saveBlob, fileName, slug, Panel, TYPES };
})();
