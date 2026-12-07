import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOverallMetrics,
  buildWeekMetrics,
  OVERALL_REVIEW_KEY,
} from '../src/lib/analytics.js';
import { getWeekRangeByOffset } from '../src/lib/date.js';
import { buildReviewPrompt, getSystemPrompt } from '../api/weekly-review.js';

const SAMPLE_MEALS = [
  // Week -2 (2026-11-23 .. 2026-11-29)
  { log_date: '2026-11-24', total_calories: 1950, protein_g: 110, carbs_g: 200, fat_g: 60 },
  { log_date: '2026-11-26', total_calories: 2250, protein_g: 130, carbs_g: 240, fat_g: 75 },
  // Week -1 (2026-11-30 .. 2026-12-06)
  { log_date: '2026-12-01', total_calories: 1800, protein_g: 100, carbs_g: 180, fat_g: 55 },
  { log_date: '2026-12-01', total_calories: 240, protein_g: 20, carbs_g: 20, fat_g: 8 },
  { log_date: '2026-12-04', total_calories: 2040, protein_g: 125, carbs_g: 210, fat_g: 65 },
  { log_date: '2026-12-06', total_calories: 2100, protein_g: 115, carbs_g: 230, fat_g: 70 },
];

const SAMPLE_WATERS = [
  { log_date: '2026-11-24', amount_ml: 2200 },
  { log_date: '2026-12-01', amount_ml: 2500 },
  { log_date: '2026-12-04', amount_ml: 2000 },
];

test('buildWeekMetrics handles empty current week vs completed past week accurately', () => {
  // Reference Monday 2026-12-07: new week has no meals yet
  const currentWeek = getWeekRangeByOffset(0, '2026-12-07');
  const currentMetrics = buildWeekMetrics({
    meals: SAMPLE_MEALS,
    waters: SAMPLE_WATERS,
    weekRange: currentWeek,
    dailyTarget: 2000,
  });

  assert.equal(currentMetrics.totalCalories, 0);
  assert.equal(currentMetrics.averages.logged_days, 0);
  assert.equal(currentMetrics.averages.remaining_days, 7);

  // Past week (-1: 2026-11-30 .. 2026-12-06) still keeps all logged meals and calories
  const lastWeek = getWeekRangeByOffset(-1, '2026-12-07');
  const pastMetrics = buildWeekMetrics({
    meals: SAMPLE_MEALS,
    waters: SAMPLE_WATERS,
    weekRange: lastWeek,
    dailyTarget: 2000,
  });

  assert.equal(pastMetrics.totalCalories, 2040 + 2040 + 2100);
  assert.equal(pastMetrics.averages.logged_days, 3);
  // 2040 <= 2050 and 2040 <= 2050 are on-target; 2100 > 2050 is over
  assert.equal(pastMetrics.averages.on_target_days, 2);
  assert.equal(pastMetrics.averages.remaining_days, 0);
  assert.equal(pastMetrics.averages.avg_calories, 2060);
  assert.equal(pastMetrics.averages.avg_protein_g, 120);
  assert.equal(pastMetrics.averages.avg_water_ml, 1500);
});

test('buildOverallMetrics rolls up multiple weeks and respects date window', () => {
  const overall = buildOverallMetrics({
    meals: [
      ...SAMPLE_MEALS,
      { log_date: '2026-10-01', total_calories: 3000, protein_g: 90, carbs_g: 300, fat_g: 100 },
    ],
    waters: SAMPLE_WATERS,
    windowStart: '2026-11-08',
    windowEnd: '2026-12-07',
    dailyTarget: 2000,
  });

  assert.equal(OVERALL_REVIEW_KEY, '1970-01-01');
  assert.equal(overall.days.length, 5);
  assert.equal(overall.days[0].dateStr, '2026-11-24');
  assert.equal(overall.days[4].dateStr, '2026-12-06');
  assert.equal(overall.weeklySummaries.length, 2);
  assert.deepEqual(
    overall.weeklySummaries.map((w) => w.weekStart),
    ['2026-11-23', '2026-11-30']
  );
  assert.equal(overall.weeklySummaries[0].logged_days, 2);
  assert.equal(overall.weeklySummaries[1].logged_days, 3);
  assert.equal(overall.averages.logged_days, 5);
  assert.equal(overall.averages.weeks_with_data, 2);
  assert.equal(overall.averages.on_target_days, 3);
  assert.equal(overall.periodRange.firstLoggedDate, '2026-11-24');
  assert.equal(overall.periodRange.lastLoggedDate, '2026-12-06');

  const empty = buildOverallMetrics({
    meals: [],
    waters: [],
    windowStart: '2026-11-08',
    windowEnd: '2026-12-07',
  });
  assert.equal(empty.averages.logged_days, 0);
  assert.equal(empty.weeklySummaries.length, 0);
});

test('weekly-review prompt helpers adapt cleanly for overall and past week modes', () => {
  const targets = {
    daily_calorie_target: 2000,
    daily_protein_target_g: 120,
    daily_carbs_target_g: 220,
    daily_fat_target_g: 65,
    daily_water_target_ml: 2500,
  };

  const overallSys = getSystemPrompt('overall');
  assert.match(overallSys, /genel beslenme geçmişini/i);

  const overallPrompt = buildReviewPrompt({
    mode: 'overall',
    targets,
    days: [{ dateStr: '2026-12-01', calories: 2040 }],
    averages: { logged_days: 5, avg_calories: 2076 },
    periodRange: {
      windowStart: '2026-11-08',
      windowEnd: '2026-12-07',
      firstLoggedDate: '2026-11-24',
      lastLoggedDate: '2026-12-06',
    },
    weeklySummaries: [{ weekStart: '2026-11-30', total_calories: 6180 }],
  });
  assert.match(overallPrompt, /genel beslenme geçmişi/i);
  assert.match(overallPrompt, /Haftalık Özetler/i);

  const pastWeekPrompt = buildReviewPrompt({
    mode: 'week',
    targets,
    days: [{ dateStr: '2026-12-01', calories: 2040 }],
    averages: { logged_days: 3 },
    weekRange: { weekStart: '2026-11-30', weekEnd: '2026-12-06' },
    isPastWeek: true,
  });
  assert.match(pastWeekPrompt, /Tamamlanmış geçmiş hafta/);
  assert.match(pastWeekPrompt, /2026-11-30 - 2026-12-06/);
});
