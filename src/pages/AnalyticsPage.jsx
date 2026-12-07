import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Dumbbell, Flame, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { requestWeeklyReview } from '../lib/api.js';
import {
  buildOverallMetrics,
  buildWeekMetrics,
  indexLogsByDate,
  OVERALL_REVIEW_KEY,
} from '../lib/analytics.js';
import {
  addDays,
  formatShortRange,
  getRelativeWeekLabel,
  getWeekRangeByOffset,
  toLocalDateString,
} from '../lib/date.js';
import WeekNavigator from '../components/analytics/WeekNavigator.jsx';
import WeeklyBudgetCard from '../components/analytics/WeeklyBudgetCard.jsx';
import WeeklyChart from '../components/analytics/WeeklyChart.jsx';
import WeeklyAiReviewCard from '../components/analytics/WeeklyAiReviewCard.jsx';
import HistoryList from '../components/analytics/HistoryList.jsx';

export default function AnalyticsPage({ user, profile, onJumpToDate, onNotify }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const [aiMode, setAiMode] = useState('overall');
  const [meals, setMeals] = useState([]);
  const [waters, setWaters] = useState([]);
  const [reviewsByKey, setReviewsByKey] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingRange, setLoadingRange] = useState(false);
  const [generatingReview, setGeneratingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const loadedStartRef = useRef(null);
  const requestIdRef = useRef(0);

  const todayStr = toLocalDateString();
  const selectedWeekRange = useMemo(
    () => getWeekRangeByOffset(weekOffset, todayStr),
    [weekOffset, todayStr]
  );
  const thirtyDaysAgo = useMemo(() => addDays(todayStr, -29), [todayStr]);
  const requiredStart =
    selectedWeekRange.weekStart < thirtyDaysAgo
      ? selectedWeekRange.weekStart
      : thirtyDaysAgo;

  const loadInitialAnalytics = useCallback(
    async (startDate) => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      try {
        const [mealsRes, watersRes, reviewsRes] = await Promise.all([
          supabase
            .from('meal_logs')
            .select('*')
            .eq('user_id', user.id)
            .gte('log_date', startDate)
            .lte('log_date', todayStr)
            .order('created_at', { ascending: true }),
          supabase
            .from('water_logs')
            .select('log_date, amount_ml')
            .eq('user_id', user.id)
            .gte('log_date', startDate)
            .lte('log_date', todayStr),
          supabase
            .from('weekly_reviews')
            .select('*')
            .eq('user_id', user.id),
        ]);

        if (mealsRes.error) throw mealsRes.error;
        if (watersRes.error) throw watersRes.error;
        if (reviewsRes.error) throw reviewsRes.error;
        if (reqId !== requestIdRef.current) return;

        const mappedReviews = {};
        for (const row of reviewsRes.data || []) {
          if (row?.week_start) {
            mappedReviews[row.week_start] = row;
          }
        }

        loadedStartRef.current = startDate;
        setMeals(mealsRes.data || []);
        setWaters(watersRes.data || []);
        setReviewsByKey(mappedReviews);
      } catch (err) {
        if (reqId === requestIdRef.current) {
          onNotify?.(err?.message || 'Analiz verileri yüklenemedi.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [user.id, todayStr, onNotify]
  );

  const expandAnalyticsRange = useCallback(
    async (startDate) => {
      const reqId = ++requestIdRef.current;
      setLoadingRange(true);
      try {
        const [mealsRes, watersRes] = await Promise.all([
          supabase
            .from('meal_logs')
            .select('*')
            .eq('user_id', user.id)
            .gte('log_date', startDate)
            .lte('log_date', todayStr)
            .order('created_at', { ascending: true }),
          supabase
            .from('water_logs')
            .select('log_date, amount_ml')
            .eq('user_id', user.id)
            .gte('log_date', startDate)
            .lte('log_date', todayStr),
        ]);

        if (mealsRes.error) throw mealsRes.error;
        if (watersRes.error) throw watersRes.error;
        if (reqId !== requestIdRef.current) return;

        loadedStartRef.current = startDate;
        setMeals(mealsRes.data || []);
        setWaters(watersRes.data || []);
      } catch (err) {
        if (reqId === requestIdRef.current) {
          onNotify?.(err?.message || 'Geçmiş haftanın verileri yüklenemedi.', 'error');
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoadingRange(false);
        }
      }
    },
    [user.id, todayStr, onNotify]
  );

  useEffect(() => {
    loadedStartRef.current = null;
  }, [user.id, todayStr]);

  useEffect(() => {
    if (!loadedStartRef.current) {
      loadInitialAnalytics(requiredStart);
    } else if (requiredStart < loadedStartRef.current) {
      expandAnalyticsRange(requiredStart);
    }
  }, [requiredStart, loadInitialAnalytics, expandAnalyticsRange]);

  useEffect(() => {
    setReviewError('');
  }, [weekOffset, aiMode]);

  const dailyTarget = profile?.daily_calorie_target || 2000;

  const weekMetrics = useMemo(
    () =>
      buildWeekMetrics({
        meals,
        waters,
        weekRange: selectedWeekRange,
        dailyTarget,
      }),
    [meals, waters, selectedWeekRange, dailyTarget]
  );

  const overallMetrics = useMemo(
    () =>
      buildOverallMetrics({
        meals,
        waters,
        windowStart: thirtyDaysAgo,
        windowEnd: todayStr,
        dailyTarget,
      }),
    [meals, waters, thirtyDaysAgo, todayStr, dailyTarget]
  );

  const historyDays = useMemo(() => {
    const { mealsMap, waterMap } = indexLogsByDate(meals, waters);
    return Array.from(mealsMap.entries())
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([dateStr, dayMeals]) => ({
        dateStr,
        meals: dayMeals,
        totalCalories: dayMeals.reduce((s, m) => s + (Number(m.total_calories) || 0), 0),
        waterMl: waterMap.get(dateStr) || 0,
      }));
  }, [meals, waters]);

  const activeReviewKey =
    aiMode === 'overall' ? OVERALL_REVIEW_KEY : selectedWeekRange.weekStart;
  const activeReview = reviewsByKey[activeReviewKey] || null;
  const activeHasData =
    aiMode === 'overall'
      ? overallMetrics.averages.logged_days > 0
      : weekMetrics.averages.logged_days > 0;
  const activeLoggedDaysCount =
    aiMode === 'overall'
      ? overallMetrics.averages.logged_days
      : weekMetrics.averages.logged_days;

  const hasExtendedHistory =
    loadedStartRef.current !== null && loadedStartRef.current < thirtyDaysAgo;
  const historyTitle = hasExtendedHistory
    ? `Günlük Geçmiş (${formatShortRange(loadedStartRef.current, todayStr)})`
    : 'Günlük Geçmiş (Son 30 Gün)';

  async function handleGenerateReview() {
    setReviewError('');
    setGeneratingReview(true);

    const targetMode = aiMode;
    const targetKey =
      targetMode === 'overall' ? OVERALL_REVIEW_KEY : selectedWeekRange.weekStart;
    const targets = {
      daily_calorie_target: profile?.daily_calorie_target || 2000,
      daily_protein_target_g: profile?.daily_protein_target_g || 120,
      daily_carbs_target_g: profile?.daily_carbs_target_g || 220,
      daily_fat_target_g: profile?.daily_fat_target_g || 65,
      daily_water_target_ml: profile?.daily_water_target_ml || 2500,
    };

    const payload =
      targetMode === 'overall'
        ? {
            mode: 'overall',
            periodRange: overallMetrics.periodRange,
            targets,
            days: overallMetrics.days,
            weeklySummaries: overallMetrics.weeklySummaries,
            averages: overallMetrics.averages,
          }
        : {
            mode: 'week',
            weekRange: {
              weekStart: selectedWeekRange.weekStart,
              weekEnd: selectedWeekRange.weekEnd,
            },
            isPastWeek: selectedWeekRange.isPastWeek,
            targets,
            days: weekMetrics.chartData,
            averages: weekMetrics.averages,
          };

    try {
      const result = await requestWeeklyReview(payload);

      const { data, error } = await supabase
        .from('weekly_reviews')
        .upsert(
          {
            user_id: user.id,
            week_start: targetKey,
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
      setReviewsByKey((prev) => ({
        ...prev,
        [targetKey]: data,
      }));
      onNotify?.(
        targetMode === 'overall'
          ? 'Genel geçmiş AI değerlendirmen güncellendi!'
          : 'Haftalık AI değerlendirmen güncellendi!'
      );
    } catch (err) {
      setReviewError(err?.message || 'Değerlendirme oluşturulamadı.');
    } finally {
      setGeneratingReview(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Analiz &amp; Geçmiş</h1>
        <p className="text-xs text-slate-500">Haftalık bütçen, geçmiş trendin ve AI koçun</p>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          <span className="text-xs font-medium">Analiz hazırlanıyor...</span>
        </div>
      ) : (
        <>
          <WeekNavigator
            weekRange={selectedWeekRange}
            weekOffset={weekOffset}
            loading={loadingRange}
            onChangeOffset={(nextOffset) => setWeekOffset(Math.min(0, nextOffset))}
          />

          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Flame className="w-3.5 h-3.5 text-emerald-600" />
                Günlük Ort.
              </div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums mt-1">
                {weekMetrics.averages.avg_calories
                  ? `${weekMetrics.averages.avg_calories.toLocaleString('tr-TR')}`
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
                {weekMetrics.averages.avg_protein_g
                  ? `${weekMetrics.averages.avg_protein_g} g`
                  : '—'}
              </div>
              <div className="text-[10px] text-slate-400">
                Hedef: {profile?.daily_protein_target_g || 120} g
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                <Award className="w-3.5 h-3.5 text-amber-500" />
                Hedefte Gün
              </div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums mt-1">
                {weekMetrics.averages.on_target_days || 0} /{' '}
                {weekMetrics.averages.logged_days || 0}
              </div>
              <div className="text-[10px] text-slate-400">
                {getRelativeWeekLabel(weekOffset).toLowerCase()}
              </div>
            </div>
          </div>

          <WeeklyBudgetCard
            weekRange={selectedWeekRange}
            totalCalories={weekMetrics.totalCalories}
            dailyTarget={dailyTarget}
            remainingDaysCount={weekMetrics.averages.remaining_days || 0}
            isPastWeek={selectedWeekRange.isPastWeek}
          />

          <WeeklyChart chartData={weekMetrics.chartData} dailyTarget={dailyTarget} />

          <WeeklyAiReviewCard
            mode={aiMode}
            onModeChange={setAiMode}
            review={activeReview}
            loading={generatingReview}
            error={reviewError}
            hasData={activeHasData}
            hasOverallData={overallMetrics.averages.logged_days > 0}
            hasWeekReview={Boolean(reviewsByKey[selectedWeekRange.weekStart])}
            loggedDaysCount={activeLoggedDaysCount}
            weekRange={selectedWeekRange}
            weekOffset={weekOffset}
            onGenerate={handleGenerateReview}
            onGoToPreviousWeek={() => {
              setWeekOffset(-1);
              setAiMode('week');
            }}
          />

          <HistoryList
            days={historyDays}
            dailyTarget={dailyTarget}
            onJumpToDate={onJumpToDate}
            title={historyTitle}
          />
        </>
      )}
    </div>
  );
}
