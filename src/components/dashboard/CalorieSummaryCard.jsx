export default function CalorieSummaryCard({ totals, profile }) {
  const targetCalories = profile?.daily_calorie_target || 2000;
  const consumedCalories = Math.round(totals?.total_calories || 0);
  const diff = consumedCalories - targetCalories;
  const remaining = Math.max(0, targetCalories - consumedCalories);
  const isOver = diff > 0;
  const progress = Math.min(1, targetCalories > 0 ? consumedCalories / targetCalories : 0);

  const size = 148;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const macros = [
    {
      label: 'Protein',
      value: totals?.protein_g || 0,
      target: profile?.daily_protein_target_g || 120,
      barColor: 'bg-emerald-500',
    },
    {
      label: 'Karbonhidrat',
      value: totals?.carbs_g || 0,
      target: profile?.daily_carbs_target_g || 220,
      barColor: 'bg-amber-500',
    },
    {
      label: 'Yağ',
      value: totals?.fat_g || 0,
      target: profile?.daily_fat_target_g || 65,
      barColor: 'bg-sky-500',
    },
  ];

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-5">
      <div className="flex items-center gap-5">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={isOver ? '#f43f5e' : '#10b981'}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
              {consumedCalories.toLocaleString('tr-TR')}
            </span>
            <span className="text-xs text-slate-500 mt-1 tabular-nums">
              / {targetCalories.toLocaleString('tr-TR')} kcal
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-2 min-w-0">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Günlük Özet
          </div>
          {isOver ? (
            <div className="text-base font-bold text-rose-600 leading-snug">
              Hedefi {diff.toLocaleString('tr-TR')} kcal geçtin
            </div>
          ) : diff === 0 ? (
            <div className="text-base font-bold text-emerald-600 leading-snug">
              Tam günlük hedeftesin!
            </div>
          ) : (
            <div className="text-base font-bold text-slate-900 leading-snug">
              <span className="text-emerald-600 tabular-nums">
                {remaining.toLocaleString('tr-TR')} kcal
              </span>{' '}
              hakkın kaldı
            </div>
          )}
          <p className="text-xs text-slate-500">
            Günlük hedefin {Math.round(progress * 100)}% tamamlandı.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 pt-1">
        {macros.map((m) => {
          const pct = Math.min(100, m.target > 0 ? Math.round((m.value / m.target) * 100) : 0);
          return (
            <div key={m.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-semibold text-slate-700 truncate">{m.label}</span>
                <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                  {Math.round(m.value)}/{m.target}g
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${m.barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
