import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findClashes, clashCells, gridFor, teacherLoad, freeTeachers, setLesson, subjectCounts, cellKey } from '../assets/js/lib/timetable.js';

const entries = [
  { classId: '7-A', day: 'Mon', period: 1, subject: 'Mathematics', teacherId: 'T-1' },
  { classId: '7-B', day: 'Mon', period: 1, subject: 'Mathematics', teacherId: 'T-1' },
  { classId: '8-A', day: 'Mon', period: 1, subject: 'English', teacherId: 'T-2' },
  { classId: '7-A', day: 'Mon', period: 2, subject: 'English', teacherId: 'T-2' },
  { classId: '7-B', day: 'Tue', period: 2, subject: 'Urdu', teacherId: 'T-3' },
  { classId: '7-A', day: 'Tue', period: 2, subject: 'Urdu', teacherId: '' },
];

test('findClashes reports a teacher in two classes at once', () => {
  assert.deepEqual(findClashes(entries), [{ teacherId: 'T-1', day: 'Mon', period: 1, classIds: ['7-A', '7-B'] }]);
  assert.deepEqual(findClashes(entries.slice(2)), []);
});

test('the same class listed twice is not a clash', () => {
  const doubled = [entries[0], { ...entries[0] }];
  assert.deepEqual(findClashes(doubled), []);
});

test('clashCells marks every class in the clash', () => {
  const cells = clashCells(entries);
  assert.equal(cells.size, 2);
  assert.ok(cells.has(cellKey('7-A', 'Mon', 1)));
  assert.ok(cells.has(cellKey('7-B', 'Mon', 1)));
});

test('gridFor fills a class grid and leaves empty slots null', () => {
  const grid = gridFor(entries, '7-A', ['Mon', 'Tue'], [1, 2]);
  assert.equal(grid.Mon[1].subject, 'Mathematics');
  assert.equal(grid.Mon[2].subject, 'English');
  assert.equal(grid.Tue[1], null);
  assert.equal(grid.Tue[2].subject, 'Urdu');
});

test('teacherLoad counts weekly periods', () => {
  assert.deepEqual(teacherLoad(entries), { 'T-1': 2, 'T-2': 2, 'T-3': 1 });
});

test('freeTeachers ignores the class being edited', () => {
  const teachers = [{ id: 'T-1' }, { id: 'T-2' }, { id: 'T-3' }];
  assert.deepEqual(freeTeachers(entries, teachers, 'Mon', 1).map((t) => t.id), ['T-3']);
  assert.deepEqual(freeTeachers(entries, teachers, 'Mon', 1, '8-A').map((t) => t.id), ['T-2', 'T-3']);
});

test('setLesson replaces, adds and removes lessons without changing the input', () => {
  const changed = setLesson(entries, '7-B', 'Mon', 1, { subject: 'Science', teacherId: 'T-3' });
  assert.equal(entries.length, 6);
  assert.equal(changed.length, 6);
  assert.deepEqual(findClashes(changed), []);
  const added = setLesson(entries, '8-A', 'Fri', 4, { subject: 'Art', teacherId: 'T-2' });
  assert.equal(added.length, 7);
  const removed = setLesson(entries, '7-A', 'Mon', 2, { subject: '' });
  assert.equal(removed.length, 5);
  assert.deepEqual(subjectCounts(entries, '7-A'), { Mathematics: 1, English: 1, Urdu: 1 });
});
