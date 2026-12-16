// Timetable helpers. An entry is one lesson:
// { classId: '7-A', day: 'Mon', period: 2, subject: 'Mathematics', teacherId: 'T-04' }

export const slotKey = (day, period) => `${day}|${period}`;
export const cellKey = (classId, day, period) => `${classId}|${day}|${period}`;

// A teacher booked in two classes in the same day and period is a clash.
export function findClashes(entries) {
  const bySlot = new Map();
  for (const entry of entries) {
    if (!entry.teacherId) continue;
    const key = `${entry.teacherId}|${slotKey(entry.day, entry.period)}`;
    if (!bySlot.has(key)) bySlot.set(key, []);
    bySlot.get(key).push(entry);
  }
  return [...bySlot.values()]
    .filter((list) => new Set(list.map((e) => e.classId)).size > 1)
    .map((list) => ({ teacherId: list[0].teacherId, day: list[0].day, period: list[0].period, classIds: [...new Set(list.map((e) => e.classId))].sort() }));
}

// Set of cellKeys that take part in a clash, for highlighting grid cells.
export function clashCells(entries) {
  const cells = new Set();
  for (const clash of findClashes(entries)) {
    for (const classId of clash.classIds) cells.add(cellKey(classId, clash.day, clash.period));
  }
  return cells;
}

// grid[day][period] -> entry or null
export function gridFor(entries, classId, days, periods) {
  const grid = {};
  for (const day of days) {
    grid[day] = {};
    for (const period of periods) grid[day][period] = null;
  }
  for (const entry of entries) {
    if (entry.classId === classId && grid[entry.day] && entry.period in grid[entry.day]) grid[entry.day][entry.period] = entry;
  }
  return grid;
}

// Periods per week for each teacher.
export function teacherLoad(entries) {
  const load = {};
  for (const entry of entries) {
    if (entry.teacherId) load[entry.teacherId] = (load[entry.teacherId] || 0) + 1;
  }
  return load;
}

// Teachers with no lesson in that slot (ignoring one class, the one being edited).
export function freeTeachers(entries, teachers, day, period, ignoreClassId = null) {
  const busy = new Set(entries
    .filter((e) => e.day === day && e.period === period && e.classId !== ignoreClassId)
    .map((e) => e.teacherId));
  return teachers.filter((teacher) => !busy.has(teacher.id));
}

// Returns a new list with the lesson in that cell replaced (or removed when
// subject is empty).
export function setLesson(entries, classId, day, period, lesson) {
  const rest = entries.filter((e) => !(e.classId === classId && e.day === day && e.period === period));
  if (!lesson || !lesson.subject) return rest;
  return [...rest, { classId, day, period, subject: lesson.subject, teacherId: lesson.teacherId || '' }];
}

// Subject lesson counts for one class, useful for checking weekly plans.
export function subjectCounts(entries, classId) {
  const counts = {};
  for (const entry of entries) {
    if (entry.classId === classId) counts[entry.subject] = (counts[entry.subject] || 0) + 1;
  }
  return counts;
}
