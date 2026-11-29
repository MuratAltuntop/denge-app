import { useMemo, useState } from 'react';
import { Loader2, Sparkles, Trash2, X } from 'lucide-react';
import {
  MEAL_CATEGORIES,
  normalizeEditableItem,
  scaleItemByGrams,
  sumMealItems,
} from '../../lib/calculator.js';

const CONFIDENCE_LABELS = {
  high: { text: 'Yüksek Güven', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  medium: { text: 'Orta Güven', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  low: { text: 'Tahmini', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export default function MealReviewModal({
  draft,
  defaultCategory = 'snack',
  saving,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(draft?.id);
  const [mealName, setMealName] = useState(draft?.meal_name || 'Öğün');
  const [category, setCategory] = useState(draft?.meal_category || defaultCategory);
  const [items, setItems] = useState(() => {
    const rawItems = Array.isArray(draft?.items) && draft.items.length > 0
      ? draft.items
      : [
          {
            name: draft?.meal_name || 'Öğün',
            estimated_grams: 100,
            calories: draft?.total_calories || 0,
            protein_g: draft?.protein_g || 0,
            carbs_g: draft?.carbs_g || 0,
            fat_g: draft?.fat_g || 0,
          },
        ];
    return rawItems.map(normalizeEditableItem);
  });

  const totals = useMemo(() => sumMealItems(items), [items]);
  const confidenceBadge = CONFIDENCE_LABELS[draft?.confidence] || null;

  function handleGramsChange(index, value) {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? scaleItemByGrams(item, value) : item))
    );
  }

  function handleRemoveItem(index) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const cleanItems = items.map(
      ({ base_grams, base_calories, base_protein_g, base_carbs_g, base_fat_g, ...rest }) => rest
    );
    onSave({
      id: draft?.id || null,
      input_type: draft?.input_type || 'manual',
      meal_category: category,
      meal_name: mealName.trim() || 'Öğün',
      total_calories: totals.total_calories,
      protein_g: totals.protein_g,
      carbs_g: totals.carbs_g,
      fat_g: totals.fat_g,
      items: cleanItems,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {isEditing ? 'Öğünü Düzenle' : 'Analiz Sonucunu Onayla'}
            </h3>
            {confidenceBadge && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${confidenceBadge.cls}`}
              >
                {confidenceBadge.text}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Öğün Başlığı</label>
            <input
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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

          <div className="grid grid-cols-4 gap-2 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 text-center">
            <div>
              <div className="text-[11px] text-slate-600">Toplam</div>
              <div className="text-base font-extrabold text-slate-900 tabular-nums">
                {totals.total_calories} kcal
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-600">Protein</div>
              <div className="text-sm font-bold text-emerald-700 tabular-nums">
                {totals.protein_g} g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-600">Karb</div>
              <div className="text-sm font-bold text-amber-700 tabular-nums">
                {totals.carbs_g} g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-600">Yağ</div>
              <div className="text-sm font-bold text-sky-700 tabular-nums">
                {totals.fat_g} g
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              Bileşenler (Gramajı değiştirirsen kalori anında güncellenir)
            </div>
            {items.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="p-3 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {item.calories} kcal · P: {item.protein_g}g · K: {item.carbs_g}g · Y:{' '}
                    {item.fat_g}g
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={item.estimated_grams}
                      onChange={(e) => handleGramsChange(idx, e.target.value)}
                      aria-label={`${item.name} gramajı`}
                      className="w-20 pl-2.5 pr-6 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                    <span className="text-xs text-slate-400 absolute right-2 top-1/2 -translate-y-1/2">
                      g
                    </span>
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      aria-label="Bileşeni kaldır"
                      className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {draft?.note && (
            <div className="p-3 rounded-2xl bg-slate-100 text-xs text-slate-600 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{draft.note}</span>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 flex items-center gap-2 bg-white">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {isEditing ? 'Değişiklikleri Kaydet' : 'Öğünü Kaydet'}
          </button>
        </div>
      </form>
    </div>
  );
}
