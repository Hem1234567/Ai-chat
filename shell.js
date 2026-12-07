/* Shared application chrome: sidebar, app bar, search, account menu, modal. */

(function () {
'use strict';

const STARBURST_PATH = 'M11.376 24L10.776 23.544L10.44 22.8L10.776 21.312L11.16 19.392L11.472 17.856L11.76 15.96L11.928 15.336L11.904 15.288L11.784 15.312L10.344 17.28L8.16 20.232L6.432 22.056L6.024 22.224L5.304 21.864L5.376 21.192L5.784 20.616L8.16 17.568L9.6 15.672L10.536 14.592L10.512 14.448H10.464L4.128 18.576L3 18.72L2.496 18.264L2.568 17.52L2.808 17.28L4.704 15.96L9.432 13.32L9.504 13.08L9.432 12.96H9.192L8.4 12.912L5.712 12.84L3.384 12.744L1.104 12.624L0.528 12.504L0 11.784L0.048 11.424L0.528 11.112L1.224 11.16L2.736 11.28L5.016 11.424L6.672 11.52L9.12 11.784H9.504L9.552 11.616L9.432 11.52L9.336 11.424L6.96 9.84L4.416 8.16L3.072 7.176L2.352 6.672L1.992 6.216L1.848 5.208L2.496 4.488L3.384 4.56L3.6 4.608L4.488 5.304L6.384 6.768L8.88 8.616L9.24 8.904L9.408 8.808V8.736L9.24 8.472L7.896 6.024L6.456 3.528L5.808 2.496L5.64 1.872C5.576 1.656 5.544 1.416 5.544 1.152L6.288 0.144001L6.696 0L7.704 0.144001L8.112 0.504001L8.736 1.92L9.72 4.152L11.28 7.176L11.736 8.088L11.976 8.904L12.072 9.168H12.24V9.024L12.36 7.296L12.6 5.208L12.84 2.52L12.912 1.752L13.296 0.840001L14.04 0.360001L14.616 0.624001L15.096 1.32L15.024 1.752L14.76 3.6L14.184 6.504L13.824 8.472H14.04L14.28 8.208L15.264 6.912L16.92 4.848L17.64 4.032L18.504 3.12L19.056 2.688H20.088L20.832 3.816L20.496 4.992L19.44 6.336L18.552 7.464L17.28 9.168L16.512 10.536L16.584 10.632H16.752L19.608 10.008L21.168 9.744L22.992 9.432L23.832 9.816L23.928 10.2L23.592 11.016L21.624 11.496L19.32 11.952L15.888 12.768L15.84 12.792L15.888 12.864L17.424 13.008L18.096 13.056H19.728L22.752 13.272L23.544 13.8L24 14.424L23.928 14.928L22.704 15.528L21.072 15.144L17.232 14.232L15.936 13.92H15.744V14.016L16.848 15.096L18.84 16.896L21.36 19.224L21.48 19.8L21.168 20.28L20.832 20.232L18.624 18.552L17.76 17.808L15.84 16.2H15.72V16.368L16.152 17.016L18.504 20.544L18.624 21.624L18.456 21.96L17.832 22.176L17.184 22.056L15.792 20.136L14.376 17.952L13.224 16.008L13.104 16.104L12.408 23.352L12.096 23.712L11.376 24Z';

const STARBURST_SVG = (cls) =>
  '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="#d97757" d="' + STARBURST_PATH + '"/></svg>';

const ICONS = {
  plus: '<path d="M10 4.5v11M4.5 10h11"/>',
  search: '<circle cx="9" cy="9" r="5.5"/><path d="M13.2 13.2 17 17"/>',
  folder: '<path d="M3 6.5A2 2 0 0 1 5 4.5h3l1.6 2H15a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  sparkle: '<path d="M10 3.2 11.7 7l4.1.4-3.1 2.7.9 4-3.6-2.1-3.6 2.1.9-4L4.2 7.4 8.3 7z"/>',
  code: '<path d="m7.5 6.5-3.5 3.5 3.5 3.5M12.5 6.5 16 10l-3.5 3.5"/>',
  plugin: '<path d="M8 4.5h4v2a1.5 1.5 0 0 0 2.2 1.3l1.6-.9 2 3.5-1.4 1.1a1.5 1.5 0 0 0 0 2.4l1.4 1.1-2 3.5-1.6-.9a1.5 1.5 0 0 0-2.2 1.3v2H8v-2a1.5 1.5 0 0 0-2.2-1.3l-1.6.9-2-3.5 1.4-1.1a1.5 1.5 0 0 0 0-2.4L2 9.4l2-3.5 1.6.9A1.5 1.5 0 0 0 8 6.5z"/>',
  chat: '<path d="M4 6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3z"/>',
  mask: '<path d="M3.5 11.5c1.8 2.2 4 3.3 6.5 3.3s4.7-1.1 6.5-3.3"/><circle cx="6.6" cy="9" r="2"/><circle cx="13.4" cy="9" r="2"/><path d="M8.6 8.6h2.8"/>',
  panel: '<rect x="2.5" y="3.5" width="15" height="13" rx="3"/><path d="M7.5 3.5v13"/>',
  close: '<path d="M5 5l10 10M15 5 5 15"/>',
  sort: '<path d="M3 5h10M3 8h7M3 11h4"/>',
  grid: '<rect x="3" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1.2"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1.2"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.2"/>',
  list: '<path d="M4 5.5h12M4 10h12M4 14.5h12"/>',
  settings: '<circle cx="10" cy="10" r="2.6"/><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5.2 5.2l1.4 1.4M13.4 13.4l1.4 1.4M14.8 5.2l-1.4 1.4M6.6 13.4l-1.4 1.4"/>',
  help: '<circle cx="10" cy="10" r="7"/><path d="M8.2 8a1.9 1.9 0 1 1 2.6 1.8c-.6.3-.8.7-.8 1.4"/><path d="M10 13.6v.4"/>',
  logout: '<path d="M12 3.5H6.5A1.5 1.5 0 0 0 5 5v10a1.5 1.5 0 0 0 1.5 1.5H12"/><path d="M9 10h7M13 7l3 3-3 3"/>',
  external: '<path d="M8 4.5h7.5V12M15 5l-7 7"/><path d="M12.5 12.5v2A1.5 1.5 0 0 1 11 16H5.5A1.5 1.5 0 0 1 4 14.5V9a1.5 1.5 0 0 1 1.5-1.5h2"/>',
  copy: '<rect x="7" y="7" width="8.5" height="8.5" rx="1.6"/><path d="M12.5 7V5.6A1.6 1.6 0 0 0 10.9 4H5.6A1.6 1.6 0 0 0 4 5.6v5.3A1.6 1.6 0 0 0 5.6 12.5H7"/>',
  doc: '<path d="M5 3.5h6l4 4v9H5z"/><path d="M11 3.5v4h4M7.5 11h5M7.5 13.5h3"/>',
  slides: '<rect x="3" y="4.5" width="14" height="9" rx="1.5"/><path d="M10 13.5v3M7 16.5h6"/>',
  design: '<path d="M4 16V4h12"/><path d="M7 13l3-4 2.5 3L16 8v8z"/>'
};

function icon(name, cls) {
  return '<svg viewBox="0 0 20 20" class="' + (cls || '') + '" aria-hidden="true">' + ICONS[name] + '</svg>';
}

const NAV = [
  { id: 'new', label: 'New', href: Base('/new/'), icon: 'plus', kbd: 'Ctrl + Shift + O' },
  { id: 'search', label: 'Search', action: 'search', icon: 'search', kbd: 'Ctrl + K' },
  { id: 'projects', label: 'Projects', href: Base('/projects/'), icon: 'folder' },
  { id: 'artifacts', label: 'Artifacts', href: Base('/artifacts/'), icon: 'sparkle' },
  { id: 'code', label: 'Code', href: Base('/code/'), icon: 'code' },
  { id: 'plugins', label: 'Plugins', href: Base('/plugins/'), icon: 'plugin' }
];

function sidebarTemplate(active) {
  const items = NAV.map((item) => {
    const inner =
      icon(item.icon) +
      '<span class="nav-label">' + item.label + '</span>' +
      (item.kbd ? '<span class="kbd">' + item.kbd + '</span>' : '') +
      (item.tag ? '<span class="tag">' + item.tag + '</span>' : '');
    const cls = 'nav-item' + (item.id === active ? ' is-active' : '');
    if (item.action === 'search') {
      return '<button class="' + cls + '" id="navSearch" type="button">' + inner + '</button>';
    }
    return '<a class="' + cls + '" href="' + item.href + '"' +
      (item.id === active ? ' aria-current="page"' : '') + '>' + inner + '</a>';
  }).join('');

  const chats = recentsHtml();

  return '' +
    '<div class="sidebar-top">' +
      '<button class="icon-btn" id="collapseBtn" aria-label="Hide sidebar">' + icon('panel') + '</button>' +
      '<a class="brand" href="' + Base('/') + '" aria-label="Claude">' + STARBURST_SVG('brand-mark') + '<span>Claude</span></a>' +
    '</div>' +
    '<nav class="sidebar-nav" aria-label="Navigation">' + items + '</nav>' +
    '<div class="recents-head">' +
      '<button class="recents-toggle" aria-expanded="true">' +
        '<svg class="caret" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 8l3-3.5"/></svg>Chats and tasks' +
      '</button>' +
      '<button class="icon-btn tiny" id="sortChats" aria-label="Group and sort">' + icon('sort') + '</button>' +
    '</div>' +
    '<div class="recents" id="recentsList">' + chats + '</div>' +
    '<a class="view-all" href="' + Base('/recents/') + '">View all</a>' +
    '<div class="sidebar-foot">' +
      '<button class="account" id="accountBtn" type="button" aria-haspopup="menu" aria-expanded="false">' +
        '<span class="avatar" aria-hidden="true">' + escAttr((Store.prefs().name || 'You').charAt(0).toUpperCase()) + '</span>' +
        '<span class="account-name">' + escAttr(Store.prefs().name || 'You') + '</span>' +
      '</button>' +
      '<a class="icon-btn tiny" href="' + Base('/plugins/') + '" aria-label="Get apps and extensions">' + icon('external') + '</a>' +
    '</div>' +
    '<div class="resize-handle" role="separator" aria-orientation="vertical" aria-label="Resize sidebar" tabindex="0"></div>';
}


/* ---------------- recents (real chat history) ---------------- */

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const currentChatId = () => new URLSearchParams(window.location.search).get('c');

function recentsHtml() {
  const list = Store.chats();
  if (!list.length) return '<p class="recents-empty">Your chats will show up here.</p>';
  const cur = currentChatId();
  const item = (c) =>
    '<div class="recent-item' + (c.id === cur ? ' is-active' : '') + '" data-chat="' + c.id + '">' +
      '<a class="recent" href="' + Base('/new/?c=') + c.id + '" title="' + escAttr(c.title) + '">' +
        (c.starred ? '<svg class="recent-star" viewBox="0 0 20 20" aria-hidden="true">' + ICONS.sparkle + '</svg>' : '') +
        escAttr(c.title) + '</a>' +
      '<button class="recent-more" type="button" aria-label="Chat options" data-chat-menu="' + c.id + '">' +
        '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="10" r="1"/><circle cx="10" cy="10" r="1"/><circle cx="15" cy="10" r="1"/></svg>' +
      '</button>' +
    '</div>';
  const starred = list.filter((c) => c.starred);
  const rest = list.filter((c) => !c.starred);
  return (starred.length ? '<div class="recents-group">Starred</div>' + starred.map(item).join('') +
            (rest.length ? '<div class="recents-group">Recents</div>' : '') : '') +
         rest.map(item).join('');
}

function renderRecents() {
  const host = document.getElementById('recentsList');
  if (host) host.innerHTML = recentsHtml();
}

function openChatMenu(button, id) {
  const chat = Store.getChat(id);
  if (!chat) return;
  let menu = document.getElementById('chatMenu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'chatMenu';
    menu.className = 'menu';
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);
  }
  menu.innerHTML =
    '<button class="menu-item" role="menuitem" data-m="star">' + icon('sparkle') + (chat.starred ? 'Unstar' : 'Star') + '</button>' +
    '<button class="menu-item" role="menuitem" data-m="rename">' + icon('doc') + 'Rename</button>' +
    '<button class="menu-item" role="menuitem" data-m="export">' + icon('external') + 'Export as Markdown</button>' +
    '<button class="menu-item is-danger" role="menuitem" data-m="delete">' + icon('close') + 'Delete</button>';
  menu.hidden = false;
  const rect = button.getBoundingClientRect();
  menu.style.left = Math.round(Math.min(rect.right + 6, window.innerWidth - 236)) + 'px';
  menu.style.top = Math.round(Math.min(rect.top, window.innerHeight - menu.offsetHeight - 8)) + 'px';
  menu.onclick = (event) => {
    const act = event.target.closest('[data-m]');
    if (!act) return;
    menu.hidden = true;
    if (act.dataset.m === 'star') { chat.starred = !chat.starred; Store.saveChat(chat); }
    if (act.dataset.m === 'rename') Shell.renameChat(id);
    if (act.dataset.m === 'delete') Shell.deleteChat(id);
    if (act.dataset.m === 'export') Shell.exportChat(id);
  };
}

function appbarTemplate() {
  return '' +
    '<button class="icon-btn" id="openSidebar" aria-label="Show sidebar" hidden>' + icon('panel') + '</button>' +
        '<div class="appbar-right">' +
      '<button class="icon-btn" id="incognitoBtn" aria-label="Use incognito" aria-pressed="false" title="Use incognito">' + icon('mask') + '</button>' +
    '</div>';
}

function buildChrome() {
  const app = document.querySelector('.app');
  if (!app) return;
  const active = document.body.dataset.page || '';

  const aside = document.createElement('aside');
  aside.className = 'sidebar';
  aside.id = 'sidebar';
  aside.setAttribute('aria-label', 'Sidebar');
  aside.innerHTML = sidebarTemplate(active);
  app.insertBefore(aside, app.firstChild);

  const appbar = document.querySelector('.appbar');
  if (appbar) appbar.innerHTML = appbarTemplate();

  document.body.insertAdjacentHTML('beforeend', '' +
    '<div class="backdrop" id="backdrop"></div>' +
    '<div class="menu" id="accountMenu" role="menu" aria-label="Account" hidden>' +
      '<div class="menu-head"><strong>' + escAttr(Store.prefs().name || 'You') + '</strong></div>' +
      '<a class="menu-item" role="menuitem" href="' + Base('/settings/') + '">' + icon('settings') + 'Settings</a>' +
      '<a class="menu-item" role="menuitem" href="' + Base('/pricing/') + '">' + icon('sparkle') + 'Upgrade plan</a>' +
      '<a class="menu-item" role="menuitem" href="' + Base('/help/') + '">' + icon('help') + 'Get help</a>' +
      '<a class="menu-item" role="menuitem" href="' + Base('/login/') + '">' + icon('logout') + 'Log out</a>' +
    '</div>' +
    '<div class="modal" id="shellModal" role="dialog" aria-modal="true" hidden></div>' +
    '<div class="search-dialog" id="searchDialog" role="dialog" aria-modal="true" aria-label="Search" hidden>' +
      '<div class="search-field">' + icon('search') +
        '<input id="searchInput" type="search" placeholder="Search chats, projects and artifacts" autocomplete="off" aria-label="Search">' +
      '</div>' +
      '<div class="search-results" id="searchResults"></div>' +
      '<div class="search-foot"><span><kbd>&uarr;</kbd><kbd>&darr;</kbd> to navigate</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>' +
    '</div>');

  wireSidebar();
  wireAppbar();
  wireAccount();
  wireSearch();
  wireModalDismiss();
}

/* ---------------- sidebar state ---------------- */

const appEl = () => document.querySelector('.app');
const narrow = () => window.matchMedia('(max-width: 1023px)').matches;

function setSidebar(hidden, persist) {
  const app = appEl();
  if (!app) return;
  app.classList.toggle('sidebar-hidden', hidden);
  const openBtn = document.getElementById('openSidebar');
  if (openBtn) openBtn.hidden = !hidden;
  const backdrop = document.getElementById('backdrop');
  if (backdrop) backdrop.classList.toggle('is-open', !hidden && narrow());
  if (persist !== false) {
    try { localStorage.setItem('claudeRecreation.sidebarHidden', hidden ? '1' : '0'); } catch (e) {}
  }
}

function wireSidebar() {
  const collapse = document.getElementById('collapseBtn');
  const open = document.getElementById('openSidebar');
  const backdrop = document.getElementById('backdrop');

  collapse.addEventListener('click', () => setSidebar(true));
  open.addEventListener('click', () => setSidebar(false));
  backdrop.addEventListener('click', () => setSidebar(true));

  const toggle = document.querySelector('.recents-toggle');
  toggle.addEventListener('click', () => {
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!isOpen));
    document.getElementById('recentsList').classList.toggle('is-collapsed', isOpen);
    toggle.closest('.sidebar').classList.toggle('recents-collapsed', isOpen);
  });

  const sortBtn = document.getElementById('sortChats');
  sortBtn.addEventListener('click', () => {
    const alpha = sortBtn.classList.toggle('is-on');
    const list = document.getElementById('recentsList');
    const items = [...list.querySelectorAll('.recent-item')];
    items.sort((a, b) => alpha
      ? a.textContent.localeCompare(b.textContent)
      : (Store.getChat(b.dataset.chat).updated - Store.getChat(a.dataset.chat).updated));
    items.forEach((node) => list.appendChild(node));
    Shell.flash(alpha ? 'Sorted by title' : 'Sorted by recent');
  });

  document.getElementById('recentsList').addEventListener('click', (event) => {
    const more = event.target.closest('[data-chat-menu]');
    if (more) { event.preventDefault(); event.stopPropagation(); openChatMenu(more, more.dataset.chatMenu); return; }
    if (event.target.closest('.recent') && narrow()) setSidebar(true, false);
  });
  document.addEventListener('click', (event) => {
    const menu = document.getElementById('chatMenu');
    if (menu && !menu.hidden && !menu.contains(event.target)) menu.hidden = true;
  });
  document.addEventListener('store:chats', renderRecents);

  let stored = null;
  try { stored = localStorage.getItem('claudeRecreation.sidebarHidden'); } catch (e) {}
  setSidebar(narrow() || stored === '1', false);

  // Keep the drawer in step with the viewport, including emulated resizes where
  // matchMedia change events are not dispatched.
  const mq = window.matchMedia('(max-width: 1023px)');
  let lastNarrow = mq.matches;
  const sync = () => {
    const now = mq.matches;
    if (now === lastNarrow) return;
    lastNarrow = now;
    setSidebar(now, false);
  };
  // Metrics can land a frame after the event, so check twice.
  const syncSoon = () => {
    sync();
    setTimeout(sync, 80);
  };
  mq.addEventListener('change', syncSoon);
  window.addEventListener('resize', syncSoon);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', syncSoon);
  // Emulated viewports and devtools resizes can change layout without firing
  // resize or matchMedia events, so watch the root box as well.
  if (window.ResizeObserver) {
    new ResizeObserver(syncSoon).observe(document.documentElement);
  }
  // Some embedded webviews and emulated viewports never report a change at all,
  // so also re-check on interaction and on a cheap interval.
  document.addEventListener('pointerdown', sync, { passive: true });
  setInterval(sync, 500);
}

function wireAppbar() {
  const incognito = document.getElementById('incognitoBtn');
  if (!incognito) return;
  incognito.addEventListener('click', () => {
    const on = incognito.getAttribute('aria-pressed') !== 'true';
    incognito.setAttribute('aria-pressed', String(on));
    incognito.classList.toggle('is-on', on);
    document.body.classList.toggle('is-incognito', on);
    Shell.flash(on ? 'Incognito on: this chat will not appear in history' : 'Incognito off');
  });
}

/* ---------------- account menu ---------------- */

function wireAccount() {
  const button = document.getElementById('accountBtn');
  const menu = document.getElementById('accountMenu');

  const close = () => {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };

  button.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      const rect = button.getBoundingClientRect();
      menu.style.left = Math.round(Math.min(rect.left, window.innerWidth - 236)) + 'px';
      menu.style.top = Math.round(Math.max(8, rect.top - menu.offsetHeight - 8)) + 'px';
    }
  });

  document.addEventListener('click', (event) => {
    if (!menu.hidden && !menu.contains(event.target)) close();
  });
}

/* ---------------- modal ---------------- */

const modalBusy = { onConfirm: null };

function wireModalDismiss() {
  document.getElementById('backdrop').addEventListener('click', () => Shell.closeModal());
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      Shell.closeModal();
      Shell.closeSearch();
    }
  });
}

/* ---------------- search ---------------- */

let searchIndex = -1;

function wireSearch() {
  const button = document.getElementById('navSearch');
  const dialog = document.getElementById('searchDialog');
  const input = document.getElementById('searchInput');

  if (button) button.addEventListener('click', () => Shell.openSearch());

  input.addEventListener('input', () => Shell.renderSearch(input.value));
  input.addEventListener('keydown', (event) => {
    const rows = [...document.querySelectorAll('#searchResults .row')];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!rows.length) return;
      searchIndex = event.key === 'ArrowDown'
        ? (searchIndex + 1) % rows.length
        : (searchIndex - 1 + rows.length) % rows.length;
      rows.forEach((r, i) => r.classList.toggle('is-selected', i === searchIndex));
      rows[searchIndex].scrollIntoView({ block: 'nearest' });
    }
    if (event.key === 'Enter' && rows[searchIndex >= 0 ? searchIndex : 0]) {
      rows[searchIndex >= 0 ? searchIndex : 0].click();
    }
  });

  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'o') {
      event.preventDefault();
      window.location.href = Base('/new/');
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      dialog.hidden ? Shell.openSearch() : Shell.closeSearch();
    }
  });
}

/* ---------------- public API ---------------- */

const PROVIDER_KEY = 'claudeRecreation.provider';
const PROVIDERS_KEY = 'claudeRecreation.providers';

const Shell = {
  renderRecents,

  renameChat(id) {
    const chat = Store.getChat(id);
    if (!chat) return;
    Shell.modal({
      title: 'Rename chat',
      body: '<label class="field"><span>Title</span><input type="text" id="renameField" maxlength="120" value="' + escAttr(chat.title) + '"></label>',
      confirm: 'Save',
      onConfirm: () => {
        const v = (document.getElementById('renameField').value || '').trim();
        if (v) { chat.title = v; chat.titled = true; Store.saveChat(chat); document.dispatchEvent(new CustomEvent('chat:renamed', { detail: chat })); }
      }
    });
    const f = document.getElementById('renameField');
    if (f) { f.select(); f.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.querySelector('[data-modal=confirm]').click(); }); }
  },

  deleteChat(id) {
    const chat = Store.getChat(id);
    if (!chat) return;
    Shell.modal({
      title: 'Delete chat?',
      body: '<p class="modal-sub">&ldquo;' + escAttr(chat.title) + '&rdquo; will be permanently removed from this browser.</p>',
      confirm: 'Delete',
      onConfirm: () => {
        Store.deleteChat(id);
        Shell.flash('Chat deleted');
        if (currentChatId() === id) window.location.href = Base('/new/');
      }
    });
  },

  exportChat(id) {
    const chat = Store.getChat(id);
    if (!chat) return;
    const md = '# ' + chat.title + '\n\n' + chat.messages.map((m) =>
      '**' + (m.role === 'user' ? 'You' : 'Claude') + '**\n\n' + m.content).join('\n\n---\n\n');
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (chat.title.replace(/[^\w-]+/g, '-').slice(0, 40) || 'chat') + '.md';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  starburst: (cls) => STARBURST_SVG(cls),

  /* ---- custom API provider (shared by Settings and the chat page) ---- */

  /* ---- multiple providers: { list: [...], active: id } ---- */

  _providerData() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(PROVIDERS_KEY) || 'null'); } catch (e) { data = null; }
    if (!data || !Array.isArray(data.list)) {
      data = { list: [], active: null };
      // migrate the old single-provider entry
      try {
        const old = JSON.parse(localStorage.getItem(PROVIDER_KEY) || 'null');
        if (old && old.baseUrl && old.model) {
          old.id = old.id || Store.uid('prov');
          data.list.push(old);
          data.active = old.id;
          localStorage.setItem(PROVIDERS_KEY, JSON.stringify(data));
          localStorage.removeItem(PROVIDER_KEY);
        }
      } catch (e) {}
    }
    return data;
  },

  _saveProviders(data) {
    try { localStorage.setItem(PROVIDERS_KEY, JSON.stringify(data)); } catch (e) {}
    document.dispatchEvent(new CustomEvent('providers:changed'));
  },

  /* Built-in models from config.js (local: .env via server.py, Pages: GitHub secrets at deploy). Up to 5. */
  builtinProviders() {
    const c = window.APP_CONFIG || {};
    const raw = Array.isArray(c.providers) ? c.providers : [];
    let over = {};
    try { over = JSON.parse(localStorage.getItem('claudeRecreation.builtinModels') || '{}'); } catch (e) {}
    return raw.filter((x) => x && x.model && (x.baseUrl || x.serverSide)).slice(0, 5).map((x, i) => ({
      id: x.id || 'builtin' + (i + 1), builtin: true, envId: x.id || 'builtin' + (i + 1),
      name: x.name || 'Model ' + (i + 1), baseUrl: x.baseUrl || '', apiKey: x.apiKey || '',
      model: over[x.id] || x.model, format: x.format || 'chat', serverSide: !!x.serverSide
    }));
  },

  setBuiltinModel(id, model) {
    let over = {};
    try { over = JSON.parse(localStorage.getItem('claudeRecreation.builtinModels') || '{}'); } catch (e) {}
    over[id] = model;
    try { localStorage.setItem('claudeRecreation.builtinModels', JSON.stringify(over)); } catch (e) {}
  },

  /* providers the user added in Settings */
  getProviders() { return Shell._providerData().list.filter((p) => p.baseUrl && p.model); },

  /* built-in first, then the user's own */
  allProviders() { return Shell.builtinProviders().concat(Shell.getProviders()); },

  getProvider() {
    const all = Shell.allProviders();
    const data = Shell._providerData();
    return all.find((p) => p.id === data.active) || all[0] || null;
  },

  activeProviderId() { const p = Shell.getProvider(); return p ? p.id : null; },

  /* add or update (matched by id); a new provider becomes active */
  saveProvider(provider, makeActive) {
    const data = Shell._providerData();
    if (!provider.id) provider.id = Store.uid('prov');
    const i = data.list.findIndex((p) => p.id === provider.id);
    if (i >= 0) data.list[i] = provider; else data.list.push(provider);
    if (makeActive !== false && (makeActive || !data.active || i < 0)) data.active = provider.id;
    Shell._saveProviders(data);
    return provider;
  },

  setActiveProvider(id) {
    const data = Shell._providerData();
    if (Shell.builtinProviders().some((p) => p.id === id) || data.list.some((p) => p.id === id)) { data.active = id; Shell._saveProviders(data); }
  },

  deleteProvider(id) {
    const data = Shell._providerData();
    data.list = data.list.filter((p) => p.id !== id);
    if (data.active === id) data.active = data.list[0] ? data.list[0].id : null;
    Shell._saveProviders(data);
  },

  setProvider(provider) { return Shell.saveProvider(provider, true); },

  clearProvider() {
    try { localStorage.removeItem(PROVIDER_KEY); localStorage.removeItem(PROVIDERS_KEY); } catch (e) {}
    document.dispatchEvent(new CustomEvent('providers:changed'));
  },

  providerModelLabel() {
    const provider = Shell.getProvider();
    if (!provider) return 'No model';
    return provider.name || 'Custom API';
  },

  flash(message) {
    let el = document.getElementById('shellFlash');
    if (!el) {
      el = document.createElement('div');
      el.id = 'shellFlash';
      el.className = 'flash';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(Shell._flashTimer);
    Shell._flashTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
  },

  modal({ title, body, confirm = 'Done', cancel = 'Cancel', onConfirm, wide }) {
    const modal = document.getElementById('shellModal');
    modal.innerHTML =
      '<h2>' + title + '</h2>' + body +
      '<div class="modal-actions">' +
        (cancel ? '<button class="btn btn-ghost" data-modal="cancel">' + cancel + '</button>' : '') +
        '<button class="btn btn-solid" data-modal="confirm">' + confirm + '</button>' +
      '</div>';
    modal.hidden = false;
    document.getElementById('backdrop').classList.add('is-open');
    modalBusy.onConfirm = onConfirm || null;

    const cancelBtn = modal.querySelector('[data-modal="cancel"]');
    if (cancelBtn) cancelBtn.onclick = () => Shell.closeModal();
    modal.querySelector('[data-modal="confirm"]').onclick = () => {
      const fn = modalBusy.onConfirm;
      // run the handler while the fields are still in the DOM
      if (fn) fn();
      Shell.closeModal();
    };
    const first = modal.querySelector('input, button');
    if (first) first.focus();
  },

  closeModal() {
    const modal = document.getElementById('shellModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.innerHTML = '';
    modalBusy.onConfirm = null;
    if (document.getElementById('searchDialog').hidden) {
      document.getElementById('backdrop').classList.remove('is-open');
    }
  },

  openSearch() {
    const dialog = document.getElementById('searchDialog');
    dialog.hidden = false;
    document.getElementById('backdrop').classList.add('is-open');
    const input = document.getElementById('searchInput');
    input.value = '';
    searchIndex = -1;
    Shell.renderSearch('');
    input.focus();
  },

  closeSearch() {
    const dialog = document.getElementById('searchDialog');
    if (!dialog || dialog.hidden) return;
    dialog.hidden = true;
    if (document.getElementById('shellModal').hidden) {
      document.getElementById('backdrop').classList.remove('is-open');
    }
  },

  renderSearch(query) {
    const target = document.getElementById('searchResults');
    const q = query.trim().toLowerCase();
    const actions = [
      { title: 'New chat', href: Base('/new/'), kind: 'Action' },
      { title: 'Projects', href: Base('/projects/'), kind: 'Action' },
      { title: 'Artifacts', href: Base('/artifacts/'), kind: 'Action' },
      { title: 'Plugins', href: Base('/plugins/'), kind: 'Action' },
      { title: 'Settings', href: Base('/settings/'), kind: 'Action' }
    ];
    const chats = Store.chats()
      .filter((c) => !q || c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => String(m.content).toLowerCase().includes(q)))
      .slice(0, 8);
    const arts = q ? Store.artifacts().filter((a) => a.title.toLowerCase().includes(q)).slice(0, 4) : [];
    const acts = actions.filter((a) => !q || a.title.toLowerCase().includes(q)).slice(0, q ? 5 : 2);

    if (!chats.length && !acts.length && !arts.length) {
      target.innerHTML = '<p class="search-empty">No matches for &ldquo;' + escAttr(query) + '&rdquo;</p>';
      searchIndex = -1;
      return;
    }

    const row = (item, ico) =>
      '<a class="row" href="' + item.href + '">' +
        '<span class="row-icon">' + icon(ico) + '</span>' +
        '<span class="row-main"><span class="row-title">' + escAttr(item.title) + '</span></span>' +
        '<span class="row-meta">' + item.kind + '</span>' +
      '</a>';

    target.innerHTML =
      (chats.length ? '<div class="search-group">Chats</div>' +
        chats.map((c) => row({ title: c.title, kind: Store.dateLabel(c.updated), href: Base('/new/?c=') + c.id }, 'chat')).join('') : '') +
      (arts.length ? '<div class="search-group">Artifacts</div>' +
        arts.map((a) => row({ title: a.title, kind: 'Artifact', href: Base('/new/?c=') + a.chatId + '&a=' + encodeURIComponent(a.key) }, 'sparkle')).join('') : '') +
      (acts.length ? '<div class="search-group">Actions</div>' + acts.map((a) => row(a, 'sparkle')).join('') : '');
    searchIndex = -1;
  }
};

window.Shell = Shell;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', buildChrome);
} else {
  buildChrome();
}

})();
