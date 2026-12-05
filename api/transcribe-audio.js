import { Type } from '@google/genai';
import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';
import { generateStructuredJson } from './_lib/gemini.js';

const TRANSCRIBE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING },
  },
  required: ['text'],
};

const SYSTEM_PROMPT = `Sen bir Türkçe konuşma-metin (STT) asistanısın. Sana verilen ses kaydında kullanıcının söylediği yiyecek ve içecekleri kelimesi kelimesine Türkçe yazıya çevir.
Ekstra yorum, selamlama veya kalori tahmini ekleme; sadece konuşulan metni doğal noktalama ile döndür. Ses anlaşılmıyorsa veya konuşma yoksa boş string ("") döndür.`;

const MIME_TO_EXT = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/aac': 'aac',
};

function normalizeAudioPayload(audioBase64, mimeType = 'audio/webm') {
  let raw = String(audioBase64 || '').trim();
  let rawMime = String(mimeType || 'audio/webm').trim();

  const dataUrlMatch = raw.match(/^data:([^;]+)(?:;[^,]*)?;base64,(.+)$/i);
  if (dataUrlMatch) {
    rawMime = dataUrlMatch[1];
    raw = dataUrlMatch[2];
  }

  const baseMime = rawMime.split(';')[0].trim().toLowerCase();
  const safeMime = MIME_TO_EXT[baseMime] ? baseMime : 'audio/webm';
  const ext = MIME_TO_EXT[safeMime] || 'webm';

  return { base64: raw, mimeType: safeMime, ext };
}

async function transcribeWithGroq({ base64, mimeType, ext }) {
  const groqKey = String(process.env.GROQ_API_KEY || '').trim();
  if (!groqKey) return null;

  const buffer = Buffer.from(base64, 'base64');
  const blob = new Blob([buffer], { type: mimeType });
  const form = new FormData();
  form.append('file', blob, `speech.${ext}`);
  form.append('model', process.env.GROQ_WHISPER_MODEL?.trim() || 'whisper-large-v3-turbo');
  form.append('language', 'tr');
  form.append('prompt', 'Türkçe yemek, porsiyon, gramaj ve içecek adları.');
  form.append('response_format', 'json');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: form,
      signal: controller.signal,
    });

    if (!response.ok) {
      const err = new Error(`Groq Whisper hatası (${response.status})`);
      err.statusCode = response.status;
      throw err;
    }

    const data = await response.json();
    return String(data?.text || '').trim();
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'POST')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  try {
    const { audioBase64, mimeType } = req.body || {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Ses kaydı verisi gönderilmedi.' });
      return;
    }
    if (audioBase64.length > 4 * 1024 * 1024) {
      res.status(413).json({ error: 'Ses kaydı 4 MB sınırını aşıyor. Daha kısa bir kayıt deneyin.' });
      return;
    }

    const audio = normalizeAudioPayload(audioBase64, mimeType);

    if (process.env.GROQ_API_KEY?.trim()) {
      try {
        const text = await transcribeWithGroq(audio);
        if (text !== null) {
          res.status(200).json({ text, provider: 'groq-whisper' });
          return;
        }
      } catch (groqErr) {
        console.warn('[transcribe-audio] Groq Whisper başarısız, Gemini ses moduna geçiliyor:', groqErr?.message);
      }
    }

    const { data: parsed } = await generateStructuredJson({
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Bu ses kaydındaki Türkçe konuşmayı birebir metne çevir.' },
            { inlineData: { mimeType: audio.mimeType, data: audio.base64 } },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: 'application/json',
        responseSchema: TRANSCRIBE_SCHEMA,
        temperature: 0.1,
      },
      groqApiKey: '',
    });

    res.status(200).json({
      text: String(parsed?.text || '').trim(),
      provider: 'gemini-audio',
    });
  } catch (err) {
    console.error('[transcribe-audio]', err);
    res.status(err?.statusCode || 500).json({
      error: err?.message || 'Ses kaydı metne çevrilemedi.',
    });
  }
}
