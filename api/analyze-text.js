import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import {
  FOOD_ANALYSIS_SCHEMA,
  generateStructuredJson,
  normalizeFoodAnalysis,
} from './_lib/gemini.js';

const SYSTEM_PROMPT = `Sen uzman bir Türk diyetisyen ve besin analistisin. Sana verilen Türkçe yemek veya içecek açıklamasını analiz et.
Eğer girdi yenilebilir/içilebilir bir gıda değilse (anlamsız metin, sohbet sorusu, gıda dışı ifade) is_food: false döndür ve note alanında Türkçe kısa açıklama ver.
Yiyecek/içecek ise her bileşeni porsiyon/gramaj tahminiyle ayrıştır. Türkiye ölçü referanslarını kullan (1 kase ~250g, 1 porsiyon ~150-200g, 1 dilim ekmek ~30g, 1 yemek kaşığı ~15-30g, 1 avuç ~30g, 1 su bardağı ~200ml).
confidence değerini 'high', 'medium' veya 'low' ver. Sadece JSON şemasına uygun yanıt döndür.`;

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const rawText = String(req.body?.text || '').trim();
    if (rawText.length < 2) {
      res.status(400).json({ error: 'Lütfen analiz edilecek yemek açıklamasını yazın.' });
      return;
    }
    if (rawText.length > 1000) {
      res.status(400).json({ error: 'Metin açıklaması en fazla 1000 karakter olabilir.' });
      return;
    }

    const { data: parsed } = await generateStructuredJson({
      contents: `Kullanıcının yediği/içtiği ifade: "${rawText}"`,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: FOOD_ANALYSIS_SCHEMA,
        temperature: 0.2,
      },
    });

    res.status(200).json(normalizeFoodAnalysis(parsed));
  } catch (err) {
    console.error('[analyze-text]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Metin analiz edilirken bir hata oluştu.',
    });
  }
}
