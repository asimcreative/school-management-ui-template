import { fillSelect, readParams, writeParams, toast } from '../app.js';
import { loadAll, showLoadError, todayOf, holidayDates, classLabel, store } from '../data.js';
import { escapeHtml, formatDate, formatMonth, formatPercent } from '../lib/format.js';
import { schoolDays, buildRegister, attendanceStats, dayTotals, nextStatus, statusLabel } from '../lib/attendance.js';

const $ = (id) => document.getElementById(id);

async function init() {
  const [school, classes, students] = await loadAll(['school', 'classes', 'students']);
  const today = todayOf(school);
  const holidays = holidayDates(school);

  // Session months from August up to the current month.
  const months = [];
  for (let d = new Date(Number(today.slice(0, 4)), 7, 1); d <= new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 1); d.setMonth(d.getMonth() + 1)) {
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const defaults = { class: classes[0].id, month: today.slice(0, 7) };
  const state = readParams(defaults);
  fillSelect($('r-class'), classes.map((c) => ({ value: c.id, label: classLabel(c) })), state.class);
  fillSelect($('r-month'), months.map((m) => ({ value: m, label: formatMonth(m) })).reverse(), state.month);
  state.class = $('r-class').value;
  state.month = $('r-month').value;

  let overrides = store.get('attendance', {});
  let days = [];
  let register = [];
  let focusCell = null;

  const save = () => store.set('attendance', overrides);
  const setMark = (studentId, iso, code) => {
    overrides[studentId] = { ...(overrides[studentId] || {}), [iso]: code };
  };

  function statsCells(marks) {
    const s = attendanceStats(Object.values(marks));
    const low = s.percent !== null && s.percent < school.attendanceThreshold;
    return `<td class="stat-col">${s.present + s.late}</td><td class="stat-col">${s.absent}</td><td class="stat-col">${s.leave}</td><td class="stat-col${low ? ' low' : ''}">${formatPercent(s.percent, 0)}</td>`;
  }

  function render() {
    const klass = classes.find((c) => c.id === state.class);
    const [y, m] = state.month.split('-').map(Number);
    days = schoolDays(y, m, { weekends: school.weekends, holidays });
    const roll = students.filter((s) => s.classId === klass.id && s.status === 'active').sort((a, b) => a.rollNo - b.rollNo);
    register = buildRegister(roll, days, { today, overrides });

    $('register-title').textContent = `${classLabel(klass)}, ${formatMonth(state.month)}`;
    $('register-caption').textContent = `Attendance register for ${classLabel(klass)}, ${formatMonth(state.month)}`;
    $('att-subtitle').textContent = `${school.name} · ${roll.length} students · ${days.length} school days in ${formatMonth(state.month)}`;

    $('register-head').innerHTML = `<tr><th scope="col" class="name-col">Student</th>${days.map((iso) => `<th scope="col"${iso === today ? ' class="today-col" aria-current="date"' : ''}>${Number(iso.slice(8))}<small>${formatDate(iso, { weekday: 'short' })}</small></th>`).join('')}<th scope="col" class="stat-col" title="Present including late">P</th><th scope="col" class="stat-col">A</th><th scope="col" class="stat-col">LV</th><th scope="col" class="stat-col">%</th></tr>`;

    $('register-body').innerHTML = register.map((row, r) => `<tr data-student="${row.student.id}">
      <th scope="row" class="name-col"><small>${row.student.rollNo}</small><a href="student.html?id=${encodeURIComponent(row.student.id)}">${escapeHtml(row.student.name)}</a></th>
      ${days.map((iso, c) => {
        const code = row.marks[iso];
        const future = iso > today;
        const label = `${row.student.name}, ${formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short' })}: ${future ? 'upcoming day' : statusLabel(code)}`;
        return `<td${iso === today ? ' class="today-col"' : ''}><button type="button" class="mark" data-r="${r}" data-c="${c}" data-date="${iso}" data-status="${code}" aria-label="${escapeHtml(label)}" tabindex="-1"${future ? ' disabled' : ''}>${code || (future ? '' : '-')}</button></td>`;
      }).join('')}
      ${statsCells(row.marks)}
    </tr>`).join('') || `<tr><td colspan="${days.length + 5}" class="empty">No active students in this class.</td></tr>`;

    renderFooter();
    renderStats();
    const first = $('register-body').querySelector('.mark:not(:disabled)');
    const start = $('register-body').querySelector(`.mark[data-date="${today}"]`) || first;
    if (start) start.tabIndex = 0;
    focusCell = start;
    writeParams(state, defaults);
  }

  function renderFooter() {
    const totals = dayTotals(register, days);
    $('register-foot').innerHTML = `<tr><th scope="row" class="name-col">Daily attendance</th>${totals.map((t) => `<td${t.date === today ? ' class="today-col"' : ''}>${t.percent === null ? '' : `${Math.round(t.percent)}%`}</td>`).join('')}<td class="stat-col" colspan="4"></td></tr>`;
  }

  function renderStats() {
    const all = attendanceStats(register.flatMap((row) => Object.values(row.marks)));
    const low = register
      .map((row) => ({ student: row.student, stats: attendanceStats(Object.values(row.marks)) }))
      .filter((row) => row.stats.percent !== null && row.stats.percent < school.attendanceThreshold);
    const todayStats = days.includes(today) ? attendanceStats(register.map((row) => row.marks[today])) : null;
    const taught = days.filter((d) => d <= today).length;
    $('register-stats').innerHTML = [
      ['School days so far', `${taught} of ${days.length}`],
      ['Class attendance', formatPercent(all.percent)],
      ['Today', todayStats ? `${todayStats.present + todayStats.late} of ${register.length} present` : 'Not in this month'],
      [`Below ${school.attendanceThreshold}%`, String(low.length)],
    ].map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('');
    $('low-attendance').hidden = low.length === 0;
    $('low-list').innerHTML = low.map((row) => `<li><a href="student.html?id=${encodeURIComponent(row.student.id)}">${escapeHtml(row.student.name)}</a>: ${formatPercent(row.stats.percent)} (${row.stats.absent} absent)</li>`).join('');
  }

  function updateRow(r) {
    const row = register[r];
    const tr = $('register-body').querySelector(`tr[data-student="${row.student.id}"]`);
    [...tr.querySelectorAll('.stat-col')].forEach((cell) => cell.remove());
    tr.insertAdjacentHTML('beforeend', statsCells(row.marks));
    renderFooter();
    renderStats();
  }

  $('register-body').addEventListener('click', (event) => {
    const button = event.target.closest('.mark');
    if (!button || button.disabled) return;
    const r = Number(button.dataset.r);
    const row = register[r];
    const iso = button.dataset.date;
    const code = nextStatus(row.marks[iso]);
    row.marks[iso] = code;
    setMark(row.student.id, iso, code);
    save();
    button.dataset.status = code;
    button.textContent = code || '-';
    const label = `${row.student.name}, ${formatDate(iso, { weekday: 'short', day: 'numeric', month: 'short' })}: ${statusLabel(code)}`;
    button.setAttribute('aria-label', label);
    $('register-live').textContent = label;
    moveFocus(button);
    updateRow(r);
  });

  function moveFocus(button) {
    if (focusCell) focusCell.tabIndex = -1;
    button.tabIndex = 0;
    button.focus();
    focusCell = button;
  }

  // Arrow keys move around the grid (one tab stop for the whole register).
  $('register-body').addEventListener('keydown', (event) => {
    const button = event.target.closest('.mark');
    if (!button) return;
    const moves = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    let target = null;
    if (moves[event.key]) {
      const [dr, dc] = moves[event.key];
      let r = Number(button.dataset.r) + dr;
      let c = Number(button.dataset.c) + dc;
      while (!target) {
        const candidate = $('register-body').querySelector(`.mark[data-r="${r}"][data-c="${c}"]`);
        if (!candidate) break;
        if (!candidate.disabled) target = candidate;
        r += dr;
        c += dc;
      }
    } else if (event.key === 'Home' || event.key === 'End') {
      const row = [...$('register-body').querySelectorAll(`.mark[data-r="${button.dataset.r}"]:not(:disabled)`)];
      target = event.key === 'Home' ? row[0] : row[row.length - 1];
    }
    if (target) {
      event.preventDefault();
      moveFocus(target);
    }
  });

  $('register-form').addEventListener('change', () => {
    state.class = $('r-class').value;
    state.month = $('r-month').value;
    render();
  });

  $('mark-all').addEventListener('click', () => {
    if (!days.includes(today)) {
      toast('Today is not a school day in this month.');
      return;
    }
    for (const row of register) {
      row.marks[today] = 'P';
      setMark(row.student.id, today, 'P');
    }
    save();
    render();
    toast(`Marked ${register.length} students present for today.`);
  });

  $('clear-changes').addEventListener('click', () => {
    for (const row of register) {
      if (!overrides[row.student.id]) continue;
      for (const iso of days) delete overrides[row.student.id][iso];
    }
    save();
    overrides = store.get('attendance', {});
    render();
    toast('Changes for this class and month were cleared.');
  });

  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-action="print"]')) window.print();
  });

  render();
}

init().catch(showLoadError);
