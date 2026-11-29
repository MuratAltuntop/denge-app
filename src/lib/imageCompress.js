function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel dosyası okunamadı.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function encodeCanvas(source, width, height, quality) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tarayıcı görsel sıkıştırma bağlamını oluşturamadı.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compresses an image File in-browser using <canvas> (max 800px, JPEG 80%)
 * to stay comfortably below Vercel's 4.5 MB serverless payload limit.
 */
export async function compressImageFile(
  file,
  { maxDimension = 800, quality = 0.8 } = {}
) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('Lütfen geçerli bir görsel dosyası seçin.');
  }

  let bitmap = null;
  let source;
  let srcWidth;
  let srcHeight;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file);
      source = bitmap;
      srcWidth = bitmap.width;
      srcHeight = bitmap.height;
    } catch {
      bitmap = null;
    }
  }

  if (!source) {
    const img = await loadImageElement(file);
    source = img;
    srcWidth = img.naturalWidth || img.width;
    srcHeight = img.naturalHeight || img.height;
  }

  try {
    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    let dataUrl = encodeCanvas(source, width, height, quality);
    let base64 = dataUrl.split(',')[1] || '';

    // Retry with lower quality if still larger than ~2 MB base64
    if (base64.length > 2 * 1024 * 1024) {
      dataUrl = encodeCanvas(source, width, height, 0.65);
      base64 = dataUrl.split(',')[1] || '';
    }

    const approxBytes = Math.round((base64.length * 3) / 4);
    const sizeKB = Math.max(1, Math.round(approxBytes / 1024));

    return {
      dataUrl,
      base64,
      mimeType: 'image/jpeg',
      sizeKB,
      width,
      height,
    };
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
  }
}
