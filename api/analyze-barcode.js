import { handlePreflightAndMethod, requireAuth } from './_lib/auth.js';

function parseNumeric(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const match = String(value).replace(',', '.').match(/[\d.]+/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

function round1(value) {
  return Math.round((Number(value) || 0) * 10) / 10;
}

export default async function handler(req, res) {
  if (!handlePreflightAndMethod(req, res, 'GET')) return;
  const user = await requireAuth(req, res);
  if (!user) return;

  const code = String(req.query?.code || '').trim();
  if (!/^\d{6,14}$/.test(code)) {
    res.status(400).json({ error: 'Geçerli bir barkod numarası (6-14 rakam) girin.' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const offRes = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
      {
        method: 'GET',
        headers: {
          'User-Agent': 'DengeApp/1.0 (https://denge-app-tr.vercel.app)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      }
    );

    if (offRes.status === 404) {
      res.status(200).json({ found: false, has_nutrition: false });
      return;
    }

    if (!offRes.ok) {
      res.status(502).json({ error: 'Open Food Facts servisine şu anda ulaşılamıyor.' });
      return;
    }

    const data = await offRes.json();
    if (data?.status !== 1 || !data?.product) {
      res.status(200).json({ found: false, has_nutrition: false });
      return;
    }

    const p = data.product;
    const nutriments = p.nutriments || {};

    let calories = parseNumeric(
      nutriments['energy-kcal_100g'] ??
        nutriments['energy-kcal_value'] ??
        nutriments['energy-kcal']
    );
    if (calories === null) {
      const kj = parseNumeric(
        nutriments['energy-kj_100g'] ??
          nutriments['energy-kj_value'] ??
          nutriments['energy_100g']
      );
      if (kj !== null) {
        calories = Math.round(kj / 4.184);
      }
    } else {
      calories = Math.round(calories);
    }

    const protein = parseNumeric(nutriments['proteins_100g']);
    const carbs = parseNumeric(nutriments['carbohydrates_100g']);
    const fat = parseNumeric(nutriments['fat_100g']);

    const hasNutrition = calories !== null && calories >= 0;
    const productName =
      p.product_name_tr ||
      p.product_name ||
      p.generic_name_tr ||
      p.generic_name ||
      'Paketli Ürün';

    const rawWeight = parseNumeric(p.product_quantity || p.quantity);
    const packageWeightG =
      rawWeight && rawWeight > 0 && rawWeight <= 5000 ? Math.round(rawWeight) : 100;

    res.status(200).json({
      found: true,
      has_nutrition: hasNutrition,
      product: {
        code,
        product_name: String(productName).trim(),
        brand: String(p.brands || '').trim(),
        image_url: p.image_front_small_url || p.image_url || '',
        package_weight_g: packageWeightG,
        per_100g: hasNutrition
          ? {
              calories,
              protein_g: round1(protein ?? 0),
              carbs_g: round1(carbs ?? 0),
              fat_g: round1(fat ?? 0),
            }
          : null,
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      res.status(504).json({ error: 'Barkod sorgusu zaman aşımına uğradı. Tekrar deneyin.' });
      return;
    }
    console.error('[analyze-barcode]', err);
    res.status(500).json({ error: 'Barkod sorgulanırken bir hata oluştu.' });
  } finally {
    clearTimeout(timeout);
  }
}
