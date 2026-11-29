import { Droplets, Minus, Plus } from 'lucide-react';

export default function WaterCard({ amountMl, targetMl, onChangeWater, updating }) {
  const safeTarget = Math.max(500, targetMl || 2500);
  const safeAmount = Math.max(0, amountMl || 0);
  const pct = Math.min(100, Math.round((safeAmount / safeTarget) * 100));

  const totalSegments = Math.min(14, Math.max(4, Math.round(safeTarget / 250)));
  const filledSegments = Math.min(totalSegments, Math.floor(safeAmount / 250));

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-50 to-sky-100 text-sky-600 flex items-center justify-center border border-sky-200/60">
            <Droplets className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900">Su Takibi</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/60 tabular-nums">
                %{pct}
              </span>
            </div>
            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
              <span className="font-bold text-sky-700">
                {safeAmount.toLocaleString('tr-TR')}
              </span>{' '}
              / {safeTarget.toLocaleString('tr-TR')} ml · {filledSegments}/{totalSegments} bardak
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
            className="px-3 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-sky-600 hover:from-sky-600 hover:to-sky-700 text-xs font-semibold text-white disabled:opacity-60 flex items-center gap-1 shadow-xs shadow-sky-500/20 active:scale-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            250 ml
          </button>
        </div>
      </div>

      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${totalSegments}, minmax(0, 1fr))` }}>
        {Array.from({ length: totalSegments }).map((_, idx) => {
          const isFilled = idx < filledSegments;
          return (
            <div
              key={idx}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                isFilled
                  ? 'bg-gradient-to-t from-sky-500 to-sky-400 shadow-2xs'
                  : 'bg-sky-100/80'
              }`}
            />
          );
        })}
      </div>
    </section>
  );
}
