import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  statusLabel, nextStatus, schoolDays, sessionMonths, hashString, demoStatus,
  buildRegister, attendanceStats, dayTotals, belowThreshold,
} from '../assets/js/lib/attendance.js';

test('status labels and the click cycle', () => {
  assert.equal(statusLabel('P'), 'Present');
  assert.equal(statusLabel('LV'), 'Leave');
  assert.equal(statusLabel(''), 'Not marked');
  assert.equal(nextStatus(''), 'P');
  assert.equal(nextStatus('P'), 'A');
  assert.equal(nextStatus('A'), 'L');
  assert.equal(nextStatus('L'), 'LV');
  assert.equal(nextStatus('LV'), '');
  assert.equal(nextStatus(undefined), 'P');
});

test('schoolDays skips Sundays and holidays', () => {
  const december = schoolDays(2026, 12, { holidays: ['2026-12-25'] });
  assert.equal(december.length, 26);
  assert.ok(!december.includes('2026-12-06'), 'Sunday 6 Dec is off');
  assert.ok(!december.includes('2026-12-25'), 'Quaid-e-Azam Day is off');
  assert.equal(december[0], '2026-12-01');
  const fiveDay = schoolDays(2026, 2, { weekends: [0, 6] });
  assert.equal(fiveDay.length, 20);
});

test('sessionMonths runs from August into the next calendar year', () => {
  assert.deepEqual(sessionMonths('2026-12-16'), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(sessionMonths('2026-08-01'), ['2026-08']);
  assert.deepEqual(sessionMonths('2027-02-10'), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
  assert.equal(sessionMonths('2027-07-31').length, 12);
  assert.deepEqual(sessionMonths('2027-05-02', 4), ['2027-04', '2027-05']);
});

test('demo statuses are stable and mostly present', () => {
  assert.equal(hashString('abc'), hashString('abc'));
  assert.notEqual(hashString('abc'), hashString('abd'));
  assert.equal(demoStatus('S-1001', '2026-12-01'), demoStatus('S-1001', '2026-12-01'));
  const days = schoolDays(2026, 12);
  const codes = [];
  for (let i = 0; i < 40; i += 1) for (const day of days) codes.push(demoStatus(`S-${i}`, day));
  const present = codes.filter((c) => c === 'P').length / codes.length;
  assert.ok(present > 0.8 && present < 0.92, `present share ${present}`);
  assert.ok(codes.every((c) => ['P', 'A', 'L', 'LV'].includes(c)));
});

test('attendanceStats counts late as present and leaves leave out', () => {
  const stats = attendanceStats(['P', 'P', 'L', 'A', 'LV', '', undefined]);
  assert.deepEqual(stats, { present: 2, absent: 1, late: 1, leave: 1, marked: 5, percent: 75 });
  assert.equal(attendanceStats([]).percent, null);
  assert.equal(attendanceStats(['LV', 'LV']).percent, null);
  assert.equal(attendanceStats(['P', 'A', 'A']).percent, 33.3);
});

test('buildRegister uses overrides and leaves future days empty', () => {
  const students = [{ id: 'S-1' }, { id: 'S-2' }];
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const register = buildRegister(students, days, {
    today: '2026-12-16',
    overrides: { 'S-1': { '2026-12-15': 'A', '2026-12-17': 'LV' } },
    seed: () => 'P',
  });
  assert.deepEqual(register[0].marks, { '2026-12-14': 'P', '2026-12-15': 'A', '2026-12-16': 'P', '2026-12-17': 'LV' });
  assert.deepEqual(register[1].marks, { '2026-12-14': 'P', '2026-12-15': 'P', '2026-12-16': 'P', '2026-12-17': '' });

  const totals = dayTotals(register, days);
  assert.equal(totals[1].absent, 1);
  assert.equal(totals[1].percent, 50);
  assert.equal(totals[3].percent, null);

  const low = belowThreshold(register, 80);
  assert.deepEqual(low.map((row) => row.student.id), ['S-1']);
  assert.equal(low[0].stats.percent, 66.7);
});
