import { loadAll, showLoadError, todayOf, classLabel, withSavedPayments } from '../data.js';
import { escapeHtml, formatPKR, formatDate, formatMonth, rupeesInWords } from '../lib/format.js';
import { computeVoucher } from '../lib/fees.js';

const $ = (id) => document.getElementById(id);
const COPIES = ['Bank copy', 'School copy', 'Student copy'];

function copy(name, { school, voucher, student, klass, today }) {
  const policy = school.feePolicy;
  const items = voucher.items.map((item) => `<tr><td>${escapeHtml(item.label)}</td><td class="num">${formatPKR(item.amount)}</td></tr>`).join('');
  const discount = voucher.discount ? `<tr><td>${escapeHtml(voucher.discountLabel || 'Discount')}${voucher.discountPercent ? ` (${voucher.discountPercent}% of tuition)` : ''}</td><td class="num">-${formatPKR(voucher.discount)}</td></tr>` : '';
  return `<article class="challan" aria-label="${name}">
    <span class="challan-copy">${name}</span>
    <h2>${escapeHtml(school.name)}</h2>
    <p class="muted">${escapeHtml(school.campus)}, ${escapeHtml(school.address)}</p>
    <div class="bank">
      <strong>${escapeHtml(school.bank.name)}</strong><br>
      ${escapeHtml(school.bank.branch)} (code ${escapeHtml(school.bank.branchCode)})<br>
      A/C title: ${escapeHtml(school.bank.accountTitle)}<br>
      A/C no: <span class="mono">${escapeHtml(school.bank.accountNo)}</span>
    </div>
    <dl>
      <dt>Voucher no</dt><dd class="mono">${escapeHtml(voucher.id)}</dd>
      <dt>Fee month</dt><dd>${formatMonth(voucher.month)}</dd>
      <dt>Issue date</dt><dd>${formatDate(voucher.issueDate)}</dd>
      <dt>Due date</dt><dd>${formatDate(voucher.dueDate)}</dd>
      <dt>Student</dt><dd>${escapeHtml(student.name)}</dd>
      <dt>Father name</dt><dd>${escapeHtml(student.fatherName)}</dd>
      <dt>Class</dt><dd>${escapeHtml(classLabel(klass))}, roll no ${student.rollNo}</dd>
      <dt>Admission no</dt><dd>${escapeHtml(student.admissionNo)}</dd>
    </dl>
    <table>
      <thead><tr><th scope="col">Particulars</th><th scope="col" class="num">Amount</th></tr></thead>
      <tbody>${items}${discount}</tbody>
      <tfoot>
        <tr class="total-row"><th scope="row">Payable by due date</th><td class="num">${formatPKR(voucher.payable)}</td></tr>
        <tr><th scope="row">Payable after due date</th><td class="num">${formatPKR(voucher.payableAfterDue)}</td></tr>
        ${voucher.status === 'overdue' ? `<tr class="total-row"><th scope="row">Payable on ${formatDate(today)} (${voucher.daysLate} days late)</th><td class="num">${formatPKR(voucher.total)}</td></tr>` : ''}
      </tfoot>
    </table>
    <p class="words">${escapeHtml(rupeesInWords(voucher.payable))}</p>
    <p class="muted">After the due date add ${formatPKR(policy.lateFeePerDay)} for each further day${voucher.maxPayable === null ? '' : `, up to ${formatPKR(voucher.maxPayable)} in total`}.</p>
    ${voucher.status === 'paid' ? `<p><span class="paid-stamp">PAID ${formatDate(voucher.paidOn)}</span></p><p class="muted">Received through ${escapeHtml(voucher.paidVia || 'bank')}${voucher.lateFee ? `, including ${formatPKR(voucher.lateFee)} late fee` : ''}.</p>` : ''}
    <div class="stamp"><span>Depositor</span><span>Bank stamp and signature</span></div>
  </article>`;
}

async function init() {
  const [school, classes, students, fees] = await loadAll(['school', 'classes', 'students', 'fees']);
  const id = new URLSearchParams(location.search).get('id') || fees.vouchers[fees.vouchers.length - 1].id;
  const raw = withSavedPayments(fees.vouchers).find((v) => v.id === id);
  if (!raw) {
    $('challan-title').textContent = 'Voucher not found';
    $('challan').outerHTML = `<p class="card empty">No fee voucher has the number "${escapeHtml(id)}". <a href="fees.html">Back to fee vouchers</a>.</p>`;
    return;
  }
  const today = todayOf(school);
  const voucher = computeVoucher(raw, school.feePolicy, today);
  const student = students.find((s) => s.id === voucher.studentId);
  const klass = classes.find((c) => c.id === student.classId);
  document.title = `Fee challan ${voucher.id}, ${student.name} | School Admin`;
  $('crumb-voucher').textContent = voucher.id;
  $('challan-title').textContent = `Fee challan ${voucher.id}`;
  $('challan-subtitle').textContent = `${student.name}, ${classLabel(klass)} · ${formatMonth(voucher.month)} · ${voucher.status === 'paid' ? 'Paid' : `${formatPKR(voucher.total)} payable today`}`;
  $('challan-student').href = `student.html?id=${encodeURIComponent(student.id)}`;
  $('challan').innerHTML = COPIES.map((name) => copy(name, { school, voucher, student, klass, today })).join('');
}

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-action="print"]')) window.print();
});

init().catch(showLoadError);
