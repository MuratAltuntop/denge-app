import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  PackageSearch,
  ScanBarcode,
  Search,
  StopCircle,
} from 'lucide-react';
import { analyzeBarcode, analyzeLabel } from '../../lib/api.js';
import { compressImageFile } from '../../lib/imageCompress.js';
import { supabase } from '../../lib/supabase.js';

const BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
];

export default function BarcodeScanner({ userId, onAnalyzed }) {
  const readerDomId = useId().replace(/:/g, '_');
  const scannerRef = useRef(null);
  const isRunningRef = useRef(false);

  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [labelLoading, setLabelLoading] = useState(false);
  const [savingCache, setSavingCache] = useState(false);
  const [error, setError] = useState('');

  // Found product (from personal cache, Open Food Facts, or Label OCR)
  const [productResult, setProductResult] = useState(null);
  const [notFoundCode, setNotFoundCode] = useState('');
  const [grams, setGrams] = useState(100);
  const [sourceType, setSourceType] = useState('barcode');

  async function stopCamera() {
    const instance = scannerRef.current;
    if (instance && isRunningRef.current) {
      isRunningRef.current = false;
      try {
        await instance.stop();
      } catch {
        // ignore stop errors
      }
      try {
        instance.clear();
      } catch {
        // ignore clear errors
      }
    }
    scannerRef.current = null;
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  async function lookupBarcode(code) {
    const clean = String(code || '').trim();
    if (!/^\d{6,14}$/.test(clean)) {
      setError('Lütfen 6–14 haneli geçerli bir barkod numarası girin.');
      return;
    }

    setError('');
    setNotFoundCode('');
    setProductResult(null);
    setLoading(true);
    try {
      // 1. Check user's personal barcode cache in Supabase first
      if (userId && supabase) {
        try {
          const { data: cached } = await supabase
            .from('barcode_products')
            .select('*')
            .eq('user_id', userId)
            .eq('code', clean)
            .maybeSingle();

          if (cached) {
            setSourceType('barcode');
            setProductResult({
              code: cached.code,
              product_name: cached.product_name,
              brand: cached.brand || '',
              package_weight_g: cached.package_weight_g || 100,
              fromCache: true,
              per_100g: {
                calories: Number(cached.calories_100g) || 0,
                protein_g: Number(cached.protein_100g) || 0,
                carbs_g: Number(cached.carbs_100g) || 0,
                fat_g: Number(cached.fat_100g) || 0,
              },
            });
            setGrams(cached.package_weight_g || 100);
            return;
          }
        } catch {
          // Non-fatal: continue to Open Food Facts if cache table isn't created yet
        }
      }

      // 2. Fallback to Open Food Facts API
      const res = await analyzeBarcode(clean);
      if (res?.found && res?.has_nutrition && res?.product?.per_100g) {
        setSourceType('barcode');
        setProductResult(res.product);
        setGrams(res.product.package_weight_g || 100);
      } else {
        setNotFoundCode(clean);
      }
    } catch (err) {
      setError(err?.message || 'Barkod sorgulanamadı.');
    } finally {
      setLoading(false);
    }
  }

  async function startCamera() {
    setError('');
    setNotFoundCode('');
    setProductResult(null);

    if (isRunningRef.current) return;

    try {
      setScanning(true);
      await new Promise((r) => setTimeout(r, 50));
      const html5QrCode = new Html5Qrcode(readerDomId, {
        formatsToSupport: BARCODE_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      scannerRef.current = html5QrCode;
      isRunningRef.current = true;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 12,
          qrbox: { width: 260, height: 120 },
          aspectRatio: 1.777,
        },
        async (decodedText) => {
          const digits = String(decodedText || '').replace(/\D/g, '');
          if (digits.length >= 6) {
            await stopCamera();
            setManualCode(digits);
            lookupBarcode(digits);
          }
        },
        () => {}
      );
    } catch {
      isRunningRef.current = false;
      scannerRef.current = null;
      setScanning(false);
      setError(
        'Kamera açılamadı. Tarayıcı kamera izni verin veya aşağıdaki alana barkodu elle girin.'
      );
    }
  }

  async function handleLabelFile(e) {
    const inputEl = e.target;
    const file = inputEl.files?.[0];
    if (!file) return;

    setError('');
    setLabelLoading(true);
    try {
      const compressed = await compressImageFile(file);
      const res = await analyzeLabel(compressed.base64, compressed.mimeType);
      if (!res?.is_label) {
        setError(
          res?.note ||
            'Besin değerleri tablosu net okunamadı. Lütfen tablonun yakın ve net bir fotoğrafını çekin.'
        );
        return;
      }
      setSourceType('label');
      setProductResult({
        code: notFoundCode || manualCode.trim() || '',
        product_name: res.product_name || 'Paketli Ürün',
        brand: '',
        package_weight_g: res.package_weight_g || 100,
        per_100g: res.per_100g,
        note: res.note,
      });
      setNotFoundCode('');
      setGrams(res.package_weight_g || 100);
    } catch (err) {
      setError(err?.message || 'Etiket okunurken bir hata oluştu.');
    } finally {
      setLabelLoading(false);
      inputEl.value = '';
    }
  }

  async function handleContinueToReview() {
    if (!productResult?.per_100g) return;
    const safeGrams = Math.max(1, Number(grams) || 100);
    const ratio = safeGrams / 100;
    const p100 = productResult.per_100g;
    const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
    const cleanName = String(productResult.product_name || 'Paketli Ürün').trim();

    // Save label-scanned product into user's personal barcode cache for instant future lookups
    const cacheCode = String(productResult.code || '').trim();
    if (sourceType === 'label' && /^\d{6,14}$/.test(cacheCode) && userId && supabase) {
      setSavingCache(true);
      try {
        await supabase.from('barcode_products').upsert(
          {
            user_id: userId,
            code: cacheCode,
            product_name: cleanName,
            brand: productResult.brand || null,
            package_weight_g: productResult.package_weight_g || Math.round(safeGrams),
            calories_100g: Math.round(p100.calories || 0),
            protein_100g: round1(p100.protein_g),
            carbs_100g: round1(p100.carbs_g),
            fat_100g: round1(p100.fat_g),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,code' }
        );
      } catch {
        // Non-blocking: continue even if cache write fails
      } finally {
        setSavingCache(false);
      }
    }

    const item = {
      name: cleanName,
      estimated_grams: Math.round(safeGrams),
      calories: Math.round((p100.calories || 0) * ratio),
      protein_g: round1((p100.protein_g || 0) * ratio),
      carbs_g: round1((p100.carbs_g || 0) * ratio),
      fat_g: round1((p100.fat_g || 0) * ratio),
      base_grams: 100,
      base_calories: Math.round(p100.calories || 0),
      base_protein_g: round1(p100.protein_g || 0),
      base_carbs_g: round1(p100.carbs_g || 0),
      base_fat_g: round1(p100.fat_g || 0),
    };

    onAnalyzed({
      input_type: sourceType,
      is_food: true,
      meal_name: productResult.brand
        ? `${productResult.brand} ${cleanName}`
        : cleanName,
      items: [item],
      total_calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      confidence: 'high',
      note: productResult.fromCache
        ? `Kayıtlı barkod hafızandan getirildi (${cacheCode}) · 100g: ${p100.calories} kcal`
        : sourceType === 'barcode'
        ? `Open Food Facts barkod verisi (${cacheCode || manualCode}) · 100g: ${p100.calories} kcal`
        : productResult.note || `Paket etiketi OCR · 100g: ${p100.calories} kcal`,
    });
  }

  const ratio = Math.max(0, Number(grams) || 0) / 100;

  return (
    <div className="space-y-4">
      {!productResult && (
        <>
          <div className="space-y-2.5">
            {!scanning ? (
              <button
                type="button"
                onClick={startCamera}
                className="w-full py-3.5 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-800 text-sm font-bold flex items-center justify-center gap-2 transition"
              >
                <ScanBarcode className="w-5 h-5 text-emerald-600" />
                Kamerayla Barkod Okut
              </button>
            ) : (
              <div className="space-y-2">
                <div
                  id={readerDomId}
                  className="w-full rounded-2xl overflow-hidden bg-slate-900 min-h-[200px]"
                />
                <button
                  type="button"
                  onClick={stopCamera}
                  className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <StopCircle className="w-4 h-4" />
                  Kamerayı Durdur
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupBarcode(manualCode);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              inputMode="numeric"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Veya barkod numarasını yaz (ör. 869...)"
              className="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/50 text-sm tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              Sorgula
            </button>
          </form>
        </>
      )}

      {notFoundCode && !productResult && (
        <div className="p-4 rounded-3xl bg-amber-50 border border-amber-200 space-y-3">
          <div className="flex items-start gap-2.5">
            <PackageSearch className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-bold text-amber-900">
                Ürün kayıtlı değil ({notFoundCode})
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                Paketin arkasındaki besin değerleri tablosunu bir kez çek; yapay zeka okusun ve bu barkodu senin için hafızaya kaydedelim.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label
              className={`py-2.5 px-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                labelLoading ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={labelLoading}
                onChange={handleLabelFile}
                className="sr-only"
              />
              {labelLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
              Paket Arkasını Çek
            </label>
            <label
              className={`py-2.5 px-3 rounded-2xl bg-white border border-amber-300 text-amber-900 hover:bg-amber-100/60 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                labelLoading ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <input
                type="file"
                accept="image/*"
                disabled={labelLoading}
                onChange={handleLabelFile}
                className="sr-only"
              />
              <ImagePlus className="w-4 h-4" />
              Galeriden Seç
            </label>
          </div>
        </div>
      )}

      {productResult && (
        <div className="p-4 rounded-3xl bg-emerald-50/60 border border-emerald-200 space-y-4">
          <div className="flex items-center gap-3">
            {productResult.image_url && (
              <img
                src={productResult.image_url}
                alt={productResult.product_name}
                className="w-12 h-12 rounded-xl object-cover bg-white border border-slate-200 shrink-0"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              {sourceType === 'label' ? (
                <input
                  type="text"
                  value={productResult.product_name}
                  onChange={(e) =>
                    setProductResult((prev) => ({ ...prev, product_name: e.target.value }))
                  }
                  placeholder="Ürün adı (örn. Ruffles Ketçap)"
                  className="w-full px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
              ) : (
                <div className="text-sm font-bold text-slate-900 truncate">
                  {productResult.product_name}
                </div>
              )}
              <div className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                {productResult.fromCache && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-semibold">
                    <CheckCircle2 className="w-3 h-3" />
                    Kayıtlı Ürünün
                  </span>
                )}
                <span>
                  {productResult.brand ? `${productResult.brand} · ` : ''}
                  100g: {productResult.per_100g.calories} kcal
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Yediğin Miktar (gram / ml)
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-emerald-200 bg-white text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-4 gap-2 text-center bg-white rounded-2xl p-3 border border-emerald-100">
            <div>
              <div className="text-[11px] text-slate-500">Kalori</div>
              <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                {Math.round(productResult.per_100g.calories * ratio)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Protein</div>
              <div className="text-sm font-bold text-emerald-700 tabular-nums">
                {(productResult.per_100g.protein_g * ratio).toFixed(1)}g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Karb</div>
              <div className="text-sm font-bold text-amber-700 tabular-nums">
                {(productResult.per_100g.carbs_g * ratio).toFixed(1)}g
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Yağ</div>
              <div className="text-sm font-bold text-sky-700 tabular-nums">
                {(productResult.per_100g.fat_g * ratio).toFixed(1)}g
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingCache}
              onClick={() => setProductResult(null)}
              className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-semibold text-slate-700"
            >
              Yeni Tara
            </button>
            <button
              type="button"
              disabled={savingCache}
              onClick={handleContinueToReview}
              className="flex-1 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
            >
              {savingCache && <Loader2 className="w-4 h-4 animate-spin" />}
              Öğüne Ekle
            </button>
          </div>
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
