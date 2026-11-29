# Denge — AI Kalori & Beslenme Takip Uygulaması

Fotoğraf, serbest metin, barkod/etiket okuma ve manuel giriş ile çalışan; kişiselleştirilmiş kalori/makro/su hedefleri, Pazartesi–Pazar haftalık kalori bütçesi, 7 günlük grafik, 30 günlük geçmiş ve yapay zeka haftalık koç değerlendirmesi sunan Vercel uyumlu Web/PWA uygulaması.

---

## Teknoloji Yığını

- **Frontend (PWA):** React 19 + Vite 6 + Tailwind CSS v4 + Recharts + `html5-qrcode` + Lucide
- **Backend (Serverless):** Node.js Vercel Functions (`/api/*`) + `@google/genai` (`gemini-3.5-flash-lite` + otomatik `gemini-flash-lite-latest` fallback)
- **Veritabanı & Kimlik Doğrulama:** Supabase (PostgreSQL + Auth + Row Level Security)
- **Barkod Veritabanı:** Open Food Facts API (Ücretsiz, anahtarsız) + Gemini Etiket OCR B Planı

---

## Adım Adım Kurulum Rehberi

### 1. Google AI Studio'dan `GEMINI_API_KEY` Alma
1. [aistudio.google.com](https://aistudio.google.com) adresine Google hesabınızla giriş yapın.
2. **Get API key → Create API key** adımlarını izleyin ve `AIzaSy...` ile başlayan anahtarı kopyalayın.
3. **Önemli:** Bu anahtarı hiçbir zaman `VITE_` önekiyle yazmayın. Yalnızca backend (`/api`) ortam değişkeni olarak saklayın.

### 2. Supabase Projesi Oluşturma ve SQL Şemasını Çalıştırma
1. [supabase.com](https://supabase.com) adresinde yeni bir proje oluşturun (bölge: Frankfurt önerilir).
2. Sol menüden **SQL Editor → New Query** açın.
3. Proje içindeki [`supabase/schema.sql`](./supabase/schema.sql) dosyasının tamamını yapıştırıp **Run** butonuna basın.
   - Bu işlem `profiles`, `meal_logs`, `water_logs`, `weekly_reviews` tablolarını, RLS güvenlik politikalarını ve yeni kullanıcı tetikleyicisini (`handle_new_user`) oluşturur.
4. **Project Settings → API** bölümünden şu iki değeri kopyalayın:
   - `Project URL` (`https://xxxx.supabase.co`)
   - `anon public` API key
5. *(Geliştirme kolaylığı)* Hızlı test için **Authentication → Providers → Email** altından *Confirm email* seçeneğini geçici olarak kapatabilirsiniz.

### 3. Yerel Ortam Değişkenlerini (`.env.local`) Ayarlama
Proje kök dizinindeki `.env.example` dosyasını `.env.local` adıyla kopyalayıp kendi anahtarlarınızı yazın:

```env
VITE_SUPABASE_URL=https://senin-proje-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
GEMINI_API_KEY=AIzaSySeninGizliGeminiAnahtarin
```

> `.env.local` dosyası `.gitignore` içinde yer alır, GitHub'a yüklenmez.

### 4. Yerelde Çalıştırma
```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:5173` adresini açın. `vite.config.js` içindeki yerel API ara katmanı sayesinde `/api/*` fonksiyonları ek bir sunucuya ihtiyaç duymadan yerelde çalışır.

### 5. Test ve Üretim Derlemesi
```bash
npm test
npm run build
```

---

## GitHub ve Vercel'e Deploy (Canlıya Alma)

1. Projeyi kendi GitHub reponuza push edin.
2. [vercel.com](https://vercel.com) üzerinden **Add New Project** diyerek reponuzu seçin.
3. Deploy öncesi **Settings → Environment Variables** kısmına şu 3 değişkeni ekleyin:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
4. Deploy tamamlandıktan sonra aldığınız `https://proje-adin.vercel.app` adresini **Supabase → Authentication → URL Configuration → Site URL / Redirect URLs** alanına ekleyin.
5. Mobil tarayıcınızdan siteyi açıp **"Ana Ekrana Ekle"** diyerek PWA olarak kullanabilir ve arka kamerayla barkod/fotoğraf taramasını test edebilirsiniz.
