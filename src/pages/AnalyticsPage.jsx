import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Dumbbell, Flame, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { requestWeeklyReview } from '../lib/api.js';
import { addDays, getWeekRange, toLocalDateString } from '../lib/date.js';
import WeeklyBudgetCard from '../components/analytics/WeeklyBudgetCard.jsx';
import WeeklyChart from '../components/analytics/WeeklyChart.jsx';
import WeeklyAiReviewCard from '../components/analytics/WeeklyAiReviewCard.jsx';
import HistoryList from '../components/analytics/HistoryList.jsx';

export default function AnalyticsPage({ user, profile, onJumpToDate, onNotify }) {
  const [meals, setMeals] = useState([]);
  const [waters, setWaters] = useState([]);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generatingReview, setGeneratingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const todayStr = toLocalDateString();
  const weekRange = useMemo(() => getWeekRange(todayStr), [todayStr]);
  const thirtyDaysAgo = useMemo(() => addDays(todayStr, -29), [todayStr]);
  const queryStart = weekRange.weekStart < thirtyDaysAgo ? weekRange.weekStart : thirtyDaysAgo;

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [mealsRes, watersRes, reviewRes] = await Promise.all([
        supabase
          .from('meal_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('log_date', queryStart)
          .lte('log_date', todayStr)
          .order('created_at', { ascending: true }),
        supabase
          .from('water_logs')
          .select('log_date, amount_ml')
          .eq('user_id', user.id)
          .gte('log_date', queryStart)
          .lte('log_date', todayStr),
        supabase
          .from('weekly_reviews')
          .select('*')
          .eq('user_id', user.id)
          .eq('week_start', weekRange.weekStart)
          .maybeSingle(),
      ]);

      if (mealsRes.error) throw mealsRes.error;
      if (watersRes.error) throw watersRes.error;
      if (reviewRes.error) throw reviewRes.error;

      setMeals(mealsRes.data || []);
      setWaters(watersRes.data || []);
      setReview(reviewRes.data || null);
    } catch (err) {
      onNotify?.(err?.message || 'Analiz verileri yüklenemedi.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user.id, queryStart, todayStr, weekRange.weekStart, onNotify]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const dailyTarget = profile?.daily_calorie_target || 2000;

  const { weekChartData, weekTotalCalories, weekDaysPayload, weekAverages, historyDays } =
    useMemo(() => {
      const mealsMap = new Map();
      for (const m of meals) {
        if (!mealsMap.has(m.log_date)) mealsMap.set(m.log_date, []);
        mealsMap.get(m.log_date).push(m);
      }

      const waterMap = new Map();
      for (const w of waters) {
        waterMap.set(w.log_date, Number(w.amount_ml) || 0);
      }

      let totalWeekCal = 0;
      let loggedDaysCount = 0;
      let onTargetDaysCount = 0;
      let remainingDaysCount = 0;
      let sumProtein = 0;
      let sumCarbs = 0;
      let sumFat = 0;
      let sumWater = 0;

      const chart = weekRange.days.map((d) => {
        const dayMeals = mealsMap.get(d.dateStr) || [];
        const calories = dayMeals.reduce((s, m) => s + (Number(m.total_calories) || 0), 0);
        const protein_g = dayMeals.reduce((s, m) => s + (Number(m.protein_g) || 0), 0);
        const carbs_g = dayMeals.reduce((s, m) => s + (Number(m.carbs_g) || 0), 0);
        const fat_g = dayMeals.reduce((s, m) => s + (Number(m.fat_g) || 0), 0);
        const water_ml = waterMap.get(d.dateStr) || 0;

        totalWeekCal += calories;
        if (d.isFuture || (d.isToday && dayMeals.length === 0)) {
          remainingDaysCount += 1;
        }
        if (dayMeals.length > 0) {
          loggedDaysCount += 1;
          if (calories <= dailyTarget + 50) {
            onTargetDaysCount += 1;
          }
          sumProtein += protein_g;
          sumCarbs += carbs_g;
          sumFat += fat_g;
          sumWater += water_ml;
        }

        return {
          dateStr: d.dateStr,
          dayLabel: d.dayLabel,
          calories,
          target: dailyTarget,
          protein_g: Math.round(protein_g),
          carbs_g: Math.round(carbs_g),
          fat_g: Math.round(fat_g),
          water_ml,
        };
      });

      const averages =
        loggedDaysCount > 0
          ? {
              logged_days: loggedDaysCount,
              on_target_days: onTargetDaysCount,
              remaining_days: remainingDaysCount,
              avg_calories: Math.round(totalWeekCal / loggedDaysCount),
              avg_protein_g: Math.round(sumProtein / loggedDaysCount),
              avg_carbs_g: Math.round(sumCarbs / loggedDaysCount),
              avg_fat_g: Math.round(sumFat / loggedDaysCount),
              avg_water_ml: Math.round(sumWater / loggedDaysCount),
            }
          : { logged_days: 0, on_target_days: 0, remaining_days: remainingDaysCount };

      const history = Array.from(mealsMap.entries())
        .filter(([dateStr]) => dateStr >= thirtyDaysAgo)
        .sort(([a], [b]) => (a < b ? 1 : -1))
        .map(([dateStr, dayMeals]) => ({
          dateStr,
          meals: dayMeals,
          totalCalories: dayMeals.reduce((s, m) => s + (Number(m.total_calories) || 0), 0),
          waterMl: waterMap.get(dateStr) || 0,
        }));

      return {
        weekChartData: chart,
        weekTotalCalories: totalWeekCal,
        weekDaysPayload: chart,
        weekAverages: averages,
        historyDays: history,
      };
    }, [meals, waters, weekRange, dailyTarget, thirtyDaysAgo]);

  async function handleGenerateReview() {
    setReviewError('');
    setGeneratingReview(true);
    try {
      const result = await requestWeeklyReview({
        weekRange: { weekStart: weekRange.weekStart, weekEnd: weekRange.weekEnd },
        targets: {
          daily_calorie_target: profile?.daily_calorie_target || 2000,
          daily_protein_target_g: profile?.daily_protein_target_g || 120,
          daily_carbs_target_g: profile?.daily_carbs_target_g || 220,
          daily_fat_target_g: profile?.daily_fat_target_g || 65,
          daily_water_target_ml: profile?.daily_water_target_ml || 2500,
        },
        days: weekDaysPayload,
        averages: weekAverages,
      });

      const { data, error } = await supabase
        .from('weekly_reviews')
        .upsert(
          {
            user_id: user.id,
            week_start: weekRange.weekStart,
            overall_status: result.overall_status,
            summary: result.summary,
            highlights: result.highlights,
            next_week_tip: result.next_week_tip,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,week_start' }
        )
        .select()
        .single();

      if (error) throw error;
      setReview(data);
      onNotify?.('Haftalık AI değerlendirmen güncellendi!');
    } catch (err) {
      setReviewError(err?.message || 'Haftalık değerlendirme oluşturulamadı.');
    } finally {
      setGeneratingReview(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Analiz &amp; Geçmiş</h1>
        <p className="text-xs text-slate-500">Haftalık bütçen, trendin ve AI koçun</p>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          <span className="text-xs font-medium">Analiz hazırlanıyor...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Flame className="w-3.5 h-3.5 text-emerald-600" />
                Günlük Ort.
              </div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums mt-1">
                {weekAverages.avg_calories
                  ? `${weekAverages.avg_calories.toLocaleString('tr-TR')}`
                  : '—'}
              </div>
              <div className="text-[10px] text-slate-400">kcal / gün</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Dumbbell className="w-3.5 h-3.5 text-emerald-600" />
                Ort. Protein
              </div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums mt-1">
                {weekAverages.avg_protein_g ? `${weekAverages.avg_protein_g} g` : '—'}
              </div>
              <div className="text-[10px] text-slate-400">
                Hedef: {profile?.daily_protein_target_g || 72} g
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                Hedefte Gün
              </div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums mt-1">
                {weekAverages.on_target_days || 0} / {weekAverages.logged_days || 0}
              </div>
              <div className="text-[10px] text-slate-400">bu hafta</div>
            </div>
          </div>

          <WeeklyBudgetCard
            weekRange={weekRange}
            totalCalories={weekTotalCalories}
            dailyTarget={dailyTarget}
            remainingDaysCount={weekAverages.remaining_days || 0}
          />

          <WeeklyChart chartData={weekChartData} dailyTarget={dailyTarget} />

          <WeeklyAiReviewCard
            review={review}
            loading={generatingReview}
            error={reviewError}
            hasData={weekAverages.logged_days > 0}
            onGenerate={handleGenerateReview}
          />

          <HistoryList
            days={historyDays}
            dailyTarget={dailyTarget}
            onJumpToDate={onJumpToDate}
          />
        </>
      )}
    </div>
  );
}
