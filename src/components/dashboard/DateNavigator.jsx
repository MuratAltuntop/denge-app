import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatTurkishDate, toLocalDateString } from '../../lib/date.js';

export default function DateNavigator({ selectedDate, onChangeDate }) {
  const todayStr = toLocalDateString();
  const isToday = selectedDate === todayStr;

  return (
    <div className="flex items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200/80 px-2.5 py-2 shadow-2xs">
      <button
        type="button"
        onClick={() => onChangeDate(addDays(selectedDate, -1))}
        aria-label="Önceki gün"
        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-95 transition"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <div className="flex items-center gap-2">
        <label className="relative flex items-center gap-1.5 px-2.5 py-1 rounded-xl hover:bg-slate-50 cursor-pointer">
          <Calendar className="w-4 h-4 text-emerald-600" />
          <span className="text-sm font-bold text-slate-900">
            {formatTurkishDate(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            max={todayStr}
            onChange={(e) => {
              if (e.target.value) onChangeDate(e.target.value);
            }}
            aria-label="Tarih seç"
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>

        {!isToday && (
          <button
            type="button"
            onClick={() => onChangeDate(todayStr)}
            className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          >
            Bugün
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={isToday}
        onClick={() => onChangeDate(addDays(selectedDate, 1))}
        aria-label="Sonraki gün"
        className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:pointer-events-none active:scale-95 transition"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
