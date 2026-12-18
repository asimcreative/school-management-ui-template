// Client-side list helpers: search, filter, sort, paginate and export plain arrays.

export function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Every word of the query must appear in at least one of the fields.
export function search(rows, query, fields) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return rows.slice();
  return rows.filter((row) => {
    const haystack = fields.map((field) => normalize(typeof field === 'function' ? field(row) : row[field])).join(' ');
    return words.every((word) => haystack.includes(word));
  });
}

// filters: { key: value }. Empty values ('' / null / undefined / 'all') are ignored.
export function filterBy(rows, filters) {
  const active = Object.entries(filters).filter(([, value]) => value !== '' && value !== null && value !== undefined && value !== 'all');
  if (!active.length) return rows.slice();
  return rows.filter((row) => active.every(([key, value]) => String(row[key]) === String(value)));
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function compareValues(a, b) {
  const emptyA = a === null || a === undefined || a === '';
  const emptyB = b === null || b === undefined || b === '';
  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return collator.compare(String(a), String(b));
}

// Stable sort. Empty values always go last, in both directions.
export function sortBy(rows, key, direction = 'asc') {
  const get = typeof key === 'function' ? key : (row) => row[key];
  const sign = direction === 'desc' ? -1 : 1;
  return rows
    .map((row, index) => ({ row, index, value: get(row) }))
    .sort((x, y) => {
      const emptyX = x.value === null || x.value === undefined || x.value === '';
      const emptyY = y.value === null || y.value === undefined || y.value === '';
      if (emptyX !== emptyY) return emptyX ? 1 : -1;
      return sign * compareValues(x.value, y.value) || x.index - y.index;
    })
    .map((entry) => entry.row);
}

export function paginate(rows, page = 1, perPage = 10) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, Math.floor(Number(page)) || 1), pages);
  const start = (current - 1) * perPage;
  const items = rows.slice(start, start + perPage);
  return {
    items,
    page: current,
    pages,
    total,
    from: total ? start + 1 : 0,
    to: start + items.length,
  };
}

// Page numbers to show, with null for a gap: [1, null, 4, 5, 6, null, 10]
export function pageList(current, pages, around = 1) {
  const list = [];
  for (let n = 1; n <= pages; n += 1) {
    if (n === 1 || n === pages || Math.abs(n - current) <= around) list.push(n);
    else if (list[list.length - 1] !== null) list.push(null);
  }
  return list;
}

// Spreadsheet apps run a cell that starts with =, +, -, @, tab or carriage
// return as a formula, so a name typed as "=HYPERLINK(...)" would run when the
// CSV is opened. Such cells get a leading apostrophe, except signed values
// that are clearly just numbers ("-500", "+92 300 0000000").
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^[+-][\d\s().-]*$/.test(text))) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

// CSV text (CRLF line endings, every cell quoted) for a header row and data rows.
export function toCsv(rows) {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
