// Attendance register helpers: school days in a month, status cycling,
// demo records and percentage calculations.

export const STATUSES = Object.freeze([
  { code: 'P', label: 'Present' },
  { code: 'A', label: 'Absent' },
  { code: 'L', label: 'Late' },
  { code: 'LV', label: 'Leave' },
]);

const CYCLE = ['', 'P', 'A', 'L', 'LV'];

export function statusLabel(code) {
  return STATUSES.find((s) => s.code === code)?.label || 'Not marked';
}

// Click order in the register: not marked -> P -> A -> L -> LV -> not marked.
export function nextStatus(code) {
  const index = CYCLE.indexOf(code || '');
  return CYCLE[(index + 1) % CYCLE.length];
}

const pad = (n) => String(n).padStart(2, '0');

// All school days of a month as ISO dates. weekends uses getDay() numbers
// (0 = Sunday). holidays is a list of ISO dates.
export function schoolDays(year, month, { weekends = [0], holidays = [] } = {}) {
  const off = new Set(holidays);
  const days = [];
  const count = new Date(year, month, 0).getDate();
  for (let day = 1; day <= count; day += 1) {
    const iso = `${year}-${pad(month)}-${pad(day)}`;
    if (weekends.includes(new Date(year, month - 1, day).getDay()) || off.has(iso)) continue;
    days.push(iso);
  }
  return days;
}

// Months ("YYYY-MM") of the school session from its first month up to the month
// of `until`. A session that starts in August runs into the next calendar year,
// so in February the list starts in August of the year before.
export function sessionMonths(until, firstMonth = 8) {
  let [year, month] = until.split('-').map(Number);
  const last = `${year}-${pad(month)}`;
  if (month < firstMonth) year -= 1;
  month = firstMonth;
  const months = [];
  for (let key = `${year}-${pad(month)}`; key <= last; key = `${year}-${pad(month)}`) {
    months.push(key);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

// FNV-1a: small, fast and stable, so the demo register looks the same on every load.
export function hashString(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Demo status for a student on a day: mostly present, with some absences,
// late arrivals and leave.
export function demoStatus(studentId, iso) {
  const roll = hashString(`${studentId}|${iso}`) % 100;
  if (roll < 86) return 'P';
  if (roll < 92) return 'L';
  if (roll < 97) return 'A';
  return 'LV';
}

// Builds the register for a list of students. Days after `today` stay empty.
// overrides: { [studentId]: { [iso]: code } } saved by the user.
export function buildRegister(students, days, { today = null, overrides = {}, seed = demoStatus } = {}) {
  return students.map((student) => {
    const marks = {};
    for (const iso of days) {
      const saved = overrides[student.id]?.[iso];
      if (saved !== undefined) marks[iso] = saved;
      else marks[iso] = today && iso > today ? '' : seed(student.id, iso);
    }
    return { student, marks };
  });
}

// Leave is excused: it is left out of the percentage. Late counts as present.
export function attendanceStats(codes) {
  const stats = { present: 0, absent: 0, late: 0, leave: 0, marked: 0, percent: null };
  for (const code of codes) {
    if (code === 'P') stats.present += 1;
    else if (code === 'A') stats.absent += 1;
    else if (code === 'L') stats.late += 1;
    else if (code === 'LV') stats.leave += 1;
    else continue;
    stats.marked += 1;
  }
  const counted = stats.marked - stats.leave;
  stats.percent = counted > 0 ? Math.round(((stats.present + stats.late) / counted) * 1000) / 10 : null;
  return stats;
}

// Totals per day across all rows of a register.
export function dayTotals(register, days) {
  return days.map((iso) => ({ date: iso, ...attendanceStats(register.map((row) => row.marks[iso])) }));
}

// Students whose percentage is below the threshold (75% is the usual rule
// for being allowed to sit exams).
export function belowThreshold(register, threshold = 75) {
  return register
    .map((row) => ({ student: row.student, stats: attendanceStats(Object.values(row.marks)) }))
    .filter((row) => row.stats.percent !== null && row.stats.percent < threshold);
}
