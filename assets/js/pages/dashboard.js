import { icon } from '../app.js';
import { loadAll, showLoadError, todayOf, holidayDates, classLabel, store, withSavedPayments } from '../data.js';
import { formatPKR, formatNumber, formatPercent, formatDate, formatMonth, escapeHtml } from '../lib/format.js';
import { computeVoucher, summarize } from '../lib/fees.js';
import { buildRegister, attendanceStats, schoolDays } from '../lib/attendance.js';
import { groupedBarChart } from '../lib/chart.js';

const $ = (id) => document.getElementById(id);

function kpi(iconName, label, value, note, accent = false) {
  return `<article class="card kpi">
    <span class="kpi-icon${accent ? ' accent' : ''}">${icon(iconName)}</span>
    <div><h2 class="kpi-label">${label}</h2><p class="kpi-value">${value}</p><p class="kpi-note">${note}</p></div>
  </article>`;
}

async function init() {
  const [school, classes, students, teachers, fees, events] = await loadAll(['school', 'classes', 'students', 'teachers', 'fees', 'events']);
  const today = todayOf(school);
  const active = students.filter((s) => s.status === 'active');
  const overrides = store.get('attendance', {});
  const isSchoolDay = schoolDays(Number(today.slice(0, 4)), Number(today.slice(5, 7)), { weekends: school.weekends, holidays: holidayDates(school) }).includes(today);

  $('dash-subtitle').textContent = `${school.name}, ${school.campus} · Session ${school.session} · ${formatDate(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`;

  // Attendance today and this month
  const todayRegister = isSchoolDay ? buildRegister(active, [today], { today, overrides }) : [];
  const todayStats = attendanceStats(todayRegister.map((row) => row.marks[today]));
  const monthDays = schoolDays(Number(today.slice(0, 4)), Number(today.slice(5, 7)), { weekends: school.weekends, holidays: holidayDates(school) }).filter((d) => d <= today);
  const monthRegister = buildRegister(active, monthDays, { today, overrides });

  // Fees for the current month
  const month = today.slice(0, 7);
  const computed = withSavedPayments(fees.vouchers).map((v) => computeVoucher(v, school.feePolicy, today));
  const thisMonth = summarize(computed.filter((v) => v.month === month));
  const overdueAll = computed.filter((v) => v.status === 'overdue');

  const boys = active.filter((s) => s.gender === 'Male').length;
  $('kpis').innerHTML = [
    kpi('users', 'Students on roll', formatNumber(active.length), `${boys} boys, ${active.length - boys} girls in ${classes.length} sections`),
    kpi('briefcase', 'Teachers', formatNumber(teachers.length), `${teachers.filter((t) => t.classTeacherOf).length} class teachers`),
    kpi('calendar', 'Attendance today', isSchoolDay ? formatPercent(todayStats.percent) : 'Holiday', isSchoolDay ? `${todayStats.present + todayStats.late} present, ${todayStats.absent} absent, ${todayStats.leave} on leave` : 'No register today'),
    kpi('wallet', `Fees collected, ${formatMonth(month).split(' ')[0]}`, formatPKR(thisMonth.collected), `${formatPercent(thisMonth.collectionRate, 0)} collected · ${overdueAll.length} vouchers overdue`, true),
  ].join('');

  // Fee chart: history from fees.json plus the months that have vouchers
  const months = [...fees.history.map((h) => ({ month: h.month, billed: h.billed, collected: h.collected }))];
  for (const key of fees.months) {
    const s = summarize(computed.filter((v) => v.month === key));
    months.push({ month: key, billed: s.billed, collected: s.collected });
  }
  const last = months.slice(-6);
  const short = (key) => formatMonth(key).slice(0, 3);
  const drawChart = () => {
    const box = $('fee-chart');
    box.innerHTML = groupedBarChart({
      width: Math.max(300, Math.round(box.clientWidth || 640)),
      height: box.clientWidth < 500 ? 220 : 260,
      title: `Fee collection: ${last.map((m) => `${formatMonth(m.month)} billed ${formatPKR(m.billed)}, collected ${formatPKR(m.collected)}`).join('; ')}`,
      groups: last.map((m) => ({ label: short(m.month), values: [m.billed, m.collected] })),
      series: [{ name: 'Billed', className: 'bar-billed' }, { name: 'Collected', className: 'bar-collected' }],
    });
  };
  drawChart();
  let lastWidth = $('fee-chart').clientWidth;
  new ResizeObserver(() => {
    const width = $('fee-chart').clientWidth;
    if (Math.abs(width - lastWidth) > 20) {
      lastWidth = width;
      drawChart();
    }
  }).observe($('fee-chart'));
  $('fee-table').innerHTML = last.map((m) => `<tr><th scope="row">${formatMonth(m.month)}</th><td class="num">${formatPKR(m.billed)}</td><td class="num">${formatPKR(m.collected)}</td><td class="num">${formatPercent(m.billed ? (m.collected / m.billed) * 100 : 0, 0)}</td></tr>`).join('');

  // Attendance donut
  $('att-date').textContent = formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' });
  const total = todayStats.marked || 1;
  const p = (todayStats.present / total) * 100;
  const l = p + (todayStats.late / total) * 100;
  const a = l + (todayStats.absent / total) * 100;
  const donut = $('att-donut');
  donut.style.setProperty('--p', `${p}%`);
  donut.style.setProperty('--l', `${l}%`);
  donut.style.setProperty('--a', `${a}%`);
  donut.setAttribute('aria-label', `Attendance today: ${todayStats.present} present, ${todayStats.late} late, ${todayStats.absent} absent, ${todayStats.leave} on leave`);
  $('att-legend').innerHTML = [
    ['Present', todayStats.present, '--success'],
    ['Late', todayStats.late, '--warning'],
    ['Absent', todayStats.absent, '--danger'],
    ['Leave', todayStats.leave, '--info'],
  ].map(([label, count, color]) => `<li><span class="dot" style="--swatch: var(${color})"></span>${label}: <strong>${count}</strong></li>`).join('');

  const byClass = classes.map((klass) => {
    const rows = monthRegister.filter((row) => row.student.classId === klass.id);
    return { klass, stats: attendanceStats(rows.flatMap((row) => Object.values(row.marks))) };
  }).filter((c) => c.stats.percent !== null).sort((x, y) => x.stats.percent - y.stats.percent).slice(0, 4);
  $('att-low').innerHTML = byClass.map(({ klass, stats }) => `<li><div class="grow"><div class="meter-row"><a href="attendance.html?class=${encodeURIComponent(klass.id)}">${escapeHtml(classLabel(klass))}</a><strong>${formatPercent(stats.percent)}</strong><div class="progress"><span style="width: ${stats.percent}%"></span></div></div></div></li>`).join('');

  // Class strength
  const teacherName = new Map(teachers.map((t) => [t.id, t.name]));
  $('strength-body').innerHTML = classes.map((klass) => {
    const list = active.filter((s) => s.classId === klass.id);
    const b = list.filter((s) => s.gender === 'Male').length;
    const present = todayRegister.filter((row) => row.student.classId === klass.id && ['P', 'L'].includes(row.marks[today])).length;
    return `<tr><th scope="row" class="nowrap"><a href="students.html?class=${encodeURIComponent(klass.id)}">${escapeHtml(classLabel(klass))}</a></th><td>${escapeHtml(teacherName.get(klass.classTeacherId) || '-')}</td><td class="num">${b}</td><td class="num">${list.length - b}</td><td class="num">${list.length}</td><td class="num">${isSchoolDay ? `${present} / ${list.length}` : '-'}</td></tr>`;
  }).join('');

  // Events
  const upcoming = events.filter((e) => e.date >= today).slice(0, 6);
  $('events').innerHTML = upcoming.length ? upcoming.map((e) => `<li>
    <span class="event-date"><strong>${formatDate(e.date, { day: 'numeric' })}</strong><span>${formatDate(e.date, { month: 'short' })}</span></span>
    <div class="grow"><p><strong>${escapeHtml(e.title)}</strong></p><p class="muted">${formatDate(e.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
    <span class="badge${e.type === 'holiday' ? ' badge-warning' : e.type === 'exam' ? ' badge-danger' : e.type === 'fee' ? ' badge-info' : ''}">${escapeHtml(e.type)}</span>
  </li>`).join('') : '<li class="empty">No upcoming events.</li>';
}

init().catch(showLoadError);
