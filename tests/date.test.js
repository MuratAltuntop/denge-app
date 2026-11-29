import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  getWeekRange,
  parseLocalDate,
  toLocalDateString,
} from '../src/lib/date.js';

test('toLocalDateString and parseLocalDate round-trip without timezone shift', () => {
  const dt = parseLocalDate('2026-11-29');
  assert.equal(toLocalDateString(dt), '2026-11-29');
});

test('addDays handles month and year boundaries accurately', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('getWeekRange returns Monday-Sunday for Monday, Wednesday, and Sunday', () => {
  // 2026-11-23 is Monday, 2026-11-25 is Wednesday, 2026-11-29 is Sunday
  const monWeek = getWeekRange('2026-11-23');
  const wedWeek = getWeekRange('2026-11-25');
  const sunWeek = getWeekRange('2026-11-29');

  assert.equal(monWeek.weekStart, '2026-11-23');
  assert.equal(monWeek.weekEnd, '2026-11-29');

  assert.equal(wedWeek.weekStart, '2026-11-23');
  assert.equal(wedWeek.weekEnd, '2026-11-29');

  // Critical Sunday check: must stay in the ending week, not jump to next Monday
  assert.equal(sunWeek.weekStart, '2026-11-23');
  assert.equal(sunWeek.weekEnd, '2026-11-29');

  assert.deepEqual(
    sunWeek.days.map((d) => d.dayLabel),
    ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
  );
});
