const MONTHS_TR = [
  'Oca',
  'Şub',
  'Mar',
  'Nis',
  'May',
  'Haz',
  'Tem',
  'Ağu',
  'Eyl',
  'Eki',
  'Kas',
  'Ara',
];

const WEEKDAYS_SHORT_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date object as YYYY-MM-DD in the user's local timezone.
 * Never uses UTC toISOString() to avoid midnight-to-03:00 day shifts in TR (UTC+3).
 */
export function toLocalDateString(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Parses a YYYY-MM-DD string into a local-midnight Date object.
 */
export function parseLocalDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Adds (or subtracts) calendar days to a YYYY-MM-DD string safely in local time.
 */
export function addDays(dateStr, delta) {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return toLocalDateString(dt);
}

/**
 * Returns the Monday–Sunday calendar week containing referenceDateStr.
 */
export function getWeekRange(
  referenceDateStr = toLocalDateString(),
  todayStr = toLocalDateString()
) {
  const refDate = parseLocalDate(referenceDateStr);
  const dayOfWeek = refDate.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const mondayDate = new Date(refDate);
  mondayDate.setDate(refDate.getDate() + offsetToMonday);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(mondayDate);
    current.setDate(mondayDate.getDate() + i);
    const dateStr = toLocalDateString(current);
    days.push({
      dateStr,
      dayLabel: WEEKDAYS_SHORT_TR[current.getDay()],
      isToday: dateStr === todayStr,
      isFuture: dateStr > todayStr,
    });
  }

  return {
    weekStart: days[0].dateStr,
    weekEnd: days[6].dateStr,
    days,
  };
}

/**
 * Returns the Monday–Sunday week shifted by weekOffset (0 = current week, -1 = last week).
 * Future offsets (> 0) are clamped to 0.
 */
export function getWeekRangeByOffset(
  weekOffset = 0,
  referenceDateStr = toLocalDateString()
) {
  const numericOffset = Number(weekOffset);
  const safeOffset = Number.isFinite(numericOffset)
    ? Math.min(0, Math.trunc(numericOffset))
    : 0;
  const targetRef = addDays(referenceDateStr, safeOffset * 7);
  const range = getWeekRange(targetRef, referenceDateStr);

  return {
    ...range,
    offset: safeOffset,
    isCurrentWeek: safeOffset === 0,
    isPastWeek: safeOffset < 0,
  };
}

/**
 * Formats a relative week offset in Turkish.
 */
export function getRelativeWeekLabel(weekOffset = 0) {
  const numericOffset = Number(weekOffset);
  const safeOffset = Number.isFinite(numericOffset)
    ? Math.min(0, Math.trunc(numericOffset))
    : 0;

  if (safeOffset === 0) return 'Bu Hafta';
  if (safeOffset === -1) return 'Geçen Hafta';
  return `${Math.abs(safeOffset)} Hafta Önce`;
}

/**
 * Formats a YYYY-MM-DD date string into readable Turkish (e.g. "Bugün · 29 Kas").
 */
export function formatTurkishDate(dateStr) {
  const todayStr = toLocalDateString();
  const yesterdayStr = addDays(todayStr, -1);
  const dt = parseLocalDate(dateStr);
  const dayNum = dt.getDate();
  const monthLabel = MONTHS_TR[dt.getMonth()];
  const weekdayLabel = WEEKDAYS_SHORT_TR[dt.getDay()];

  if (dateStr === todayStr) {
    return `Bugün · ${dayNum} ${monthLabel}`;
  }
  if (dateStr === yesterdayStr) {
    return `Dün · ${dayNum} ${monthLabel}`;
  }
  return `${dayNum} ${monthLabel} ${weekdayLabel}`;
}

/**
 * Formats a start..end date range in short Turkish (e.g. "23 Kas – 29 Kas").
 */
export function formatShortRange(startStr, endStr) {
  const s = parseLocalDate(startStr);
  const e = parseLocalDate(endStr);
  return `${s.getDate()} ${MONTHS_TR[s.getMonth()]} – ${e.getDate()} ${MONTHS_TR[e.getMonth()]}`;
}

/**
 * Picks a sensible default meal category based on current local hour.
 */
export function getDefaultMealCategory(date = new Date()) {
  const hour = date.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snack';
}
