import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTargets,
  getCalorieDiffBadge,
  scaleItemByGrams,
  sumMealItems,
} from '../src/lib/calculator.js';

test('calculateTargets computes Mifflin-St Jeor BMR, TDEE, macros, and water for male', () => {
  const res = calculateTargets({
    gender: 'male',
    age: 30,
    height_cm: 180,
    weight_kg: 80,
    activity_level: 'moderate', // 1.55, protein 1.4 g/kg
    goal_type: 'lose_standard', // -500
  });

  // BMR = 10*80 + 6.25*180 - 5*30 + 5 = 1780
  assert.equal(res.bmr, 1780);
  // TDEE = 1780 * 1.55 = 2759
  assert.equal(res.tdee, 2759);
  assert.equal(res.daily_calorie_target, 2259);
  assert.equal(res.minFloorApplied, false);
  // Protein = round(80 * 1.4) = 112g, Fat = round(2259 * 0.28 / 9) = 70g
  assert.equal(res.daily_protein_target_g, 112);
  assert.equal(res.daily_fat_target_g, 70);
  assert.ok(res.daily_carbs_target_g > 0);
  // Water = max(2000, round((80*30)/250)*250) = 2500
  assert.equal(res.daily_water_target_ml, 2500);
});

test('calculateTargets applies WHO sedentary multiplier (1.2) and 0.8 g/kg protein', () => {
  const res = calculateTargets({
    gender: 'male',
    age: 21,
    height_cm: 181,
    weight_kg: 90,
    activity_level: 'normal', // 1.2, protein 0.8 g/kg
    goal_type: 'lose_standard', // -500
  });

  // BMR = 10*90 + 6.25*181 - 5*21 + 5 = 900 + 1131.25 - 105 + 5 = 1931.25 -> 1931
  assert.equal(res.bmr, 1931);
  // TDEE = 1931.25 * 1.2 = 2317.5 -> 2318
  assert.equal(res.tdee, 2318);
  assert.equal(res.daily_calorie_target, 1818);
  // BMI = 90 / (1.81^2) = 27.47 (< 30) -> refWeight = 90 -> protein = round(90 * 0.8) = 72g
  assert.equal(res.daily_protein_target_g, 72);
  // Water = round((90 * 30) / 250) * 250 = 2750 ml
  assert.equal(res.daily_water_target_ml, 2750);
});

test('calculateTargets enforces health floor (1200 female, 1500 male)', () => {
  const femaleLow = calculateTargets({
    gender: 'female',
    age: 45,
    height_cm: 155,
    weight_kg: 50,
    activity_level: 'normal',
    goal_type: 'lose_standard',
  });
  assert.equal(femaleLow.daily_calorie_target, 1200);
  assert.equal(femaleLow.minFloorApplied, true);

  const maleLow = calculateTargets({
    gender: 'male',
    age: 50,
    height_cm: 165,
    weight_kg: 58,
    activity_level: 'normal',
    goal_type: 'lose_standard',
  });
  assert.equal(maleLow.daily_calorie_target, 1500);
  assert.equal(maleLow.minFloorApplied, true);
});

test('calculateTargets uses adjusted body weight for BMI >= 30 and caps water at 3500ml', () => {
  const edge = calculateTargets({
    gender: 'female',
    age: 40,
    height_cm: 155,
    weight_kg: 135,
    activity_level: 'normal',
    goal_type: 'lose_standard',
  });

  assert.ok(edge.daily_carbs_target_g >= 0);
  assert.ok(edge.daily_protein_target_g * 4 <= edge.daily_calorie_target * 0.36);
  assert.ok(edge.daily_water_target_ml <= 3500);
});

test('calculateTargets enforces minimum 2000ml water and rounds to 250ml', () => {
  const lightUser = calculateTargets({
    gender: 'female',
    age: 22,
    height_cm: 160,
    weight_kg: 48,
    activity_level: 'light',
    goal_type: 'maintain',
  });
  assert.equal(lightUser.daily_water_target_ml, 2000);
});

test('scaleItemByGrams scales proportionally and keeps base ratios accurate across edits', () => {
  const initial = {
    name: 'Izgara Tavuk',
    estimated_grams: 150,
    calories: 248,
    protein_g: 46.5,
    carbs_g: 0,
    fat_g: 5.4,
  };

  const doubled = scaleItemByGrams(initial, 300);
  assert.equal(doubled.estimated_grams, 300);
  assert.equal(doubled.calories, 496);
  assert.equal(doubled.protein_g, 93);
  assert.equal(doubled.fat_g, 10.8);

  const backTo75 = scaleItemByGrams(doubled, 75);
  assert.equal(backTo75.estimated_grams, 75);
  assert.equal(backTo75.calories, 124);
  assert.equal(backTo75.protein_g, 23.3);
});

test('sumMealItems sums calories and macros cleanly', () => {
  const totals = sumMealItems([
    { calories: 250, protein_g: 20.4, carbs_g: 10.2, fat_g: 12.1 },
    { calories: 150, protein_g: 5.1, carbs_g: 22.3, fat_g: 3.4 },
  ]);
  assert.deepEqual(totals, {
    total_calories: 400,
    protein_g: 25.5,
    carbs_g: 32.5,
    fat_g: 15.5,
  });
});

test('getCalorieDiffBadge respects +/-50 kcal tolerance boundaries', () => {
  assert.equal(getCalorieDiffBadge(1950, 2000).status, 'on_target');
  assert.equal(getCalorieDiffBadge(2050, 2000).status, 'on_target');
  assert.equal(getCalorieDiffBadge(2000, 2000).status, 'on_target');

  const under = getCalorieDiffBadge(1949, 2000);
  assert.equal(under.status, 'under');
  assert.equal(under.label, '51 kcal Eksik');

  const over = getCalorieDiffBadge(2051, 2000);
  assert.equal(over.status, 'over');
  assert.equal(over.label, '51 kcal Fazla');
});
