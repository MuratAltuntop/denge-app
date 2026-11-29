import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { analyzeText } from '../../lib/api.js';

const EXAMPLE_PROMPTS = [
  '2 haşlanmış yumurta, 1 dilim tam buğday ekmeği, 5 zeytin',
  '1 kase mercimek çorbası ve 1 porsiyon ızgara tavuk',
  '1 avuç çiğ badem ve 1 fincan sade Türk kahvesi',
];

export default function TextScanner({ onAnalyzed }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    const clean = text.trim();
    if (clean.length < 2) {
      setError('Lütfen yediğin veya içtiğin şeyi kısaca yaz.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const result = await analyzeText(clean);
      if (!result?.is_food) {
        setError(
          result?.note ||
            'Yazılan ifade bir yiyecek veya içecek olarak algılanamadı. Örn: "1 kase yoğurt ve 1 muz"'
        );
        return;
      }
      onAnalyzed({
        input_type: 'text',
        ...result,
      });
    } catch (err) {
      setError(err?.message || 'Metin analiz edilemedi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700">
          Ne yedin veya içtin?
        </label>
        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Örn. 1 avuç ceviz, 1 bardak yarım yağlı süt ve 1 muz"
          className="w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-none"
        />
      </div>

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-500">Hızlı Örnekler:</div>
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => setText(example)}
              className="text-left text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 transition"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Analiz Ediliyor...
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4" />
            Yapay Zeka ile Hesapla
          </>
        )}
      </button>
    </form>
  );
}
