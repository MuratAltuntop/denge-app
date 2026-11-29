import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Droplets, Flame, Loader2 } from 'lucide-react';
import {
  ACTIVITY_LEVELS,
  calculateTargets,
  GOAL_TYPES,
} from '../lib/calculator.js';
import { supabase } from '../lib/supabase.js';

export default function OnboardingPage({ user, initialProfile, onCompleted }) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    full_name: initialProfile?.full_name || user?.user_metadata?.full_name || '',
    gender: initialProfile?.gender || 'male',
    age: initialProfile?.age || 26,
    height_cm: initialProfile?.height_cm || 175,
    weight_kg: initialProfile?.weight_kg || 74,
    activity_level: initialProfile?.activity_level || 'normal',
    goal_type: initialProfile?.goal_type || 'lose_mild',
  });

  const calculated = useMemo(() => calculateTargets(form), [form]);

  function validateStep1() {
    const age = Number(form.age);
    const height = Number(form.height_cm);
    const weight = Number(form.weight_kg);
    if (!Number.isFinite(age) || age < 13 || age > 100) {
      setError('Yaş 13 ile 100 arasında olmalıdır.');
      return false;
    }
    if (!Number.isFinite(height) || height < 120 || height > 230) {
      setError('Boy 120 cm ile 230 cm arasında olmalıdır.');
      return false;
    }
    if (!Number.isFinite(weight) || weight < 35 || weight > 250) {
      setError('Kilo 35 kg ile 250 kg arasında olmalıdır.');
      return false;
    }
    setError('');
    return true;
  }

  function handleNext() {
    if (step === 1 && !validateStep1()) return;
    setError('');
    setStep((s) => Math.min(4, s + 1));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const payload = {
        id: user.id,
        full_name: form.full_name.trim() || null,
        gender: form.gender,
        age: Math.round(Number(form.age)),
        height_cm: Number(form.height_cm),
        weight_kg: Number(form.weight_kg),
        activity_level: form.activity_level,
        goal_type: form.goal_type,
        daily_calorie_target: calculated.daily_calorie_target,
        daily_protein_target_g: calculated.daily_protein_target_g,
        daily_carbs_target_g: calculated.daily_carbs_target_g,
        daily_fat_target_g: calculated.daily_fat_target_g,
        daily_water_target_ml: calculated.daily_water_target_ml,
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      };

      const { data, error: upsertError } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();

      if (upsertError) throw upsertError;
      onCompleted(data);
    } catch (err) {
      setError(err?.message || 'Profil kaydedilirken bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 flex items-center justify-center">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-sm border border-slate-200/80 p-6 sm:p-8 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Kişisel Plan Kurulumu</span>
            <span className="tabular-nums text-emerald-700">Adım {step} / 4</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? 'bg-emerald-500' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Temel Bilgilerin</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Günlük kalori ve su ihtiyacını bilimsel olarak hesaplayalım.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Adın (Opsiyonel)</label>
              <input
                type="text"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Örn. Murat"
                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Cinsiyet</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'male', label: 'Erkek' },
                  { id: 'female', label: 'Kadın' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setForm({ ...form, gender: g.id })}
                    className={`py-3 rounded-2xl border text-sm font-semibold transition-all ${
                      form.gender === g.id
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Yaş</label>
                <input
                  type="number"
                  min={13}
                  max={100}
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Boy (cm)</label>
                <input
                  type="number"
                  min={120}
                  max={230}
                  step="0.5"
                  value={form.height_cm}
                  onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Kilo (kg)</label>
                <input
                  type="number"
                  min={35}
                  max={250}
                  step="0.1"
                  value={form.weight_kg}
                  onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Günlük Aktivite Düzeyin</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Ortalama bir haftandaki hareketliliğini seç.
              </p>
            </div>
            <div className="space-y-2.5">
              {ACTIVITY_LEVELS.map((act) => {
                const selected = form.activity_level === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => setForm({ ...form, activity_level: act.id })}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{act.title}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{act.description}</div>
                    </div>
                    {selected && (
                      <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Hedefini Seç</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Hedefine göre günlük kalori bütçeni otomatik ayarlayacağız.
              </p>
            </div>
            <div className="space-y-2.5">
              {GOAL_TYPES.map((g) => {
                const selected = form.goal_type === g.id;
                const deltaText =
                  g.delta === 0 ? '±0 kcal' : g.delta > 0 ? `+${g.delta} kcal` : `${g.delta} kcal`;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setForm({ ...form, goal_type: g.id })}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{g.title}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{g.description}</div>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-xl tabular-nums shrink-0 ${
                        selected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {deltaText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Kişisel Planın Hazır!</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Bilgilerine göre hesaplanan günlük hedeflerin aşağıda:
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-100 text-xs font-semibold">
                  <Flame className="w-4 h-4" />
                  Günlük Kalori Hedefi
                </div>
                <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full tabular-nums">
                  BMR: {calculated.bmr} · TDEE: {calculated.tdee}
                </span>
              </div>
              <div className="text-4xl font-extrabold tabular-nums">
                {calculated.daily_calorie_target.toLocaleString('tr-TR')}{' '}
                <span className="text-lg font-semibold text-emerald-100">kcal</span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/20 text-center">
                <div>
                  <div className="text-xs text-emerald-100">Protein</div>
                  <div className="text-base font-bold tabular-nums">
                    {calculated.daily_protein_target_g} g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-emerald-100">Karbonhidrat</div>
                  <div className="text-base font-bold tabular-nums">
                    {calculated.daily_carbs_target_g} g
                  </div>
                </div>
                <div>
                  <div className="text-xs text-emerald-100">Yağ</div>
                  <div className="text-base font-bold tabular-nums">
                    {calculated.daily_fat_target_g} g
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-sky-900">
                <Droplets className="w-5 h-5 text-sky-600" />
                <div>
                  <div className="text-sm font-bold">Günlük Su Hedefi</div>
                  <div className="text-xs text-sky-700">Kilo × 30 ml (WHO standardı)</div>
                </div>
              </div>
              <div className="text-lg font-extrabold text-sky-700 tabular-nums">
                {calculated.daily_water_target_ml.toLocaleString('tr-TR')} ml
              </div>
            </div>

            {calculated.minFloorApplied && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-2xl p-3">
                Sağlıklı beslenme için günlük minimum kalori alt sınırı (
                {form.gender === 'male' ? '1500' : '1200'} kcal) otomatik olarak uygulandı.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep((s) => s - 1);
              }}
              className="px-4 py-3 rounded-2xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              Geri
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5 shadow-sm shadow-emerald-600/20"
            >
              Devam Et
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 shadow-sm shadow-emerald-600/20"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Planımı Kaydet ve Başla
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
