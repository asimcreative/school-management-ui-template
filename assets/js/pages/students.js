import { badge, initSortHeaders, renderPagination, fillSelect, readParams, writeParams } from '../app.js';
import { loadAll, showLoadError, todayOf, classLabel, withSavedPayments } from '../data.js';
import { escapeHtml, initials } from '../lib/format.js';
import { search, filterBy, sortBy, paginate } from '../lib/table.js';
import { voucherStatus } from '../lib/fees.js';

const $ = (id) => document.getElementById(id);
const defaults = { q: '', class: '', gender: '', status: 'active', fee: '', sort: 'classOrder', dir: 'asc', page: 1, per: 10 };

async function init() {
  const [school, classes, students, fees] = await loadAll(['school', 'classes', 'students', 'fees']);
  const today = todayOf(school);
  const month = fees.months[fees.months.length - 1];
  const classById = new Map(classes.map((c) => [c.id, c]));
  const feeByStudent = new Map(withSavedPayments(fees.vouchers).filter((v) => v.month === month).map((v) => [v.studentId, voucherStatus(v, today)]));

  const rows = students.map((s) => ({
    ...s,
    classLabel: classLabel(classById.get(s.classId)),
    classOrder: classById.get(s.classId).gradeOrder * 10 + (s.classId.endsWith('B') ? 1 : 0) + s.rollNo / 100,
    feeStatus: feeByStudent.get(s.id) || '',
  }));

  const state = readParams(defaults);
  const form = $('student-filters');
  fillSelect($('f-class'), classes.map((c) => ({ value: c.id, label: classLabel(c) })), state.class);
  $('f-q').value = state.q;
  $('f-gender').value = state.gender;
  $('f-status').value = state.status;
  $('f-fee').value = state.fee;
  $('per-page').value = String(state.per);
  $('f-fee').previousElementSibling.textContent = `Fee (${new Date(`${month}-01T00:00:00`).toLocaleString('en-PK', { month: 'long' })})`;

  let current = [];
  const render = () => {
    let list = search(rows, state.q, ['name', 'fatherName', 'admissionNo', 'id']);
    list = filterBy(list, { classId: state.class, gender: state.gender, status: state.status, feeStatus: state.fee });
    list = sortBy(list, state.sort, state.dir);
    current = list;
    const view = paginate(list, state.page, state.per);
    state.page = view.page;
    $('students-body').innerHTML = view.items.length ? view.items.map((s) => `<tr>
      <td><div class="person"><span class="avatar" aria-hidden="true">${escapeHtml(initials(s.name))}</span><div><a href="student.html?id=${encodeURIComponent(s.id)}">${escapeHtml(s.name)}</a><small>${escapeHtml(s.admissionNo)}</small></div></div></td>
      <td class="nowrap">${escapeHtml(s.classLabel)}</td>
      <td class="num">${s.rollNo}</td>
      <td>${escapeHtml(s.fatherName)}</td>
      <td class="nowrap">${escapeHtml(s.guardianPhone)}</td>
      <td>${s.feeStatus ? badge(s.feeStatus) : '<span class="muted">-</span>'}</td>
      <td>${badge(s.status)}</td>
    </tr>`).join('') : '<tr><td colspan="7" class="empty">No students match these filters.</td></tr>';
    $('students-count').textContent = view.total ? `Showing ${view.from} to ${view.to} of ${view.total} students` : 'No students found';
    $('students-subtitle').textContent = `${rows.filter((s) => s.status === 'active').length} active students in ${classes.length} sections, session ${school.session}`;
    renderPagination($('students-pages'), view, (page) => {
      state.page = page;
      render();
      $('students-table').scrollIntoView({ block: 'start' });
    });
    writeParams(state, defaults);
  };

  form.addEventListener('input', (event) => {
    const map = { 'f-q': 'q', 'f-class': 'class', 'f-gender': 'gender', 'f-status': 'status', 'f-fee': 'fee' };
    const key = map[event.target.id];
    if (!key) return;
    state[key] = event.target.value;
    state.page = 1;
    render();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  $('per-page').addEventListener('change', (event) => {
    state.per = Number(event.target.value);
    state.page = 1;
    render();
  });
  initSortHeaders($('students-table'), state, () => {
    state.page = 1;
    render();
  });

  $('export-csv').addEventListener('click', () => {
    const header = ['Admission no', 'Name', 'Class', 'Roll no', 'Father name', 'Guardian phone', 'Fee status', 'Status'];
    const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [header, ...current.map((s) => [s.admissionNo, s.name, s.classLabel, s.rollNo, s.fatherName, s.guardianPhone, s.feeStatus, s.status])].map((r) => r.map(cell).join(','));
    const url = URL.createObjectURL(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'students.csv' });
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });

  render();
}

init().catch(showLoadError);
