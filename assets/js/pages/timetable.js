import { toast } from '../app.js';
import { loadAll, showLoadError, classLabel, store } from '../data.js';
import { escapeHtml } from '../lib/format.js';
import { findClashes, clashCells, cellKey, gridFor, teacherLoad, setLesson, subjectCounts } from '../lib/timetable.js';

const $ = (id) => document.getElementById(id);
const DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const COLORS = ['#0f766e', '#d97706', '#2563eb', '#be185d', '#7c3aed', '#059669', '#dc2626', '#0891b2', '#65a30d', '#c2410c', '#4f46e5', '#a16207', '#db2777', '#0d9488'];

async function init() {
  const [classes, teachers, timetable] = await loadAll(['classes', 'teachers', 'timetable']);
  let entries = store.get('timetable', null) || timetable.entries;
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const periods = timetable.periods.map((p) => p.number);
  const subjects = [...new Set(timetable.entries.map((e) => e.subject))].sort();
  const colorOf = (subject) => COLORS[subjects.indexOf(subject) % COLORS.length];
  const shortName = (id) => teacherById.get(id)?.name.replace(/^(Mr|Ms|Mrs|Dr)\.\s+/, '') || 'No teacher';

  const view = $('tt-view');
  view.innerHTML = `<optgroup label="Classes">${classes.map((c) => `<option value="class:${c.id}">${escapeHtml(classLabel(c))}</option>`).join('')}</optgroup>
    <optgroup label="Teachers">${teachers.map((t) => `<option value="teacher:${t.id}">${escapeHtml(t.name)}</option>`).join('')}</optgroup>`;
  const requested = new URLSearchParams(location.search).get('view');
  view.value = [...view.options].some((o) => o.value === requested) ? requested : 'class:9-B';

  const save = () => store.set('timetable', entries);

  function renderClashes() {
    const clashes = findClashes(entries);
    $('tt-clashes').innerHTML = clashes.length ? `<div class="alert alert-danger" role="alert">
      <svg class="icon" aria-hidden="true" focusable="false"><use href="assets/img/icons.svg#i-alert"></use></svg>
      <div><strong>${clashes.length} teacher clash${clashes.length > 1 ? 'es' : ''} found</strong>
      <ul>${clashes.map((c) => `<li>${escapeHtml(teacherById.get(c.teacherId)?.name || c.teacherId)} is booked in ${c.classIds.map((id) => `<a href="?view=class:${encodeURIComponent(id)}" data-view="class:${id}">${escapeHtml(classLabel(classes.find((k) => k.id === id)))}</a>`).join(' and ')} on ${DAY_NAMES[c.day]}, period ${c.period}.</li>`).join('')}</ul></div></div>`
      : `<div class="alert alert-success"><svg class="icon" aria-hidden="true" focusable="false"><use href="assets/img/icons.svg#i-check"></use></svg><p>No teacher clashes. Every teacher has at most one class in each period.</p></div>`;
  }

  function head() {
    const cols = timetable.periods.map((p) => `<th scope="col">Period ${p.number}<br><small class="muted">${p.start}-${p.end}</small></th>${p.number === timetable.breakAfter ? '<th scope="col" class="break-col">Break</th>' : ''}`).join('');
    $('tt-head').innerHTML = `<tr><th scope="col">Day</th>${cols}</tr>`;
  }

  function render() {
    const [kind, id] = view.value.split(':');
    const clashes = clashCells(entries);
    const load = teacherLoad(entries);
    head();
    if (kind === 'class') {
      const klass = classes.find((c) => c.id === id);
      const grid = gridFor(entries, id, timetable.days, periods);
      $('tt-title').textContent = `${classLabel(klass)} timetable`;
      $('tt-caption').textContent = `Weekly timetable for ${classLabel(klass)}`;
      $('tt-note').textContent = `Class teacher: ${teacherById.get(klass.classTeacherId)?.name || '-'} · ${klass.room}. Select a lesson to change it.`;
      const counts = subjectCounts(entries, id);
      $('tt-load').innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([s, n]) => `<span class="badge">${escapeHtml(s)}: ${n}</span>`).join(' ');
      $('tt-body').innerHTML = timetable.days.map((day) => `<tr><th scope="row">${DAY_NAMES[day]}</th>${periods.map((p) => {
        const lesson = grid[day][p];
        const clash = clashes.has(cellKey(id, day, p));
        const label = lesson ? `${DAY_NAMES[day]} period ${p}: ${lesson.subject} with ${shortName(lesson.teacherId)}${clash ? ', teacher clash' : ''}. Edit` : `${DAY_NAMES[day]} period ${p}: free. Add a lesson`;
        const cell = lesson
          ? `<button type="button" class="lesson${clash ? ' clash' : ''}" style="--subject: ${colorOf(lesson.subject)}" data-day="${day}" data-period="${p}" aria-label="${escapeHtml(label)}"><strong>${escapeHtml(lesson.subject)}</strong><small>${escapeHtml(shortName(lesson.teacherId))}</small>${clash ? '<small class="clash-note">Clash</small>' : ''}</button>`
          : `<button type="button" class="lesson empty" data-day="${day}" data-period="${p}" aria-label="${escapeHtml(label)}">Free</button>`;
        return `<td>${cell}</td>${p === timetable.breakAfter ? '<td class="break-col" aria-hidden="true"></td>' : ''}`;
      }).join('')}</tr>`).join('');
    } else {
      const teacher = teacherById.get(id);
      $('tt-title').textContent = `${teacher.name}: weekly timetable`;
      $('tt-caption').textContent = `Weekly timetable for ${teacher.name}`;
      $('tt-note').textContent = `${teacher.subjects.join(', ')} · ${load[id] || 0} of ${timetable.days.length * periods.length} periods taught. Switch to a class to edit lessons.`;
      $('tt-load').innerHTML = `<span class="badge badge-info">${load[id] || 0} periods per week</span>`;
      $('tt-body').innerHTML = timetable.days.map((day) => `<tr><th scope="row">${DAY_NAMES[day]}</th>${periods.map((p) => {
        const lessons = entries.filter((e) => e.teacherId === id && e.day === day && e.period === p);
        const clash = lessons.length > 1;
        const cell = lessons.length
          ? `<div class="lesson lesson-static${clash ? ' clash' : ''}" style="--subject: ${colorOf(lessons[0].subject)}">${lessons.map((l) => `<strong>${escapeHtml(classLabel(classes.find((c) => c.id === l.classId)))}</strong><small>${escapeHtml(l.subject)}</small>`).join('')}${clash ? '<small class="clash-note">Clash</small>' : ''}</div>`
          : '<div class="lesson lesson-static empty">Free</div>';
        return `<td>${cell}</td>${p === timetable.breakAfter ? '<td class="break-col" aria-hidden="true"></td>' : ''}`;
      }).join('')}</tr>`).join('');
    }
    const label = view.options[view.selectedIndex].textContent;
    $('tt-subtitle').textContent = `${label} · ${timetable.days.length} days, ${periods.length} periods of 40 minutes, ${timetable.breakLabel.toLowerCase()} after period ${timetable.breakAfter}`;
    renderClashes();
    const url = new URL(location.href);
    url.searchParams.set('view', view.value);
    history.replaceState(null, '', url);
  }

  // Lesson editor
  const dialog = $('lesson-dialog');
  let editing = null;

  function teacherOptions(day, period, classId, selected) {
    const busy = new Map(entries.filter((e) => e.day === day && e.period === period && e.classId !== classId).map((e) => [e.teacherId, e.classId]));
    return `<option value="">No teacher</option>${teachers.map((t) => {
      const busyIn = busy.get(t.id);
      return `<option value="${t.id}"${t.id === selected ? ' selected' : ''}>${escapeHtml(t.name)} (${escapeHtml(t.subjects.join(', '))})${busyIn ? ` - busy in ${escapeHtml(classLabel(classes.find((c) => c.id === busyIn)))}` : ''}</option>`;
    }).join('')}`;
  }

  function updateWarning() {
    const teacherId = $('lesson-teacher').value;
    const other = entries.find((e) => e.teacherId === teacherId && teacherId && e.day === editing.day && e.period === editing.period && e.classId !== editing.classId);
    $('lesson-warning').textContent = other ? `Clash: this teacher already teaches ${classLabel(classes.find((c) => c.id === other.classId))} in this period.` : '';
  }

  $('tt-body').addEventListener('click', (event) => {
    const button = event.target.closest('button.lesson');
    if (!button) return;
    const classId = view.value.split(':')[1];
    const day = button.dataset.day;
    const period = Number(button.dataset.period);
    const lesson = entries.find((e) => e.classId === classId && e.day === day && e.period === period);
    editing = { classId, day, period, button };
    $('lesson-slot').textContent = `${classLabel(classes.find((c) => c.id === classId))}, ${DAY_NAMES[day]}, period ${period}`;
    $('lesson-subject').innerHTML = `<option value="">Free period</option>${subjects.map((s) => `<option${lesson && lesson.subject === s ? ' selected' : ''}>${escapeHtml(s)}</option>`).join('')}`;
    $('lesson-teacher').innerHTML = teacherOptions(day, period, classId, lesson?.teacherId);
    updateWarning();
    dialog.returnValue = '';
    dialog.showModal();
  });
  $('lesson-teacher').addEventListener('change', updateWarning);
  $('lesson-subject').addEventListener('change', () => {
    // Suggest a free teacher who teaches the chosen subject.
    const subject = $('lesson-subject').value;
    const current = teacherById.get($('lesson-teacher').value);
    if (!subject || (current && current.subjects.includes(subject))) return;
    const busy = new Set(entries.filter((e) => e.day === editing.day && e.period === editing.period && e.classId !== editing.classId).map((e) => e.teacherId));
    const match = teachers.find((t) => t.subjects.includes(subject) && !busy.has(t.id)) || teachers.find((t) => t.subjects.includes(subject));
    if (match) {
      $('lesson-teacher').value = match.id;
      updateWarning();
    }
  });
  dialog.addEventListener('close', () => {
    if (dialog.returnValue === 'save' && editing) {
      entries = setLesson(entries, editing.classId, editing.day, editing.period, { subject: $('lesson-subject').value, teacherId: $('lesson-teacher').value });
      save();
      const { day, period } = editing;
      render();
      toast('Lesson saved in this browser.');
      $('tt-body').querySelector(`button[data-day="${day}"][data-period="${period}"]`)?.focus();
    }
    editing = null;
  });

  $('tt-reset').addEventListener('click', () => {
    store.remove('timetable');
    entries = timetable.entries;
    render();
    toast('Timetable restored to the original data.');
  });
  view.addEventListener('change', render);
  $('tt-clashes').addEventListener('click', (event) => {
    const link = event.target.closest('a[data-view]');
    if (!link) return;
    event.preventDefault();
    view.value = link.dataset.view;
    render();
    $('tt-grid').scrollIntoView({ block: 'start' });
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="print"]')) window.print();
  });

  render();
}

init().catch(showLoadError);
