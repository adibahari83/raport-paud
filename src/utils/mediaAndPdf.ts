import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { PAPER_DIMENSIONS_MM, type PaperSize } from '../types/raport';

/**
 * Resizes and fits any uploaded image (whether very small or very large)
 * to the exact target slot dimensions using high-quality canvas resampling.
 */
export function resizeImageToSlot(
  file: File,
  targetWidth: number,
  targetHeight: number,
  fitMode: 'cover' | 'contain' = 'cover',
  quality = 0.88,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (JPG, PNG, atau WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser.'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const srcRatio = img.width / img.height;
        const dstRatio = targetWidth / targetHeight;
        let drawW = targetWidth;
        let drawH = targetHeight;
        let drawX = 0;
        let drawY = 0;

        if (fitMode === 'contain') {
          if (srcRatio > dstRatio) {
            drawH = targetWidth / srcRatio;
            drawY = (targetHeight - drawH) / 2;
          } else {
            drawW = targetHeight * srcRatio;
            drawX = (targetWidth - drawW) / 2;
          }
        } else {
          // Cover crop centered so small or huge images fill the slot cleanly without distortion
          if (srcRatio > dstRatio) {
            drawW = targetHeight * srcRatio;
            drawX = (targetWidth - drawW) / 2;
          } else {
            drawH = targetWidth / srcRatio;
            drawY = (targetHeight - drawH) / 2;
          }
        }

        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function resizeImagePreserveAspect(
  file: File,
  maxDim = 960,
  quality = 0.88,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File harus berupa gambar (JPG, PNG, atau WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
      img.onload = () => {
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const outW = Math.max(1, Math.round(srcW * scale));
        const outH = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser.'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, outW, outH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function compressImageFile(file: File, maxDim = 1024, quality = 0.84): Promise<string> {
  return resizeImageToSlot(file, maxDim, Math.round(maxDim * 0.75), 'contain', quality);
}

export function dataUrlToInlinePart(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    data: match[2],
  };
}

/**
 * Ensures any photo sent to the AI backend stays lightweight (< ~200KB)
 * so reverse proxies and mobile connections never fail with payload limits.
 */
export function prepareDataUrlForAi(dataUrl: string): Promise<{ mimeType: string; data: string } | null> {
  const inline = dataUrlToInlinePart(dataUrl);
  if (!inline) return Promise.resolve(null);
  if (inline.data.length <= 280_000) {
    return Promise.resolve(inline);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(inline);
    img.onload = () => {
      const targetW = 720;
      const targetH = Math.max(240, Math.round((img.height / Math.max(1, img.width)) * targetW));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(inline);
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const compact = canvas.toDataURL('image/jpeg', 0.78);
      resolve(dataUrlToInlinePart(compact) ?? inline);
    };
    img.src = dataUrl;
  });
}

/**
 * Compacts any data:image/* URL so it stays below maxChars (e.g. for Firestore doc limits)
 * without slicing or corrupting the base64 payload.
 */
export function compactDataUrlIfNeeded(
  dataUrl: string,
  maxChars = 360_000,
  maxDim = 960,
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return Promise.resolve(dataUrl);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
    img.onload = () => {
      const srcW = Math.max(1, img.naturalWidth || img.width);
      const srcH = Math.max(1, img.naturalHeight || img.height);

      const dimCandidates = [maxDim, 800, 640, 480];
      const qualities = [0.84, 0.76, 0.68, 0.58];

      let best = dataUrl;
      for (const dim of dimCandidates) {
        const scale = Math.min(1, dim / Math.max(srcW, srcH));
        const outW = Math.max(1, Math.round(srcW * scale));
        const outH = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(best);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, outW, outH);

        for (const q of qualities) {
          const candidate = canvas.toDataURL('image/jpeg', q);
          best = candidate;
          if (candidate.length <= maxChars) {
            resolve(candidate);
            return;
          }
        }
      }

      resolve(best);
    };
    img.src = dataUrl;
  });
}

/**
 * Automatically exports all Raport page DOM nodes into a crisp multi-page PDF
 * with exact F4 (215x330mm) or A4 (210x297mm) dimensions.
 */
export async function exportRaportToPdf(
  pageElements: HTMLElement[],
  paperSize: PaperSize,
  fileName: string,
  onProgress?: (current: number, total: number) => void,
): Promise<void> {
  if (pageElements.length === 0) {
    throw new Error('Tidak ada halaman raport yang siap diekspor.');
  }

  const dims = PAPER_DIMENSIONS_MM[paperSize];
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [dims.width, dims.height],
    compress: true,
  });

  // Ensure web fonts are fully loaded before rasterizing
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  // Exact CSS px dimensions for 96dpi mm
  const MM_TO_PX = 96 / 25.4;
  const targetWidthPx = Math.round(dims.width * MM_TO_PX);
  const targetHeightPx = Math.round(dims.height * MM_TO_PX);

  for (let i = 0; i < pageElements.length; i++) {
    onProgress?.(i + 1, pageElements.length);
    const el = pageElements[i];

    const dataUrl = await toJpeg(el, {
      quality: 0.95,
      pixelRatio: 2.2,
      backgroundColor: '#FFFFFF',
      width: targetWidthPx,
      height: targetHeightPx,
      style: {
        transform: 'none',
        transformOrigin: 'top left',
        margin: '0',
        boxShadow: 'none',
      },
      cacheBust: true,
    });

    if (i > 0) {
      pdf.addPage([dims.width, dims.height], 'portrait');
    }

    pdf.addImage(dataUrl, 'JPEG', 0, 0, dims.width, dims.height, undefined, 'FAST');
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'RAPORT_SISWA';
  pdf.save(`${safeName}.pdf`);
}
