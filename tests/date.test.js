import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  getRelativeWeekLabel,
  getWeekRange,
  getWeekRangeByOffset,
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

test('getWeekRangeByOffset navigates past weeks and clamps positive offsets', () => {
  // Reference: 2026-12-07 (Monday)
  const current = getWeekRangeByOffset(0, '2026-12-07');
  assert.equal(current.weekStart, '2026-12-07');
  assert.equal(current.weekEnd, '2026-12-13');
  assert.equal(current.offset, 0);
  assert.equal(current.isCurrentWeek, true);
  assert.equal(current.isPastWeek, false);
  assert.equal(current.days[0].isToday, true);
  assert.equal(current.days[1].isFuture, true);

  const clamped = getWeekRangeByOffset(3, '2026-12-07');
  assert.equal(clamped.offset, 0);
  assert.equal(clamped.weekStart, '2026-12-07');

  const lastWeek = getWeekRangeByOffset(-1, '2026-12-07');
  assert.equal(lastWeek.weekStart, '2026-11-30');
  assert.equal(lastWeek.weekEnd, '2026-12-06');
  assert.equal(lastWeek.offset, -1);
  assert.equal(lastWeek.isCurrentWeek, false);
  assert.equal(lastWeek.isPastWeek, true);
  assert.equal(lastWeek.days.some((d) => d.isFuture), false);
  assert.equal(lastWeek.days.some((d) => d.isToday), false);

  const twoWeeksAgo = getWeekRangeByOffset(-2, '2026-12-07');
  assert.equal(twoWeeksAgo.weekStart, '2026-11-23');
  assert.equal(twoWeeksAgo.weekEnd, '2026-11-29');
});

test('getRelativeWeekLabel formats current and past weeks cleanly', () => {
  assert.equal(getRelativeWeekLabel(0), 'Bu Hafta');
  assert.equal(getRelativeWeekLabel(2), 'Bu Hafta');
  assert.equal(getRelativeWeekLabel(-1), 'Geçen Hafta');
  assert.equal(getRelativeWeekLabel(-3), '3 Hafta Önce');
});
