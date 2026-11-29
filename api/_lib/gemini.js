import { GoogleGenAI, Type } from '@google/genai';

export function getGeminiModel() {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
}

export function getGeminiFallbackModel() {
  return process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-flash-lite-latest';
}

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('Sunucuda GEMINI_API_KEY ortam değişkeni tanımlı değil.');
    err.statusCode = 500;
    throw err;
  }
  return new GoogleGenAI({ apiKey });
}

export function isFallbackableGeminiError(err) {
  const status = Number(err?.status ?? err?.statusCode ?? err?.code);
  if ([404, 429, 503].includes(status)) return true;

  const msg = String(err?.message || '').toLowerCase();
  return (
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('deprecated') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('overloaded')
  );
}

function toFriendlyGeminiError(err) {
  const status = Number(err?.status ?? err?.statusCode ?? err?.code);
  const msg = String(err?.message || '').toLowerCase();

  if (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate limit')
  ) {
    const friendly = new Error(
      'Yapay zeka istek limiti geçici olarak doldu. Lütfen 1 dakika bekleyip tekrar deneyin.'
    );
    friendly.statusCode = 429;
    return friendly;
  }

  if (status === 503 || msg.includes('503') || msg.includes('unavailable') || msg.includes('overloaded')) {
    const friendly = new Error(
      'Yapay zeka servisi şu anda yoğun. Lütfen birazdan tekrar deneyin.'
    );
    friendly.statusCode = 503;
    return friendly;
  }

  if (err && typeof err === 'object' && !err.statusCode && Number.isFinite(status)) {
    err.statusCode = status;
  }
  return err;
}

export async function generateStructuredJson({ contents, config, client, models }) {
  const candidates = Array.from(
    new Set((models || [getGeminiModel(), getGeminiFallbackModel()]).map((m) => String(m || '').trim()).filter(Boolean))
  );
  const ai = client || getGeminiClient();

  let lastError = null;
  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    const hasNext = i < candidates.length - 1;
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });
      const parsed = JSON.parse(response.text || '{}');
      return { data: parsed, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (hasNext && isFallbackableGeminiError(err)) {
        console.warn(
          `[gemini] Model "${model}" başarısız (${err?.status || err?.statusCode || err?.message}), yedek modele geçiliyor: "${candidates[i + 1]}"`
        );
        continue;
      }
      throw toFriendlyGeminiError(err);
    }
  }

  throw toFriendlyGeminiError(lastError || new Error('Yapay zeka yanıtı alınamadı.'));
}

export const FOOD_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    is_food: { type: Type.BOOLEAN },
    meal_name: { type: Type.STRING },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          estimated_grams: { type: Type.NUMBER },
          calories: { type: Type.INTEGER },
          protein_g: { type: Type.NUMBER },
          carbs_g: { type: Type.NUMBER },
          fat_g: { type: Type.NUMBER },
        },
        required: ['name', 'estimated_grams', 'calories', 'protein_g', 'carbs_g', 'fat_g'],
      },
    },
    total_calories: { type: Type.INTEGER },
    protein_g: { type: Type.NUMBER },
    carbs_g: { type: Type.NUMBER },
    fat_g: { type: Type.NUMBER },
    confidence: { type: Type.STRING },
    note: { type: Type.STRING },
  },
  required: [
    'is_food',
    'meal_name',
    'items',
    'total_calories',
    'protein_g',
    'carbs_g',
    'fat_g',
    'confidence',
    'note',
  ],
};

export const LABEL_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    is_label: { type: Type.BOOLEAN },
    product_name: { type: Type.STRING },
    per_100g: {
      type: Type.OBJECT,
      properties: {
        calories: { type: Type.NUMBER },
        protein_g: { type: Type.NUMBER },
        carbs_g: { type: Type.NUMBER },
        fat_g: { type: Type.NUMBER },
      },
      required: ['calories', 'protein_g', 'carbs_g', 'fat_g'],
    },
    package_weight_g: { type: Type.NUMBER },
    note: { type: Type.STRING },
  },
  required: ['is_label', 'product_name', 'per_100g', 'package_weight_g', 'note'],
};

export const WEEKLY_REVIEW_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overall_status: { type: Type.STRING },
    summary: { type: Type.STRING },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    next_week_tip: { type: Type.STRING },
  },
  required: ['overall_status', 'summary', 'highlights', 'next_week_tip'],
};

function round1(val) {
  return Math.round((Number(val) || 0) * 10) / 10;
}

export function normalizeFoodAnalysis(raw) {
  if (!raw || raw.is_food === false) {
    return {
      is_food: false,
      meal_name: '',
      items: [],
      total_calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      confidence: 'low',
      note: raw?.note || 'Bu girdide analiz edilebilir bir yiyecek veya içecek bulunamadı.',
    };
  }

  const items = Array.isArray(raw.items)
    ? raw.items.map((item) => ({
        name: String(item.name || 'Yiyecek').trim(),
        estimated_grams: Math.max(1, Math.round(Number(item.estimated_grams) || 100)),
        calories: Math.max(0, Math.round(Number(item.calories) || 0)),
        protein_g: Math.max(0, round1(item.protein_g)),
        carbs_g: Math.max(0, round1(item.carbs_g)),
        fat_g: Math.max(0, round1(item.fat_g)),
      }))
    : [];

  const totals =
    items.length > 0
      ? items.reduce(
          (acc, item) => ({
            total_calories: acc.total_calories + item.calories,
            protein_g: round1(acc.protein_g + item.protein_g),
            carbs_g: round1(acc.carbs_g + item.carbs_g),
            fat_g: round1(acc.fat_g + item.fat_g),
          }),
          { total_calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
        )
      : {
          total_calories: Math.max(0, Math.round(Number(raw.total_calories) || 0)),
          protein_g: Math.max(0, round1(raw.protein_g)),
          carbs_g: Math.max(0, round1(raw.carbs_g)),
          fat_g: Math.max(0, round1(raw.fat_g)),
        };

  const confidence = ['high', 'medium', 'low'].includes(raw.confidence)
    ? raw.confidence
    : 'medium';

  return {
    is_food: true,
    meal_name: String(raw.meal_name || items[0]?.name || 'Öğün').trim(),
    items,
    ...totals,
    confidence,
    note: String(raw.note || '').trim(),
  };
}

export function extractBase64Payload(imageBase64, mimeType = 'image/jpeg') {
  const raw = String(imageBase64 || '').trim();
  const dataUrlMatch = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    return { mimeType: dataUrlMatch[1], data: dataUrlMatch[2] };
  }
  return {
    mimeType: String(mimeType || 'image/jpeg').startsWith('image/')
      ? mimeType
      : 'image/jpeg',
    data: raw,
  };
}
