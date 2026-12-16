import { badge } from '../app.js';
import { loadAll, showLoadError, todayOf, holidayDates, classLabel, store, withSavedPayments } from '../data.js';
import { escapeHtml, initials, formatDate, formatMonth, formatPKR, formatPercent } from '../lib/format.js';
import { computeVoucher } from '../lib/fees.js';
import { schoolDays, buildRegister, attendanceStats } from '../lib/attendance.js';
import { resultFor, rankResults, ordinal } from '../lib/grades.js';

const $ = (id) => document.getElementById(id);

async function init() {
  const [school, classes, students, teachers, fees, exams] = await loadAll(['school', 'classes', 'students', 'teachers', 'fees', 'exams']);
  const id = new URLSearchParams(location.search).get('id') || students[0].id;
  const student = students.find((s) => s.id === id);
  if (!student) {
    $('student-title').textContent = 'Student not found';
    $('crumb-name').textContent = 'Not found';
    $('profile').innerHTML = `<p class="card empty">No student has the id "${escapeHtml(id)}". <a href="students.html">Back to the student list</a>.</p>`;
    return;
  }
  const today = todayOf(school);
  const klass = classes.find((c) => c.id === student.classId);
  const classTeacher = teachers.find((t) => t.id === klass.classTeacherId);
  document.title = `${student.name}, ${classLabel(klass)} | School Admin`;
  $('student-title').textContent = student.name;
  $('crumb-name').textContent = student.name;
  $('student-subtitle').textContent = `${classLabel(klass)} · Roll no ${student.rollNo} · Admission no ${student.admissionNo}`;
  $('profile-avatar').textContent = initials(student.name);
  $('profile-title').textContent = student.name;
  $('profile-meta').textContent = `${student.gender === 'Male' ? 'Son' : 'Daughter'} of ${student.fatherName}`;
  $('profile-tags').innerHTML = [
    badge(student.status),
    `<span class="badge">${escapeHtml(classLabel(klass))}</span>`,
    student.transport ? '<span class="badge badge-info">School transport</span>' : '',
    student.discount ? `<span class="badge badge-warning">${escapeHtml(student.discount.type)} ${student.discount.percent}%</span>` : '',
  ].join(' ');

  const details = [
    ['Date of birth', formatDate(student.dob)],
    ['Blood group', student.bloodGroup],
    ['Admission date', formatDate(student.admissionDate)],
    ['Class teacher', classTeacher ? classTeacher.name : '-'],
    ['Room', klass.room],
    ['Father name', student.fatherName],
    ['Guardian phone', student.guardianPhone],
    ['Guardian email', student.guardianEmail || '-'],
    ['Address', student.address],
  ];
  if (student.leftOn) details.push(['Left school on', formatDate(student.leftOn)]);
  $('profile-details').innerHTML = details.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${escapeHtml(dd)}</dd></div>`).join('');

  // Fees
  const vouchers = withSavedPayments(fees.vouchers).filter((v) => v.studentId === id).map((v) => computeVoucher(v, school.feePolicy, today)).reverse();
  $('fee-history').innerHTML = vouchers.length ? vouchers.map((v) => `<tr>
    <td class="mono">${escapeHtml(v.id)}</td><td class="nowrap">${formatMonth(v.month)}</td><td class="nowrap">${formatDate(v.dueDate)}</td>
    <td class="num">${formatPKR(v.total)}</td><td>${badge(v.status)}</td>
    <td><a href="challan.html?id=${encodeURIComponent(v.id)}">Challan</a></td></tr>`).join('') : '<tr><td colspan="6" class="empty">No fee vouchers.</td></tr>';
  if (vouchers[0]) $('link-challan').href = `challan.html?id=${encodeURIComponent(vouchers[0].id)}`;

  // Attendance this month
  const [y, m] = today.split('-').map(Number);
  const days = schoolDays(y, m, { weekends: school.weekends, holidays: holidayDates(school) }).filter((d) => d <= today);
  const register = buildRegister([student], days, { today, overrides: store.get('attendance', {}) });
  const stats = attendanceStats(Object.values(register[0].marks));
  $('attendance-month').textContent = `${formatMonth(today.slice(0, 7))}, ${days.length} school days so far`;
  const low = stats.percent !== null && stats.percent < school.attendanceThreshold;
  $('attendance-summary').innerHTML = student.status !== 'active' ? '<p class="muted">Not on the roll this month.</p>' : `
    <div class="meter-row"><span>Attendance</span><strong class="${low ? 'low' : ''}">${formatPercent(stats.percent)}</strong>
      <div class="progress"><span style="width: ${stats.percent || 0}%"></span></div></div>
    <dl class="dl-grid compact">
      <div><dt>Present</dt><dd>${stats.present}</dd></div><div><dt>Late</dt><dd>${stats.late}</dd></div>
      <div><dt>Absent</dt><dd>${stats.absent}</dd></div><div><dt>Leave</dt><dd>${stats.leave}</dd></div>
    </dl>
    ${low ? `<p class="low">Below the ${school.attendanceThreshold}% attendance rule.</p>` : ''}
    <p><a href="attendance.html?class=${encodeURIComponent(klass.id)}">Open the class register</a></p>`;

  // Latest result
  const latest = [...exams.exams].reverse().find((e) => exams.marks.some((r) => r.examId === e.id && r.studentId === id));
  if (!latest) {
    $('result-summary').innerHTML = '<p class="muted">No exam results yet.</p>';
    $('link-report').setAttribute('aria-disabled', 'true');
    return;
  }
  const subjects = exams.schemes[exams.classSchemes[klass.id]];
  const classmates = students.filter((s) => s.classId === klass.id);
  const ranked = rankResults(exams.marks
    .filter((r) => r.examId === latest.id && classmates.some((s) => s.id === r.studentId))
    .map((r) => ({ id: r.studentId, result: resultFor(r.marks, subjects) })));
  const mine = ranked.find((r) => r.id === id);
  $('result-exam').textContent = latest.name;
  $('link-report').href = `report-card.html?student=${encodeURIComponent(id)}&exam=${encodeURIComponent(latest.id)}`;
  $('result-summary').innerHTML = `
    <dl class="dl-grid compact">
      <div><dt>Marks</dt><dd>${mine.result.obtained} / ${mine.result.total}</dd></div>
      <div><dt>Percentage</dt><dd>${formatPercent(mine.result.percentage, 2)}</dd></div>
      <div><dt>Grade</dt><dd>${mine.result.grade}</dd></div>
      <div><dt>Position</dt><dd>${mine.position ? `${ordinal(mine.position)} of ${ranked.length}` : '-'}</dd></div>
    </dl>
    <p>${badge(mine.result.passed ? 'pass' : 'fail')} ${mine.result.passed ? '' : `<span class="muted">Failed in ${escapeHtml(mine.result.failedSubjects.join(', '))}</span>`}</p>
    <p><a href="${$('link-report').getAttribute('href')}">View report card</a></p>`;
}

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-action="print"]')) window.print();
});

init().catch(showLoadError);
