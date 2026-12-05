import { supabase } from './supabase.js';

async function getAccessToken() {
  if (!supabase) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.access_token) {
    throw new Error('Oturumunuz sona ermiş görünüyor. Lütfen tekrar giriş yapın.');
  }
  return data.session.access_token;
}

async function apiRequest(url, options = {}) {
  const token = await getAccessToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.');
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(payload?.error || 'Oturum doğrulanamadı. Lütfen tekrar giriş yapın.');
    }
    if (response.status === 413) {
      throw new Error('Görsel boyutu çok büyük. Lütfen daha küçük bir fotoğraf deneyin.');
    }
    throw new Error(payload?.error || `Sunucu hatası (${response.status}).`);
  }

  return payload;
}

export function analyzeImage(imageBase64, mimeType = 'image/jpeg') {
  return apiRequest('/api/analyze-image', {
    method: 'POST',
    body: JSON.stringify({ imageBase64, mimeType }),
  });
}

export function analyzeText(text) {
  return apiRequest('/api/analyze-text', {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export function transcribeAudio(audioBase64, mimeType = 'audio/webm') {
  return apiRequest('/api/transcribe-audio', {
    method: 'POST',
    body: JSON.stringify({ audioBase64, mimeType }),
  });
}

export function analyzeBarcode(code) {
  const cleanCode = encodeURIComponent(String(code || '').trim());
  return apiRequest(`/api/analyze-barcode?code=${cleanCode}`, {
    method: 'GET',
  });
}

export function analyzeLabel(imageBase64, mimeType = 'image/jpeg') {
  return apiRequest('/api/analyze-label', {
    method: 'POST',
    body: JSON.stringify({ imageBase64, mimeType }),
  });
}

export function requestWeeklyReview(payload) {
  return apiRequest('/api/weekly-review', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
