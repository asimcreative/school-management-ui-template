// Fee voucher maths. Every amount is a whole number of rupees, so totals never
// pick up floating point noise.

import { daysBetween } from './format.js';

export const DEFAULT_POLICY = Object.freeze({
  graceDays: 0, // days after the due date before late fee starts
  lateFeeFlat: 0, // charged once the voucher becomes late
  lateFeePerDay: 0, // charged for every late day
  lateFeeCap: Infinity, // the most late fee one voucher can carry; null (for JSON) also means no cap
});

const rupees = (value) => Math.max(0, Math.round(Number(value) || 0));

export function itemsTotal(items = []) {
  return items.reduce((sum, item) => sum + rupees(item.amount), 0);
}

// Discount can be a fixed amount, a percentage of the tuition fee, or both.
// It never exceeds the subtotal.
export function discountFor(voucher) {
  const subtotal = itemsTotal(voucher.items);
  const tuition = (voucher.items || []).filter((item) => item.type === 'tuition').reduce((sum, item) => sum + rupees(item.amount), 0);
  const percent = Math.min(100, Math.max(0, Number(voucher.discountPercent) || 0));
  const amount = rupees(voucher.discount) + Math.round((tuition * percent) / 100);
  return Math.min(amount, subtotal);
}

export function daysLate(dueDate, onDate, graceDays = 0) {
  return Math.max(0, daysBetween(dueDate, onDate) - Math.max(0, Number(graceDays) || 0));
}

// Upper limit for the late fee of one voucher. No limit is Infinity, or null
// in JSON, which cannot hold Infinity.
export function lateFeeCap(policy = DEFAULT_POLICY) {
  const cap = policy?.lateFeeCap ?? Infinity;
  return cap === Infinity ? Infinity : rupees(cap);
}

export function lateFee(dueDate, onDate, policy = DEFAULT_POLICY) {
  const rules = { ...DEFAULT_POLICY, ...policy };
  const days = daysLate(dueDate, onDate, rules.graceDays);
  if (days === 0) return 0;
  const fee = rupees(rules.lateFeeFlat) + rupees(rules.lateFeePerDay) * days;
  return Math.min(fee, lateFeeCap(rules));
}

// 'paid' | 'overdue' | 'unpaid'
export function voucherStatus(voucher, today) {
  if (voucher.paidOn) return 'paid';
  return daysBetween(voucher.dueDate, today) > 0 ? 'overdue' : 'unpaid';
}

// Everything a list row or a printed challan needs.
export function computeVoucher(voucher, policy, today) {
  const subtotal = itemsTotal(voucher.items);
  const discount = discountFor(voucher);
  const payable = subtotal - discount;
  const status = voucherStatus(voucher, today);
  const chargeDate = voucher.paidOn || today;
  const late = lateFee(voucher.dueDate, chargeDate, policy);
  const rules = { ...DEFAULT_POLICY, ...policy };
  const cap = lateFeeCap(rules);
  return {
    ...voucher,
    subtotal,
    discount,
    payable,
    lateFee: late,
    total: payable + late,
    payableAfterDue: payable + lateFee(voucher.dueDate, nextDay(voucher.dueDate, rules.graceDays + 1), policy),
    maxPayable: cap === Infinity ? null : payable + cap,
    status,
    daysLate: status === 'paid' && !late ? 0 : daysLate(voucher.dueDate, chargeDate, rules.graceDays),
  };
}

function nextDay(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// Totals for a set of computed vouchers.
export function summarize(computed) {
  const summary = { count: computed.length, billed: 0, collected: 0, outstanding: 0, overdueAmount: 0, lateFees: 0, paid: 0, unpaid: 0, overdue: 0 };
  for (const voucher of computed) {
    summary.billed += voucher.payable;
    summary[voucher.status] += 1;
    if (voucher.status === 'paid') {
      summary.collected += voucher.total;
      summary.lateFees += voucher.lateFee;
    } else {
      summary.outstanding += voucher.total;
      if (voucher.status === 'overdue') summary.overdueAmount += voucher.total;
    }
  }
  summary.collectionRate = summary.billed ? (summary.collected / (summary.collected + summary.outstanding)) * 100 : 0;
  return summary;
}
