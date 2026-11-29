export const ACTIVITY_LEVELS = [
  {
    id: 'normal',
    title: 'Normal (Günlük Rutin)',
    description: 'Okul/ofis, günlük yürüyüş ve rutin işler (düzenli spor yok)',
    multiplier: 1.2,
    proteinPerKg: 0.8,
  },
  {
    id: 'light',
    title: 'Hafif Aktif',
    description: 'Günlük rutine ek haftada 1–3 gün hafif spor veya tempolu yürüyüş',
    multiplier: 1.375,
    proteinPerKg: 1.1,
  },
  {
    id: 'moderate',
    title: 'Orta Aktif',
    description: 'Haftada 3–5 gün düzenli spor / antrenman',
    multiplier: 1.55,
    proteinPerKg: 1.4,
  },
  {
    id: 'very_active',
    title: 'Çok Aktif',
    description: 'Haftada 6–7 gün yoğun antrenman veya sürekli ayakta fiziksel iş',
    multiplier: 1.725,
    proteinPerKg: 1.7,
  },
];

export const GOAL_TYPES = [
  {
    id: 'lose_mild',
    title: 'Kilo Ver (Dengeli)',
    description: 'Haftada yaklaşık 0,3 kg kayıp',
    delta: -350,
  },
  {
    id: 'lose_standard',
    title: 'Kilo Ver (Standart)',
    description: 'Haftada yaklaşık 0,5 kg kayıp',
    delta: -500,
  },
  {
    id: 'maintain',
    title: 'Kilomu Koru',
    description: 'Mevcut kiloyu dengede tut',
    delta: 0,
  },
  {
    id: 'gain_mild',
    title: 'Kilo Al (Temiz / Yavaş)',
    description: 'Kas odaklı dengeli artış',
    delta: 300,
  },
  {
    id: 'gain_fast',
    title: 'Kilo Al (Hızlı)',
    description: 'Daha hızlı hacim ve kilo artışı',
    delta: 500,
  },
];

export const MEAL_CATEGORIES = [
  { id: 'breakfast', label: 'Kahvaltı' },
  { id: 'lunch', label: 'Öğle' },
  { id: 'dinner', label: 'Akşam' },
  { id: 'snack', label: 'Atıştırmalık' },
];

function round1(value) {
  return Math.round((Number(value) || 0) * 10) / 10;
}

/**
 * Calculates daily calorie, macro, and water targets using Mifflin-St Jeor BMR.
 */
export function calculateTargets({
  gender = 'male',
  age = 25,
  height_cm = 175,
  weight_kg = 70,
  activity_level = 'normal',
  goal_type = 'maintain',
}) {
  const safeGender = gender === 'female' ? 'female' : 'male';
  const safeAge = Math.min(100, Math.max(13, Number(age) || 25));
  const safeHeight = Math.min(230, Math.max(120, Number(height_cm) || 175));
  const safeWeight = Math.min(250, Math.max(35, Number(weight_kg) || 70));

  const activity =
    ACTIVITY_LEVELS.find((a) => a.id === activity_level) || ACTIVITY_LEVELS[0];
  const goal = GOAL_TYPES.find((g) => g.id === goal_type) || GOAL_TYPES[2];

  const bmr =
    10 * safeWeight +
    6.25 * safeHeight -
    5 * safeAge +
    (safeGender === 'male' ? 5 : -161);

  const tdee = bmr * activity.multiplier;
  const minFloor = safeGender === 'male' ? 1500 : 1200;
  const rawTarget = Math.round(tdee + goal.delta);
  const minFloorApplied = rawTarget < minFloor;
  const daily_calorie_target = Math.max(minFloor, rawTarget);

  // Clinical reference weight: apply Adjusted Body Weight when BMI >= 30
  const heightM = safeHeight / 100;
  const bmi = safeWeight / (heightM * heightM);
  const idealWeight = 24.9 * heightM * heightM;
  const refWeight =
    bmi >= 30 ? idealWeight + 0.25 * (safeWeight - idealWeight) : safeWeight;

  // Activity-tiered WHO protein standard (0.8 - 1.7 g/kg), capped at 35% of target calories
  const proteinByWeight = Math.round(refWeight * activity.proteinPerKg);
  const maxProteinByCalories = Math.round((daily_calorie_target * 0.35) / 4);
  const daily_protein_target_g = Math.min(proteinByWeight, maxProteinByCalories);

  const daily_fat_target_g = Math.round((daily_calorie_target * 0.28) / 9);
  const remainingForCarbs =
    daily_calorie_target - daily_protein_target_g * 4 - daily_fat_target_g * 9;
  const daily_carbs_target_g = Math.max(0, Math.round(remainingForCarbs / 4));

  const daily_water_target_ml = Math.min(
    3500,
    Math.max(2000, Math.round((refWeight * 30) / 250) * 250)
  );

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    daily_calorie_target,
    daily_protein_target_g,
    daily_carbs_target_g,
    daily_fat_target_g,
    daily_water_target_ml,
    minFloorApplied,
  };
}

/**
 * Ensures an item keeps immutable base nutrition values so repeated gram edits stay exact.
 */
export function normalizeEditableItem(item) {
  const baseGrams = Math.max(1, Number(item.base_grams ?? item.estimated_grams) || 100);
  const baseCalories = Math.max(0, Number(item.base_calories ?? item.calories) || 0);
  const baseProtein = Math.max(0, Number(item.base_protein_g ?? item.protein_g) || 0);
  const baseCarbs = Math.max(0, Number(item.base_carbs_g ?? item.carbs_g) || 0);
  const baseFat = Math.max(0, Number(item.base_fat_g ?? item.fat_g) || 0);

  return {
    name: item.name || 'Yiyecek',
    estimated_grams: Math.max(0, Math.round(Number(item.estimated_grams ?? baseGrams) || 0)),
    calories: Math.max(0, Math.round(Number(item.calories ?? baseCalories) || 0)),
    protein_g: round1(item.protein_g ?? baseProtein),
    carbs_g: round1(item.carbs_g ?? baseCarbs),
    fat_g: round1(item.fat_g ?? baseFat),
    base_grams: baseGrams,
    base_calories: baseCalories,
    base_protein_g: baseProtein,
    base_carbs_g: baseCarbs,
    base_fat_g: baseFat,
  };
}

/**
 * Scales a meal item proportionally when the user edits its gram weight.
 */
export function scaleItemByGrams(item, newGrams) {
  const normalized = normalizeEditableItem(item);
  const safeGrams = Math.max(0, Number(newGrams) || 0);
  const ratio = normalized.base_grams > 0 ? safeGrams / normalized.base_grams : 0;

  return {
    ...normalized,
    estimated_grams: Math.round(safeGrams),
    calories: Math.max(0, Math.round(normalized.base_calories * ratio)),
    protein_g: round1(normalized.base_protein_g * ratio),
    carbs_g: round1(normalized.base_carbs_g * ratio),
    fat_g: round1(normalized.base_fat_g * ratio),
  };
}

/**
 * Sums total calories and macros across an array of meal items.
 */
export function sumMealItems(items = []) {
  return items.reduce(
    (acc, item) => ({
      total_calories: acc.total_calories + Math.max(0, Math.round(Number(item.calories) || 0)),
      protein_g: round1(acc.protein_g + Math.max(0, Number(item.protein_g) || 0)),
      carbs_g: round1(acc.carbs_g + Math.max(0, Number(item.carbs_g) || 0)),
      fat_g: round1(acc.fat_g + Math.max(0, Number(item.fat_g) || 0)),
    }),
    { total_calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );
}

/**
 * Computes +/-50 kcal tolerance badge metadata for a day's total calories vs target.
 */
export function getCalorieDiffBadge(totalCalories, targetCalories) {
  const total = Math.round(Number(totalCalories) || 0);
  const target = Math.round(Number(targetCalories) || 0);
  const diff = total - target;

  if (Math.abs(diff) <= 50) {
    return { status: 'on_target', label: 'Tam Hedefte', diff };
  }
  if (diff < -50) {
    return { status: 'under', label: `${Math.abs(diff)} kcal Eksik`, diff };
  }
  return { status: 'over', label: `${diff} kcal Fazla`, diff };
}
