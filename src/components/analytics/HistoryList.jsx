import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { getCalorieDiffBadge } from '../../lib/calculator.js';
import { formatTurkishDate } from '../../lib/date.js';

const BADGE_CLASSES = {
  on_target: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  under: 'bg-sky-50 text-sky-700 border-sky-200',
  over: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function HistoryList({
  days,
  dailyTarget,
  onJumpToDate,
  title = 'Günlük Geçmiş (Son 30 Gün)',
  emptyText = 'Son 30 günde henüz kayıtlı öğün bulunmuyor.',
}) {
  const [expandedDate, setExpandedDate] = useState(null);

  if (days.length === 0) {
    return (
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 text-center text-sm text-slate-500">
        {emptyText}
      </section>
    );
  }

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100">
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">±50 kcal tolerans aralığı hedefle eşleşir</p>
      </div>

      <div className="divide-y divide-slate-100">
        {days.map((day) => {
          const badge = getCalorieDiffBadge(day.totalCalories, dailyTarget);
          const isExpanded = expandedDate === day.dateStr;

          return (
            <div key={day.dateStr}>
              <button
                type="button"
                onClick={() => setExpandedDate(isExpanded ? null : day.dateStr)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition text-left"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {formatTurkishDate(day.dateStr)}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {day.meals.length} öğün · Su: {day.waterMl.toLocaleString('tr-TR')} ml
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-900 tabular-nums">
                      {day.totalCalories.toLocaleString('tr-TR')} kcal
                    </div>
                    <span
                      className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border tabular-nums ${
                        BADGE_CLASSES[badge.status]
                      }`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="px-5 pb-4 pt-1 bg-slate-50/70 space-y-2">
                  <div className="divide-y divide-slate-200/70 bg-white rounded-2xl border border-slate-200/80 px-3">
                    {day.meals.map((meal) => (
                      <div
                        key={meal.id}
                        className="py-2 flex items-center justify-between text-xs gap-2"
                      >
                        <span className="font-medium text-slate-800 truncate">
                          {meal.meal_name}
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums shrink-0">
                          {meal.total_calories} kcal
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onJumpToDate(day.dateStr)}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                  >
                    Bu Güne Git ve Düzenle
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
