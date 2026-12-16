// Exam results: percentages, grades, pass or fail and class positions.
// The default scale follows the grading used on Pakistani board result cards.

export const GRADE_SCALE = Object.freeze([
  { min: 80, grade: 'A1', remark: 'Exceptional' },
  { min: 70, grade: 'A', remark: 'Excellent' },
  { min: 60, grade: 'B', remark: 'Very good' },
  { min: 50, grade: 'C', remark: 'Good' },
  { min: 40, grade: 'D', remark: 'Fair' },
  { min: 33, grade: 'E', remark: 'Satisfactory' },
  { min: 0, grade: 'F', remark: 'Needs improvement' },
]);

export const PASS_PERCENT = 33;

export function percentage(obtained, total) {
  if (!total) return 0;
  return Math.round((obtained / total) * 10000) / 100;
}

export function gradeFor(percent, scale = GRADE_SCALE) {
  const sorted = [...scale].sort((a, b) => b.min - a.min);
  return sorted.find((step) => percent >= step.min) || sorted[sorted.length - 1];
}

function isAbsent(mark) {
  return mark === null || mark === undefined || mark === '' || String(mark).toUpperCase() === 'A';
}

// marks: { English: 78, Urdu: 'A', ... }   subjects: [{ name, total }]
export function resultFor(marks, subjects, { passPercent = PASS_PERCENT, scale = GRADE_SCALE } = {}) {
  let obtained = 0;
  let total = 0;
  const rows = subjects.map((subject) => {
    const raw = marks ? marks[subject.name] : undefined;
    const absent = isAbsent(raw);
    const value = absent ? 0 : Math.min(subject.total, Math.max(0, Number(raw) || 0));
    const percent = percentage(value, subject.total);
    obtained += value;
    total += subject.total;
    return {
      name: subject.name,
      total: subject.total,
      obtained: value,
      absent,
      percentage: percent,
      grade: gradeFor(percent, scale).grade,
      passed: !absent && percent >= passPercent,
    };
  });
  const percent = percentage(obtained, total);
  const failedSubjects = rows.filter((row) => !row.passed).map((row) => row.name);
  const step = gradeFor(percent, scale);
  return {
    subjects: rows,
    obtained,
    total,
    percentage: percent,
    grade: failedSubjects.length ? 'F' : step.grade,
    remark: failedSubjects.length ? 'Needs improvement' : step.remark,
    passed: failedSubjects.length === 0,
    failedSubjects,
  };
}

// Standard competition ranking (1, 2, 2, 4) on obtained marks among students
// who passed. Students who failed get position null.
export function rankResults(results) {
  const ranked = results
    .filter((entry) => entry.result.passed)
    .sort((a, b) => b.result.obtained - a.result.obtained);
  const positions = new Map();
  ranked.forEach((entry, index) => {
    const previous = ranked[index - 1];
    const position = previous && previous.result.obtained === entry.result.obtained ? positions.get(previous) : index + 1;
    positions.set(entry, position);
  });
  return results.map((entry) => ({ ...entry, position: positions.get(entry) ?? null }));
}

export function ordinal(n) {
  if (!Number.isInteger(n) || n < 1) return '-';
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
}

// Class level statistics for a list of results.
export function classStats(results) {
  const list = results.map((entry) => entry.result || entry);
  if (!list.length) return { count: 0, passed: 0, failed: 0, passRate: 0, average: 0, highest: 0, gradeCounts: {} };
  const passed = list.filter((r) => r.passed).length;
  const gradeCounts = {};
  for (const r of list) gradeCounts[r.grade] = (gradeCounts[r.grade] || 0) + 1;
  return {
    count: list.length,
    passed,
    failed: list.length - passed,
    passRate: Math.round((passed / list.length) * 1000) / 10,
    average: Math.round((list.reduce((sum, r) => sum + r.percentage, 0) / list.length) * 100) / 100,
    highest: Math.max(...list.map((r) => r.percentage)),
    gradeCounts,
  };
}
