import { useEffect, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Coffee,
  Cookie,
  FileText,
  Moon,
  Pencil,
  PenLine,
  Plus,
  QrCode,
  ScanBarcode,
  Sun,
  Trash2,
} from 'lucide-react';

const CATEGORY_META = {
  breakfast: { label: 'Kahvaltı', icon: Coffee, color: 'text-amber-600 bg-amber-50 border-amber-200/60' },
  lunch: { label: 'Öğle', icon: Sun, color: 'text-emerald-600 bg-emerald-50 border-emerald-200/60' },
  dinner: { label: 'Akşam', icon: Moon, color: 'text-indigo-600 bg-indigo-50 border-indigo-200/60' },
  snack: { label: 'Atıştırmalık', icon: Cookie, color: 'text-rose-600 bg-rose-50 border-rose-200/60' },
};

const INPUT_BADGES = {
  image: { label: 'Fotoğraf', icon: Camera },
  text: { label: 'Metin', icon: FileText },
  barcode: { label: 'Barkod', icon: ScanBarcode },
  label: { label: 'Etiket', icon: QrCode },
  manual: { label: 'Manuel', icon: PenLine },
};

export default function MealCategoryCard({
  category,
  meals,
  onQuickAdd,
  onEditMeal,
  onDeleteMeal,
}) {
  const [expanded, setExpanded] = useState(meals.length > 0);
  const meta = CATEGORY_META[category] || CATEGORY_META.snack;
  const Icon = meta.icon;

  useEffect(() => {
    if (meals.length > 0) {
      setExpanded(true);
    }
  }, [meals.length]);

  const totalCalories = meals.reduce((sum, m) => sum + (Number(m.total_calories) || 0), 0);
  const totalProtein = Math.round(meals.reduce((sum, m) => sum + (Number(m.protein_g) || 0), 0));

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-3 flex-1 text-left"
        >
          <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center ${meta.color}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">{meta.label}</div>
            <div className="text-xs text-slate-500 tabular-nums">
              {meals.length === 0
                ? 'Henüz eklenmedi'
                : `${meals.length} öğün · ${totalProtein}g protein`}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-extrabold tabular-nums ${
              totalCalories > 0 ? 'text-slate-900' : 'text-slate-400'
            }`}
          >
            {totalCalories.toLocaleString('tr-TR')} kcal
          </span>
          <button
            type="button"
            onClick={() => onQuickAdd(category)}
            aria-label={`${meta.label} öğünü ekle`}
            className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60 flex items-center justify-center active:scale-95 transition"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label="Aç/Kapat"
            className="w-8 h-8 rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && meals.length > 0 && (
        <div className="border-t border-slate-100 divide-y divide-slate-100">
          {meals.map((meal) => {
            const badge = INPUT_BADGES[meal.input_type] || INPUT_BADGES.manual;
            const BadgeIcon = badge.icon;
            return (
              <div
                key={meal.id}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {meal.meal_name}
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 text-[10px] font-medium text-slate-600 shrink-0">
                      <BadgeIcon className="w-2.5 h-2.5" />
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    P: {Math.round(Number(meal.protein_g) || 0)}g · K:{' '}
                    {Math.round(Number(meal.carbs_g) || 0)}g · Y:{' '}
                    {Math.round(Number(meal.fat_g) || 0)}g
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold text-slate-900 tabular-nums mr-1">
                    {meal.total_calories} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditMeal(meal)}
                    aria-label="Öğünü düzenle"
                    className="w-8 h-8 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMeal(meal)}
                    aria-label="Öğünü sil"
                    className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
