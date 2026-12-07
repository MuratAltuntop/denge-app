import { CheckCircle2, Lightbulb, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import { formatShortRange } from '../../lib/date.js';

export default function WeeklyAiReviewCard({
  mode = 'overall',
  onModeChange,
  review,
  loading,
  error,
  hasData,
  hasOverallData = false,
  hasWeekReview = false,
  loggedDaysCount = 0,
  weekRange,
  weekOffset = 0,
  onGenerate,
  onGoToPreviousWeek,
}) {
  const isOverall = mode === 'overall';
  const shortRange = weekRange ? formatShortRange(weekRange.weekStart, weekRange.weekEnd) : '';

  const subtitle = review?.updated_at
    ? `Son güncelleme: ${new Date(review.updated_at).toLocaleDateString('tr-TR')}`
    : isOverall
    ? 'Son 30 günlük genel beslenme geçmişinin özeti'
    : `${shortRange} haftası özeti`;

  const weekTabLabel =
    weekOffset === 0 ? 'Bu Hafta' : weekOffset === -1 ? 'Geçen Hafta' : 'Seçili Hafta';

  const contextLabel = isOverall
    ? `Son 30 gün · ${loggedDaysCount} kayıtlı gün`
    : `${shortRange} · ${loggedDaysCount}/7 gün kayıtlı`;

  const actionLabel = isOverall
    ? review
      ? 'Yeniden Değerlendir'
      : 'Geçmişimi Değerlendir'
    : review
    ? 'Yeniden Değerlendir'
    : weekOffset < 0
    ? 'Bu Haftayı Değerlendir'
    : 'Haftamı Değerlendir';

  const tipHeading = isOverall ? 'Önümüzdeki Dönem Önerisi: ' : 'Sonraki Hafta Önerisi: ';

  return (
    <section className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl shadow-sm p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold">AI Koç Değerlendirmesi</h2>
            <p className="text-xs text-slate-300">{subtitle}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-white/10">
        <button
          type="button"
          onClick={() => onModeChange?.('overall')}
          className={`py-1.5 px-3 rounded-xl text-xs font-bold transition ${
            isOverall
              ? 'bg-emerald-500 text-slate-950 shadow-xs'
              : 'text-slate-200 hover:text-white'
          }`}
        >
          Genel Geçmiş
        </button>
        <button
          type="button"
          onClick={() => onModeChange?.('week')}
          className={`py-1.5 px-3 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5 ${
            !isOverall
              ? 'bg-emerald-500 text-slate-950 shadow-xs'
              : 'text-slate-200 hover:text-white'
          }`}
        >
          <span>{weekTabLabel}</span>
          {isOverall && hasWeekReview && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-emerald-400"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs text-slate-300">{contextLabel}</span>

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
          {actionLabel}
        </button>
      </div>

      {!hasData && (
        <div className="text-xs text-slate-300 bg-white/5 rounded-2xl p-3 space-y-2.5">
          {isOverall ? (
            <p>
              Genel geçmiş analizi oluşturabilmek için son 30 günde en az bir öğün kaydı eklemelisin.
            </p>
          ) : weekOffset === 0 && hasOverallData ? (
            <>
              <p>
                Yeni haftada henüz öğün kaydın yok. İstersen genel geçmişini analiz ettirebilir
                veya geçen haftayı değerlendirebilirsin.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onModeChange?.('overall')}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/20 text-white font-semibold transition"
                >
                  Genel Geçmişe Geç
                </button>
                {onGoToPreviousWeek && (
                  <button
                    type="button"
                    onClick={onGoToPreviousWeek}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-semibold transition"
                  >
                    Geçen Haftaya Git
                  </button>
                )}
              </div>
            </>
          ) : weekOffset < 0 ? (
            <p>{shortRange} haftasında kayıtlı öğün bulunmuyor.</p>
          ) : (
            <p>Değerlendirme oluşturabilmek için bu hafta en az bir öğün kaydı eklemelisin.</p>
          )}
        </div>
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
                <span className="font-bold text-white">{tipHeading}</span>
                {review.next_week_tip}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
