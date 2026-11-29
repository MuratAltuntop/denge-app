import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import {
  extractBase64Payload,
  FOOD_ANALYSIS_SCHEMA,
  generateStructuredJson,
  normalizeFoodAnalysis,
} from './_lib/gemini.js';

const SYSTEM_PROMPT = `Sen uzman bir Türk diyetisyen ve besin analistisin. Sana verilen yemek fotoğrafını dikkatle analiz et.
Eğer görselde yiyecek veya içecek yoksa is_food: false döndür ve note alanında Türkçe kısa açıklama ver.
Görsel yiyecek içeriyorsa tabaktaki/fotoğraftaki her bir bileşeni ayrı ayrı listele, Türkiye porsiyon standartlarına göre (ör. 1 kase çorba ~250g, 1 dilim ekmek ~30g, 1 yemek kaşığı pilav ~30g, 1 avuç kuruyemiş ~30g, 1 su bardağı süt/ayran ~200ml) gerçekçi gramaj, kalori ve makro (protein_g, carbs_g, fat_g) tahmini yap.
confidence değerini 'high', 'medium' veya 'low' olarak seç. Tüm metinler Türkçe olsun. Sadece istenen JSON şemasına uy.`;

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const { imageBase64, mimeType } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Görsel verisi gönderilmedi.' });
      return;
    }
    if (imageBase64.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Görsel boyutu 4 MB sınırını aşıyor.' });
      return;
    }

    const imagePart = extractBase64Payload(imageBase64, mimeType);
    const { data: parsed } = await generateStructuredJson({
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Bu yemek fotoğrafını analiz et ve besin değerlerini JSON olarak döndür.' },
            { inlineData: imagePart },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: FOOD_ANALYSIS_SCHEMA,
        temperature: 0.2,
      },
    });

    res.status(200).json(normalizeFoodAnalysis(parsed));
  } catch (err) {
    console.error('[analyze-image]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Görsel analiz edilirken bir hata oluştu.',
    });
  }
}
