import { test } from 'node:test';
import assert from 'node:assert/strict';
import { percentage, gradeFor, resultFor, rankResults, ordinal, classStats } from '../assets/js/lib/grades.js';

const subjects = [
  { name: 'English', total: 100 },
  { name: 'Urdu', total: 100 },
  { name: 'Mathematics', total: 100 },
  { name: 'Islamiyat', total: 50 },
];

test('percentage rounds to two decimals', () => {
  assert.equal(percentage(281, 350), 80.29);
  assert.equal(percentage(1, 3), 33.33);
  assert.equal(percentage(5, 0), 0);
});

test('gradeFor uses the board scale boundaries', () => {
  assert.equal(gradeFor(100).grade, 'A1');
  assert.equal(gradeFor(80).grade, 'A1');
  assert.equal(gradeFor(79.99).grade, 'A');
  assert.equal(gradeFor(60).grade, 'B');
  assert.equal(gradeFor(50).grade, 'C');
  assert.equal(gradeFor(40).grade, 'D');
  assert.equal(gradeFor(33).grade, 'E');
  assert.equal(gradeFor(32.99).grade, 'F');
  assert.equal(gradeFor(-5).grade, 'F');
  assert.equal(gradeFor(55, [{ min: 50, grade: 'Pass' }, { min: 0, grade: 'Fail' }]).grade, 'Pass');
});

test('resultFor totals marks and grades each subject', () => {
  const result = resultFor({ English: 82, Urdu: 74, Mathematics: 91, Islamiyat: 44 }, subjects);
  assert.equal(result.obtained, 291);
  assert.equal(result.total, 350);
  assert.equal(result.percentage, 83.14);
  assert.equal(result.grade, 'A1');
  assert.equal(result.passed, true);
  assert.deepEqual(result.subjects.map((s) => s.grade), ['A1', 'A', 'A1', 'A1']);
});

test('one failed or absent subject fails the result', () => {
  const failed = resultFor({ English: 90, Urdu: 25, Mathematics: 88, Islamiyat: 40 }, subjects);
  assert.equal(failed.passed, false);
  assert.equal(failed.grade, 'F');
  assert.deepEqual(failed.failedSubjects, ['Urdu']);

  const absent = resultFor({ English: 70, Urdu: 'A', Mathematics: 65 }, subjects);
  assert.equal(absent.passed, false);
  assert.deepEqual(absent.failedSubjects, ['Urdu', 'Islamiyat']);
  assert.equal(absent.subjects[1].absent, true);
  assert.equal(absent.obtained, 135);
});

test('marks are clamped to the subject total', () => {
  const result = resultFor({ English: 120, Urdu: -4, Mathematics: '50', Islamiyat: 50 }, subjects);
  assert.deepEqual(result.subjects.map((s) => s.obtained), [100, 0, 50, 50]);
});

test('rankResults shares positions on ties and skips failed students', () => {
  const entries = [
    { id: 'a', result: { obtained: 300, passed: true } },
    { id: 'b', result: { obtained: 320, passed: true } },
    { id: 'c', result: { obtained: 300, passed: true } },
    { id: 'd', result: { obtained: 340, passed: false } },
    { id: 'e', result: { obtained: 250, passed: true } },
  ];
  const ranked = rankResults(entries);
  assert.deepEqual(ranked.map((e) => [e.id, e.position]), [['a', 2], ['b', 1], ['c', 2], ['d', null], ['e', 4]]);
});

test('ordinal suffixes', () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
  assert.equal(ordinal(null), '-');
  assert.equal(ordinal(0), '-');
});

test('classStats summarises a class', () => {
  const results = [
    resultFor({ English: 82, Urdu: 74, Mathematics: 91, Islamiyat: 44 }, subjects),
    resultFor({ English: 90, Urdu: 25, Mathematics: 88, Islamiyat: 40 }, subjects),
  ];
  const stats = classStats(results);
  assert.equal(stats.count, 2);
  assert.equal(stats.passed, 1);
  assert.equal(stats.passRate, 50);
  assert.equal(stats.highest, 83.14);
  assert.deepEqual(stats.gradeCounts, { A1: 1, F: 1 });
  assert.equal(classStats([]).count, 0);
});
