import { test } from 'node:test';
import assert from 'node:assert/strict';
import { niceMax, shortAmount, groupedBarChart } from '../assets/js/lib/chart.js';

test('niceMax rounds up to a readable limit', () => {
  assert.equal(niceMax(743000), 800000);
  assert.equal(niceMax(100), 100);
  assert.equal(niceMax(101), 120);
  assert.equal(niceMax(0.7), 0.8);
  assert.equal(niceMax(0), 1);
  assert.equal(niceMax(-5), 1);
});

test('shortAmount uses K, lakh and crore', () => {
  assert.equal(shortAmount(950), '950');
  assert.equal(shortAmount(12500), '12.5K');
  assert.equal(shortAmount(750000), '7.5L');
  assert.equal(shortAmount(200000), '2L');
  assert.equal(shortAmount(25000000), '2.5Cr');
});

test('groupedBarChart draws one bar per value with accessible labels', () => {
  const svg = groupedBarChart({
    title: 'Fees <monthly>',
    groups: [{ label: 'Nov', values: [100, 80] }, { label: 'Dec', values: [120, 0] }],
    series: [{ name: 'Billed', className: 'bar-billed' }, { name: 'Collected', className: 'bar-collected' }],
  });
  assert.match(svg, /^<svg class="chart" viewBox="0 0 640 260" role="img" aria-label="Fees &lt;monthly&gt;">/);
  assert.equal((svg.match(/<rect /g) || []).length, 4);
  assert.equal((svg.match(/class="bar-collected"/g) || []).length, 2);
  assert.match(svg, /<title>Dec, Collected: 0<\/title>/);
  assert.match(svg, />Nov<\/text>/);
  // zero value bars have zero height
  assert.match(svg, /height="0\.0"/);
});
