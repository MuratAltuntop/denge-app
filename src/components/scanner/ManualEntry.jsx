import { useState } from 'react';
import { MEAL_CATEGORIES } from '../../lib/calculator.js';

export default function ManualEntry({ defaultCategory, onSubmitManual }) {
  const [mealName, setMealName] = useState('');
  const [category, setCategory] = useState(defaultCategory || 'snack');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const cleanName = mealName.trim();
    const cal = Math.round(Number(calories));
    if (cleanName.length < 2) {
      setError('Lütfen öğün adı girin.');
      return;
    }
    if (!Number.isFinite(cal) || cal < 0) {
      setError('Lütfen geçerli bir kalori değeri girin.');
      return;
    }

    const round1 = (v) => Math.max(0, Math.round((Number(v) || 0) * 10) / 10);
    const p = round1(protein);
    const c = round1(carbs);
    const f = round1(fat);

    onSubmitManual({
      input_type: 'manual',
      meal_category: category,
      meal_name: cleanName,
      total_calories: cal,
      protein_g: p,
      carbs_g: c,
      fat_g: f,
      items: [
        {
          name: cleanName,
          estimated_grams: 100,
          calories: cal,
          protein_g: p,
          carbs_g: c,
          fat_g: f,
        },
      ],
      note: 'Manuel giriş',
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Öğün / Yiyecek Adı</label>
        <input
          type="text"
          value={mealName}
          onChange={(e) => setMealName(e.target.value)}
          placeholder="Örn. Protein Bar veya Ev Yapımı Tost"
          className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          required
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">Öğün Kategorisi</label>
        <div className="grid grid-cols-4 gap-1.5">
          {MEAL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`py-2 px-1 rounded-xl text-xs font-semibold border transition ${
                category === cat.id
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Kalori *</label>
          <input
            type="number"
            min={0}
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            placeholder="kcal"
            className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Protein (g)</label>
          <input
            type="number"
            min={0}
            step="0.1"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Karb (g)</label>
          <input
            type="number"
            min={0}
            step="0.1"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700">Yağ (g)</label>
          <input
            type="number"
            min={0}
            step="0.1"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            placeholder="0"
            className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20"
      >
        Önizle ve Kaydet
      </button>
    </form>
  );
}
