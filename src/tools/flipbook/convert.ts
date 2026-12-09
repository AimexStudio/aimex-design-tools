import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { LIMITS } from './types';

GlobalWorkerOptions.workerSrc = workerUrl;

export interface ConvertedPage {
  image: Blob;
  thumb: Blob;
  text: string;
}

export interface ConvertResult {
  pages: ConvertedPage[];
  pageWidth: number;
  pageHeight: number;
  ext: 'webp' | 'jpg';
}

import { ConvertError } from './errors';

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new ConvertError('The browser could not encode a page image.'))),
      type,
      quality,
    );
  });
}

/** WebP where the browser can encode it; JPEG otherwise (older Safari). */
async function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webp = await encode(canvas, 'image/webp', quality);
  return webp.type === 'image/webp' ? webp : encode(canvas, 'image/jpeg', quality + 0.05);
}

/**
 * Renders every PDF page to an image in the browser (PDF.js), plus a thumbnail and the page text.
 * Runs on the team member's machine, so no server or Cloud Function is needed.
 */
export async function convertPdf(
  file: File,
  onProgress: (done: number, total: number) => void,
): Promise<ConvertResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  const task = getDocument({ data });
  let pdf;
  try {
    pdf = await task.promise;
  } catch (e) {
    const msg =
      e instanceof Error && /password/i.test(e.message)
        ? 'This PDF is password-protected. Export an unprotected copy and try again.'
        : 'This file could not be read as a PDF. Re-export it and try again.';
    throw new ConvertError(msg);
  }
  if (pdf.numPages > LIMITS.maxPages) {
    throw new ConvertError(
      `This PDF has ${pdf.numPages} pages. The limit is ${LIMITS.maxPages}: split it into smaller documents.`,
    );
  }

  const first = await pdf.getPage(1);
  const base = first.getViewport({ scale: 1 });
  const pageWidth = Math.round(base.width);
  const pageHeight = Math.round(base.height);

  const canvas = document.createElement('canvas');
  const thumbCanvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const tctx = thumbCanvas.getContext('2d', { alpha: false });
  if (!ctx || !tctx) throw new ConvertError('Your browser blocked canvas rendering.');

  const pages: ConvertedPage[] = [];
  let ext: 'webp' | 'jpg' = 'webp';
  onProgress(0, pdf.numPages);

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = n === 1 ? first : await pdf.getPage(n);
    const vp1 = page.getViewport({ scale: 1 });
    // Every page is rendered at the first page's width so the book stays even.
    const scale = LIMITS.pageWidthPx / vp1.width;
    const vp = page.getViewport({ scale });
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round((LIMITS.pageWidthPx * pageHeight) / pageWidth);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport: vp }).promise;

    thumbCanvas.width = LIMITS.thumbWidthPx;
    thumbCanvas.height = Math.round((LIMITS.thumbWidthPx * canvas.height) / canvas.width);
    tctx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);

    const image = await toBlob(canvas, 0.82);
    const thumb = await toBlob(thumbCanvas, 0.7);
    if (image.type !== 'image/webp') ext = 'jpg';

    const content = await page.getTextContent();
    const text = content.items
      .map((it) => ('str' in it ? it.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, LIMITS.maxTextPerPage);

    pages.push({ image, thumb, text });
    page.cleanup();
    onProgress(n, pdf.numPages);
  }
  await task.destroy();
  return { pages, pageWidth, pageHeight, ext };
}
