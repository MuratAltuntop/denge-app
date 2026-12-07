import { getWeekRange, parseLocalDate } from './date.js';

const WEEKDAYS_SHORT_TR = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

/**
 * Sentinel DATE key used to cache the overall history AI review inside
 * the existing `weekly_reviews` table without requiring a schema migration.
 */
export const OVERALL_REVIEW_KEY = '1970-01-01';

/**
 * Indexes meal_logs and water_logs arrays by YYYY-MM-DD log_date.
 */
export function indexLogsByDate(meals = [], waters = []) {
  const mealsMap = new Map();
  for (const m of meals) {
    if (!m?.log_date) continue;
    if (!mealsMap.has(m.log_date)) mealsMap.set(m.log_date, []);
    mealsMap.get(m.log_date).push(m);
  }

  const waterMap = new Map();
  for (const w of waters) {
    if (!w?.log_date) continue;
    waterMap.set(w.log_date, Number(w.amount_ml) || 0);
  }

  return { mealsMap, waterMap };
}

function summarizeDayMeals(dayMeals = [], waterMl = 0) {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;

  for (const m of dayMeals) {
    calories += Number(m.total_calories) || 0;
    protein += Number(m.protein_g) || 0;
    carbs += Number(m.carbs_g) || 0;
    fat += Number(m.fat_g) || 0;
  }

  return {
    calories,
    protein,
    carbs,
    fat,
    water_ml: Number(waterMl) || 0,
  };
}

/**
 * Computes 7-day chart data, weekly calorie total, and averages for a given weekRange.
 */
export function buildWeekMetrics({
  meals = [],
  waters = [],
  weekRange,
  dailyTarget = 2000,
}) {
  const { mealsMap, waterMap } = indexLogsByDate(meals, waters);
  const target = dailyTarget || 2000;

  let totalCalories = 0;
  let loggedDaysCount = 0;
  let onTargetDaysCount = 0;
  let remainingDaysCount = 0;
  let sumProtein = 0;
  let sumCarbs = 0;
  let sumFat = 0;
  let sumWater = 0;

  const chartData = (weekRange?.days || []).map((d) => {
    const dayMeals = mealsMap.get(d.dateStr) || [];
    const summary = summarizeDayMeals(dayMeals, waterMap.get(d.dateStr) || 0);

    totalCalories += summary.calories;
    if (d.isFuture || (d.isToday && dayMeals.length === 0)) {
      remainingDaysCount += 1;
    }
    if (dayMeals.length > 0) {
      loggedDaysCount += 1;
      if (summary.calories <= target + 50) {
        onTargetDaysCount += 1;
      }
      sumProtein += summary.protein;
      sumCarbs += summary.carbs;
      sumFat += summary.fat;
      sumWater += summary.water_ml;
    }

    return {
      dateStr: d.dateStr,
      dayLabel: d.dayLabel,
      calories: summary.calories,
      target,
      protein_g: Math.round(summary.protein),
      carbs_g: Math.round(summary.carbs),
      fat_g: Math.round(summary.fat),
      water_ml: summary.water_ml,
    };
  });

  const averages =
    loggedDaysCount > 0
      ? {
          logged_days: loggedDaysCount,
          on_target_days: onTargetDaysCount,
          remaining_days: remainingDaysCount,
          avg_calories: Math.round(totalCalories / loggedDaysCount),
          avg_protein_g: Math.round(sumProtein / loggedDaysCount),
          avg_carbs_g: Math.round(sumCarbs / loggedDaysCount),
          avg_fat_g: Math.round(sumFat / loggedDaysCount),
          avg_water_ml: Math.round(sumWater / loggedDaysCount),
        }
      : {
          logged_days: 0,
          on_target_days: 0,
          remaining_days: remainingDaysCount,
        };

  return {
    chartData,
    totalCalories,
    averages,
  };
}

/**
 * Computes multi-week nutrition rollups and overall averages for a date window.
 */
export function buildOverallMetrics({
  meals = [],
  waters = [],
  windowStart,
  windowEnd,
  dailyTarget = 2000,
}) {
  const { mealsMap, waterMap } = indexLogsByDate(meals, waters);
  const target = dailyTarget || 2000;

  const loggedDates = Array.from(mealsMap.keys())
    .filter((dateStr) => {
      if (windowStart && dateStr < windowStart) return false;
      if (windowEnd && dateStr > windowEnd) return false;
      return (mealsMap.get(dateStr) || []).length > 0;
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  let totalCalories = 0;
  let onTargetDaysCount = 0;
  let sumProtein = 0;
  let sumCarbs = 0;
  let sumFat = 0;
  let sumWater = 0;

  const weekRollups = new Map();

  const days = loggedDates.map((dateStr) => {
    const dayMeals = mealsMap.get(dateStr) || [];
    const summary = summarizeDayMeals(dayMeals, waterMap.get(dateStr) || 0);
    const dt = parseLocalDate(dateStr);
    const dayLabel = WEEKDAYS_SHORT_TR[dt.getDay()];
    const isOnTarget = summary.calories <= target + 50;

    totalCalories += summary.calories;
    if (isOnTarget) onTargetDaysCount += 1;
    sumProtein += summary.protein;
    sumCarbs += summary.carbs;
    sumFat += summary.fat;
    sumWater += summary.water_ml;

    const { weekStart, weekEnd } = getWeekRange(dateStr, windowEnd || dateStr);
    if (!weekRollups.has(weekStart)) {
      weekRollups.set(weekStart, {
        weekStart,
        weekEnd,
        logged_days: 0,
        on_target_days: 0,
        total_calories: 0,
        sum_protein_g: 0,
        sum_water_ml: 0,
      });
    }
    const rollup = weekRollups.get(weekStart);
    rollup.logged_days += 1;
    if (isOnTarget) rollup.on_target_days += 1;
    rollup.total_calories += summary.calories;
    rollup.sum_protein_g += summary.protein;
    rollup.sum_water_ml += summary.water_ml;

    return {
      dateStr,
      dayLabel,
      calories: summary.calories,
      target,
      protein_g: Math.round(summary.protein),
      carbs_g: Math.round(summary.carbs),
      fat_g: Math.round(summary.fat),
      water_ml: summary.water_ml,
    };
  });

  const weeklySummaries = Array.from(weekRollups.values())
    .sort((a, b) => (a.weekStart < b.weekStart ? -1 : a.weekStart > b.weekStart ? 1 : 0))
    .map((w) => ({
      weekStart: w.weekStart,
      weekEnd: w.weekEnd,
      logged_days: w.logged_days,
      on_target_days: w.on_target_days,
      total_calories: w.total_calories,
      avg_calories: Math.round(w.total_calories / w.logged_days),
      avg_protein_g: Math.round(w.sum_protein_g / w.logged_days),
      avg_water_ml: Math.round(w.sum_water_ml / w.logged_days),
    }));

  const loggedCount = days.length;
  const averages =
    loggedCount > 0
      ? {
          logged_days: loggedCount,
          on_target_days: onTargetDaysCount,
          weeks_with_data: weeklySummaries.length,
          avg_calories: Math.round(totalCalories / loggedCount),
          avg_protein_g: Math.round(sumProtein / loggedCount),
          avg_carbs_g: Math.round(sumCarbs / loggedCount),
          avg_fat_g: Math.round(sumFat / loggedCount),
          avg_water_ml: Math.round(sumWater / loggedCount),
        }
      : {
          logged_days: 0,
          on_target_days: 0,
          weeks_with_data: 0,
        };

  const periodRange = {
    windowStart: windowStart || days[0]?.dateStr || '',
    windowEnd: windowEnd || days[days.length - 1]?.dateStr || '',
    firstLoggedDate: days[0]?.dateStr || null,
    lastLoggedDate: days[days.length - 1]?.dateStr || null,
  };

  return {
    days,
    weeklySummaries,
    averages,
    periodRange,
  };
}
