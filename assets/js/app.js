// App shell: navigation drawer on small screens, theme switch, top search
// and small UI helpers shared by the page modules.

import { escapeHtml } from './lib/format.js';
import { pageList } from './lib/table.js';

const root = document.documentElement;

/* Theme --------------------------------------------------------------- */

function applyTheme(theme) {
  root.setAttribute('data-theme', theme);
  for (const button of document.querySelectorAll('[data-action="toggle-theme"]')) {
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  }
}

function initTheme() {
  applyTheme(root.getAttribute('data-theme') || 'light');
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-action="toggle-theme"]')) return;
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem('rgs-theme', next);
    } catch {
      // Storage blocked: the theme still changes for this page view.
    }
  });
}

/* Navigation drawer ---------------------------------------------------- */

function initDrawer() {
  const sidebar = document.getElementById('sidebar');
  const opener = document.querySelector('[data-action="open-nav"]');
  if (!sidebar || !opener) return;
  const wide = window.matchMedia('(min-width: 1024px)');

  const close = (returnFocus = true) => {
    if (!root.classList.contains('nav-open')) return;
    root.classList.remove('nav-open');
    opener.setAttribute('aria-expanded', 'false');
    if (returnFocus) opener.focus();
  };
  const open = () => {
    root.classList.add('nav-open');
    opener.setAttribute('aria-expanded', 'true');
    sidebar.querySelector('a, button')?.focus();
  };

  opener.addEventListener('click', () => (root.classList.contains('nav-open') ? close() : open()));
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="close-nav"]')) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && root.classList.contains('nav-open')) close();
    // Keep keyboard focus inside the open drawer.
    if (event.key === 'Tab' && root.classList.contains('nav-open') && !wide.matches) {
      const items = [...sidebar.querySelectorAll('a, button')].filter((el) => el.offsetParent !== null);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
  wide.addEventListener('change', () => close(false));
}

/* Top search keeps the current query ------------------------------------ */

function initSearch() {
  const input = document.getElementById('top-search');
  if (!input) return;
  const q = new URLSearchParams(location.search).get('q');
  if (q && location.pathname.endsWith('students.html')) input.value = q;
}

/* Footer year ------------------------------------------------------------ */

function initYear() {
  for (const el of document.querySelectorAll('[data-year]')) el.textContent = String(new Date().getFullYear());
}

initTheme();
initDrawer();
initSearch();
initYear();

/* Helpers for page modules ------------------------------------------------ */

export function icon(name, extra = '') {
  return `<svg class="icon${extra ? ` ${extra}` : ''}" aria-hidden="true" focusable="false"><use href="assets/img/icons.svg#i-${name}"></use></svg>`;
}

const BADGES = {
  paid: ['success', 'Paid'],
  unpaid: ['info', 'Due'],
  overdue: ['danger', 'Overdue'],
  active: ['success', 'Active'],
  left: ['warning', 'Left'],
  pass: ['success', 'Pass'],
  fail: ['danger', 'Fail'],
};

export function badge(kind, text) {
  const [tone, label] = BADGES[kind] || ['', kind];
  return `<span class="badge${tone ? ` badge-${tone}` : ''}">${escapeHtml(text || label)}</span>`;
}

let toastRegion;
export function toast(message) {
  if (!toastRegion) {
    toastRegion = document.createElement('div');
    toastRegion.className = 'toast-region';
    toastRegion.setAttribute('role', 'status');
    toastRegion.setAttribute('aria-live', 'polite');
    document.body.append(toastRegion);
  }
  const item = document.createElement('p');
  item.className = 'toast';
  item.textContent = message;
  toastRegion.append(item);
  setTimeout(() => item.remove(), 3500);
}

// Renders numbered pagination buttons into a container and calls onPage(n).
export function renderPagination(container, { page, pages }, onPage) {
  if (!container) return;
  if (pages <= 1) {
    container.innerHTML = '';
    return;
  }
  const parts = [`<button type="button" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">${icon('chevron-left')}</button>`];
  for (const n of pageList(page, pages)) {
    if (n === null) parts.push('<span class="gap" aria-hidden="true">&hellip;</span>');
    else parts.push(`<button type="button" data-page="${n}" ${n === page ? 'aria-current="page"' : ''} aria-label="Page ${n}">${n}</button>`);
  }
  parts.push(`<button type="button" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page">${icon('chevron-right')}</button>`);
  container.innerHTML = parts.join('');
  container.onclick = (event) => {
    const button = event.target.closest('button[data-page]');
    if (button && !button.disabled) onPage(Number(button.dataset.page));
  };
}

// Wires sort buttons inside <th data-sort="key"> and keeps aria-sort in sync.
export function initSortHeaders(table, state, onChange) {
  const headers = [...table.querySelectorAll('th[data-sort]')];
  const sync = () => {
    for (const th of headers) {
      if (th.dataset.sort === state.sort) th.setAttribute('aria-sort', state.dir === 'desc' ? 'descending' : 'ascending');
      else th.removeAttribute('aria-sort');
    }
  };
  for (const th of headers) {
    th.querySelector('button')?.addEventListener('click', () => {
      if (state.sort === th.dataset.sort) state.dir = state.dir === 'asc' ? 'desc' : 'asc';
      else {
        state.sort = th.dataset.sort;
        state.dir = 'asc';
      }
      sync();
      onChange();
    });
  }
  sync();
  return sync;
}

// Fills a <select> with options, keeping the first static option if any.
export function fillSelect(select, options, value) {
  const keep = [...select.querySelectorAll('option[data-static]')].map((o) => o.outerHTML).join('');
  select.innerHTML = keep + options.map((o) => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.label)}</option>`).join('');
  if (value !== undefined && [...select.options].some((o) => o.value === String(value))) select.value = String(value);
}

// Reads and writes simple page state in the query string.
export function readParams(defaults) {
  const params = new URLSearchParams(location.search);
  const state = { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (params.has(key)) state[key] = typeof defaults[key] === 'number' ? Number(params.get(key)) || defaults[key] : params.get(key);
  }
  return state;
}

export function writeParams(state, defaults) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) {
    if (value !== '' && value !== null && value !== undefined && String(value) !== String(defaults[key])) params.set(key, value);
  }
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : location.pathname);
}
