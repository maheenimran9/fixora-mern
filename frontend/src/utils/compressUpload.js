/**
 * Upload helpers for Vercel-hosted backends (request body limit is 4.5 MB).
 *
 *   const { files, error } = await prepareUploads(pickedFiles, existingFiles)
 *
 * - Images (jpg/png/webp) are resized and re-encoded as JPEG until they are
 *   under IMAGE_TARGET_BYTES (about 900 KB).
 * - PDFs cannot be compressed in the browser, so each PDF must be <= PDF_MAX_BYTES.
 * - The combined size of all files must stay <= TOTAL_MAX_BYTES (4 MB).
 */
export const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const IMAGE_TARGET_BYTES = 900 * 1024;
export const PDF_MAX_BYTES = 1.4 * 1024 * 1024;
export const TOTAL_MAX_BYTES = 3.8 * 1024 * 1024;
export const MAX_FILES = 3;

export const formatBytes = (n) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`"${file.name}" could not be read as an image.`));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

export async function compressImage(file, target = IMAGE_TARGET_BYTES) {
  if (file.size <= target && file.type === 'image/jpeg') return file;
  const img = await loadImage(file);
  let scale = Math.min(1, 1800 / Math.max(img.width, img.height));
  let quality = 0.82;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // eslint-disable-next-line no-await-in-loop
    const blob = await canvasToBlob(canvas, quality);
    if (blob && blob.size <= target) {
      const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
      return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
    }
    quality = Math.max(0.5, quality - 0.1);
    scale *= 0.85;
  }
  throw new Error(`"${file.name}" is too large even after compression. Please use a smaller photo.`);
}

export async function prepareUploads(picked, existing = []) {
  const out = [];
  try {
    for (const f of picked) {
      if (!ALLOWED_TYPES.includes(f.type)) {
        return { files: existing, error: `"${f.name}" is not allowed. Use PDF, JPG, PNG or WebP.` };
      }
      if (f.type === 'application/pdf') {
        if (f.size > PDF_MAX_BYTES) {
          return { files: existing, error: `"${f.name}" is ${formatBytes(f.size)}. PDFs must be under ${formatBytes(PDF_MAX_BYTES)}; upload a photo of the document instead.` };
        }
        out.push(f);
      } else {
        // eslint-disable-next-line no-await-in-loop
        out.push(await compressImage(f));
      }
    }
  } catch (err) {
    return { files: existing, error: err.message };
  }
  const all = [...existing, ...out].slice(0, MAX_FILES);
  const total = all.reduce((s, f) => s + f.size, 0);
  if (total > TOTAL_MAX_BYTES) {
    return { files: existing, error: `Files add up to ${formatBytes(total)}. The combined limit is ${formatBytes(TOTAL_MAX_BYTES)}; remove a file or pick smaller ones.` };
  }
  return { files: all, error: '' };
}
