// Loads the demo data in /data. Swap these fetches for calls to your own API.

import { parseDate, toISODate } from './lib/format.js';

const cache = new Map();

export class FileProtocolError extends Error {
  constructor() {
    super('Browsers block loading data from file:// pages. Run "npm start" (or any static server) and open http://127.0.0.1:8080/ instead.');
    this.name = 'FileProtocolError';
  }
}

export function loadJSON(name) {
  if (location.protocol === 'file:') return Promise.reject(new FileProtocolError());
  if (!cache.has(name)) {
    const request = fetch(`data/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not load data/${name}.json (HTTP ${response.status}).`);
      return response.json();
    });
    request.catch(() => cache.delete(name));
    cache.set(name, request);
  }
  return cache.get(name);
}

export function loadAll(names) {
  return Promise.all(names.map(loadJSON));
}

// The demo is frozen on school.today so fee statuses and the attendance
// register look the same every day. Set "today" to null to use the real date.
export function todayOf(school) {
  return school.today || toISODate(new Date());
}

// Expands holiday ranges from school.json into a list of ISO dates.
export function holidayDates(school) {
  const dates = [];
  for (const range of school.holidays || []) {
    const start = parseDate(range.from);
    const end = parseDate(range.to || range.from);
    if (!start || !end) continue;
    for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) dates.push(toISODate(d));
  }
  return dates;
}

export function classLabel(klass) {
  return klass ? `${klass.grade} - ${klass.section}` : '-';
}

// Values saved in the browser by the demo (attendance marks, paid vouchers,
// timetable edits). Storage can be blocked, so every call is guarded.
export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(`rgs-${key}`);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`rgs-${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(`rgs-${key}`);
    } catch {
      // ignore
    }
  },
};

// Applies "mark as paid" actions saved in this browser on top of fees.json.
export function withSavedPayments(vouchers) {
  const paid = store.get('payments', {});
  return vouchers.map((voucher) => (paid[voucher.id] && !voucher.paidOn ? { ...voucher, ...paid[voucher.id] } : voucher));
}

// Shows a readable message at the top of <main> when data cannot be loaded.
export function showLoadError(error) {
  console.error(error);
  const main = document.querySelector('main');
  if (!main || main.querySelector('.load-error')) return;
  const box = document.createElement('p');
  box.className = 'load-error';
  box.setAttribute('role', 'alert');
  box.textContent = error instanceof FileProtocolError ? error.message : `Something went wrong while loading the demo data. ${error.message}`;
  const header = main.querySelector('.page-header');
  if (header) header.after(box);
  else main.prepend(box);
}
