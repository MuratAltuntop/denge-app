const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;

function isLikelyImageFile(file) {
  if (!file) return false;
  if (file.type?.startsWith('image/')) return true;
  if (IMAGE_EXT_REGEX.test(file.name || '')) return true;
  // Some Android gallery / Google Photos pickers leave file.type empty
  if (!file.type || file.type === 'application/octet-stream') return file.size > 0;
  return false;
}

function inferMimeType(file) {
  if (file?.type?.startsWith('image/')) return file.type;
  const name = (file?.name || '').toLowerCase();
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.heic') || name.endsWith('.heif')) return 'image/heic';
  return 'image/jpeg';
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Görsel dosyası okunamadı.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function loadImageWithObjectUrl(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Görsel tarayıcıda açılamadı.'));
    };
    img.src = objectUrl;
  });
}

function loadImageWithDataUrl(file) {
  return new Promise((resolve, reject) => {
    readAsDataUrl(file)
      .then((dataUrl) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
        img.src = dataUrl;
      })
      .catch(reject);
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
  if (!isLikelyImageFile(file)) {
    throw new Error('Lütfen geçerli bir görsel dosyası seçin.');
  }

  let bitmap = null;
  let source = null;
  let srcWidth = 0;
  let srcHeight = 0;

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
    try {
      const img = await loadImageWithObjectUrl(file);
      source = img;
      srcWidth = img.naturalWidth || img.width;
      srcHeight = img.naturalHeight || img.height;
    } catch {
      try {
        const img = await loadImageWithDataUrl(file);
        source = img;
        srcWidth = img.naturalWidth || img.width;
        srcHeight = img.naturalHeight || img.height;
      } catch {
        source = null;
      }
    }
  }

  // Fallback for formats the browser can't draw onto canvas (e.g., HEIC on Android)
  if (!source || !srcWidth || !srcHeight) {
    if (file.size <= 3.2 * 1024 * 1024) {
      const dataUrl = await readAsDataUrl(file);
      const base64 = dataUrl.split(',')[1] || '';
      const approxBytes = Math.round((base64.length * 3) / 4);
      const sizeKB = Math.max(1, Math.round(approxBytes / 1024));
      return {
        dataUrl,
        base64,
        mimeType: inferMimeType(file),
        sizeKB,
        width: null,
        height: null,
      };
    }
    throw new Error(
      'Bu fotoğraf formatı tarayıcıda işlenemedi veya boyutu çok büyük. Lütfen JPEG/PNG fotoğraf seçin.'
    );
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
