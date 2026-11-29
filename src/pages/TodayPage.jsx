import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, FileText, Flame, Loader2, PenLine, ScanBarcode, Target } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { GOAL_TYPES, MEAL_CATEGORIES, sumMealItems } from '../lib/calculator.js';
import { getDefaultMealCategory } from '../lib/date.js';
import DateNavigator from '../components/dashboard/DateNavigator.jsx';
import CalorieSummaryCard from '../components/dashboard/CalorieSummaryCard.jsx';
import WaterCard from '../components/dashboard/WaterCard.jsx';
import MealCategoryCard from '../components/dashboard/MealCategoryCard.jsx';
import ScannerModal from '../components/scanner/ScannerModal.jsx';
import MealReviewModal from '../components/scanner/MealReviewModal.jsx';

export default function TodayPage({
  user,
  profile,
  selectedDate,
  onChangeDate,
  onNotify,
}) {
  const [meals, setMeals] = useState([]);
  const [waterMl, setWaterMl] = useState(0);
  const [loading, setLoading] = useState(true);
  const [waterUpdating, setWaterUpdating] = useState(false);

  const [scannerState, setScannerState] = useState(null); // { tab, category }
  const [reviewDraft, setReviewDraft] = useState(null);
  const [savingMeal, setSavingMeal] = useState(false);

  const loadDayData = useCallback(async () => {
    setLoading(true);
    try {
      const [mealsRes, waterRes] = await Promise.all([
        supabase
          .from('meal_logs')
          .select('*')
          .eq('user_id', user.id)
          .eq('log_date', selectedDate)
          .order('created_at', { ascending: true }),
        supabase
          .from('water_logs')
          .select('amount_ml')
          .eq('user_id', user.id)
          .eq('log_date', selectedDate)
          .maybeSingle(),
      ]);

      if (mealsRes.error) throw mealsRes.error;
      if (waterRes.error) throw waterRes.error;

      setMeals(mealsRes.data || []);
      setWaterMl(waterRes.data?.amount_ml || 0);
    } catch (err) {
      onNotify?.(err?.message || 'Günlük veriler yüklenemedi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user.id, selectedDate, onNotify]);

  useEffect(() => {
    loadDayData();
  }, [loadDayData]);

  const totals = useMemo(() => {
    const mapped = meals.map((m) => ({
      calories: m.total_calories,
      protein_g: m.protein_g,
      carbs_g: m.carbs_g,
      fat_g: m.fat_g,
    }));
    return sumMealItems(mapped);
  }, [meals]);

  const mealsByCategory = useMemo(() => {
    const grouped = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const meal of meals) {
      const key = grouped[meal.meal_category] ? meal.meal_category : 'snack';
      grouped[key].push(meal);
    }
    return grouped;
  }, [meals]);

  async function handleChangeWater(delta) {
    const nextAmount = Math.max(0, waterMl + delta);
    const prevAmount = waterMl;
    setWaterMl(nextAmount);
    setWaterUpdating(true);
    try {
      const { error } = await supabase.from('water_logs').upsert(
        {
          user_id: user.id,
          log_date: selectedDate,
          amount_ml: nextAmount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,log_date' }
      );
      if (error) throw error;
    } catch (err) {
      setWaterMl(prevAmount);
      onNotify?.(err?.message || 'Su kaydı güncellenemedi.', 'error');
    } finally {
      setWaterUpdating(false);
    }
  }

  async function handleSaveMeal(mealPayload) {
    setSavingMeal(true);
    try {
      if (mealPayload.id) {
        const { data, error } = await supabase
          .from('meal_logs')
          .update({
            meal_category: mealPayload.meal_category,
            meal_name: mealPayload.meal_name,
            total_calories: mealPayload.total_calories,
            protein_g: mealPayload.protein_g,
            carbs_g: mealPayload.carbs_g,
            fat_g: mealPayload.fat_g,
            items: mealPayload.items,
          })
          .eq('id', mealPayload.id)
          .eq('user_id', user.id)
          .select()
          .single();

        if (error) throw error;
        setMeals((prev) => prev.map((m) => (m.id === data.id ? data : m)));
        onNotify?.('Öğün güncellendi.');
      } else {
        const { data, error } = await supabase
          .from('meal_logs')
          .insert({
            user_id: user.id,
            log_date: selectedDate,
            meal_category: mealPayload.meal_category,
            input_type: mealPayload.input_type,
            meal_name: mealPayload.meal_name,
            total_calories: mealPayload.total_calories,
            protein_g: mealPayload.protein_g,
            carbs_g: mealPayload.carbs_g,
            fat_g: mealPayload.fat_g,
            items: mealPayload.items,
          })
          .select()
          .single();

        if (error) throw error;
        setMeals((prev) => [...prev, data]);
        onNotify?.('Öğün eklendi!');
      }
      setReviewDraft(null);
    } catch (err) {
      onNotify?.(err?.message || 'Öğün kaydedilemedi.', 'error');
    } finally {
      setSavingMeal(false);
    }
  }

  async function handleDeleteMeal(meal) {
    try {
      const { error } = await supabase
        .from('meal_logs')
        .delete()
        .eq('id', meal.id)
        .eq('user_id', user.id);
      if (error) throw error;
      setMeals((prev) => prev.filter((m) => m.id !== meal.id));
      onNotify?.(`"${meal.meal_name}" silindi.`);
    } catch (err) {
      onNotify?.(err?.message || 'Öğün silinemedi.', 'error');
    }
  }

  const goalTitle =
    GOAL_TYPES.find((g) => g.id === profile?.goal_type)?.title?.split('(')[0]?.trim() ||
    'Günlük Hedef';
  const targetCalories = profile?.daily_calorie_target || 2000;
  const pctDone = targetCalories > 0 ? Math.round((totals.total_calories / targetCalories) * 100) : 0;

  const quickActions = [
    {
      tab: 'image',
      label: 'Fotoğraf',
      sub: 'AI Tara',
      icon: Camera,
      btnCls: 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:from-emerald-600 hover:to-emerald-700',
      iconWrapCls: 'bg-white/20 text-white',
      subCls: 'text-emerald-100',
    },
    {
      tab: 'text',
      label: 'Metin',
      sub: 'Yaz',
      icon: FileText,
      btnCls: 'bg-white text-slate-800 border border-slate-200/80 hover:border-emerald-300',
      iconWrapCls: 'bg-emerald-50 text-emerald-600',
      subCls: 'text-slate-400',
    },
    {
      tab: 'barcode',
      label: 'Barkod',
      sub: 'Okut',
      icon: ScanBarcode,
      btnCls: 'bg-white text-slate-800 border border-slate-200/80 hover:border-amber-300',
      iconWrapCls: 'bg-amber-50 text-amber-600',
      subCls: 'text-slate-400',
    },
    {
      tab: 'manual',
      label: 'Manuel',
      sub: 'Gir',
      icon: PenLine,
      btnCls: 'bg-white text-slate-800 border border-slate-200/80 hover:border-sky-300',
      iconWrapCls: 'bg-sky-50 text-sky-600',
      subCls: 'text-slate-400',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-500/20 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-slate-900 truncate leading-tight">
              Merhaba{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}
            </h1>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="font-semibold text-emerald-700">Denge</span>
              <span>·</span>
              <span className="truncate">{goalTitle}</span>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white border border-slate-200/80 shadow-2xs shrink-0">
          <Target className="w-3.5 h-3.5 text-emerald-600" />
          <span className="text-xs font-bold text-slate-800 tabular-nums">
            %{pctDone}
          </span>
        </div>
      </div>

      <DateNavigator selectedDate={selectedDate} onChangeDate={onChangeDate} />

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          <span className="text-xs font-medium">Veriler yükleniyor...</span>
        </div>
      ) : (
        <>
          <CalorieSummaryCard totals={totals} profile={profile} />

          <div className="grid grid-cols-4 gap-2">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.tab}
                  type="button"
                  onClick={() =>
                    setScannerState({
                      tab: act.tab,
                      category: getDefaultMealCategory(),
                    })
                  }
                  className={`py-2.5 px-2 rounded-2xl flex flex-col items-center justify-center gap-1 shadow-2xs active:scale-95 transition ${act.btnCls}`}
                >
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${act.iconWrapCls}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold leading-none mt-0.5">{act.label}</span>
                  <span className={`text-[10px] font-medium leading-none ${act.subCls}`}>
                    {act.sub}
                  </span>
                </button>
              );
            })}
          </div>

          <WaterCard
            amountMl={waterMl}
            targetMl={profile?.daily_water_target_ml || 2500}
            onChangeWater={handleChangeWater}
            updating={waterUpdating}
          />

          <div className="space-y-3">
            {MEAL_CATEGORIES.map((cat) => (
              <MealCategoryCard
                key={cat.id}
                category={cat.id}
                meals={mealsByCategory[cat.id]}
                onQuickAdd={(categoryId) =>
                  setScannerState({ tab: 'image', category: categoryId })
                }
                onEditMeal={(meal) => setReviewDraft(meal)}
                onDeleteMeal={handleDeleteMeal}
              />
            ))}
          </div>
        </>
      )}

      {scannerState && (
        <ScannerModal
          userId={user.id}
          initialTab={scannerState.tab}
          defaultCategory={scannerState.category}
          onClose={() => setScannerState(null)}
          onAnalyzed={(result) => {
            const category = result.meal_category || scannerState.category;
            setScannerState(null);
            setReviewDraft({
              ...result,
              meal_category: category,
            });
          }}
        />
      )}

      {reviewDraft && (
        <MealReviewModal
          draft={reviewDraft}
          defaultCategory={reviewDraft.meal_category || getDefaultMealCategory()}
          saving={savingMeal}
          onClose={() => setReviewDraft(null)}
          onSave={handleSaveMeal}
        />
      )}
    </div>
  );
}
