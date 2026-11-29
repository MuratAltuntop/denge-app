import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import {
  extractBase64Payload,
  generateStructuredJson,
  LABEL_ANALYSIS_SCHEMA,
} from './_lib/gemini.js';

const SYSTEM_PROMPT = `Sen bir gıda etiketi OCR ve besin değeri okuma uzmanısın. Sana verilen ürün ambalajı/besin değerleri tablosu fotoğrafını incele.
Fotoğrafta okunabilir bir besin değerleri tablosu yoksa is_label: false döndür ve note alanında Türkçe açıkla.
Tablo varsa 100g (veya 100ml) başına enerji (kcal), protein (g), karbonhidrat (g) ve yağ (g) değerlerini çıkar. Eğer tabloda sadece kJ varsa 4.184'e bölerek kcal'e çevir.
Paketin toplam net ağırlığı görünüyorsa package_weight_g alanına yaz; görünmüyorsa varsayılan olarak 100 yaz. Ürün adı görünmüyorsa "Paketli Ürün" yaz. Sadece JSON şemasına uygun yanıt ver.`;

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const { imageBase64, mimeType } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Etiket fotoğrafı gönderilmedi.' });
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
            { text: 'Bu paket arkası besin değerleri tablosunu 100g bazında oku ve JSON döndür.' },
            { inlineData: imagePart },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: LABEL_ANALYSIS_SCHEMA,
        temperature: 0.1,
      },
    });
    if (!parsed.is_label) {
      res.status(200).json({
        is_label: false,
        product_name: '',
        per_100g: { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
        package_weight_g: 100,
        note: parsed.note || 'Fotoğrafta okunabilir bir besin değerleri tablosu bulunamadı.',
      });
      return;
    }

    const p = parsed.per_100g || {};
    const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
    const pkgWeight = Number(parsed.package_weight_g);

    res.status(200).json({
      is_label: true,
      product_name: String(parsed.product_name || 'Paketli Ürün').trim(),
      per_100g: {
        calories: Math.max(0, Math.round(Number(p.calories) || 0)),
        protein_g: Math.max(0, round1(p.protein_g)),
        carbs_g: Math.max(0, round1(p.carbs_g)),
        fat_g: Math.max(0, round1(p.fat_g)),
      },
      package_weight_g: pkgWeight > 0 && pkgWeight <= 5000 ? Math.round(pkgWeight) : 100,
      note: String(parsed.note || '').trim(),
    });
  } catch (err) {
    console.error('[analyze-label]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Etiket okunurken bir hata oluştu.',
    });
  }
}
