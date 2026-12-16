import { icon, fillSelect } from '../app.js';
import { loadAll, showLoadError, classLabel, store } from '../data.js';
import { escapeHtml, initials, formatDate } from '../lib/format.js';
import { search, sortBy } from '../lib/table.js';
import { teacherLoad } from '../lib/timetable.js';

const $ = (id) => document.getElementById(id);

async function init() {
  const [classes, teachers, timetable] = await loadAll(['classes', 'teachers', 'timetable']);
  const entries = store.get('timetable', null) || timetable.entries;
  const load = teacherLoad(entries);
  const slots = timetable.days.length * timetable.periods.length;
  const classById = new Map(classes.map((c) => [c.id, c]));
  const rows = teachers.map((t) => ({
    ...t,
    load: load[t.id] || 0,
    subjectList: t.subjects.join(', '),
    classes: classes.map((c) => c.id).filter((id) => entries.some((e) => e.teacherId === t.id && e.classId === id)),
  }));
  const subjects = [...new Set(teachers.flatMap((t) => t.subjects))].sort();
  fillSelect($('t-subject'), subjects.map((s) => ({ value: s, label: s })));

  const render = () => {
    const q = $('t-q').value;
    const subject = $('t-subject').value;
    const sort = $('t-sort').value;
    let list = search(rows, q, ['name', 'subjectList', 'qualification']);
    if (subject) list = list.filter((t) => t.subjects.includes(subject));
    list = sortBy(list, sort === 'name' ? (t) => t.name.replace(/^(Mr|Ms|Mrs|Dr)\.\s+/, '') : sort, sort === 'load' ? 'desc' : 'asc');
    $('teachers-count').textContent = `${list.length} of ${rows.length} teachers`;
    $('teachers-subtitle').textContent = `${rows.length} teachers · ${rows.filter((t) => t.classTeacherOf).length} class teachers · average ${Math.round(rows.reduce((s, t) => s + t.load, 0) / rows.length)} periods per week`;
    $('teacher-grid').innerHTML = list.length ? list.map((t) => {
      const percent = Math.round((t.load / slots) * 100);
      return `<article class="card teacher-card">
        <div class="person"><span class="avatar" aria-hidden="true">${escapeHtml(initials(t.name.replace(/^(Mr|Ms|Mrs|Dr)\.\s+/, '')))}</span>
          <div><h2>${escapeHtml(t.name)}</h2><small>${escapeHtml(t.qualification)}</small></div></div>
        <p class="tags">${t.subjects.map((s) => `<span class="badge badge-info">${escapeHtml(s)}</span>`).join(' ')}${t.classTeacherOf ? ` <span class="badge badge-success">Class teacher, ${escapeHtml(classLabel(classById.get(t.classTeacherOf)))}</span>` : ''}</p>
        <div class="meter-row"><span>Workload</span><strong>${t.load} / ${slots} periods</strong><div class="progress"><span style="width: ${percent}%"></span></div></div>
        <p class="muted small">Teaches ${t.classes.length ? escapeHtml(t.classes.map((id) => classLabel(classById.get(id))).join(', ')) : 'no classes yet'}</p>
        <ul class="contact">
          <li>${icon('phone')}${escapeHtml(t.phone)}</li>
          <li>${icon('mail')}<a href="mailto:${escapeHtml(t.email)}">${escapeHtml(t.email)}</a></li>
          <li>${icon('calendar')}Joined ${formatDate(t.joined, { month: 'long', year: 'numeric' })}</li>
        </ul>
        <p><a class="btn btn-sm" href="timetable.html?view=teacher:${encodeURIComponent(t.id)}">${icon('clock')}View timetable</a></p>
      </article>`;
    }).join('') : '<p class="card empty">No teachers match these filters.</p>';
  };

  $('teacher-filters').addEventListener('input', render);
  $('teacher-filters').addEventListener('submit', (event) => event.preventDefault());
  render();
}

init().catch(showLoadError);
