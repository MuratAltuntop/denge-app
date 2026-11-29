import { AlertTriangle, CheckCircle2, Database, KeyRound, Terminal } from 'lucide-react';

export default function SetupBanner() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Denge Ortam Kurulumu Bekleniyor
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Uygulamayı başlatmak için Supabase bağlantı bilgilerinizi ve Gemini API
              anahtarınızı <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">.env.local</code> dosyasına ekleyin.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Database className="w-4 h-4 text-emerald-600" />
              1. Supabase Veritabanı Şemasını Çalıştırın
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Supabase Dashboard → <strong>SQL Editor</strong> bölümünde proje kökündeki{' '}
              <code className="px-1 py-0.5 rounded bg-white border border-slate-200">
                supabase/schema.sql
              </code>{' '}
              dosyasının içeriğini yapıştırıp çalıştırın.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <KeyRound className="w-4 h-4 text-emerald-600" />
              2. <code className="font-mono">.env.local</code> Dosyasını Oluşturun
            </div>
            <p className="text-xs text-slate-600">
              <code className="px-1 py-0.5 rounded bg-white border border-slate-200">.env.example</code> dosyasını{' '}
              <code className="px-1 py-0.5 rounded bg-white border border-slate-200">.env.local</code> olarak kopyalayıp doldurun:
            </p>
            <pre className="text-xs bg-slate-900 text-slate-100 p-3 rounded-xl overflow-x-auto leading-relaxed">
{`VITE_SUPABASE_URL=https://proje-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
GEMINI_API_KEY=AIzaSy...`}
            </pre>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <Terminal className="w-4 h-4 text-emerald-600" />
              3. Geliştirme Sunucusunu Yeniden Başlatın
            </div>
            <p className="text-xs text-emerald-800">
              Değişikliklerin geçerli olması için terminalde <code className="font-semibold">npm run dev</code> komutunu yeniden çalıştırın.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Güvenlik notu: <code>GEMINI_API_KEY</code> yalnızca <code>/api</code> sunucu fonksiyonlarında okunur, tarayıcıya sızmaz.
          </span>
        </div>
      </div>
    </div>
  );
}
