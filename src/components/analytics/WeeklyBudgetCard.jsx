import { CalendarRange } from 'lucide-react';
import { formatShortRange } from '../../lib/date.js';

export default function WeeklyBudgetCard({
  weekRange,
  totalCalories,
  dailyTarget,
  remainingDaysCount = 0,
  isPastWeek = false,
}) {
  const weeklyTarget = (dailyTarget || 2000) * 7;
  const remaining = weeklyTarget - totalCalories;
  const isOver = remaining < 0;
  const pct = Math.min(100, weeklyTarget > 0 ? Math.round((totalCalories / weeklyTarget) * 100) : 0);
  const dailyPace =
    !isPastWeek && !isOver && remainingDaysCount > 0
      ? Math.round(remaining / remainingDaysCount)
      : null;

  let statusMessage;
  let statusClass;
  if (isPastWeek) {
    if (totalCalories === 0) {
      statusMessage = 'Bu hafta için kayıtlı öğün bulunmuyor.';
      statusClass = 'text-slate-500';
    } else if (isOver) {
      statusMessage = `Bu haftayı bütçenin ${Math.abs(remaining).toLocaleString('tr-TR')} kcal üzerinde tamamladın.`;
      statusClass = 'text-rose-600';
    } else {
      statusMessage = `Bu haftayı bütçenin ${remaining.toLocaleString('tr-TR')} kcal altında tamamladın.`;
      statusClass = 'text-emerald-700';
    }
  } else {
    statusMessage = isOver
      ? `Haftalık bütçeyi ${Math.abs(remaining).toLocaleString('tr-TR')} kcal aştın.`
      : `Haftalık bütçende ${remaining.toLocaleString('tr-TR')} kcal kaldı.`;
    statusClass = isOver ? 'text-rose-600' : 'text-emerald-700';
  }

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/60 text-emerald-600 flex items-center justify-center">
            <CalendarRange className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Haftalık Kalori Bütçesi</h2>
            <p className="text-xs text-slate-500">
              {formatShortRange(weekRange.weekStart, weekRange.weekEnd)} (Pzt–Paz)
            </p>
          </div>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 tabular-nums">
          %{pct}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
          {totalCalories.toLocaleString('tr-TR')}{' '}
          <span className="text-sm font-semibold text-slate-500">
            / {weeklyTarget.toLocaleString('tr-TR')} kcal
          </span>
        </div>
      </div>

      <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isOver
              ? 'bg-gradient-to-r from-rose-500 to-rose-600'
              : 'bg-gradient-to-r from-emerald-400 to-emerald-600'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className={`text-xs font-semibold ${statusClass}`}>{statusMessage}</p>
        {dailyPace !== null && (
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 tabular-nums">
            Kalan {remainingDaysCount} gün: ~{dailyPace.toLocaleString('tr-TR')} kcal/gün
          </span>
        )}
      </div>
    </section>
  );
}
