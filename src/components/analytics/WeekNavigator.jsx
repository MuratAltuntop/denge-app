import { CalendarRange, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { formatShortRange, getRelativeWeekLabel } from '../../lib/date.js';

export default function WeekNavigator({
  weekRange,
  weekOffset = 0,
  loading = false,
  onChangeOffset,
}) {
  const isCurrentWeek = weekOffset >= 0;

  return (
    <div className="flex items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200/80 px-2.5 py-2 shadow-2xs">
      <button
        type="button"
        onClick={() => onChangeOffset(weekOffset - 1)}
        aria-label="Önceki hafta"
        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition shrink-0"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 px-2 py-0.5 min-w-0">
          {loading ? (
            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin shrink-0" />
          ) : (
            <CalendarRange className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              {formatShortRange(weekRange.weekStart, weekRange.weekEnd)}
            </div>
            <div className="text-[10px] font-medium text-slate-500 leading-tight">
              {getRelativeWeekLabel(weekOffset)}
            </div>
          </div>
        </div>

        {!isCurrentWeek && (
          <button
            type="button"
            onClick={() => onChangeOffset(0)}
            className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 shrink-0 transition"
          >
            Bu Hafta
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={isCurrentWeek}
        onClick={() => onChangeOffset(Math.min(0, weekOffset + 1))}
        aria-label="Sonraki hafta"
        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none active:scale-95 transition shrink-0"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
