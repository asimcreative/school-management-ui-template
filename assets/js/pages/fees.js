import { icon, badge, toast, initSortHeaders, renderPagination, fillSelect, readParams, writeParams } from '../app.js';
import { loadAll, showLoadError, todayOf, classLabel, store, withSavedPayments } from '../data.js';
import { escapeHtml, formatPKR, formatDate, formatMonth, formatPercent } from '../lib/format.js';
import { computeVoucher, lateFeeCap, summarize } from '../lib/fees.js';
import { search, filterBy, sortBy, paginate } from '../lib/table.js';

const $ = (id) => document.getElementById(id);

function kpi(iconName, label, value, note, accent = false) {
  return `<article class="card kpi"><span class="kpi-icon${accent ? ' accent' : ''}">${icon(iconName)}</span>
    <div><h2 class="kpi-label">${label}</h2><p class="kpi-value">${value}</p><p class="kpi-note">${note}</p></div></article>`;
}

async function init() {
  const [school, classes, students, fees] = await loadAll(['school', 'classes', 'students', 'fees']);
  const today = todayOf(school);
  const policy = school.feePolicy;
  const studentById = new Map(students.map((s) => [s.id, s]));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const defaults = { q: '', month: fees.months[fees.months.length - 1], class: '', status: '', sort: 'id', dir: 'asc', page: 1 };
  const state = readParams(defaults);

  fillSelect($('v-month'), [...fees.months].reverse().map((m) => ({ value: m, label: formatMonth(m) })), state.month);
  fillSelect($('v-class'), classes.map((c) => ({ value: c.id, label: classLabel(c) })), state.class);
  $('v-q').value = state.q;
  $('v-status').value = state.status;
  $('fee-policy').textContent = `Late fee: ${formatPKR(policy.lateFeeFlat)} once the due date has passed, plus ${formatPKR(policy.lateFeePerDay)} per late day${lateFeeCap(policy) === Infinity ? '' : `, up to ${formatPKR(policy.lateFeeCap)}`}. Figures as of ${formatDate(today)}.`;

  let rows = [];
  const build = () => {
    rows = withSavedPayments(fees.vouchers).map((v) => {
      const student = studentById.get(v.studentId);
      return {
        ...computeVoucher(v, policy, today),
        studentName: student.name,
        admissionNo: student.admissionNo,
        classId: student.classId,
        classLabel: classLabel(classById.get(student.classId)),
      };
    });
  };

  const render = () => {
    let list = filterBy(rows, { month: state.month, classId: state.class });
    const summary = summarize(list);
    list = search(list, state.q, ['studentName', 'id', 'admissionNo']);
    list = filterBy(list, { status: state.status });
    list = sortBy(list, state.sort, state.dir);

    const scope = state.month === 'all' ? 'all months' : formatMonth(state.month);
    $('fee-kpis').innerHTML = [
      kpi('receipt', 'Billed', formatPKR(summary.billed), `${summary.count} vouchers, ${scope}`),
      kpi('wallet', 'Collected', formatPKR(summary.collected), `${summary.paid} paid · ${formatPercent(summary.collectionRate, 0)} of the total due`),
      kpi('clock', 'Outstanding', formatPKR(summary.outstanding), `${summary.unpaid} vouchers not yet due`, true),
      kpi('alert', 'Overdue', formatPKR(summary.overdueAmount), `${summary.overdue} vouchers past the due date`, true),
    ].join('');
    $('fees-subtitle').textContent = `${school.name} · ${scope} · amounts in Pakistani rupees`;

    const view = paginate(list, state.page, 15);
    state.page = view.page;
    $('fee-body').innerHTML = view.items.length ? view.items.map((v) => `<tr>
      <td class="mono nowrap">${escapeHtml(v.id)}</td>
      <td><div class="person compact"><div><a href="student.html?id=${encodeURIComponent(v.studentId)}">${escapeHtml(v.studentName)}</a><small>${escapeHtml(v.classLabel)} · ${escapeHtml(v.admissionNo)}</small></div></div></td>
      <td class="nowrap">${formatDate(v.dueDate)}${v.status === 'overdue' ? `<br><small class="low">${v.daysLate} days late</small>` : ''}</td>
      <td class="num">${formatPKR(v.payable)}${v.discount ? `<br><small class="muted">${formatPKR(v.discount)} off</small>` : ''}</td>
      <td class="num">${v.lateFee ? formatPKR(v.lateFee) : '-'}</td>
      <td class="num"><strong>${formatPKR(v.total)}</strong></td>
      <td class="nowrap">${badge(v.status)}${v.paidOn ? ` <small class="muted">${formatDate(v.paidOn, { day: 'numeric', month: 'short' })}</small>` : ''}</td>
      <td class="no-print"><div class="row-actions"><a class="btn btn-sm" href="challan.html?id=${encodeURIComponent(v.id)}">Challan</a>${v.status === 'paid' ? '' : `<button type="button" class="btn btn-sm" data-pay="${escapeHtml(v.id)}">Mark paid</button>`}</div></td>
    </tr>`).join('') : '<tr><td colspan="8" class="empty">No vouchers match these filters.</td></tr>';
    const total = list.reduce((sum, v) => sum + v.total, 0);
    $('fee-foot').innerHTML = list.length ? `<tr><th scope="row" colspan="5">Total of ${list.length} vouchers</th><td class="num">${formatPKR(total)}</td><td colspan="2"></td></tr>` : '';
    $('fee-count').textContent = view.total ? `Showing ${view.from} to ${view.to} of ${view.total} vouchers` : 'No vouchers found';
    renderPagination($('fee-pages'), view, (page) => {
      state.page = page;
      render();
      $('fee-table').scrollIntoView({ block: 'start' });
    });
    writeParams(state, defaults);
  };

  $('fee-filters').addEventListener('input', (event) => {
    const map = { 'v-q': 'q', 'v-month': 'month', 'v-class': 'class', 'v-status': 'status' };
    if (!map[event.target.id]) return;
    state[map[event.target.id]] = event.target.value;
    state.page = 1;
    render();
  });
  $('fee-filters').addEventListener('submit', (event) => event.preventDefault());
  initSortHeaders($('fee-table'), state, () => {
    state.page = 1;
    render();
  });

  // Record a payment (saved in localStorage for the demo).
  const dialog = $('pay-dialog');
  let paying = null;
  $('fee-body').addEventListener('click', (event) => {
    const button = event.target.closest('[data-pay]');
    if (!button) return;
    paying = rows.find((v) => v.id === button.dataset.pay);
    $('pay-summary').innerHTML = `<strong>${escapeHtml(paying.studentName)}</strong>, voucher ${escapeHtml(paying.id)}: ${formatPKR(paying.total)}${paying.lateFee ? ` including ${formatPKR(paying.lateFee)} late fee` : ''}.`;
    $('pay-date').value = today;
    $('pay-date').max = today;
    dialog.returnValue = '';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue !== 'save' || !paying) return;
    const payments = store.get('payments', {});
    payments[paying.id] = { paidOn: $('pay-date').value || today, paidVia: $('pay-via').value };
    store.set('payments', payments);
    toast(`Voucher ${paying.id} marked as paid.`);
    const focusId = paying.id;
    paying = null;
    build();
    render();
    $('fee-body').querySelector(`a[href="challan.html?id=${encodeURIComponent(focusId)}"]`)?.focus();
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="print"]')) window.print();
  });

  build();
  render();
}

init().catch(showLoadError);
