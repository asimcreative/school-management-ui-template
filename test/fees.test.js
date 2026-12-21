import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemsTotal, discountFor, daysLate, lateFee, lateFeeCap, voucherStatus, computeVoucher, summarize } from '../assets/js/lib/fees.js';

const policy = { graceDays: 0, lateFeeFlat: 300, lateFeePerDay: 20, lateFeeCap: 1000 };
const voucher = {
  id: 'FV-2612-0001',
  dueDate: '2026-12-10',
  items: [
    { type: 'tuition', label: 'Tuition fee', amount: 6000 },
    { type: 'other', label: 'Computer lab', amount: 500 },
    { type: 'other', label: 'Transport', amount: 2500 },
  ],
  discountPercent: 10,
  discount: 0,
  paidOn: null,
};

test('itemsTotal adds whole rupees and ignores bad values', () => {
  assert.equal(itemsTotal(voucher.items), 9000);
  assert.equal(itemsTotal([{ amount: '1200' }, { amount: -50 }, { amount: 'x' }, { amount: 99.5 }]), 1300);
  assert.equal(itemsTotal(), 0);
});

test('discountFor applies the percentage to tuition only and never exceeds the subtotal', () => {
  assert.equal(discountFor(voucher), 600);
  assert.equal(discountFor({ ...voucher, discount: 250 }), 850);
  assert.equal(discountFor({ ...voucher, discountPercent: 0, discount: 50000 }), 9000);
  assert.equal(discountFor({ items: [{ type: 'tuition', amount: 5000 }], discountPercent: 150 }), 5000);
});

test('daysLate and lateFee follow the policy', () => {
  assert.equal(daysLate('2026-12-10', '2026-12-10'), 0);
  assert.equal(daysLate('2026-12-10', '2026-12-06'), 0);
  assert.equal(daysLate('2026-12-10', '2026-12-16'), 6);
  assert.equal(daysLate('2026-12-10', '2026-12-16', 3), 3);
  assert.equal(lateFee('2026-12-10', '2026-12-10', policy), 0);
  assert.equal(lateFee('2026-12-10', '2026-12-11', policy), 320);
  assert.equal(lateFee('2026-12-10', '2026-12-16', policy), 420);
  assert.equal(lateFee('2026-12-10', '2027-02-01', policy), 1000, 'capped');
  assert.equal(lateFee('2026-12-10', '2026-12-30'), 0, 'no policy, no late fee');
});

test('a policy without a late fee cap has no upper limit', () => {
  assert.equal(lateFeeCap(policy), 1000);
  assert.equal(lateFeeCap({ lateFeeCap: 0 }), 0);
  const { lateFeeCap: _cap, ...noCap } = policy;
  // JSON cannot hold Infinity, so data/school.json uses null or leaves the key out.
  for (const open of [noCap, { ...policy, lateFeeCap: null }, { ...policy, lateFeeCap: Infinity }]) {
    assert.equal(lateFeeCap(open), Infinity);
    const late = computeVoucher(voucher, open, '2027-03-20');
    assert.equal(late.lateFee, 300 + 20 * 100);
    assert.equal(late.maxPayable, null, 'no "at most" amount to print');
  }
});

test('voucherStatus', () => {
  assert.equal(voucherStatus(voucher, '2026-12-10'), 'unpaid');
  assert.equal(voucherStatus(voucher, '2026-12-11'), 'overdue');
  assert.equal(voucherStatus({ ...voucher, paidOn: '2026-12-14' }, '2026-12-20'), 'paid');
});

test('computeVoucher before, after and paid late', () => {
  const early = computeVoucher(voucher, policy, '2026-12-05');
  assert.equal(early.subtotal, 9000);
  assert.equal(early.discount, 600);
  assert.equal(early.payable, 8400);
  assert.equal(early.lateFee, 0);
  assert.equal(early.total, 8400);
  assert.equal(early.payableAfterDue, 8720);
  assert.equal(early.maxPayable, 9400);
  assert.equal(early.status, 'unpaid');

  const late = computeVoucher(voucher, policy, '2026-12-16');
  assert.equal(late.status, 'overdue');
  assert.equal(late.daysLate, 6);
  assert.equal(late.total, 8820);

  const paidLate = computeVoucher({ ...voucher, paidOn: '2026-12-12' }, policy, '2026-12-16');
  assert.equal(paidLate.status, 'paid');
  assert.equal(paidLate.lateFee, 340);
  assert.equal(paidLate.total, 8740);

  const graced = computeVoucher(voucher, { ...policy, graceDays: 5 }, '2026-12-14');
  assert.equal(graced.lateFee, 0);
  assert.equal(graced.payableAfterDue, 8720);
});

test('summarize totals by status', () => {
  const list = [
    computeVoucher(voucher, policy, '2026-12-16'),
    computeVoucher({ ...voucher, paidOn: '2026-12-08' }, policy, '2026-12-16'),
    computeVoucher({ ...voucher, dueDate: '2026-12-20' }, policy, '2026-12-16'),
  ];
  const summary = summarize(list);
  assert.equal(summary.count, 3);
  assert.equal(summary.paid, 1);
  assert.equal(summary.unpaid, 1);
  assert.equal(summary.overdue, 1);
  assert.equal(summary.billed, 25200);
  assert.equal(summary.collected, 8400);
  assert.equal(summary.outstanding, 8820 + 8400);
  assert.equal(summary.overdueAmount, 8820);
  assert.equal(Math.round(summary.collectionRate), 33);
  assert.equal(summarize([]).collectionRate, 0);
});
