import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import {
  generateStructuredJson,
  WEEKLY_REVIEW_SCHEMA,
} from './_lib/gemini.js';

const SYSTEM_PROMPT = `Sen destekleyici, gerçekçi ve veri odaklı bir Türkçe beslenme koçusun.
Kullanıcının Pazartesi–Pazar haftalık kalori, makro ve su verilerini incele.
- overall_status: 2-4 kelimelik net durum başlığı (ör. "İyi Gidiyorsun", "Harika Denge", "Toparlanma Zamanı").
- summary: Haftanın genel gidişatını özetleyen 1-2 cümlelik Türkçe değerlendirme.
- highlights: Veriye dayalı, somut rakamlar içeren 3 kısa madde (protein uyumu, fazla/eksik günler, su tüketimi gibi).
- next_week_tip: Gelecek hafta için uygulanabilir tek bir pratik öneri.
Yargılayıcı olma, pozitif ama dürüst koçluk dili kullan. Sadece JSON şemasına uy.`;

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const { targets, days, averages, weekRange } = req.body || {};
    if (!targets || !Array.isArray(days) || days.length === 0) {
      res.status(400).json({ error: 'Haftalık özet verisi eksik.' });
      return;
    }

    const prompt = `Kullanıcının haftalık verileri (${weekRange?.weekStart || ''} - ${weekRange?.weekEnd || ''}):
Hedefler: Günlük ${targets.daily_calorie_target} kcal, Protein ${targets.daily_protein_target_g}g, Karbonhidrat ${targets.daily_carbs_target_g}g, Yağ ${targets.daily_fat_target_g}g, Su ${targets.daily_water_target_ml}ml.
Günlük Döküm: ${JSON.stringify(days)}
Kayıtlı Gün Ortalamaları: ${JSON.stringify(averages || {})}`;

    const { data: parsed } = await generateStructuredJson({
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: WEEKLY_REVIEW_SCHEMA,
        temperature: 0.4,
      },
    });
    res.status(200).json({
      overall_status: String(parsed.overall_status || 'Haftalık Değerlendirme').trim(),
      summary: String(parsed.summary || '').trim(),
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean)
        : [],
      next_week_tip: String(parsed.next_week_tip || '').trim(),
    });
  } catch (err) {
    console.error('[weekly-review]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Haftalık değerlendirme oluşturulurken bir hata oluştu.',
    });
  }
}
