import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-slate-900 text-white px-3 py-2 rounded-xl text-xs shadow-lg space-y-0.5">
      <div className="font-bold">
        {item.dayLabel} ({item.dateStr})
      </div>
      <div className="tabular-nums">Alınan: {item.calories.toLocaleString('tr-TR')} kcal</div>
      <div className="text-slate-300 tabular-nums">
        Hedef: {item.target.toLocaleString('tr-TR')} kcal
      </div>
    </div>
  );
}

export default function WeeklyChart({ chartData, dailyTarget }) {
  return (
    <section className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Haftalık Kalori Grafiği</h2>
          <p className="text-xs text-slate-500">
            Kesikli çizgi günlük hedefini ({dailyTarget.toLocaleString('tr-TR')} kcal) gösterir
          </p>
        </div>
      </div>

      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="dayLabel"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 12 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f1f5f9' }} />
            <ReferenceLine
              y={dailyTarget}
              stroke="#0f172a"
              strokeDasharray="4 4"
              strokeWidth={1.5}
            />
            <Bar dataKey="calories" radius={[8, 8, 0, 0]} maxBarSize={36}>
              {chartData.map((entry) => {
                const isOver = entry.calories > dailyTarget + 50;
                const isEmpty = entry.calories === 0;
                const fill = isEmpty
                  ? '#cbd5e1'
                  : isOver
                  ? '#f43f5e'
                  : '#10b981';
                return <Cell key={entry.dateStr} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
