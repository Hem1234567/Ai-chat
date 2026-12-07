/* Local persistence: chats, artifacts, preferences. Everything stays in this browser. */
(function () {
'use strict';

/* Base path of the site: '/' locally, '/repo-name/' on GitHub Pages project sites */
const APP_BASE = (function () {
  try { return new URL('.', document.currentScript.src).pathname; } catch (e) { return '/'; }
})();
window.APP_BASE = APP_BASE;
window.Base = (p) => APP_BASE + String(p).replace(/^\//, '');

const KEY = 'claudeRecreation.chats.v2';
const PREF = 'claudeRecreation.prefs';
let cache = null;

function load() {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { cache = []; }
  if (!Array.isArray(cache)) cache = [];
  return cache;
}

function persist() {
  const data = load();
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) {
      // quota: drop the oldest chat and retry
      if (data.length <= 1) return false;
      data.sort((a, b) => b.updated - a.updated);
      data.pop();
    }
  }
  return false;
}

const uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const Store = {
  uid,

  chats() { return load().slice().sort((a, b) => b.updated - a.updated); },

  getChat(id) { return load().find((c) => c.id === id) || null; },

  newChat() {
    return { id: uid('chat'), title: 'New chat', kind: 'Chat', created: Date.now(), updated: Date.now(), messages: [], artifacts: {}, starred: false };
  },

  saveChat(chat) {
    const list = load();
    chat.updated = Date.now();
    const i = list.findIndex((c) => c.id === chat.id);
    if (i >= 0) list[i] = chat; else list.push(chat);
    persist();
    document.dispatchEvent(new CustomEvent('store:chats'));
  },

  deleteChat(id) {
    const list = load();
    const i = list.findIndex((c) => c.id === id);
    if (i >= 0) list.splice(i, 1);
    persist();
    document.dispatchEvent(new CustomEvent('store:chats'));
  },

  clearAll() {
    cache = [];
    try { localStorage.removeItem(KEY); } catch (e) {}
    document.dispatchEvent(new CustomEvent('store:chats'));
  },

  /* every artifact across every chat, newest first */
  artifacts() {
    const out = [];
    load().forEach((chat) => {
      Object.keys(chat.artifacts || {}).forEach((key) => {
        const art = chat.artifacts[key];
        const last = art.versions[art.versions.length - 1];
        out.push({ key, chatId: chat.id, chatTitle: chat.title, title: art.title, type: art.type,
                   versions: art.versions.length, content: last.content, updated: last.at });
      });
    });
    return out.sort((a, b) => b.updated - a.updated);
  },

  dateLabel(ts) {
    const d = new Date(ts);
    const now = new Date();
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86400000);
    if (diff <= 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  },

  prefs() {
    try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch (e) { return {}; }
  },
  setPref(key, value) {
    const p = Store.prefs();
    p[key] = value;
    try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) {}
  }
};

/* theme: applied immediately to avoid a flash */
function applyTheme() {
  const pref = Store.prefs().theme || 'dark';
  const dark = pref === 'dark' || (pref === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
Store.applyTheme = applyTheme;
applyTheme();
if (window.matchMedia) {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', applyTheme);
}

window.Store = Store;
})();
