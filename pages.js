/* Page behaviours for the recreation's list pages. */

(function () {
'use strict';

const PAGE = document.body.dataset.page;

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('claudeRecreation.' + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('claudeRecreation.' + key, JSON.stringify(value)); } catch (e) {}
  }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const ROW_ICONS = {
  chat: '<path d="M4 6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H8l-4 3z"/>',
  code: '<path d="m7.5 6.5-3.5 3.5 3.5 3.5M12.5 6.5 16 10l-3.5 3.5"/>',
  dots: '<circle cx="10" cy="5" r="1"/><circle cx="10" cy="10" r="1"/><circle cx="10" cy="15" r="1"/>',
  trash: '<path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/>',
  pencil: '<path d="M4 16l.7-3.3L13 4.4l2.6 2.6L7.3 15.3z"/>',
  dl: '<path d="M10 3.5v9M6.5 9.5 10 13l3.5-3.5M4 16h12"/>'
};

function rowIcon(name, cls) {
  return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 20 20" aria-hidden="true">' +
    (ROW_ICONS[name] || '') + '</svg>';
}

/* ---------------- recents ---------------- */

function initRecents() {
  const list = document.getElementById('chatRows');
  if (!list) return;
  let filter = 'all';
  const render = () => {
    const items = Store.chats().filter((c) => filter === 'all' || c.kind === filter);
    list.innerHTML = items.map((chat) =>
      '<div class="row" data-id="' + chat.id + '">' +
        '<span class="row-icon">' + rowIcon(chat.kind === 'Code' ? 'code' : 'chat') + '</span>' +
        '<span class="row-main"><span class="row-kicker">' + chat.kind + '</span><span class="row-title">' + esc(chat.title) + '</span></span>' +
        '<span class="row-meta">' + Store.dateLabel(chat.updated) + '</span>' +
        '<span class="row-actions">' +
          '<button class="icon-btn tiny" data-act="rename" aria-label="Rename">' + rowIcon('pencil') + '</button>' +
          '<button class="icon-btn tiny" data-act="delete" aria-label="Delete">' + rowIcon('trash') + '</button>' +
        '</span></div>').join('') || '<p class="search-empty">No chats yet. Start one from New.</p>';
  };
  list.addEventListener('click', (event) => {
    const row = event.target.closest('.row');
    if (!row) return;
    const id = row.dataset.id;
    const action = event.target.closest('[data-act]');
    if (action) {
      event.stopPropagation();
      if (action.dataset.act === 'delete') Shell.deleteChat(id);
      if (action.dataset.act === 'rename') Shell.renameChat(id);
      return;
    }
    window.location.href = Base('/new/?c=') + id;
  });
  document.addEventListener('store:chats', render);
  document.addEventListener('chat:renamed', render);
  document.querySelectorAll('.tabline').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabline').forEach((t) => t.classList.toggle('is-active', t === tab));
      filter = tab.dataset.filter; render();
    });
  });
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('is-on', b === button));
      list.classList.toggle('is-grid', button.dataset.view === 'grid');
    });
  });
  render();
}

/* ---------------- projects ---------------- */

function initProjects() {
  const grid = document.getElementById('projectGrid');
  if (!grid) return;
  let projects = store.get('projects', []);
  const empty = document.getElementById('projectsEmpty');

  const paint = () => {
    empty.hidden = projects.length > 0;
    grid.hidden = projects.length === 0;
    grid.innerHTML = projects.map((project, index) =>
      '<button class="card" data-index="' + index + '">' +
        '<h3>' + rowIcon('folder', 'card-icon') + esc(project.name) + '</h3>' +
        '<p>' + esc(project.description || 'No description yet.') + '</p>' +
        '<span class="card-meta">' + project.chats + ' chats</span>' +
      '</button>'
    ).join('');
  };

  const create = () => {
    Shell.modal({
      title: 'New project',
      body:
        '<p class="modal-sub">Projects keep instructions, files and chats together.</p>' +
        '<label class="field"><span>Project name</span><input type="text" id="projectName" placeholder="e.g. Launch planning"></label>' +
        '<label class="field"><span>What is this project for?</span><input type="text" id="projectDesc" placeholder="Optional"></label>',
      confirm: 'Create project',
      onConfirm: () => {
        const name = (document.getElementById('projectName') || {}).value;
        const description = (document.getElementById('projectDesc') || {}).value;
        if (!name || !name.trim()) { Shell.flash('A project name is required'); return; }
        projects.unshift({ name: name.trim(), description: (description || '').trim(), chats: 0 });
        store.set('projects', projects);
        paint();
        Shell.flash('Project created');
      }
    });
  };

  document.getElementById('newProject').addEventListener('click', create);
  document.getElementById('emptyNewProject').addEventListener('click', create);

  grid.addEventListener('click', (event) => {
    const card = event.target.closest('.card');
    if (!card) return;
    const project = projects[Number(card.dataset.index)];
    window.location.href = Base('/new/?q=') + encodeURIComponent('Help me plan the ' + project.name + ' project');
  });

  document.querySelectorAll('[data-sort]').forEach((button) => {
    button.addEventListener('click', () => {
      projects.sort((a, b) => a.name.localeCompare(b.name));
      store.set('projects', projects);
      paint();
      Shell.flash('Projects sorted by name');
    });
  });

  paint();
}

/* ---------------- artifacts ---------------- */

function initArtifacts() {
  const rows = document.getElementById('artifactRows');
  if (!rows) return;
  let query = '';
  const render = () => {
    const items = Store.artifacts().filter((a) => !query || a.title.toLowerCase().includes(query));
    rows.innerHTML = items.map((a) =>
      '<div class="row" data-chat="' + a.chatId + '" data-key="' + esc(a.key) + '">' +
        '<span class="row-icon">' + rowIcon('code') + '</span>' +
        '<span class="row-main"><span class="row-kicker">' + esc(Artifacts.typeInfo(a.type).label) + (a.versions > 1 ? ' \u00b7 ' + a.versions + ' versions' : '') + '</span><span class="row-title">' + esc(a.title) + '</span></span>' +
        '<span class="row-meta">' + Store.dateLabel(a.updated) + '</span>' +
        '<span class="row-actions"><button class="icon-btn tiny" data-act="dl" aria-label="Download">' + rowIcon('dl') + '</button></span></div>'
    ).join('') || '<p class="search-empty">' + (query ? 'No artifacts match.' : 'No artifacts yet. Ask Claude to build a web page, document or diagram.') + '</p>';
  };
  rows.addEventListener('click', (event) => {
    const row = event.target.closest('.row');
    if (!row) return;
    if (event.target.closest('[data-act="dl"]')) {
      event.stopPropagation();
      const chat = Store.getChat(row.dataset.chat);
      const art = chat && chat.artifacts[row.dataset.key];
      if (art) Artifacts.saveBlob(new Blob([art.versions[art.versions.length - 1].content]), Artifacts.fileName(art));
      return;
    }
    window.location.href = Base('/new/?c=') + row.dataset.chat + '&a=' + encodeURIComponent(row.dataset.key);
  });
  const searchBtn = document.getElementById('artifactSearch');
  if (searchBtn) searchBtn.addEventListener('click', () => {
    Shell.modal({ title: 'Search artifacts', body: '<label class="field"><span>Title contains</span><input type="text" id="artQ" value="' + esc(query) + '"></label>', confirm: 'Search',
      onConfirm: () => { query = (document.getElementById('artQ').value || '').trim().toLowerCase(); render(); } });
  });
  document.querySelectorAll('.tabline').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tabline').forEach((t) => t.classList.toggle('is-active', t === tab));
      if (tab.textContent === 'Shared with you') rows.innerHTML = '<p class="search-empty">Nothing has been shared with you.</p>'; else render();
    });
  });
  document.querySelectorAll('[data-starter]').forEach((card) => {
    card.addEventListener('click', () => {
      const prompts = {
        Docs: 'Write a project brief as a document.',
        Slides: 'Build an HTML slide deck outlining a product launch.',
        Design: 'Design a settings screen as a responsive HTML page.'
      };
      window.location.href = Base('/new/?q=') + encodeURIComponent(prompts[card.dataset.starter]);
    });
  });
  document.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('is-on', b === button));
      rows.classList.toggle('is-grid', button.dataset.view === 'grid');
    });
  });
  document.addEventListener('store:chats', render);
  render();
}

/* ---------------- plugins ---------------- */

function initPlugins() {
  const list = document.getElementById('pluginRows');
  if (!list) return;
  list.innerHTML = '<p class="search-empty">No connectors or skills are installed. This app has no plugin directory connected.</p>';
  const searchBtn = document.getElementById('pluginSearch');
  if (searchBtn) searchBtn.addEventListener('click', () => Shell.openSearch());
}

/* ---------------- code ---------------- */

function initCode() {
  const copy = document.getElementById('copyInstall');
  if (!copy) return;
  copy.addEventListener('click', async () => {
    const text = 'npm install -g @anthropic-ai/claude-code';
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      // Clipboard API needs a secure context; fall back to a selection copy.
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.appendChild(tmp);
      tmp.select();
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      tmp.remove();
    }
    Shell.flash(ok ? 'Install command copied' : 'Copy blocked — select the command manually');
  });

  const start = document.getElementById('newSession');
  if (start) {
    start.addEventListener('click', () => {
      window.location.href = Base('/new/?q=') + encodeURIComponent('Help me write the first task for a new Claude Code session.');
    });
  }
}

/* ---------------- settings ---------------- */

function initSettings() {
  const form = document.getElementById('apiForm');
  if (!form) return;

  const nameEl = document.getElementById('providerName');
  const baseEl = document.getElementById('baseUrl');
  const keyEl = document.getElementById('apiKey');
  const modelEl = document.getElementById('modelName');
  const formatEl = document.getElementById('apiFormat');
  const statusEl = document.getElementById('apiStatus');
  const previewEl = document.getElementById('apiPreview');
  const dotEl = document.getElementById('apiDot');
  const removeBtn = document.getElementById('removeProvider');
  const modelList = document.getElementById('modelList');

  const say = (el, text, tone) => {
    el.textContent = text;
    el.classList.toggle('is-ok', tone === 'ok');
    el.classList.toggle('is-error', tone === 'error');
  };

  const readForm = () => ({
    name: nameEl.value.trim(),
    baseUrl: baseEl.value.trim(),
    apiKey: keyEl.value.trim(),
    model: modelEl.value.trim(),
    format: formatEl.value
  });

  let editingId = null;
  const listEl = document.getElementById('providerList');
  const formTitle = document.getElementById('formTitle');

  const fillForm = (provider) => {
    editingId = provider ? provider.id : null;
    nameEl.value = provider ? provider.name || '' : '';
    baseEl.value = provider ? provider.baseUrl || '' : '';
    keyEl.value = provider ? provider.apiKey || '' : '';
    modelEl.value = provider ? provider.model || '' : '';
    formatEl.value = provider ? provider.format || 'chat' : 'chat';
    formTitle.textContent = provider ? 'Edit ' + (provider.name || 'model') : 'Add a model';
    removeBtn.hidden = !provider;
  };

  const paintPreview = () => {
    const active = Shell.getProvider();
    previewEl.textContent = active ? (active.name || 'Custom API') + ' · ' + active.model.split('/').pop() : 'No model';
    dotEl.classList.toggle('is-on', Boolean(active));
    const all = Shell.getProviders();
    listEl.innerHTML = all.map((pr) =>
      '<div class="prov-row' + (active && pr.id === active.id ? ' is-active' : '') + '" data-id="' + pr.id + '">' +
        '<span class="prov-dot"></span>' +
        '<span class="prov-main"><strong>' + esc(pr.name || 'Custom API') + '</strong><em>' + esc(pr.model) + ' · ' + esc(pr.baseUrl) + '</em></span>' +
        (active && pr.id === active.id ? '<span class="prov-badge">Active</span>' : '<button class="btn btn-soft btn-sm" data-use type="button">Use</button>') +
        '<button class="btn btn-ghost btn-sm" data-edit type="button">Edit</button>' +
      '</div>').join('') || '<p class="set-hint">No models yet. Fill in the form below and save.</p>';
  };

  listEl.addEventListener('click', (event) => {
    const row = event.target.closest('.prov-row');
    if (!row) return;
    const provider = Shell.getProviders().find((x) => x.id === row.dataset.id);
    if (!provider) return;
    if (event.target.closest('[data-use]')) { Shell.setActiveProvider(provider.id); paintPreview(); Shell.flash(provider.name + ' is now active'); }
    if (event.target.closest('[data-edit]')) { fillForm(provider); say(statusEl, ''); form.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  document.getElementById('addProvider').addEventListener('click', () => {
    fillForm(null); say(statusEl, ''); nameEl.focus(); form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  const hydrate = () => {
    const active = Shell.getProvider();
    fillForm(Shell.getProviders().length ? null : null);
    paintPreview();
  };

  hydrate();

  // secrets
  document.getElementById('revealKey').addEventListener('click', (event) => {
    const button = event.currentTarget;
    const show = keyEl.type === 'password';
    keyEl.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Hide API key' : 'Show API key');
  });

  const post = async (path, body) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'));
    return data;
  };

  const save = () => {
    const provider = readForm();
    if (!provider.name) return say(statusEl, 'Give the model a name so you can recognise it.', 'error');
    if (!/^https?:\/\//i.test(provider.baseUrl)) return say(statusEl, 'Base URL must start with http:// or https://', 'error');
    if (!provider.model) return say(statusEl, 'Add the model id your endpoint expects.', 'error');
    if (editingId) provider.id = editingId;
    const saved = Shell.saveProvider(provider, editingId ? undefined : true);
    editingId = saved.id;
    formTitle.textContent = 'Edit ' + saved.name;
    removeBtn.hidden = false;
    paintPreview();
    say(statusEl, 'Saved ' + saved.name + '.', 'ok');
    Shell.flash('Model saved');
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });

  // models
  document.getElementById('loadModels').addEventListener('click', async () => {
    const provider = readForm();
    if (!provider.baseUrl) return say(statusEl, 'Add a Base URL first.', 'error');
    say(statusEl, 'Loading models…');
    try {
      const data = await post(Base('/api/models'), { baseUrl: provider.baseUrl, apiKey: provider.apiKey });
      const models = data.models || [];
      modelList.innerHTML = models.map((id) => '<option value="' + esc(id) + '"></option>').join('');
      if (!models.length) say(statusEl, 'The endpoint returned no models. Type the model id manually.', 'error');
      else say(statusEl, models.length + ' models available — pick one from the Model field.', 'ok');
    } catch (error) {
      say(statusEl, error.message + ' Type the model id manually if you know it.', 'error');
    }
  });

  // test
  document.getElementById('testProvider').addEventListener('click', async () => {
    const provider = readForm();
    if (!provider.baseUrl || !provider.model) {
      return say(statusEl, 'Base URL and model are both required to test.', 'error');
    }
    say(statusEl, 'Contacting the provider…');
    try {
      const data = await post(Base('/api/test'), provider);
      say(statusEl, 'Connected in ' + data.ms + ' ms.' + (data.sample ? ' Reply: “' + data.sample + '”' : ''), 'ok');
    } catch (error) {
      say(statusEl, error.message, 'error');
    }
  });

  removeBtn.addEventListener('click', () => {
    if (!editingId) return;
    const id = editingId;
    Shell.modal({
      title: 'Delete this model?',
      body: '<p class="modal-sub">It will be removed from the model menu. Your other models stay.</p>',
      confirm: 'Delete',
      onConfirm: () => {
        Shell.deleteProvider(id);
        fillForm(null);
        paintPreview();
        say(statusEl, 'Model deleted.', 'ok');
      }
    });
  });

  // general
  const displayName = document.getElementById('displayName');
  const appearance = document.getElementById('appearance');
  displayName.value = Store.prefs().name || '';
  appearance.value = Store.prefs().theme || 'dark';
  appearance.addEventListener('change', () => { Store.setPref('theme', appearance.value); Store.applyTheme(); });
  document.getElementById('saveGeneral').addEventListener('click', () => {
    Store.setPref('name', displayName.value.trim());
    Store.setPref('theme', appearance.value);
    Store.applyTheme();
    say(document.getElementById('generalStatus'), 'Saved.', 'ok');
    const n = displayName.value.trim() || 'You';
    document.querySelectorAll('.account-name').forEach((e) => { e.textContent = n; });
    document.querySelectorAll('.avatar').forEach((e) => { e.textContent = n.charAt(0).toUpperCase(); });
  });
  document.getElementById('clearChats').addEventListener('click', () => {
    Shell.modal({ title: 'Delete all chats?', body: '<p class="modal-sub">Every chat and artifact will be removed from this browser.</p>', confirm: 'Delete',
      onConfirm: () => { Store.clearAll(); say(document.getElementById('dataStatus'), 'All chats deleted.', 'ok'); } });
  });

  const dataStatus = document.getElementById('dataStatus');
  document.getElementById('clearProjects').addEventListener('click', () => {
    try { localStorage.removeItem('claudeRecreation.projects'); } catch (e) {}
    say(dataStatus, 'Projects cleared.', 'ok');
  });
  document.getElementById('clearAll').addEventListener('click', () => {
    Shell.modal({
      title: 'Delete local data?',
      body: '<p class="modal-sub">Removes the provider, projects, connected apps and preferences from this browser.</p>',
      confirm: 'Delete',
      onConfirm: () => {
        ['claudeRecreation.provider', 'claudeRecreation.providers', 'claudeRecreation.projects', 'claudeRecreation.connected',
         'claudeRecreation.displayName', 'claudeRecreation.sidebarHidden', 'claudeRecreation.prefs'].forEach((key) => {
          try { localStorage.removeItem(key); } catch (e) {}
        });
        Store.clearAll();
        Store.applyTheme();
        hydrate();
        displayName.value = '';
        say(dataStatus, 'Local data deleted.', 'ok');
      }
    });
  });

  // section nav highlight
  const links = [...document.querySelectorAll('.settings-nav a')];
  const sections = links.map((link) => document.querySelector(link.getAttribute('href')));
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((link, index) => {
            link.classList.toggle('is-active', sections[index] === entry.target);
          });
        });
      }, { rootMargin: '-20% 0px -70% 0px' })
    : null;
  if (io) sections.forEach((section) => section && io.observe(section));
}

/* ---------------- boot ---------------- */

const INIT = {
  recents: initRecents,
  projects: initProjects,
  artifacts: initArtifacts,
  plugins: initPlugins,
  code: initCode,
  settings: initSettings
};

if (INIT[PAGE]) INIT[PAGE]();

})();
