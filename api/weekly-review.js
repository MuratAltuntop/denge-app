import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import {
  generateStructuredJson,
  WEEKLY_REVIEW_SCHEMA,
} from './_lib/gemini.js';

const WEEKLY_SYSTEM_PROMPT = `Sen destekleyici, gerçekçi ve veri odaklı bir Türkçe beslenme koçusun.
Kullanıcının seçili Pazartesi–Pazar haftasına ait (devam eden veya tamamlanmış geçmiş hafta olabilir) kalori, makro ve su verilerini incele.
- overall_status: 2-4 kelimelik net durum başlığı (ör. "İyi Gidiyorsun", "Harika Denge", "Toparlanma Zamanı").
- summary: Haftanın genel gidişatını özetleyen 1-2 cümlelik Türkçe değerlendirme.
- highlights: Veriye dayalı, somut rakamlar içeren 3 kısa madde (protein uyumu, fazla/eksik günler, su tüketimi gibi).
- next_week_tip: Gelecek hafta için uygulanabilir tek bir pratik öneri.
Yargılayıcı olma, pozitif ama dürüst koçluk dili kullan. Sadece JSON şemasına uy.`;

const OVERALL_SYSTEM_PROMPT = `Sen destekleyici, gerçekçi ve veri odaklı bir Türkçe beslenme koçusun.
Kullanıcının son 30 gün / son haftalardaki genel beslenme geçmişini, haftalar arası tutarlılığını ve kalori/makro/su trendlerini incele.
- overall_status: 2-4 kelimelik net genel durum başlığı (ör. "İstikrarlı İlerleme", "Güçlü Alışkanlık", "Denge Arayışı").
- summary: Kullanıcının son dönemdeki genel beslenme gidişatını, haftalar arası tutarlılığını ve trendini özetleyen 2 cümlelik Türkçe değerlendirme.
- highlights: Veriye dayalı, somut rakamlar içeren 3 kısa madde (haftalar arası değişim/trend, ortalama kalori ve protein uyumu, su alışkanlığı gibi).
- next_week_tip: Önümüzdeki dönem için uygulanabilir tek bir pratik öneri.
Yargılayıcı olma, pozitif ama dürüst koçluk dili kullan. Sadece JSON şemasına uy.`;

export function getSystemPrompt(mode = 'week') {
  return mode === 'overall' ? OVERALL_SYSTEM_PROMPT : WEEKLY_SYSTEM_PROMPT;
}

export function buildReviewPrompt({
  mode = 'week',
  targets,
  days,
  averages,
  weekRange,
  periodRange,
  weeklySummaries,
  isPastWeek = false,
}) {
  const targetsLine = `Hedefler: Günlük ${targets.daily_calorie_target} kcal, Protein ${targets.daily_protein_target_g}g, Karbonhidrat ${targets.daily_carbs_target_g}g, Yağ ${targets.daily_fat_target_g}g, Su ${targets.daily_water_target_ml}ml.`;

  if (mode === 'overall') {
    const windowStr = `${periodRange?.windowStart || ''} - ${periodRange?.windowEnd || ''}`;
    const loggedRangeStr =
      periodRange?.firstLoggedDate && periodRange?.lastLoggedDate
        ? ` (Kayıtlı aralık: ${periodRange.firstLoggedDate} - ${periodRange.lastLoggedDate})`
        : '';

    return `Kullanıcının genel beslenme geçmişi (${windowStr}${loggedRangeStr}):
${targetsLine}
Haftalık Özetler (Trend): ${JSON.stringify(weeklySummaries || [])}
Kayıtlı Gün Dökümü: ${JSON.stringify(days)}
Genel Ortalamalar: ${JSON.stringify(averages || {})}`;
  }

  const weekStatus = isPastWeek ? 'Tamamlanmış geçmiş hafta' : 'Devam eden aktif hafta';

  return `Kullanıcının haftalık verileri (${weekRange?.weekStart || ''} - ${weekRange?.weekEnd || ''}, Durum: ${weekStatus}):
${targetsLine}
Günlük Döküm: ${JSON.stringify(days)}
Kayıtlı Gün Ortalamaları: ${JSON.stringify(averages || {})}`;
}

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const {
      mode = 'week',
      targets,
      days,
      averages,
      weekRange,
      periodRange,
      weeklySummaries,
      isPastWeek = false,
    } = req.body || {};

    const resolvedMode = mode === 'overall' ? 'overall' : 'week';

    if (!targets || !Array.isArray(days) || days.length === 0) {
      res.status(400).json({ error: 'Değerlendirme için yeterli veri bulunamadı.' });
      return;
    }

    const prompt = buildReviewPrompt({
      mode: resolvedMode,
      targets,
      days,
      averages,
      weekRange,
      periodRange,
      weeklySummaries,
      isPastWeek: Boolean(isPastWeek),
    });

    const { data: parsed } = await generateStructuredJson({
      contents: prompt,
      config: {
        systemInstruction: getSystemPrompt(resolvedMode),
        responseMimeType: 'application/json',
        responseSchema: WEEKLY_REVIEW_SCHEMA,
        temperature: 0.4,
      },
    });
    res.status(200).json({
      overall_status: String(
        parsed.overall_status ||
          (resolvedMode === 'overall' ? 'Genel Değerlendirme' : 'Haftalık Değerlendirme')
      ).trim(),
      summary: String(parsed.summary || '').trim(),
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean)
        : [],
      next_week_tip: String(parsed.next_week_tip || '').trim(),
    });
  } catch (err) {
    console.error('[weekly-review]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Değerlendirme oluşturulurken bir hata oluştu.',
    });
  }
}
