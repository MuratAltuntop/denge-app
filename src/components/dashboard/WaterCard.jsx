import { Droplets, Minus, Plus } from 'lucide-react';

export default function WaterCard({ amountMl, targetMl, onChangeWater, updating }) {
  const safeTarget = Math.max(500, targetMl || 2500);
  const safeAmount = Math.max(0, amountMl || 0);
  const pct = Math.min(100, Math.round((safeAmount / safeTarget) * 100));

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Su Takibi</h2>
            <p className="text-xs text-slate-500 tabular-nums">
              <span className="font-semibold text-sky-700">
                {safeAmount.toLocaleString('tr-TR')}
              </span>{' '}
              / {safeTarget.toLocaleString('tr-TR')} ml ({pct}%)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={updating || safeAmount <= 0}
            onClick={() => onChangeWater(-250)}
            className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1 active:scale-95 transition"
          >
            <Minus className="w-3.5 h-3.5" />
            250
          </button>
          <button
            type="button"
            disabled={updating}
            onClick={() => onChangeWater(250)}
            className="px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-xs font-semibold text-white disabled:opacity-60 flex items-center gap-1 shadow-xs active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            250 ml
          </button>
        </div>
      </div>

      <div className="h-2.5 rounded-full bg-sky-100 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-sky-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </section>
  );
}
