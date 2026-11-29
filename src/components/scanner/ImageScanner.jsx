import { useState } from 'react';
import { Camera, ImagePlus, Loader2, Sparkles } from 'lucide-react';
import { compressImageFile } from '../../lib/imageCompress.js';
import { analyzeImage } from '../../lib/api.js';

export default function ImageScanner({ onAnalyzed }) {
  const [preview, setPreview] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  async function handleFileSelect(e) {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    setError('');
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPreview(compressed);
    } catch (err) {
      setError(err?.message || 'Fotoğraf hazırlanırken bir hata oluştu.');
    } finally {
      setCompressing(false);
      inputEl.value = '';
    }
  }

  async function handleAnalyze() {
    if (!preview) return;
    setError('');
    setAnalyzing(true);
    try {
      const result = await analyzeImage(preview.base64, preview.mimeType);
      if (!result?.is_food) {
        setError(
          result?.note ||
            'Bu fotoğrafta yiyecek veya içecek algılanamadı. Lütfen daha net bir yemek fotoğrafı deneyin.'
        );
        return;
      }
      onAnalyzed({
        input_type: 'image',
        ...result,
      });
    } catch (err) {
      setError(err?.message || 'Fotoğraf analiz edilemedi.');
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-4">
      {!preview ? (
        <div className="grid grid-cols-2 gap-3">
          <label
            className={`p-5 rounded-3xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 flex flex-col items-center justify-center gap-2 text-emerald-800 transition cursor-pointer ${
              compressing ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={compressing}
              onChange={handleFileSelect}
              className="sr-only"
            />
            <Camera className="w-7 h-7 text-emerald-600" />
            <span className="text-sm font-bold">Fotoğraf Çek</span>
            <span className="text-[11px] text-emerald-700/80">Kamerayı aç</span>
          </label>

          <label
            className={`p-5 rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/70 flex flex-col items-center justify-center gap-2 text-slate-800 transition cursor-pointer ${
              compressing ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <input
              type="file"
              accept="image/*"
              disabled={compressing}
              onChange={handleFileSelect}
              className="sr-only"
            />
            <ImagePlus className="w-7 h-7 text-slate-600" />
            <span className="text-sm font-bold">Galeriden Seç</span>
            <span className="text-[11px] text-slate-500">Kayıtlı fotoğraf</span>
          </label>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-slate-100">
            <img
              src={preview.dataUrl}
              alt="Seçilen yemek"
              className="w-full max-h-60 object-cover"
            />
            <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-medium tabular-nums">
              {preview.width && preview.height
                ? `${preview.width}×${preview.height} · ${preview.sizeKB} KB`
                : `${preview.sizeKB} KB`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={() => setPreview(null)}
              className="px-4 py-3 rounded-2xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Değiştir
            </button>
            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyze}
              className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Yapay Zeka Analiz Ediyor...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Kaloriyi Hesapla
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {compressing && (
        <div className="flex items-center justify-center gap-2 text-xs text-slate-500 py-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          Fotoğraf hazırlanıyor...
        </div>
      )}

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
    </div>
  );
}
