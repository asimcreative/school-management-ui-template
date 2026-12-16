import { badge, fillSelect } from '../app.js';
import { loadAll, showLoadError, todayOf, holidayDates, classLabel, store } from '../data.js';
import { escapeHtml, formatDate, formatPercent } from '../lib/format.js';
import { resultFor, rankResults, ordinal, gradeFor, GRADE_SCALE } from '../lib/grades.js';
import { schoolDays, buildRegister, attendanceStats } from '../lib/attendance.js';

const $ = (id) => document.getElementById(id);

const REMARKS = {
  A1: 'Outstanding performance. Keep up the excellent work.',
  A: 'Excellent result. A little more practice will take you to the top grade.',
  B: 'Very good effort. Regular revision will improve the result further.',
  C: 'Good work. Focus on weaker subjects and complete homework on time.',
  D: 'Fair result. Needs steady effort and daily revision.',
  E: 'Passed, but needs much more effort. Please follow the study plan given in class.',
};

// School days from the start of the session (August) up to a date.
function daysUpTo(school, until) {
  const holidays = holidayDates(school);
  const end = new Date(Number(until.slice(0, 4)), Number(until.slice(5, 7)) - 1, 1);
  const days = [];
  for (let d = new Date(end.getMonth() >= 7 ? end.getFullYear() : end.getFullYear() - 1, 7, 1); d <= end; d.setMonth(d.getMonth() + 1)) {
    days.push(...schoolDays(d.getFullYear(), d.getMonth() + 1, { weekends: school.weekends, holidays }));
  }
  return days.filter((iso) => iso <= until);
}

async function init() {
  const [school, classes, students, teachers, exams] = await loadAll(['school', 'classes', 'students', 'teachers', 'exams']);
  const params = new URLSearchParams(location.search);
  const student = students.find((s) => s.id === params.get('student')) || students.find((s) => s.classId === '10-A');
  const available = exams.exams.filter((e) => exams.marks.some((r) => r.examId === e.id && r.studentId === student.id));
  if (!available.length) {
    $('report').innerHTML = `<p class="empty">No exam results for ${escapeHtml(student.name)} yet.</p>`;
    return;
  }
  let examId = available.some((e) => e.id === params.get('exam')) ? params.get('exam') : available[available.length - 1].id;
  fillSelect($('report-exam'), [...available].reverse().map((e) => ({ value: e.id, label: e.name })), examId);

  const klass = classes.find((c) => c.id === student.classId);
  const classTeacher = teachers.find((t) => t.id === klass.classTeacherId);
  const subjects = exams.schemes[exams.classSchemes[klass.id]];
  const classmates = new Set(students.filter((s) => s.classId === klass.id).map((s) => s.id));

  const render = () => {
    const exam = exams.exams.find((e) => e.id === examId);
    const ranked = rankResults(exams.marks
      .filter((r) => r.examId === examId && classmates.has(r.studentId))
      .map((r) => ({ id: r.studentId, result: resultFor(r.marks, subjects) })));
    const mine = ranked.find((r) => r.id === student.id);
    const { result } = mine;

    document.title = `Report card: ${student.name}, ${exam.name} | School Admin`;
    $('report-title').textContent = `Report card: ${student.name}`;
    $('crumb-report').textContent = student.name;
    $('report-subtitle').textContent = `${classLabel(klass)} · ${exam.name}`;
    $('report-school').textContent = school.name;
    $('report-address').textContent = `${school.campus}, ${school.address} · ${school.phone}`;
    $('report-exam-name').textContent = `${exam.name} · Session ${school.session}`;

    $('report-student').innerHTML = [
      ['Student name', student.name],
      ['Father name', student.fatherName],
      ['Class', classLabel(klass)],
      ['Roll no', String(student.rollNo)],
      ['Admission no', student.admissionNo],
      ['Date of birth', formatDate(student.dob)],
    ].map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${escapeHtml(dd)}</dd></div>`).join('');

    $('report-subjects').innerHTML = result.subjects.map((s) => `<tr>
      <th scope="row">${escapeHtml(s.name)}</th><td class="num">${s.total}</td>
      <td class="num${s.passed ? '' : ' sheet-fail'}">${s.absent ? 'Absent' : s.obtained}</td>
      <td class="num">${formatPercent(s.percentage, 1)}</td><td class="grade-chip">${s.grade}</td>
      <td>${s.passed ? gradeFor(s.percentage).remark : '<span class="sheet-fail">Failed</span>'}</td></tr>`).join('');
    $('report-total').innerHTML = `<tr><th scope="row">Grand total</th><td class="num">${result.total}</td><td class="num">${result.obtained}</td><td class="num">${formatPercent(result.percentage, 2)}</td><td class="grade-chip">${result.grade}</td><td>${badge(result.passed ? 'pass' : 'fail')}</td></tr>`;

    const days = daysUpTo(school, exam.held < todayOf(school) ? exam.held : todayOf(school));
    const register = buildRegister([student], days, { today: todayOf(school), overrides: store.get('attendance', {}) });
    const attendance = attendanceStats(Object.values(register[0].marks));

    $('report-summary').innerHTML = [
      ['Marks', `${result.obtained}/${result.total}`],
      ['Percentage', formatPercent(result.percentage, 2)],
      ['Grade', result.grade],
      ['Position', mine.position ? `${ordinal(mine.position)} of ${ranked.length}` : '-'],
      ['Attendance', formatPercent(attendance.percent)],
    ].map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${escapeHtml(dd)}</dd></div>`).join('');

    const remark = result.passed ? REMARKS[result.grade] : `Needs to work harder in ${result.failedSubjects.join(', ')}. Parents are requested to meet the class teacher.`;
    $('report-remark').innerHTML = `<strong>Class teacher's remarks${classTeacher ? ` (${escapeHtml(classTeacher.name)})` : ''}:</strong> ${escapeHtml(remark)}`;
    $('grade-scale').innerHTML = `<strong>Grading:</strong> ${GRADE_SCALE.map((g, i) => {
      const upper = i === 0 ? 100 : GRADE_SCALE[i - 1].min - 1;
      return `<span>${g.grade} ${g.min}-${upper}%</span>`;
    }).join('')}<span>Pass: 33% in each subject. Attendance up to ${formatDate(days[days.length - 1])}.</span>`;

    const url = new URL(location.href);
    url.searchParams.set('student', student.id);
    url.searchParams.set('exam', examId);
    history.replaceState(null, '', url);
  };

  $('report-exam').addEventListener('change', (event) => {
    examId = event.target.value;
    render();
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="print"]')) window.print();
  });
  render();
}

init().catch(showLoadError);
