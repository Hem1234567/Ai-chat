(function () {
'use strict';

function boot() {

const $ = (id) => document.getElementById(id);
const app = document.querySelector('.app');
const editor = $('editor');
const composer = $('composer');
const sendBtn = $('sendBtn');
const thread = $('thread');
const dock = $('dock');
const modelBtn = $('modelBtn');
const modelMenu = $('modelMenu');
const modelName = $('modelName');
const modelEffort = $('modelEffort');
const modelDot = $('modelDot');
const attachBtn = $('attachBtn');
const attachMenu = $('attachMenu');
const fileInput = $('fileInput');
const photoInput = $('photoInput');
const attachmentsEl = $('attachments');
const micBtn = $('micBtn');
const toBottom = $('toBottom');
const dropOverlay = $('dropOverlay');
const greetingText = $('greetingText');

const ICON = {
  copy: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="8.5" height="8.5" rx="1.6"/><path d="M12.5 7V5.6A1.6 1.6 0 0 0 10.9 4H5.6A1.6 1.6 0 0 0 4 5.6v5.3A1.6 1.6 0 0 0 5.6 12.5H7"/></svg>',
  check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>',
  retry: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10a5.5 5.5 0 1 0 1.8-4.1"/><path d="M4.2 3.6v3.6h3.6"/></svg>',
  up: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 9v7H4.5V9zM7 9l3-5.5c1.2 0 2 .9 1.7 2.2L11.2 8h4a1.5 1.5 0 0 1 1.5 1.8l-1 5A1.5 1.5 0 0 1 14.2 16H7"/></svg>',
  down: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 11V4H4.5v7zM7 11l3 5.5c1.2 0 2-.9 1.7-2.2L11.2 12h4a1.5 1.5 0 0 0 1.5-1.8l-1-5A1.5 1.5 0 0 0 14.2 4H7"/></svg>',
  edit: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16l.7-3.3L13 4.4l2.6 2.6L7.3 15.3z"/></svg>',
  file: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h6l4 4v9H5z"/><path d="M11 3.5v4h4"/></svg>',
  code: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 6.5-3.5 3.5 3.5 3.5M12.5 6.5 16 10l-3.5 3.5"/></svg>',
  page: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 7.5h14"/></svg>',
  doc: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h6l4 4v9H5z"/><path d="M11 3.5v4h4M7.5 11h5M7.5 13.5h3"/></svg>',
  chev: '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 8l3-3.5"/></svg>'
};

const SEND_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 15.5v-11M5.5 9 10 4.5 14.5 9"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="6" width="8" height="8" rx="1.6" fill="currentColor" stroke="none"/></svg>';

/* ---------------- state ---------------- */

const params = new URLSearchParams(window.location.search);
let chat = (params.get('c') && Store.getChat(params.get('c'))) || Store.newChat();
let attachments = [];
let streaming = false;
let controller = null;
let stickToBottom = true;
const images = new Map();      // message id -> [dataUrl] (never persisted)
const thinkOpen = new Set();   // "msgId:index" for expanded thinking blocks
let prefs = Object.assign({ style: 'normal', extended: false }, Store.prefs().composer || {});

const savePrefs = () => Store.setPref('composer', prefs);

/* ---------------- helpers ---------------- */

const plain = (v) => v.replace(/\u200b/g, '').trim();
const hasText = () => plain(editor.innerText).length > 0;
const ready = () => (hasText() || attachments.length > 0) && !streaming;
const esc = Markdown.escapeHtml;

function placeCaretAtEnd() {
  const range = document.createRange();
  range.selectNodeContents(editor);
  range.collapse(false);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

function setEditorText(text) {
  editor.textContent = text;
  editor.focus();
  placeCaretAtEnd();
  syncSend();
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    const a = document.createElement('textarea');
    a.value = text; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (err) {}
    a.remove();
    return ok;
  }
}

function greeting() {
  const h = new Date().getHours();
  const name = (Store.prefs().name || '').trim();
  const who = name ? ', ' + name : '';
  if (h < 5) return 'Moonlit chat' + who + '?';
  if (h < 12) return 'Good morning' + who;
  if (h < 17) return 'Good afternoon' + who;
  if (h < 22) return 'Good evening' + who;
  return 'Moonlit chat' + who + '?';
}
greetingText.textContent = greeting();

/* ---------------- composer ---------------- */

function syncSend() {
  if (streaming) {
    sendBtn.disabled = false;
    sendBtn.classList.add('is-stop');
    sendBtn.setAttribute('aria-label', 'Stop response');
    sendBtn.innerHTML = STOP_ICON;
    return;
  }
  sendBtn.classList.remove('is-stop');
  sendBtn.setAttribute('aria-label', 'Send message');
  sendBtn.innerHTML = SEND_ICON;
  sendBtn.disabled = !ready();
}

editor.addEventListener('input', () => {
  if (!editor.textContent.trim() && editor.innerHTML !== '') editor.innerHTML = '';
  syncSend();
});

editor.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (ready()) composer.requestSubmit();
  }
});

editor.addEventListener('paste', (event) => {
  const cd = event.clipboardData || window.clipboardData;
  const items = cd && cd.items;
  if (items) {
    const imgs = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) imgs.push(item.getAsFile());
    }
    if (imgs.length) { event.preventDefault(); addFiles(imgs); return; }
  }
  event.preventDefault();
  const text = cd.getData('text');
  if (text.length > 4000 && attachments.length < 10) {
    attachments.push({ name: 'Pasted text.txt', size: text.length, type: 'text/plain', kind: 'text', text, pasted: true });
    renderAttachments();
    syncSend();
    Shell.flash('Long text added as an attachment');
    return;
  }
  document.execCommand('insertText', false, text);
});

/* ---------------- thread ---------------- */

let threadInner = null;

function ensureThread() {
  if (!threadInner) {
    threadInner = document.createElement('div');
    threadInner.className = 'thread-inner';
    thread.appendChild(threadInner);
  }
  if (!app.classList.contains('is-chatting')) {
    const first = dock.getBoundingClientRect();
    app.classList.add('is-chatting');
    thread.hidden = false;
    updateTitle();
    const last = dock.getBoundingClientRect();
    const dy = first.top - last.top;
    if (Math.abs(dy) > 2 && dock.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dock.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }],
        { duration: 460, easing: 'cubic-bezier(0.22, 0.9, 0.2, 1)' });
    }
  }
  return threadInner;
}

const nearBottom = () => thread.scrollHeight - thread.scrollTop - thread.clientHeight < 90;
const scrollToEnd = (force) => { if (force || stickToBottom) thread.scrollTop = thread.scrollHeight; };

thread.addEventListener('scroll', () => {
  stickToBottom = nearBottom();
  toBottom.classList.toggle('is-visible', !stickToBottom);
}, { passive: true });

toBottom.addEventListener('click', () => {
  stickToBottom = true;
  thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' });
});

/* ---- user message ---- */

function userNode(msg) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-user';
  wrap.dataset.mid = msg.id;
  const bubble = document.createElement('div');
  bubble.className = 'bubble';

  const imgs = images.get(msg.id);
  if (imgs && imgs.length) {
    const strip = document.createElement('div');
    strip.className = 'bubble-images';
    imgs.forEach((src) => { const i = document.createElement('img'); i.src = src; i.alt = ''; strip.appendChild(i); });
    bubble.appendChild(strip);
  }
  if (msg.content) {
    const body = document.createElement('span');
    body.className = 'bubble-text';
    body.textContent = msg.content;
    bubble.appendChild(body);
  }
  const listed = (msg.files || []).filter((f) => f.kind !== 'image' || !(imgs && imgs.length));
  if (listed.length) {
    const strip = document.createElement('div');
    strip.className = 'bubble-files';
    listed.forEach((file) => {
      const chip = document.createElement('span');
      chip.className = 'bubble-file';
      chip.innerHTML = ICON.file;
      const label = document.createElement('span');
      label.textContent = file.name;
      chip.appendChild(label);
      strip.appendChild(chip);
    });
    bubble.appendChild(strip);
  }
  wrap.appendChild(bubble);

  const actions = document.createElement('div');
  actions.className = 'user-actions';
  actions.innerHTML =
    '<button type="button" class="msg-act icon-only" data-uact="copy" aria-label="Copy message" title="Copy">' + ICON.copy + '</button>' +
    '<button type="button" class="msg-act icon-only" data-uact="edit" aria-label="Edit message" title="Edit">' + ICON.edit + '</button>';
  wrap.appendChild(actions);

  actions.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-uact]');
    if (!b) return;
    if (b.dataset.uact === 'copy') {
      const ok = await copyText(msg.content);
      b.innerHTML = ICON.check;
      setTimeout(() => { b.innerHTML = ICON.copy; }, 1400);
      if (!ok) Shell.flash('Copy failed');
    }
    if (b.dataset.uact === 'edit') startEdit(wrap, msg);
  });
  return wrap;
}

function startEdit(wrap, msg) {
  if (streaming) { Shell.flash('Wait for the response to finish, or stop it first'); return; }
  const bubble = wrap.querySelector('.bubble');
  wrap.classList.add('is-editing');
  const original = bubble.innerHTML;
  bubble.innerHTML =
    '<textarea class="edit-area" rows="1" aria-label="Edit your message"></textarea>' +
    '<div class="edit-bar"><button type="button" class="btn btn-ghost btn-sm" data-e="cancel">Cancel</button>' +
    '<button type="button" class="btn btn-solid btn-sm" data-e="save">Save</button></div>';
  const area = bubble.querySelector('textarea');
  area.value = msg.content;
  const fit = () => { area.style.height = 'auto'; area.style.height = Math.min(area.scrollHeight, 320) + 'px'; };
  area.addEventListener('input', fit);
  fit();
  area.focus();
  area.setSelectionRange(area.value.length, area.value.length);
  const cancel = () => { wrap.classList.remove('is-editing'); bubble.innerHTML = original; };
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel();
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) bubble.querySelector('[data-e="save"]').click();
  });
  bubble.querySelector('[data-e="cancel"]').addEventListener('click', cancel);
  bubble.querySelector('[data-e="save"]').addEventListener('click', () => {
    const text = area.value.trim();
    if (!text) return;
    const i = chat.messages.findIndex((m) => m.id === msg.id);
    if (i < 0) return;
    const keepImgs = images.get(msg.id) || [];
    const fileMeta = msg.files || [];
    const extra = msg.apiExtra || '';
    chat.messages = chat.messages.slice(0, i);
    renderThread();
    send(text, [], { files: fileMeta, extra, imgs: keepImgs });
  });
}

/* ---- assistant message ---- */

const markHtml = () => Shell.starburst('mark');

function artifactCard(seg, refs, msgId) {
  const info = seg.info;
  const ico = info.preview ? (seg.mime === 'text/markdown' ? ICON.doc : ICON.page) : ICON.code;
  const art = chat.artifacts[seg.id];
  const vIndex = refs && refs[seg.id] !== undefined ? refs[seg.id] : (art ? art.versions.length - 1 : 0);
  const version = art && art.versions.length > 1 && seg.complete ? ' · Version ' + (vIndex + 1) : '';
  const status = seg.complete ? info.label + version : (seg.pending ? 'Starting…' : 'Writing…');
  return '<button type="button" class="artifact-card' + (seg.complete ? '' : ' is-writing') + '" data-art="' + esc(seg.id) + '" data-ver="' + vIndex + '" data-mid="' + msgId + '">' +
    '<span class="artifact-ico">' + ico + '</span>' +
    '<span class="artifact-meta"><strong>' + esc(seg.title) + '</strong><em>' + esc(status) + '</em></span>' +
    '<span class="artifact-go">' + (seg.complete ? 'Open' : '<i class="dots"><b></b><b></b><b></b></i>') + '</span>' +
  '</button>';
}

function renderAssistant(msg, streamingNow) {
  const segs = Artifacts.parse(msg.content, streamingNow);
  let html = '';
  segs.forEach((seg, i) => {
    if (seg.type === 'text') {
      if (seg.text.trim()) html += Markdown.render(seg.text);
    } else if (seg.type === 'think') {
      const key = msg.id + ':' + i;
      const open = thinkOpen.has(key) || (streamingNow && !seg.complete);
      html += '<div class="think' + (open ? ' is-open' : '') + (seg.complete ? '' : ' is-live') + '" data-think="' + key + '">' +
        '<button type="button" class="think-head" aria-expanded="' + open + '">' +
          '<span class="think-label">' + (seg.complete ? 'Thought process' : 'Thinking') + '</span>' + ICON.chev +
        '</button>' +
        '<div class="think-body">' + Markdown.render(seg.text || '…') + '</div></div>';
    } else if (seg.type === 'artifact') {
      html += artifactCard(seg, msg.refs, msg.id);
    }
  });
  return { html, segs };
}

function actionsHtml(msg) {
  return '<div class="msg-actions">' +
    '<button type="button" class="msg-act" data-act="copy" aria-label="Copy response">' + ICON.copy + '<span>Copy</span></button>' +
    '<button type="button" class="msg-act icon-only' + (msg.fb === 'up' ? ' is-on' : '') + '" data-act="up" aria-label="Good response" aria-pressed="' + (msg.fb === 'up') + '">' + ICON.up + '</button>' +
    '<button type="button" class="msg-act icon-only' + (msg.fb === 'down' ? ' is-on' : '') + '" data-act="down" aria-label="Bad response" aria-pressed="' + (msg.fb === 'down') + '">' + ICON.down + '</button>' +
    '<button type="button" class="msg-act" data-act="retry" aria-label="Retry">' + ICON.retry + '<span>Retry</span></button>' +
  '</div>';
}

function claudeNode(msg) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-claude';
  wrap.dataset.mid = msg.id;
  wrap.innerHTML = markHtml() + '<div class="msg-body"><div class="prose"></div>' + actionsHtml(msg) + '</div>';
  wrap.querySelector('.prose').innerHTML = renderAssistant(msg, false).html;
  wireProse(wrap);
  wireActions(wrap, msg);
  return wrap;
}

function wireProse(wrap) {
  const prose = wrap.querySelector('.prose');
  Markdown.wireCopy(prose);
  prose.querySelectorAll('.think-head').forEach((b) => {
    if (b.dataset.wired) return;
    b.dataset.wired = '1';
    b.addEventListener('click', () => {
      const box = b.closest('.think');
      const open = box.classList.toggle('is-open');
      b.setAttribute('aria-expanded', String(open));
      if (open) thinkOpen.add(box.dataset.think); else thinkOpen.delete(box.dataset.think);
    });
  });
  prose.querySelectorAll('.artifact-card').forEach((card) => {
    if (card.dataset.wired) return;
    card.dataset.wired = '1';
    card.addEventListener('click', () => {
      if (!chat.artifacts[card.dataset.art]) return;
      Artifacts.Panel.open(chat, card.dataset.art, Number(card.dataset.ver));
    });
  });
}

function readableText(content) {
  return Artifacts.parse(content, false).filter((s) => s.type === 'text').map((s) => s.text).join('').trim();
}

function wireActions(wrap, msg) {
  wrap.querySelectorAll('[data-act]').forEach((button) => {
    button.addEventListener('click', async () => {
      const act = button.dataset.act;
      if (act === 'copy') {
        const ok = await copyText(readableText(msg.content) || msg.content);
        button.classList.add('is-done');
        button.querySelector('span').textContent = ok ? 'Copied' : 'Failed';
        setTimeout(() => { button.classList.remove('is-done'); button.querySelector('span').textContent = 'Copy'; }, 1600);
      }
      if (act === 'up' || act === 'down') {
        msg.fb = msg.fb === act ? null : act;
        wrap.querySelectorAll('[data-act="up"],[data-act="down"]').forEach((b) => {
          const on = msg.fb === b.dataset.act;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', String(on));
        });
        Store.saveChat(chat);
        if (msg.fb) Shell.flash('Thanks for the feedback');
      }
      if (act === 'retry') retry(msg.id);
    });
  });
}

function markLast() {
  if (!threadInner) return;
  threadInner.querySelectorAll('.msg-claude.is-last').forEach((n) => n.classList.remove('is-last'));
  const all = threadInner.querySelectorAll('.msg-claude[data-mid]');
  if (all.length) all[all.length - 1].classList.add('is-last');
}

function renderThread() {
  if (!threadInner) { if (!chat.messages.length) return; ensureThread(); }
  threadInner.innerHTML = '';
  chat.messages.forEach((m) => threadInner.appendChild(m.role === 'user' ? userNode(m) : claudeNode(m)));
  markLast();
  stickToBottom = true;
  scrollToEnd(true);
}

/* the logo spins while Claude is working and a status line cycles */
const STATUS = ['Thinking…', 'Pondering…', 'Working on it…', 'Putting it together…'];

function pendingNode() {
  const wrap = document.createElement('div');
  wrap.className = 'msg-claude is-pending';
  wrap.innerHTML = markHtml() + '<div class="pending"><span class="pending-label shimmer">' + STATUS[0] + '</span></div>';
  wrap.querySelector('.mark').classList.add('is-working');
  let i = 0;
  wrap._timer = setInterval(() => {
    i = (i + 1) % STATUS.length;
    const label = wrap.querySelector('.pending-label');
    if (label) label.textContent = STATUS[i];
  }, 2200);
  return wrap;
}

function errorNode(title, detail) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-claude is-error';
  wrap.innerHTML = markHtml() +
    '<div class="msg-body"><div class="msg-error"><strong>' + esc(title) + '</strong><p>' + esc(detail || '') + '</p>' +
    '<div class="msg-error-actions"><button type="button" class="btn btn-soft btn-sm" data-r="retry">Try again</button>' +
    '<a class="btn btn-ghost btn-sm" href="' + Base('/settings/') + '">Open Settings</a></div></div></div>';
  wrap.querySelector('[data-r="retry"]').addEventListener('click', () => {
    wrap.remove();
    if (!streaming) generate();
  });
  return wrap;
}

/* ---------------- title / header ---------------- */

let titleBtn = null;

function updateTitle() {
  const bar = document.querySelector('.appbar');
  if (!bar) return;
  if (!titleBtn) {
    titleBtn = document.createElement('button');
    titleBtn.type = 'button';
    titleBtn.className = 'chat-title';
    titleBtn.setAttribute('aria-haspopup', 'menu');
    const pill = bar.querySelector('.plan-pill');
    bar.insertBefore(titleBtn, pill ? pill.nextSibling : bar.firstChild);
    titleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      let menu = document.getElementById('titleMenu');
      if (!menu) {
        menu = document.createElement('div');
        menu.id = 'titleMenu';
        menu.className = 'menu';
        menu.hidden = true;
        document.body.appendChild(menu);
        document.addEventListener('click', (ev) => { if (!menu.hidden && !menu.contains(ev.target)) menu.hidden = true; });
        menu.addEventListener('click', (ev) => {
          const a = ev.target.closest('[data-t]');
          if (!a) return;
          menu.hidden = true;
          if (a.dataset.t === 'rename') Shell.renameChat(chat.id);
          if (a.dataset.t === 'star') { chat.starred = !chat.starred; Store.saveChat(chat); }
          if (a.dataset.t === 'export') Shell.exportChat(chat.id);
          if (a.dataset.t === 'files') Artifacts.downloadAll(chat);
          if (a.dataset.t === 'delete') Shell.deleteChat(chat.id);
        });
      }
      if (!menu.hidden) { menu.hidden = true; return; }
      const hasFiles = Object.keys(chat.artifacts || {}).length > 0;
      menu.innerHTML =
        '<button class="menu-item" data-t="star">' + (chat.starred ? 'Unstar' : 'Star') + '</button>' +
        '<button class="menu-item" data-t="rename">Rename</button>' +
        '<button class="menu-item" data-t="export">Export as Markdown</button>' +
        (hasFiles ? '<button class="menu-item" data-t="files">Download files (.zip)</button>' : '') +
        '<button class="menu-item is-danger" data-t="delete">Delete</button>';
      menu.hidden = false;
      const r = titleBtn.getBoundingClientRect();
      menu.style.position = 'fixed';
      menu.style.zIndex = 90;
      menu.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - 236))) + 'px';
      menu.style.top = Math.round(r.bottom + 6) + 'px';
    });
  }
  titleBtn.innerHTML = '<span>' + esc(chat.title) + '</span>' + ICON.chev;
  document.title = chat.title + ' - Claude';
}

document.addEventListener('chat:renamed', (e) => {
  if (e.detail && e.detail.id === chat.id) { chat.title = e.detail.title; chat.titled = true; updateTitle(); }
});

function makeTitle(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return 'New chat';
  const cut = t.length > 48 ? t.slice(0, 48).replace(/\s+\S*$/, '') + '…' : t;
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}

/* ---------------- provider and model menu ---------------- */

const provider = () => Shell.getProvider();

function refreshModel() {
  const p = provider();
  if (!p) {
    modelName.textContent = 'No model';
    modelEffort.textContent = '';
    modelDot.classList.remove('is-on');
    return;
  }
  modelName.textContent = p.name || 'Custom API';
  modelEffort.textContent = ((p.model || '').split('/').pop() || '').replace(/\.gguf$/i, '');
  modelDot.classList.add('is-on');
}

const STYLES = [
  ['normal', 'Normal', 'Default responses'],
  ['concise', 'Concise', 'Shorter and more direct'],
  ['explanatory', 'Explanatory', 'Educational, step by step'],
  ['formal', 'Formal', 'Clear and polished']
];

function buildModelMenu() {
  const p = provider();
  let html = '';
  const all = Shell.allProviders();
  if (all.length) {
    html += '<div class="model-group">Your models</div>' + all.map((pr) =>
      '<button type="button" class="model-item' + (p && pr.id === p.id ? ' is-selected' : '') + '" data-provider="' + pr.id + '"><span><strong>' + esc(pr.name || 'Custom API') + '</strong><em>' + esc((pr.model || '').split('/').pop()) + '</em></span>' +
      (p && pr.id === p.id ? ICON.check : '') + '</button>').join('');
  }
  if (p) {
    html += '<div class="model-sep"></div><div class="model-current"><span class="model-item-label">' + esc(p.name || 'Custom API') + '</span>' +
      '<span class="model-item-model">' + esc((p.model || '').split('/').pop() || 'model') + '</span></div>' +
      '<div class="model-models" id="modelList"><button type="button" class="model-item" data-fetch>Load other models…</button></div>';
  } else {
    html += '<p class="model-empty">No model connected yet. Add an OpenAI-compatible API in Settings to start chatting.</p>';
  }
  html += '<div class="model-sep"></div>' +
    '<button type="button" class="model-toggle" role="switch" aria-checked="' + prefs.extended + '" data-toggle="extended">' +
      '<span><strong>Extended thinking</strong><em>Reason step by step before answering</em></span><i class="switch"></i></button>' +
    '<div class="model-sep"></div><div class="model-group">Response style</div>' +
    STYLES.map((s) => '<button type="button" class="model-item style-item' + (prefs.style === s[0] ? ' is-selected' : '') + '" data-style="' + s[0] + '"><span><strong>' + s[1] + '</strong><em>' + s[2] + '</em></span>' +
      (prefs.style === s[0] ? ICON.check : '') + '</button>').join('') +
    '<div class="model-sep"></div><a class="model-item model-link" href="' + Base('/settings/') + '">' + (p ? 'Add your own API in Settings' : 'Connect a model in Settings') + '</a>';
  modelMenu.innerHTML = html;
}

modelMenu.addEventListener('click', async (e) => {
  const tog = e.target.closest('[data-toggle]');
  if (tog) { prefs.extended = !prefs.extended; savePrefs(); tog.setAttribute('aria-checked', String(prefs.extended)); return; }
  const st = e.target.closest('[data-style]');
  if (st) { prefs.style = st.dataset.style; savePrefs(); buildModelMenu(); return; }
  const f = e.target.closest('[data-fetch]');
  if (f) {
    const p = provider();
    f.textContent = 'Loading…';
    try {
      const res = await fetch(Base('/api/models'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ baseUrl: p.baseUrl, apiKey: p.apiKey, envId: p.envId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load models');
      document.getElementById('modelList').innerHTML = (data.models || []).slice(0, 40).map((m) =>
        '<button type="button" class="model-item' + (m === p.model ? ' is-selected' : '') + '" data-model="' + esc(m) + '"><span>' + esc(m.split('/').pop()) + '</span>' + (m === p.model ? ICON.check : '') + '</button>').join('') ||
        '<p class="model-empty">The provider returned no models.</p>';
    } catch (err) { f.textContent = 'Could not load models'; }
    return;
  }
  const pv = e.target.closest('[data-provider]');
  if (pv) {
    Shell.setActiveProvider(pv.dataset.provider);
    refreshModel();
    closeMenu();
    Shell.flash('Model: ' + (provider().name || 'Custom API'));
    return;
  }
  const m = e.target.closest('[data-model]');
  if (m) {
    const p = provider();
    p.model = m.dataset.model;
    if (p.builtin) Shell.setBuiltinModel(p.id, p.model); else Shell.saveProvider(p, true);
    refreshModel();
    closeMenu();
    Shell.flash('Model: ' + p.model.split('/').pop());
  }
});

/* ---------------- prompt construction ---------------- */

const ARTIFACT_RULES =
  'ARTIFACTS: When the user asks for a standalone file or app they will keep or run (a web page, game, tool, component, SVG, ' +
  'diagram, document, or a script of more than about 15 lines), put the full contents in an artifact instead of a code block:\n' +
  '<antArtifact identifier="kebab-case-id" type="TYPE" title="Short title">\nFULL CONTENT\n</antArtifact>\n' +
  'TYPE is one of: text/html (one self-contained file with inline CSS and JS), image/svg+xml, text/markdown (documents, reports, plans), ' +
  'application/vnd.ant.react (one default-exported React component using Tailwind classes; only import from "react"), ' +
  'application/vnd.ant.mermaid, application/vnd.ant.code (add language="python" etc.). ' +
  'Never wrap artifact content in markdown fences. To change an existing artifact reuse its identifier and send the complete new content. ' +
  'Keep the text outside the tag short. Use normal fenced code blocks for short snippets and explanations.';

const STYLE_TEXT = {
  normal: '',
  concise: ' Be concise: answer directly, skip preamble.',
  explanatory: ' Explain your reasoning clearly and teach as you go, with examples.',
  formal: ' Use a formal, polished, professional tone.'
};

function systemPrompt() {
  return 'You are Claude, a helpful, honest AI assistant. Answer clearly and thoroughly. ' +
    'Use Markdown: short paragraphs, headings when useful, lists, tables for comparisons, and fenced code blocks with a language tag.' +
    (STYLE_TEXT[prefs.style] || '') +
    (prefs.extended ? ' Before answering, think through the problem inside <think>...</think> tags, then give the final answer after the closing tag.' : '') +
    '\n\n' + ARTIFACT_RULES + '\n\nThe current date is ' + new Date().toDateString() + '.';
}

function fileContext(files) {
  return files.filter((f) => f.kind === 'text').map((f) =>
    '<file name="' + f.name + '">\n' + f.text.slice(0, 30000) + '\n</file>').join('\n');
}

function apiMessages() {
  const msgs = chat.messages.slice(-40).map((m) => {
    if (m.role === 'assistant') {
      return { role: 'assistant', content: m.content.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '').trim() || '(no text)' };
    }
    const imgs = images.get(m.id);
    const text = (m.content + (m.apiExtra ? '\n\n' + m.apiExtra : '')).trim();
    if (!imgs || !imgs.length) return { role: 'user', content: text || '(attachment)' };
    return { role: 'user', content: [{ type: 'text', text: text || 'Describe this image.' }].concat(imgs.map((u) => ({ type: 'image_url', image_url: { url: u } }))) };
  });
  return [{ role: 'system', content: systemPrompt() }].concat(msgs);
}

/* ---------------- transports ---------------- */

const composeThink = (think, answer) => (think ? '<think>' + think + (answer ? '</think>' + answer : '') : answer);

async function viaProxy(p, messages, onDelta, signal) {
  const res = await fetch(Base('/api/chat'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseUrl: p.baseUrl, apiKey: p.apiKey, envId: p.envId, model: p.model, format: p.format || 'chat', messages }),
    signal
  });
  if (res.status === 404 || res.status === 405) return null;
  const type = res.headers.get('Content-Type') || '';
  if (!res.ok && !type.includes('event-stream')) {
    let message = 'Request failed with status ' + res.status;
    try { const body = await res.json(); if (body && body.error) message = body.error; } catch (e) {}
    throw new Error(message);
  }
  if (type.includes('text/html')) return null;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  let think = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 2);
      if (!chunk.startsWith('data:')) continue;
      let node;
      try { node = JSON.parse(chunk.slice(5).trim()); } catch (e) { continue; }
      if (node.error) throw new Error(node.error);
      if (node.think) { think += node.think; onDelta(composeThink(think, answer)); }
      if (node.delta) { answer += node.delta; onDelta(composeThink(think, answer)); }
    }
  }
  return composeThink(think, answer);
}

async function viaDirect(p, messages, onDelta, signal) {
  const base = p.baseUrl.replace(/\/+$/, '');
  const url = base + (base.endsWith('/v1') ? '' : '/v1') + '/chat/completions';
  const res = await fetch(url, {
    method: 'POST',
    headers: Object.assign({ 'Content-Type': 'application/json' }, p.apiKey ? { Authorization: 'Bearer ' + p.apiKey } : {}),
    body: JSON.stringify({ model: p.model, messages, stream: true }),
    signal
  });
  if (!res.ok) {
    let detail = '';
    try { detail = await res.text(); } catch (e) {}
    throw new Error('Provider returned ' + res.status + (detail ? ': ' + detail.slice(0, 300) : ''));
  }
  if (!(res.headers.get('Content-Type') || '').includes('event-stream')) {
    const node = await res.json();
    const text = (node.choices && node.choices[0] && (node.choices[0].message || {}).content) || node.output_text || '';
    onDelta(text);
    return text;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';
  let think = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return composeThink(think, answer);
      let node;
      try { node = JSON.parse(data); } catch (e) { continue; }
      const d = (node.choices && node.choices[0] && node.choices[0].delta) || {};
      if (d.reasoning_content || d.reasoning) { think += d.reasoning_content || d.reasoning; onDelta(composeThink(think, answer)); }
      if (d.content) { answer += d.content; onDelta(composeThink(think, answer)); }
    }
  }
  return composeThink(think, answer);
}

/* ---------------- artifacts bookkeeping ---------------- */

function registerArtifacts(msg) {
  msg.refs = msg.refs || {};
  Artifacts.parse(msg.content, false).filter((s) => s.type === 'artifact' && s.complete).forEach((s) => {
    let art = chat.artifacts[s.id];
    if (!art) art = chat.artifacts[s.id] = { title: s.title, type: s.mime, language: s.language || '', versions: [] };
    art.title = s.title;
    const last = art.versions[art.versions.length - 1];
    if (!last || last.content !== s.content) art.versions.push({ content: s.content, at: Date.now(), mid: msg.id });
    msg.refs[s.id] = art.versions.length - 1 - [...art.versions].reverse().findIndex((v) => v.content === s.content);
  });
}

/* ---------------- send / generate ---------------- */

async function send(text, files, kept) {
  const userMsg = { id: Store.uid('m'), role: 'user', content: text };
  if (kept) {
    userMsg.files = kept.files;
    userMsg.apiExtra = kept.extra;
    if (kept.imgs.length) images.set(userMsg.id, kept.imgs);
  } else {
    userMsg.files = files.map((f) => ({ name: f.name, kind: f.kind, size: f.size }));
    userMsg.apiExtra = fileContext(files);
    const imgs = files.filter((f) => f.kind === 'image').map((f) => f.dataUrl);
    if (imgs.length) images.set(userMsg.id, imgs);
  }
  chat.messages.push(userMsg);
  if (chat.messages.length === 1 || !chat.titled) chat.title = makeTitle(text || (files[0] && files[0].name) || 'New chat');
  ensureThread().appendChild(userNode(userMsg));
  Store.saveChat(chat);
  history.replaceState(null, '', Base('/new/?c=') + chat.id);
  updateTitle();
  stickToBottom = true;
  scrollToEnd(true);
  await generate();
}

async function generate() {
  const p = provider();
  const inner = ensureThread();
  const pending = pendingNode();
  inner.appendChild(pending);
  scrollToEnd(true);

  controller = new AbortController();
  streaming = true;
  app.classList.add('is-streaming');
  syncSend();

  const msg = { id: Store.uid('m'), role: 'assistant', content: '', refs: {} };
  let node = null;
  let prose = null;
  let full = '';
  let shown = 0;
  let raf = 0;
  let finished = false;
  let liveKey = null;

  const ensureNode = () => {
    if (node) return;
    clearInterval(pending._timer);
    pending.remove();
    node = claudeNode(Object.assign({}, msg, { content: '' }));
    node.querySelector('.mark').classList.add('is-working');
    node.classList.add('is-streaming');
    inner.appendChild(node);
    prose = node.querySelector('.prose');
  };

  const draw = () => {
    raf = 0;
    if (!node || finished) return;
    const backlog = full.length - shown;
    if (backlog > 0) shown = Math.min(full.length, shown + Math.max(2, Math.ceil(backlog / 14)));
    const out = renderAssistant(Object.assign({}, msg, { content: full.slice(0, shown) }), true);
    prose.innerHTML = out.html;
    // blinking caret at the end of the visible text
    let tail = prose;
    while (tail.lastElementChild && !/artifact-card|code-card|think/.test(tail.lastElementChild.className || '') && !tail.lastElementChild.matches('table,hr')) tail = tail.lastElementChild;
    if (tail !== prose || !prose.lastElementChild || !/artifact-card|code-card|think/.test(prose.lastElementChild.className || '')) {
      const c = document.createElement('span');
      c.className = 'stream-caret';
      tail.appendChild(c);
    }
    wireProse(node);

    const live = out.segs.filter((s) => s.type === 'artifact').pop();
    if (live && !live.pending) {
      if (!live.complete) {
        if (liveKey !== live.id) { liveKey = live.id; Artifacts.Panel.startLive(chat, live.id, live); }
        else Artifacts.Panel.live(live.id, live);
      }
    }
    scrollToEnd();
    if (shown < full.length || !finished) raf = requestAnimationFrame(draw);
  };

  const onDelta = (text) => {
    ensureNode();
    full = text;
    if (!raf) raf = requestAnimationFrame(draw);
  };

  const finalize = () => {
    finished = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearInterval(pending._timer);
    if (pending.parentNode) pending.remove();
    if (!full.trim()) { if (node) node.remove(); node = null; return false; }
    ensureNode();
    msg.content = full;
    registerArtifacts(msg);
    chat.messages.push(msg);
    prose.innerHTML = renderAssistant(msg, false).html;
    wireProse(node);
    node.querySelector('.mark').classList.remove('is-working');
    node.classList.remove('is-streaming');
    wireActions(node, msg);
    markLast();
    const arts = Artifacts.parse(msg.content, false).filter((s) => s.type === 'artifact' && s.complete);
    if (liveKey && chat.artifacts[liveKey]) {
      Artifacts.Panel.finishLive(chat, liveKey, msg.refs[liveKey] !== undefined ? msg.refs[liveKey] : chat.artifacts[liveKey].versions.length - 1);
    } else if (arts.length) {
      Artifacts.Panel.open(chat, arts[arts.length - 1].id, msg.refs[arts[arts.length - 1].id]);
    }
    Store.saveChat(chat);
    return true;
  };

  try {
    if (!p) throw new Error('No model is configured. Set API_BASE_URL, API_KEY and API_MODEL in .env (or add your own API in Settings), then try again.');
    const messages = apiMessages();
    let answer = await viaProxy(p, messages, onDelta, controller.signal);
    if (answer === null) answer = await viaDirect(p, messages, onDelta, controller.signal);
    full = answer || full;
    if (!full.trim()) full = '_The model returned an empty response._';
    finalize();
  } catch (error) {
    if (error.name === 'AbortError') {
      if (full.trim()) full += '\n\n_Stopped._';
      finalize();
    } else {
      const had = full.trim();
      if (had) finalize();
      else {
        finished = true;
        if (raf) cancelAnimationFrame(raf);
        clearInterval(pending._timer);
        if (pending.parentNode) pending.remove();
        if (node) node.remove();
        inner.appendChild(errorNode(provider() ? 'The request failed' : 'No model connected', error.message || String(error)));
        Artifacts.Panel.els.root.classList.remove('is-writing');
      }
    }
  } finally {
    streaming = false;
    controller = null;
    app.classList.remove('is-streaming');
    syncSend();
    scrollToEnd();
  }
}

function retry(messageId) {
  if (streaming) return;
  const i = chat.messages.findIndex((m) => m.id === messageId);
  if (i < 0) return;
  chat.messages = chat.messages.slice(0, i);
  renderThread();
  Store.saveChat(chat);
  generate();
}

composer.addEventListener('submit', (event) => {
  event.preventDefault();
  if (streaming) { if (controller) controller.abort(); return; }
  if (!ready()) return;
  const text = plain(editor.innerText);
  const files = attachments.slice();
  editor.textContent = '';
  clearAttachments();
  syncSend();
  send(text, files);
});

sendBtn.addEventListener('click', (event) => {
  if (streaming) { event.preventDefault(); if (controller) controller.abort(); }
});

/* ---------------- attachments ---------------- */

const MAX_FILES = 10;

function renderAttachments() {
  attachmentsEl.hidden = attachments.length === 0;
  attachmentsEl.innerHTML = '';
  attachments.forEach((file, index) => {
    const chip = document.createElement('div');
    chip.className = 'attach-chip';
    if (file.kind === 'image') {
      const img = document.createElement('img');
      img.src = file.dataUrl; img.alt = '';
      chip.appendChild(img);
    } else {
      const ico = document.createElement('span');
      ico.className = 'attach-chip-ico';
      ico.innerHTML = ICON.file;
      chip.appendChild(ico);
    }
    const meta = document.createElement('span');
    meta.className = 'attach-chip-meta';
    meta.innerHTML = '<strong></strong><em></em>';
    meta.querySelector('strong').textContent = file.name;
    meta.querySelector('em').textContent = file.kind === 'image' ? 'Image' : (file.pasted ? 'Pasted · ' : '') + Math.max(1, Math.round(file.size / 1024)) + ' KB';
    chip.appendChild(meta);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'attach-chip-x';
    remove.setAttribute('aria-label', 'Remove ' + file.name);
    remove.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 6l8 8M14 6l-8 8"/></svg>';
    remove.addEventListener('click', () => { attachments.splice(index, 1); renderAttachments(); syncSend(); });
    chip.appendChild(remove);
    attachmentsEl.appendChild(chip);
  });
}

function clearAttachments() { attachments = []; renderAttachments(); }

const TEXT_EXT = /\.(txt|md|markdown|json|csv|tsv|js|jsx|ts|tsx|py|rb|go|rs|java|c|cpp|h|cs|php|sh|yml|yaml|toml|sql|html|css|scss|xml|svg|log|ini|env|vue|swift|kt)$/i;

function addFiles(list) {
  const incoming = [...list];
  const room = MAX_FILES - attachments.length;
  if (room <= 0) { Shell.flash('You can attach up to ' + MAX_FILES + ' files per message'); return; }
  incoming.slice(0, room).forEach((file) => {
    const reader = new FileReader();
    if (file.type.startsWith('image/')) {
      if (file.size > 8 * 1024 * 1024) { Shell.flash(file.name + ' is larger than 8 MB'); return; }
      reader.onload = () => {
        attachments.push({ name: file.name || 'image.png', size: file.size, type: file.type, kind: 'image', dataUrl: reader.result });
        renderAttachments(); syncSend();
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('text/') || TEXT_EXT.test(file.name) || file.type === 'application/json') {
      if (file.size > 2 * 1024 * 1024) { Shell.flash(file.name + ' is larger than 2 MB'); return; }
      reader.onload = () => {
        attachments.push({ name: file.name, size: file.size, type: file.type, kind: 'text', text: String(reader.result) });
        renderAttachments(); syncSend();
      };
      reader.readAsText(file);
    } else {
      Shell.flash(file.name + ': unsupported file type. Use images, text or code.');
    }
  });
  if (incoming.length > room) Shell.flash('Only the first ' + room + ' files were added');
}

const closeAttachMenu = () => { attachMenu.hidden = true; attachBtn.setAttribute('aria-expanded', 'false'); };
const openAttachMenu = () => { attachMenu.hidden = false; attachBtn.setAttribute('aria-expanded', 'true'); };

attachBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  closeMenu();
  attachMenu.hidden ? openAttachMenu() : closeAttachMenu();
});

attachMenu.addEventListener('click', async (event) => {
  const item = event.target.closest('[data-attach]');
  if (!item) return;
  closeAttachMenu();
  const kind = item.dataset.attach;
  if (kind === 'files') fileInput.click();
  if (kind === 'photo') photoInput.click();
  if (kind === 'project') window.location.href = Base('/projects/');
  if (kind === 'screenshot') {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { Shell.flash('Screen capture is not supported in this browser'); return; }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      await new Promise((r) => setTimeout(r, 250));
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      stream.getTracks().forEach((t) => t.stop());
      canvas.toBlob((blob) => { if (blob) addFiles([new File([blob], 'screenshot-' + Date.now() + '.png', { type: 'image/png' })]); }, 'image/png');
    } catch (e) { Shell.flash('Screenshot cancelled'); }
  }
});

fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });
photoInput.addEventListener('change', () => { addFiles(photoInput.files); photoInput.value = ''; });

document.addEventListener('click', (event) => {
  if (!attachMenu.hidden && !attachMenu.contains(event.target) && !attachBtn.contains(event.target)) closeAttachMenu();
});

let dragDepth = 0;
const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth += 1; dropOverlay.classList.add('is-on'); });
window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) dropOverlay.classList.remove('is-on'); });
window.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  dropOverlay.classList.remove('is-on');
  addFiles(e.dataTransfer.files);
});

/* ---------------- microphone ---------------- */

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;
let baseText = '';

function setListening(on) {
  listening = on;
  micBtn.classList.toggle('is-listening', on);
  micBtn.setAttribute('aria-pressed', String(on));
  micBtn.setAttribute('aria-label', on ? 'Stop voice input' : 'Use microphone');
}

micBtn.addEventListener('click', () => {
  if (!SpeechRecognition) { Shell.flash('This browser has no speech recognition. Try Chrome, Edge or Safari.'); return; }
  if (listening) { try { recognition.stop(); } catch (e) {} setListening(false); return; }
  recognition = new SpeechRecognition();
  recognition.lang = navigator.language || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  baseText = plain(editor.innerText);
  setListening(true);
  recognition.addEventListener('result', (event) => {
    let text = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) text += event.results[i][0].transcript;
    editor.textContent = (baseText + ' ' + text).trim();
    placeCaretAtEnd();
    syncSend();
  });
  recognition.addEventListener('error', (event) => {
    setListening(false);
    const m = {
      'not-allowed': 'Microphone access was blocked. Allow it in the browser toolbar and try again.',
      'service-not-allowed': 'Speech recognition is blocked in this browser.',
      'no-speech': 'No speech detected. Tap the mic and try again.',
      network: 'Speech recognition needs a network connection.'
    };
    Shell.flash(m[event.error] || 'Voice input stopped: ' + event.error);
  });
  recognition.addEventListener('end', () => setListening(false));
  try { recognition.start(); Shell.flash('Listening… tap the mic again to stop'); } catch (e) { setListening(false); Shell.flash('Could not start the microphone'); }
});

/* ---------------- chips, surface toggle, menus ---------------- */

document.querySelectorAll('.chip').forEach((chip) => {
  chip.addEventListener('click', () => setEditorText(chip.dataset.prompt || ''));
});

document.querySelectorAll('.seg').forEach((seg) => {
  seg.addEventListener('click', () => {
    if (seg.dataset.surface === 'Cowork') {
      Shell.modal({
        title: 'Cowork',
        body: '<p class="modal-sub">Cowork runs tasks on your computer, so it needs the desktop app. This recreation only includes Chat.</p>',
        confirm: 'Got it', cancel: null
      });
      return;
    }
    document.querySelectorAll('.seg').forEach((s) => {
      const active = s === seg;
      s.classList.toggle('is-active', active);
      s.setAttribute('aria-checked', String(active));
    });
  });
});

function closeMenu() { modelMenu.hidden = true; modelBtn.setAttribute('aria-expanded', 'false'); }

modelBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  closeAttachMenu();
  if (!modelMenu.hidden) { closeMenu(); return; }
  buildModelMenu();
  modelMenu.hidden = false;
  modelMenu.style.maxHeight = Math.max(180, composer.getBoundingClientRect().top - 16) + 'px';
  modelBtn.setAttribute('aria-expanded', 'true');
});

document.addEventListener('click', (event) => {
  if (!modelMenu.hidden && !modelMenu.contains(event.target) && !modelBtn.contains(event.target)) closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { closeMenu(); closeAttachMenu(); }
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !/input|textarea/i.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) {
    event.preventDefault();
    editor.focus();
  }
});

/* ---------------- artifact panel ---------------- */

Artifacts.Panel.init({
  root: $('panel'), title: $('panelTitle'), kind: $('panelKind'), close: $('panelClose'),
  tabs: [...document.querySelectorAll('.panel-tab')], copy: $('panelCopy'), download: $('panelDownload'),
  full: $('panelFull'), reload: $('panelReload'), version: $('panelVersion'), more: $('panelMore'),
  menu: $('panelMenu'), frame: $('panelFrame'), previewPane: $('panelPreview'), codePane: $('panelCode'),
  codeBody: $('panelCodeBody'), codeNums: $('panelNums'), codeText: $('panelCodeText')
});

/* keep the scroll-to-bottom button just above the composer */
if (window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--dock-h', dock.offsetHeight + 'px')).observe(dock);

/* ---------------- boot ---------------- */

document.addEventListener('providers:changed', refreshModel);
window.addEventListener('storage', refreshModel);
refreshModel();
syncSend();
renderAttachments();

if (chat.messages.length) {
  ensureThread();
  renderThread();
  const wanted = params.get('a');
  if (wanted && chat.artifacts[wanted]) Artifacts.Panel.open(chat, wanted);
}

const prefill = params.get('q');
if (prefill) setEditorText(prefill);
else if (window.matchMedia('(min-width: 1024px)').matches) editor.focus();

}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();

})();
