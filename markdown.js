/* Markdown renderer for streamed model output.
   Deliberately small and dependency-free: fenced code, headings, lists,
   tables, quotes, rules, inline formatting and links. */

(function () {
'use strict';

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const COPY_ICON =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="8.5" height="8.5" rx="1.6"/>' +
  '<path d="M12.5 7V5.6A1.6 1.6 0 0 0 10.9 4H5.6A1.6 1.6 0 0 0 4 5.6v5.3A1.6 1.6 0 0 0 5.6 12.5H7"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>';

const LABELS = {
  js: 'JavaScript', javascript: 'JavaScript', ts: 'TypeScript', tsx: 'TSX', jsx: 'JSX',
  py: 'Python', python: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java',
  c: 'C', cpp: 'C++', cs: 'C#', php: 'PHP', sh: 'Shell', bash: 'Bash', zsh: 'Shell',
  json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sql: 'SQL', html: 'HTML',
  css: 'CSS', scss: 'SCSS', md: 'Markdown', text: 'Text', txt: 'Text'
};


/* ---------------- syntax highlighting ---------------- */

const EXT = {
  js: 'js', javascript: 'js', jsx: 'jsx', ts: 'ts', typescript: 'ts', tsx: 'tsx', py: 'py', python: 'py',
  rb: 'rb', ruby: 'rb', go: 'go', rs: 'rs', rust: 'rs', java: 'java', c: 'c', cpp: 'cpp', 'c++': 'cpp',
  cs: 'cs', csharp: 'cs', php: 'php', sh: 'sh', bash: 'sh', zsh: 'sh', shell: 'sh', json: 'json',
  yaml: 'yml', yml: 'yml', toml: 'toml', sql: 'sql', html: 'html', css: 'css', scss: 'scss', md: 'md',
  markdown: 'md', text: 'txt', txt: 'txt', svg: 'svg', xml: 'xml', swift: 'swift', kt: 'kt', kotlin: 'kt',
  mermaid: 'mmd', dockerfile: 'Dockerfile', csv: 'csv'
};

const KW = {
  c: 'abstract|as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|final|finally|for|from|func|function|get|go|if|implements|import|in|instanceof|interface|let|match|mod|mut|namespace|new|null|nil|of|package|private|protected|public|pub|return|self|set|static|struct|super|switch|this|throw|throws|true|try|type|typeof|undefined|use|using|var|void|while|with|yield|fn|impl|trait|where|int|string|bool|boolean|float|double|char|long|short|unsigned|signed|auto|override|readonly|declare|defer|chan|select|range|map|echo',
  py: 'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield|self|print|end|do|then|fi|done|esac|local|export|begin|rescue|module|unless|puts|require|elsif',
  sql: 'select|from|where|and|or|not|insert|into|values|update|set|delete|create|table|drop|alter|add|join|left|right|inner|outer|on|group|by|order|having|limit|offset|as|distinct|union|all|null|is|in|like|between|case|when|then|else|end|primary|key|foreign|references|index|view|count|sum|avg|min|max|asc|desc'
};

function lexer(lang) {
  const l = (lang || '').toLowerCase();
  const num = '\\b0x[\\da-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?\\b';
  if (['html', 'xml', 'svg', 'vue'].includes(l)) {
    return { re: /(<!--[\s\S]*?-->)|(<\/?[A-Za-z][\w:-]*|\/?>)|("[^"]*"|'[^']*')|([\w:-]+)(?==)/g, cls: ['c', 'k', 's', 'a'] };
  }
  if (['css', 'scss', 'less'].includes(l)) {
    return { re: /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(#[\da-fA-F]{3,8}\b|-?\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s|ms|deg)?\b)|([\w-]+)(?=\s*:)|(@[\w-]+)/g, cls: ['c', 's', 'n', 'a', 'k'] };
  }
  if (l === 'json') {
    return { re: /("(?:\\.|[^"\\])*")(?=\s*:)|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)/g, cls: ['a', 's', 'k', 'n'] };
  }
  if (l === 'sql') {
    return { re: new RegExp('(--[^\\n]*|/\\*[\\s\\S]*?\\*/)|(\'(?:\'\'|[^\'])*\')|\\b(' + KW.sql + ')\\b|(' + num + ')', 'gi'), cls: ['c', 's', 'k', 'n'] };
  }
  if (['py', 'python', 'rb', 'ruby', 'sh', 'bash', 'zsh', 'shell', 'yaml', 'yml', 'toml', 'dockerfile'].includes(l)) {
    return { re: new RegExp('(#[^\\n]*)|("""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')|\\b(' + KW.py + ')\\b|(' + num + ')|([A-Za-z_]\\w*)(?=\\()', 'g'), cls: ['c', 's', 'k', 'n', 'f'] };
  }
  return { re: new RegExp('(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)|(`(?:\\\\.|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\')|\\b(' + KW.c + ')\\b|(' + num + ')|([A-Za-z_$][\\w$]*)(?=\\()', 'g'), cls: ['c', 's', 'k', 'n', 'f'] };
}

function highlight(code, lang) {
  const l = (lang || '').toLowerCase();
  if (!l || ['text', 'txt', 'md', 'markdown', 'csv', 'mermaid', 'plaintext'].includes(l) || code.length > 60000) return escapeHtml(code);
  const { re, cls } = lexer(l);
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    if (m[0] === '') { re.lastIndex += 1; continue; }
    out += escapeHtml(code.slice(last, m.index));
    let idx = -1;
    for (let i = 1; i < m.length; i += 1) { if (m[i] !== undefined) { idx = i - 1; break; } }
    out += idx >= 0 ? '<span class="tok-' + cls[idx] + '">' + escapeHtml(m[0]) + '</span>' : escapeHtml(m[0]);
    last = m.index + m[0].length;
  }
  return out + escapeHtml(code.slice(last));
}

const DL_ICON =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3.5v9M6.5 9.5 10 13l3.5-3.5M4 16h12"/></svg>';

/* ---------------- inline ---------------- */

function inline(text) {
  let out = escapeHtml(text);

  out = out.replace(/`([^`]+)`/g, (_, code) => '<code>' + code + '</code>');
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, '');
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, (_, label, href) => {
    const safe = /^https?:\/\//i.test(href) ? href : '#';
    return '<a href="' + safe.replace(/"/g, '&quot;') + '" target="_blank" rel="noreferrer">' + label + '</a>';
  });
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^\w*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  out = out.replace(/(^|[^\w_])_([^_\n]+)_/g, '$1<em>$2</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  out = out.replace(/^\[( |x|X)\]\s+/, (_, c) => '<input type="checkbox" disabled' + (c.trim() ? ' checked' : '') + '> ');
  return out;
}

/* ---------------- blocks ---------------- */

function codeBlock(lang, code) {
  const key = (lang || '').toLowerCase();
  const label = LABELS[key] || (lang ? lang.toUpperCase() : 'Code');
  const clean = code.replace(/\n$/, '');
  return '<div class="code-card" data-lang="' + escapeHtml(key) + '">' +
    '<div class="code-head"><span class="code-lang">' + escapeHtml(label) + '</span>' +
      '<span class="code-tools">' +
        '<button type="button" class="code-copy" data-download title="Download as a file">' + DL_ICON + '<span>Download</span></button>' +
        '<button type="button" class="code-copy" data-copy>' + COPY_ICON + '<span>Copy</span></button>' +
      '</span>' +
    '</div>' +
    '<pre><code' + (lang ? ' class="language-' + escapeHtml(lang) + '"' : '') + '>' +
      highlight(clean, key) + '</code></pre>' +
  '</div>';
}

function tableBlock(head, rows) {
  const cells = (row, tag) => row.map((cell) => '<' + tag + '>' + inline(cell.trim()) + '</' + tag + '>').join('');
  return '<div class="table-wrap"><table><thead><tr>' + cells(head, 'th') + '</tr></thead><tbody>' +
    rows.map((row) => '<tr>' + cells(row, 'td') + '</tr>').join('') +
    '</tbody></table></div>';
}

function render(source) {
  if (!source) return '';
  const text = String(source).replace(/\r\n?/g, '\n');

  // Fenced code is pulled out first so nothing inside it is reformatted.
  const blocks = [];
  const hold = (lang, code) => {
    blocks.push(codeBlock(lang, code));
    return '\u0000BLOCK' + (blocks.length - 1) + '\u0000';
  };

  const fence = /^```([\w+-]*)[ \t]*\r?\n([\s\S]*?)^```[ \t]*$/gm;
  let withPlaceholders = '';
  let cursor = 0;
  let match;
  while ((match = fence.exec(text))) {
    withPlaceholders += text.slice(cursor, match.index) + hold(match[1], match[2]);
    cursor = fence.lastIndex;
  }

  // While streaming, the closing fence has not arrived yet: render the open
  // block as code instead of leaking it into the prose.
  let tail = text.slice(cursor);
  const openFence = tail.search(/^```([\w+-]*)[ \t]*\r?\n/m);
  if (openFence >= 0) {
    const rest = tail.slice(openFence);
    const opened = rest.match(/^```([\w+-]*)[ \t]*\r?\n([\s\S]*)$/m);
    withPlaceholders += tail.slice(0, openFence) + hold(opened ? opened[1] : '', opened ? opened[2] : '');
    tail = '';
  }
  withPlaceholders += tail;

  const lines = withPlaceholders.split('\n');
  const out = [];
  let i = 0;

  const flushParagraph = (buffer) => {
    if (!buffer.length) return;
    out.push('<p>' + buffer.map((l) => inline(l)).join('<br>') + '</p>');
    buffer.length = 0;
  };

  let paragraph = [];

  while (i < lines.length) {
    const line = lines[i];

    const blockMatch = line.match(/^\u0000BLOCK(\d+)\u0000$/);
    if (blockMatch) {
      flushParagraph(paragraph);
      out.push(blocks[Number(blockMatch[1])]);
      i += 1;
      continue;
    }

    if (!line.trim()) {
      flushParagraph(paragraph);
      i += 1;
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph(paragraph);
      const level = Math.min(heading[1].length + 1, 6);
      out.push('<h' + level + '>' + inline(heading[2].trim()) + '</h' + level + '>');
      i += 1;
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      flushParagraph(paragraph);
      out.push('<hr>');
      i += 1;
      continue;
    }

    // tables
    if (/\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
      flushParagraph(paragraph);
      const split = (row) => row.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|');
      const head = split(line);
      const rows = [];
      i += 2;
      while (i < lines.length && /\|/.test(lines[i]) && lines[i].trim()) {
        rows.push(split(lines[i]));
        i += 1;
      }
      out.push(tableBlock(head, rows));
      continue;
    }

    // blockquote
    if (/^>\s?/.test(line)) {
      flushParagraph(paragraph);
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      out.push('<blockquote>' + render(quote.join('\n')) + '</blockquote>');
      continue;
    }

    // lists
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      flushParagraph(paragraph);
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
        const itemLines = [lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '')];
        i += 1;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) &&
               !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          itemLines.push(lines[i].trim());
          i += 1;
        }
        items.push('<li>' + itemLines.map((l) => inline(l)).join('<br>') + '</li>');
        // nested list directly under this item
        if (i < lines.length && /^\s+([-*+]|\d+[.)])\s+/.test(lines[i])) {
          const nested = [];
          const nestedOrdered = /^\s*\d+[.)]\s+/.test(lines[i]);
          while (i < lines.length && /^\s+([-*+]|\d+[.)])\s+/.test(lines[i])) {
            nested.push('<li>' + inline(lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '')) + '</li>');
            i += 1;
          }
          items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/,
            (nestedOrdered ? '<ol>' : '<ul>') + nested.join('') + (nestedOrdered ? '</ol>' : '</ul>') + '</li>');
        }
      }
      out.push((ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>'));
      continue;
    }

    paragraph.push(line);
    i += 1;
  }

  flushParagraph(paragraph);
  return out.join('');
}

/* ---------------- copy buttons ---------------- */

function wireCopy(root) {
  wireDownload(root);
  root.querySelectorAll('[data-copy]').forEach((button) => {
    if (button.dataset.wired) return;
    button.dataset.wired = '1';
    button.addEventListener('click', async () => {
      const code = button.closest('.code-card').querySelector('code');
      const text = code ? code.textContent : '';
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (e) {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        area.remove();
      }
      if (!ok) return;
      button.classList.add('is-copied');
      button.innerHTML = CHECK_ICON + '<span>Copied</span>';
      setTimeout(() => {
        button.classList.remove('is-copied');
        button.innerHTML = COPY_ICON + '<span>Copy</span>';
      }, 1600);
    });
  });
}

function wireDownload(root) {
  root.querySelectorAll('[data-download]').forEach((button) => {
    if (button.dataset.wired) return;
    button.dataset.wired = '1';
    button.addEventListener('click', () => {
      const card = button.closest('.code-card');
      const code = card.querySelector('code').textContent;
      const lang = card.dataset.lang;
      const ext = EXT[lang] || 'txt';
      const name = ext === 'Dockerfile' ? 'Dockerfile' : 'snippet.' + ext;
      const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (window.Shell) Shell.flash('Downloaded ' + name);
    });
  });
}

window.Markdown = { render, wireCopy, wireDownload, escapeHtml, highlight, EXT };

})();
