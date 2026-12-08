import { jsPDF } from 'jspdf';
import { toJpeg } from 'html-to-image';
import { PAPER_DIMENSIONS_MM, type PaperSize } from '../types/raport';

/**
 * Compresses an uploaded image File into a crisp JPEG Data URL (max dimension 1024px)
 * so student photos stay fast in state, localStorage, and Gemini API payloads.
 */
export function compressImageFile(file: File, maxDim = 1024, quality = 0.84): Promise<string> {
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
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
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
