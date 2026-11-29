import { CalendarRange } from 'lucide-react';
import { formatShortRange } from '../../lib/date.js';

export default function WeeklyBudgetCard({ weekRange, totalCalories, dailyTarget }) {
  const weeklyTarget = (dailyTarget || 2000) * 7;
  const remaining = weeklyTarget - totalCalories;
  const isOver = remaining < 0;
  const pct = Math.min(100, weeklyTarget > 0 ? Math.round((totalCalories / weeklyTarget) * 100) : 0);

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CalendarRange className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Haftalık Kalori Bütçesi</h2>
            <p className="text-xs text-slate-500">
              {formatShortRange(weekRange.weekStart, weekRange.weekEnd)} (Pzt–Paz)
            </p>
          </div>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 tabular-nums">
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
            isOver ? 'bg-rose-500' : 'bg-emerald-500'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      <p
        className={`text-xs font-semibold ${
          isOver ? 'text-rose-600' : 'text-emerald-700'
        }`}
      >
        {isOver
          ? `Haftalık bütçeyi ${Math.abs(remaining).toLocaleString('tr-TR')} kcal aştın.`
          : `Haftalık bütçende ${remaining.toLocaleString('tr-TR')} kcal kaldı.`}
      </p>
    </section>
  );
}
