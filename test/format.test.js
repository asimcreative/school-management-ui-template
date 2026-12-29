import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPKR, formatPercent, parseDate, toISODate, formatDate, formatMonth,
  daysBetween, initials, escapeHtml, numberToWords, rupeesInWords,
} from '../assets/js/lib/format.js';

test('formatPKR uses Rs and thousands separators', () => {
  assert.equal(formatPKR(12500), 'Rs 12,500');
  assert.equal(formatPKR(0), 'Rs 0');
  assert.equal(formatPKR(1250000), 'Rs 1,250,000');
  assert.equal(formatPKR(-500), '-Rs 500');
  assert.equal(formatPKR('3200'), 'Rs 3,200');
  assert.equal(formatPKR(undefined), 'Rs 0');
  assert.equal(formatPKR(99.6), 'Rs 100');
});

test('formatPercent handles empty values', () => {
  assert.equal(formatPercent(92.456), '92.5%');
  assert.equal(formatPercent(80, 0), '80%');
  assert.equal(formatPercent(null), '-');
  assert.equal(formatPercent(NaN), '-');
});

test('parseDate reads ISO dates as local dates and rejects bad input', () => {
  const date = parseDate('2026-12-16');
  assert.equal(date.getFullYear(), 2026);
  assert.equal(date.getMonth(), 11);
  assert.equal(date.getDate(), 16);
  assert.equal(parseDate('2026-02-30'), null);
  assert.equal(parseDate('16/12/2026'), null);
  assert.equal(parseDate(''), null);
  assert.equal(parseDate('2026-00-10'), null);
  assert.equal(parseDate('2026-01-00'), null);
  assert.equal(parseDate('0026-05-01').getFullYear(), 26);
  assert.equal(toISODate(new Date(2026, 0, 5)), '2026-01-05');
});

test('formatDate and formatMonth', () => {
  assert.equal(formatDate('2026-12-16'), '16 Dec 2026');
  assert.equal(formatDate('nope'), '-');
  assert.equal(formatMonth('2026-12'), 'December 2026');
  assert.equal(formatMonth('bad'), '-');
  assert.equal(formatMonth('2026-13'), '-');
  assert.equal(formatMonth('2026-00'), '-');
});

test('daysBetween counts whole calendar days', () => {
  assert.equal(daysBetween('2026-12-10', '2026-12-16'), 6);
  assert.equal(daysBetween('2026-12-16', '2026-12-10'), -6);
  assert.equal(daysBetween('2026-02-27', '2026-03-02'), 3);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
});

test('initials and escapeHtml', () => {
  assert.equal(initials('Ayesha Khan'), 'AK');
  assert.equal(initials('muhammad ali raza'), 'MA');
  assert.equal(initials(''), '');
  assert.equal(escapeHtml('<b>"Ali" & \'Sara\'</b>'), '&lt;b&gt;&quot;Ali&quot; &amp; &#39;Sara&#39;&lt;/b&gt;');
  assert.equal(escapeHtml(null), '');
});

test('numberToWords uses the lakh and crore system', () => {
  assert.equal(numberToWords(0), 'Zero');
  assert.equal(numberToWords(7), 'Seven');
  assert.equal(numberToWords(15), 'Fifteen');
  assert.equal(numberToWords(40), 'Forty');
  assert.equal(numberToWords(101), 'One Hundred One');
  assert.equal(numberToWords(12500), 'Twelve Thousand Five Hundred');
  assert.equal(numberToWords(100000), 'One Lakh');
  assert.equal(numberToWords(125000), 'One Lakh Twenty Five Thousand');
  assert.equal(numberToWords(25075300), 'Two Crore Fifty Lakh Seventy Five Thousand Three Hundred');
  assert.equal(numberToWords(1500.9), 'One Thousand Five Hundred');
  assert.equal(rupeesInWords(4350), 'Four Thousand Three Hundred Fifty Rupees Only');
});
