export function handlePreflightAndMethod(req, res, allowedMethod) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return false;
  }
  if (req.method !== allowedMethod) {
    res.status(405).json({ error: `Sadece ${allowedMethod} isteği desteklenir.` });
    return false;
  }
  return true;
}

export async function requireAuth(req, res) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : '';

  if (!token) {
    res.status(401).json({ error: 'Oturum doğrulanamadı. Lütfen giriş yapın.' });
    return null;
  }

  const rawSupabaseUrl = String(
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
  ).trim();
  const supabaseAnonKey = String(
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
  ).trim();

  let supabaseUrl = '';
  if (rawSupabaseUrl) {
    try {
      supabaseUrl = new URL(rawSupabaseUrl).origin;
    } catch {
      supabaseUrl = rawSupabaseUrl.replace(/\/+$/, '');
    }
  }

  if (!supabaseUrl || !supabaseAnonKey) {
    res.status(500).json({ error: 'Sunucu Supabase ortam değişkenleri eksik.' });
    return null;
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
      },
    });

    if (!response.ok) {
      res.status(401).json({ error: 'Oturum doğrulanamadı. Lütfen tekrar giriş yapın.' });
      return null;
    }

    const user = await response.json();
    if (!user?.id) {
      res.status(401).json({ error: 'Geçersiz kullanıcı oturumu.' });
      return null;
    }

    return user;
  } catch (err) {
    console.error('[auth] Supabase token verification failed:', err);
    res.status(500).json({ error: 'Kimlik doğrulama servisine ulaşılamadı.' });
    return null;
  }
}
