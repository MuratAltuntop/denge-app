import { useMemo, useState } from 'react';
import { Loader2, LogOut, Save } from 'lucide-react';
import {
  ACTIVITY_LEVELS,
  calculateTargets,
  GOAL_TYPES,
} from '../lib/calculator.js';
import { supabase } from '../lib/supabase.js';

export default function ProfilePage({ user, profile, onProfileUpdated, onNotify }) {
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    gender: profile?.gender || 'male',
    age: profile?.age || 26,
    height_cm: profile?.height_cm || 175,
    weight_kg: profile?.weight_kg || 74,
    activity_level: profile?.activity_level || 'normal',
    goal_type: profile?.goal_type || 'maintain',
  });
  const [saving, setSaving] = useState(false);

  const previewTargets = useMemo(() => calculateTargets(form), [form]);

  async function handleSave(e) {
    e.preventDefault();
    const age = Number(form.age);
    const height = Number(form.height_cm);
    const weight = Number(form.weight_kg);

    if (age < 13 || age > 100 || height < 120 || height > 230 || weight < 35 || weight > 250) {
      onNotify?.('Lütfen yaş (13-100), boy (120-230) ve kilo (35-250) değerlerini kontrol edin.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: user.id,
        full_name: form.full_name.trim() || null,
        gender: form.gender,
        age: Math.round(age),
        height_cm: height,
        weight_kg: weight,
        activity_level: form.activity_level,
        goal_type: form.goal_type,
        daily_calorie_target: previewTargets.daily_calorie_target,
        daily_protein_target_g: previewTargets.daily_protein_target_g,
        daily_carbs_target_g: previewTargets.daily_carbs_target_g,
        daily_fat_target_g: previewTargets.daily_fat_target_g,
        daily_water_target_ml: previewTargets.daily_water_target_ml,
        onboarding_completed: true,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select()
        .single();

      if (error) throw error;
      onProfileUpdated(data);
      onNotify?.('Profil ve günlük hedeflerin güncellendi!');
    } catch (err) {
      onNotify?.(err?.message || 'Profil güncellenemedi.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Profil &amp; Hedefler</h1>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="px-3.5 py-2 rounded-2xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          Çıkış Yap
        </button>
      </div>

      <div className="p-4 rounded-3xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white space-y-2">
        <div className="text-xs font-semibold text-emerald-100">Güncel Hesaplanan Hedefler</div>
        <div className="text-2xl font-extrabold tabular-nums">
          {previewTargets.daily_calorie_target.toLocaleString('tr-TR')} kcal / gün
        </div>
        <div className="text-xs text-emerald-50 tabular-nums">
          Protein: {previewTargets.daily_protein_target_g}g · Karb:{' '}
          {previewTargets.daily_carbs_target_g}g · Yağ: {previewTargets.daily_fat_target_g}g · Su:{' '}
          {previewTargets.daily_water_target_ml}ml
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 space-y-4"
      >
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Ad Soyad</label>
          <input
            type="text"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Cinsiyet</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'male', label: 'Erkek' },
              { id: 'female', label: 'Kadın' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setForm({ ...form, gender: g.id })}
                className={`py-2.5 rounded-2xl border text-xs font-semibold transition ${
                  form.gender === g.id
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 text-slate-700'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Yaş</label>
            <input
              type="number"
              min={13}
              max={100}
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Boy (cm)</label>
            <input
              type="number"
              min={120}
              max={230}
              step="0.5"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: e.target.value })}
              className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700">Kilo (kg)</label>
            <input
              type="number"
              min={35}
              max={250}
              step="0.1"
              value={form.weight_kg}
              onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
              className="w-full px-3 py-2 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Aktivite Düzeyi</label>
          <select
            value={form.activity_level}
            onChange={(e) => setForm({ ...form, activity_level: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {ACTIVITY_LEVELS.map((act) => (
              <option key={act.id} value={act.id}>
                {act.title}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700">Hedef</label>
          <select
            value={form.goal_type}
            onChange={(e) => setForm({ ...form, goal_type: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {GOAL_TYPES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title} ({g.delta > 0 ? `+${g.delta}` : g.delta} kcal)
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Hedefleri Yeniden Hesapla ve Kaydet
        </button>
      </form>
    </div>
  );
}
