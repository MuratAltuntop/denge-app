import { CheckCircle2, Lightbulb, Loader2, RefreshCw, Sparkles } from 'lucide-react';

export default function WeeklyAiReviewCard({
  review,
  loading,
  error,
  hasData,
  onGenerate,
}) {
  return (
    <section className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl shadow-sm p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Haftalık AI Koç Değerlendirmesi</h2>
            <p className="text-xs text-slate-300">
              {review?.updated_at
                ? `Son güncelleme: ${new Date(review.updated_at).toLocaleDateString('tr-TR')}`
                : 'Haftalık verine göre kişiselleştirilmiş özet'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || !hasData}
          onClick={onGenerate}
          className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          {review ? 'Yeniden Değerlendir' : 'Haftamı Değerlendir'}
        </button>
      </div>

      {!hasData && (
        <p className="text-xs text-slate-300 bg-white/5 rounded-2xl p-3">
          Değerlendirme oluşturabilmek için bu hafta en az bir öğün kaydı eklemelisin.
        </p>
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-xs text-rose-200">
          {error}
        </div>
      )}

      {review && (
        <div className="space-y-3 pt-1">
          <div className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
            {review.overall_status}
          </div>

          <p className="text-sm text-slate-100 leading-relaxed">{review.summary}</p>

          {Array.isArray(review.highlights) && review.highlights.length > 0 && (
            <ul className="space-y-2">
              {review.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {review.next_week_tip && (
            <div className="p-3 rounded-2xl bg-white/10 flex items-start gap-2.5 text-xs text-amber-200">
              <Lightbulb className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-white">Gelecek Hafta Önerisi: </span>
                {review.next_week_tip}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
