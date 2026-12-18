import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, search, filterBy, sortBy, paginate, pageList, compareValues, csvCell, toCsv } from '../assets/js/lib/table.js';

const rows = [
  { id: 'S-3', name: 'Zainab Qureshi', klass: '5', section: 'A', roll: 12, fee: 4500 },
  { id: 'S-1', name: 'Ali Raza', klass: '10', section: 'B', roll: 3, fee: '' },
  { id: 'S-2', name: 'Ayesha Khan', klass: '5', section: 'B', roll: 7, fee: 3800 },
  { id: 'S-4', name: 'Hamza Ali', klass: '10', section: 'A', roll: 3, fee: 6200 },
];

test('normalize removes accents and case', () => {
  assert.equal(normalize('  Ãyèsha  '), 'ayesha');
  assert.equal(normalize(null), '');
});

test('search matches every word across fields', () => {
  assert.deepEqual(search(rows, 'ali', ['name']).map((r) => r.id), ['S-1', 'S-4']);
  assert.deepEqual(search(rows, 'ali 10', ['name', 'klass']).map((r) => r.id), ['S-1', 'S-4']);
  assert.deepEqual(search(rows, 'hamza B', ['name', 'section']).map((r) => r.id), []);
  assert.deepEqual(search(rows, 'S-2', [(r) => r.id]).map((r) => r.id), ['S-2']);
  assert.equal(search(rows, '   ', ['name']).length, 4);
});

test('filterBy ignores empty and "all" values', () => {
  assert.deepEqual(filterBy(rows, { klass: '5' }).map((r) => r.id), ['S-3', 'S-2']);
  assert.deepEqual(filterBy(rows, { klass: '10', section: 'A' }).map((r) => r.id), ['S-4']);
  assert.equal(filterBy(rows, { klass: 'all', section: '' }).length, 4);
});

test('sortBy is stable, numeric aware and keeps empty values last', () => {
  assert.deepEqual(sortBy(rows, 'name').map((r) => r.id), ['S-1', 'S-2', 'S-4', 'S-3']);
  assert.deepEqual(sortBy(rows, 'klass').map((r) => r.id), ['S-3', 'S-2', 'S-1', 'S-4']);
  assert.deepEqual(sortBy(rows, 'roll').map((r) => r.id), ['S-1', 'S-4', 'S-2', 'S-3']);
  assert.deepEqual(sortBy(rows, 'fee', 'desc').map((r) => r.id), ['S-4', 'S-3', 'S-2', 'S-1']);
  assert.deepEqual(sortBy(rows, 'fee', 'asc').map((r) => r.id), ['S-2', 'S-3', 'S-4', 'S-1']);
  assert.deepEqual(sortBy(rows, (r) => r.name.length).map((r) => r.id), ['S-1', 'S-4', 'S-2', 'S-3']);
  assert.equal(compareValues('', 'a'), 1);
  assert.equal(compareValues('Class 2', 'Class 10') < 0, true);
});

test('paginate clamps the page and reports the range', () => {
  const list = Array.from({ length: 23 }, (_, i) => i + 1);
  assert.deepEqual(paginate(list, 1, 10), { items: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], page: 1, pages: 3, total: 23, from: 1, to: 10 });
  const last = paginate(list, 9, 10);
  assert.equal(last.page, 3);
  assert.deepEqual(last.items, [21, 22, 23]);
  assert.equal(last.from, 21);
  assert.equal(paginate(list, 'x', 10).page, 1);
  assert.deepEqual(paginate([], 1, 10), { items: [], page: 1, pages: 1, total: 0, from: 0, to: 0 });
});

test('pageList inserts gaps', () => {
  assert.deepEqual(pageList(1, 1), [1]);
  assert.deepEqual(pageList(1, 4), [1, 2, null, 4]);
  assert.deepEqual(pageList(5, 10), [1, null, 4, 5, 6, null, 10]);
  assert.deepEqual(pageList(10, 10), [1, null, 9, 10]);
  assert.deepEqual(pageList(2, 3), [1, 2, 3]);
});

test('csvCell quotes cells and defuses spreadsheet formulas', () => {
  assert.equal(csvCell('Ali "Shah"'), '"Ali ""Shah"""');
  assert.equal(csvCell(null), '""');
  assert.equal(csvCell('=HYPERLINK("http://x","y")'), `"'=HYPERLINK(""http://x"",""y"")"`);
  assert.equal(csvCell('@SUM(A1)'), `"'@SUM(A1)"`);
  assert.equal(csvCell('-2+3+cmd'), `"'-2+3+cmd"`);
  assert.equal(csvCell('\t=1'), `"'\t=1"`);
  assert.equal(csvCell('+92 300 0000000'), '"+92 300 0000000"');
  assert.equal(csvCell('-500'), '"-500"');
  assert.equal(csvCell(12), '"12"');
});

test('toCsv joins rows with CRLF', () => {
  assert.equal(toCsv([['a', 'b'], ['=1', 2]]), `"a","b"\r\n"'=1","2"`);
});
