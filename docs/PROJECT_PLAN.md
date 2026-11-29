# Denge — Güncellenmiş Uçtan Uca Proje Planı ve Mimari Notları

Bu doküman, başlangıç planındaki eksiklerin giderilmiş ve üretime hazır hale getirilmiş nihai teknik mimarisini özetler.

---

## Başlangıç Planına Göre Yapılan Kritik İyileştirmeler

1. **Tek Dil Node.js Mimarisi (`/api/*.js`):**
   - Vercel Serverless Functions katmanı Python yerine Node.js (`@google/genai` SDK) ile yazıldı. Böylece hem Frontend hem Backend tek `package.json` ile yönetilir ve yerelde `npm run dev` altında yerel API ara katmanı (`vite.config.js`) ile ek araç gerektirmeden test edilebilir.
2. **Backend JWT Güvenlik Doğrulaması (`api/_lib/auth.js`):**
   - Tüm `/api/*` uç noktaları, Frontend'in gönderdiği `Authorization: Bearer <Supabase_JWT>` başlığını Supabase `/auth/v1/user` üzerinden doğrular. Yetkisiz çağrılar `401` ile reddedilir; `GEMINI_API_KEY` kotası korunur.
3. **Yerel Saat Dilimi Güvenliği (`src/lib/date.js`):**
   - `toISOString().slice(0, 10)` yerine yerel saat tabanlı `toLocalDateString()` kullanılır. Türkiye saatinde (UTC+3) gece `00:00–03:00` arasında eklenen öğünlerin bir önceki güne kayması engellenir.
4. **WHO / Mifflin-St Jeor Beslenme Formülleri ve Makro Koruması (`src/lib/calculator.js`):**
   - Hareketsiz yaşam (`normal`) çarpanı `1.2` ve aktiviteye göre kademeli WHO protein standardı (`0.8 / 1.1 / 1.4 / 1.7 g/kg`) kullanılır; VKİ ≥ 30 profillerde düzeltilmiş referans kilo uygulanır.
   - Yağ hedefi kalorinin `%28`'i, su hedefi `30 ml/kg` (`2000–3500 ml`) olarak hesaplanır; yüksek kilo + düşük kalori profillerde protein üst sınırı (`%35`) ile karbonhidratın negatif çıkması engellenir (`Math.max(0, carbs)`).
5. **Pazartesi–Pazar Haftalık Bütçe ve Önbellekli AI Koçu:**
   - Haftalık bütçe ve grafik Pazartesi–Pazar takvim haftasını baz alır (`getWeekRange`).
   - Haftalık AI değerlendirmeleri `public.weekly_reviews` tablosunda saklanır; sayfa yenilendiğinde gereksiz Gemini çağrısı yapılmaz, kullanıcı istediğinde **"Yeniden Değerlendir"** ile günceller.
6. **Pratik Günlük Kullanım Özellikleri:**
   - Tarih seçici ile önceki günlere gidip öğün/su kaydı ekleme.
   - Öğün düzenleme (gramaj değişince oran-orantı ile güncelleme) ve silme.
   - Yapay zekasız **Manuel Giriş** sekmesi.
   - Fotoğrafta hem kamera (`capture="environment"`) hem **Galeriden Seç** desteği.
   - Barkodda kamera okutma yanında **elle barkod girme** ve Open Food Facts `kJ → kcal` dönüşüm fallback'i.

---

## Klasör Yapısı

```text
d:\CalorieCalculator/
├── api/
│   ├── _lib/
│   │   ├── auth.js              # Supabase JWT doğrulama ve metod kontrolü
│   │   └── gemini.js            # Gemini 3.5 Flash-Lite + fallback istemcisi ve JSON şemaları
│   ├── analyze-image.js         # POST /api/analyze-image
│   ├── analyze-text.js          # POST /api/analyze-text
│   ├── analyze-barcode.js       # GET  /api/analyze-barcode?code=...
│   ├── analyze-label.js         # POST /api/analyze-label
│   └── weekly-review.js         # POST /api/weekly-review
├── public/
│   ├── manifest.json            # PWA manifest
│   └── icons/                   # icon-192.png, icon-512.png, favicon.svg
├── src/
│   ├── components/
│   │   ├── analytics/           # WeeklyBudgetCard, WeeklyChart, WeeklyAiReviewCard, HistoryList
│   │   ├── common/              # SetupBanner, BottomNav, Toast
│   │   ├── dashboard/           # DateNavigator, CalorieSummaryCard, WaterCard, MealCategoryCard
│   │   └── scanner/             # ScannerModal, ImageScanner, TextScanner, BarcodeScanner, ManualEntry, MealReviewModal
│   ├── lib/                     # api.js, calculator.js, date.js, imageCompress.js, supabase.js
│   ├── pages/                   # AuthPage, OnboardingPage, TodayPage, AnalyticsPage, ProfilePage
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── supabase/
│   └── schema.sql               # Tablolar, indeksler, trigger ve RLS politikaları
├── tests/                       # Node.js native test runner birim testleri
├── vercel.json                  # /api hariç SPA rewrite kuralı
├── vite.config.js               # React + Tailwind v4 + yerel /api middleware
└── README.md
```
