# Denge — Akıllı Kalori & Beslenme Takibi

**Denge**, günlük beslenme, makro ve su takibini saniyeler içinde zahmetsizce yapmanı sağlayan yapay zeka destekli modern bir Web/PWA uygulamasıdır.

> **Canlı Uygulama:** [denge-app-tr.vercel.app](https://denge-app-tr.vercel.app)

---

## Ne İşe Yarar?

Karmaşık yemek listelerinde tek tek malzeme aramak yerine; tabağının fotoğrafını çekerek, yediğini cümle olarak yazarak ya da market ürününün barkodunu okutarak günlük kalori ve makro hedeflerini gerçek zamanlı takip etmeni sağlar.

---

## Öne Çıkan Özellikler

* **Çok Modlu Öğün Girişi:**
  * **Fotoğraf Analizi (AI):** Yemek fotoğrafından tabaktaki bileşenleri, tahmini gramajları, kaloriyi ve protein/karbonhidrat/yağ değerlerini otomatik çıkarır.
  * **Doğal Dil Metin Analizi:** *"2 haşlanmış yumurta ve 1 dilim tam buğday ekmeği"* gibi günlük ifadeleri porsiyon ve besin değerine dönüştürür.
  * **Hibrit Barkod & Etiket Okuma:** Kamera veya elle barkod okutarak ürün bilgilerini getirir; kayıtlı olmayan ürünlerde paketin arkasındaki besin tablosunu yapay zeka ile okuyup kişisel barkod hafızasına kaydeder.
  * **Manuel Giriş & Hızlı Düzenleme:** Öğünleri elle girebilir, gramajları değiştirerek kaloriyi anlık oran-orantı ile güncelleyebilirsin.
* **Kişiselleştirilmiş Bilimsel Hedefler:**
  * Yaş, boy, kilo, cinsiyet, aktivite düzeyi ve hedefe (kilo ver / koru / al) göre **Mifflin-St Jeor** ve **WHO** standartlarıyla günlük kalori, makro ve su hedeflerini hesaplar.
* **Segmentli Su Takibi:**
  * Tek tıkla `+250 ml` / `-250 ml` su ekleme ve görsel bardak doluluk çubuğu.
* **Haftalık Kalori Bütçesi, Grafik & AI Koçu:**
  * **Pazartesi–Pazar** haftalık bütçe takibi ve kalan günler için günlük kalori hız göstergesi.
  * Hedef referans çizgili 7 günlük grafik ve son 30 günün detaylı öğün geçmişi.
  * Haftalık verilerine göre somut öneriler sunan **Haftalık AI Koç Değerlendirmesi**.
* **Mobil Öncelikli PWA:**
  * Telefon tarayıcısından **"Ana Ekrana Ekle"** ile uygulama gibi kullanılabilir.

---

## Kullanılan Teknolojiler

* **Arayüz:** React, Vite, Tailwind CSS, Recharts, Lucide Icons, `html5-qrcode`
* **Yapay Zeka & API:** Vercel Serverless Functions, Google Gemini API, Open Food Facts API
* **Veri & Kimlik Doğrulama:** Supabase PostgreSQL & Auth (Row Level Security)
