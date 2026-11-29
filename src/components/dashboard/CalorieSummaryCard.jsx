import { Droplet, Dumbbell, Flame, Zap } from 'lucide-react';

export default function CalorieSummaryCard({ totals, profile }) {
  const targetCalories = profile?.daily_calorie_target || 2000;
  const consumedCalories = Math.round(totals?.total_calories || 0);
  const diff = consumedCalories - targetCalories;
  const remaining = Math.max(0, targetCalories - consumedCalories);
  const isOver = diff > 0;
  const rawPct = targetCalories > 0 ? Math.round((consumedCalories / targetCalories) * 100) : 0;
  const progress = Math.min(1, targetCalories > 0 ? consumedCalories / targetCalories : 0);

  const size = 152;
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const gradientId = isOver ? 'ringOverGrad' : 'ringOkGrad';

  const macros = [
    {
      label: 'Protein',
      value: totals?.protein_g || 0,
      target: profile?.daily_protein_target_g || 120,
      icon: Dumbbell,
      cardCls: 'bg-emerald-50/70 border-emerald-200/60',
      iconCls: 'text-emerald-600',
      barColor: 'bg-emerald-500',
    },
    {
      label: 'Karb',
      value: totals?.carbs_g || 0,
      target: profile?.daily_carbs_target_g || 220,
      icon: Zap,
      cardCls: 'bg-amber-50/70 border-amber-200/60',
      iconCls: 'text-amber-600',
      barColor: 'bg-amber-500',
    },
    {
      label: 'Yağ',
      value: totals?.fat_g || 0,
      target: profile?.daily_fat_target_g || 65,
      icon: Droplet,
      cardCls: 'bg-sky-50/70 border-sky-200/60',
      iconCls: 'text-sky-600',
      barColor: 'bg-sky-500',
    },
  ];

  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-5">
      <div className="flex items-center gap-5">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <defs>
              <linearGradient id="ringOkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
              <linearGradient id="ringOverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fb7185" />
                <stop offset="100%" stopColor="#e11d48" />
              </linearGradient>
            </defs>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Flame className={`w-3 h-3 ${isOver ? 'text-rose-500' : 'text-emerald-500'}`} />
              {isOver ? 'Aşım' : 'Kalan'}
            </div>
            <span
              className={`text-2xl font-extrabold tabular-nums leading-tight mt-0.5 ${
                isOver ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {(isOver ? diff : remaining).toLocaleString('tr-TR')}
            </span>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              kcal · %{rawPct}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-2 min-w-0">
          <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-xs font-medium text-slate-500">Hedef</span>
            <span className="text-xs font-bold text-slate-900 tabular-nums">
              {targetCalories.toLocaleString('tr-TR')} kcal
            </span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-xs font-medium text-slate-500">Alınan</span>
            <span className="text-xs font-bold text-slate-900 tabular-nums">
              {consumedCalories.toLocaleString('tr-TR')} kcal
            </span>
          </div>
          <div
            className={`flex items-center justify-between px-3 py-2 rounded-2xl border ${
              isOver
                ? 'bg-rose-50 border-rose-200/70 text-rose-700'
                : 'bg-emerald-50 border-emerald-200/70 text-emerald-800'
            }`}
          >
            <span className="text-xs font-semibold">{isOver ? 'Fazla' : 'Kalan'}</span>
            <span className="text-xs font-extrabold tabular-nums">
              {isOver ? `+${diff.toLocaleString('tr-TR')}` : remaining.toLocaleString('tr-TR')} kcal
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 pt-1">
        {macros.map((m) => {
          const Icon = m.icon;
          const pct = Math.min(100, m.target > 0 ? Math.round((m.value / m.target) * 100) : 0);
          return (
            <div
              key={m.label}
              className={`rounded-2xl border p-2.5 space-y-1.5 ${m.cardCls}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 truncate">
                  <Icon className={`w-3 h-3 shrink-0 ${m.iconCls}`} />
                  {m.label}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                  %{pct}
                </span>
              </div>
              <div className="text-xs font-extrabold text-slate-900 tabular-nums">
                {Math.round(m.value)}
                <span className="text-[11px] font-medium text-slate-500">/{m.target}g</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/90 overflow-hidden">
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
