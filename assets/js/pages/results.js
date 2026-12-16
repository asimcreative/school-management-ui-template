import { icon, badge, fillSelect, readParams, writeParams } from '../app.js';
import { loadAll, showLoadError, classLabel } from '../data.js';
import { escapeHtml, formatDate, formatPercent } from '../lib/format.js';
import { resultFor, rankResults, ordinal, classStats, GRADE_SCALE } from '../lib/grades.js';

const $ = (id) => document.getElementById(id);

const SHORT_NAMES = {
  English: 'Eng', Urdu: 'Urdu', Mathematics: 'Math', Science: 'Sci', 'Social Studies': 'SSt', Islamiyat: 'Isl',
  Computer: 'Comp', 'General Knowledge': 'GK', 'Pakistan Studies': 'Pak St', Physics: 'Phy', Chemistry: 'Chem', Biology: 'Bio',
};

function kpi(iconName, label, value, note) {
  return `<article class="card kpi"><span class="kpi-icon">${icon(iconName)}</span>
    <div><h2 class="kpi-label">${label}</h2><p class="kpi-value">${value}</p><p class="kpi-note">${note}</p></div></article>`;
}

async function init() {
  const [classes, students, exams] = await loadAll(['classes', 'students', 'exams']);
  const defaults = { exam: exams.exams[exams.exams.length - 1].id, class: '10-A' };
  const state = readParams(defaults);
  fillSelect($('x-exam'), [...exams.exams].reverse().map((e) => ({ value: e.id, label: e.name })), state.exam);
  fillSelect($('x-class'), classes.map((c) => ({ value: c.id, label: classLabel(c) })), state.class);
  state.exam = $('x-exam').value;
  state.class = $('x-class').value;

  const render = () => {
    const exam = exams.exams.find((e) => e.id === state.exam);
    const klass = classes.find((c) => c.id === state.class);
    const subjects = exams.schemes[exams.classSchemes[klass.id]];
    const byId = new Map(students.filter((s) => s.classId === klass.id).map((s) => [s.id, s]));
    const entries = exams.marks
      .filter((r) => r.examId === exam.id && byId.has(r.studentId))
      .map((r) => ({ student: byId.get(r.studentId), marks: r.marks, result: resultFor(r.marks, subjects) }));
    const ranked = rankResults(entries).sort((a, b) => (a.position ?? 999) - (b.position ?? 999) || b.result.percentage - a.result.percentage);
    const stats = classStats(entries);
    const top = ranked.find((r) => r.position === 1);

    $('results-subtitle').textContent = `${exam.name} · held ${formatDate(exam.held)} · results announced ${formatDate(exam.resultDate)}`;
    $('sheet-title').textContent = `${classLabel(klass)}: ${exam.name}`;
    $('sheet-caption').textContent = `Result sheet for ${classLabel(klass)}, ${exam.name}`;
    $('result-kpis').innerHTML = [
      kpi('users', 'Students appeared', String(stats.count), `${stats.passed} passed, ${stats.failed} failed`),
      kpi('check', 'Pass rate', formatPercent(stats.passRate), 'Pass in every subject (33%)'),
      kpi('book', 'Class average', formatPercent(stats.average), `Total marks ${subjects.reduce((sum, s) => sum + s.total, 0)}`),
      kpi('award', 'Highest', formatPercent(stats.highest), top ? `1st: ${escapeHtml(top.student.name)}` : 'No position holder'),
    ].join('');
    $('grade-counts').innerHTML = GRADE_SCALE.filter((g) => stats.gradeCounts[g.grade]).map((g) => `<span class="badge">${g.grade}: ${stats.gradeCounts[g.grade]}</span>`).join(' ');

    $('sheet-head').innerHTML = `<tr><th scope="col" class="num">Pos.</th><th scope="col">Student</th>${subjects.map((s) => `<th scope="col" class="num"><abbr title="${escapeHtml(s.name)}">${escapeHtml(SHORT_NAMES[s.name] || s.name)}</abbr><br><small>/${s.total}</small></th>`).join('')}<th scope="col" class="num">Total</th><th scope="col" class="num">%</th><th scope="col">Grade</th><th scope="col">Result</th><th scope="col" class="no-print"><span class="visually-hidden">Report card</span></th></tr>`;
    $('sheet-body').innerHTML = ranked.length ? ranked.map((entry) => `<tr>
      <td class="num"><strong>${entry.position ? ordinal(entry.position) : '-'}</strong></td>
      <td><div class="person compact"><div><a href="student.html?id=${encodeURIComponent(entry.student.id)}">${escapeHtml(entry.student.name)}</a><small>Roll no ${entry.student.rollNo}</small></div></div></td>
      ${entry.result.subjects.map((s) => `<td class="num${s.passed ? '' : ' sheet-fail'}">${s.absent ? '<abbr title="Absent">A</abbr>' : s.obtained}</td>`).join('')}
      <td class="num"><strong>${entry.result.obtained}</strong></td>
      <td class="num">${formatPercent(entry.result.percentage, 2)}</td>
      <td class="grade-chip">${entry.result.grade}</td>
      <td>${badge(entry.result.passed ? 'pass' : 'fail')}</td>
      <td class="no-print"><a class="btn btn-sm" href="report-card.html?student=${encodeURIComponent(entry.student.id)}&amp;exam=${encodeURIComponent(exam.id)}">Report card</a></td>
    </tr>`).join('') : `<tr><td colspan="${subjects.length + 7}" class="empty">No results for this class and exam.</td></tr>`;
    writeParams(state, defaults);
  };

  $('results-form').addEventListener('change', () => {
    state.exam = $('x-exam').value;
    state.class = $('x-class').value;
    render();
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="print"]')) window.print();
  });
  render();
}

init().catch(showLoadError);
