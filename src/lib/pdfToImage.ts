import * as pdfjsLib from 'pdfjs-dist';

// Serve worker directly from /public so Vite dev & prod always serve it with proper JS MIME type
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

export interface ParsedDesignFile {
  dataUrl: string;
  width: number;
  height: number;
  fileName: string;
  isPdf: boolean;
  pageCount: number;
  currentPage: number;
  isPanoramic: boolean;
}

function measureImageDataUrl(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1200, height: img.naturalHeight || 400 });
    img.onerror = () => resolve({ width: 1200, height: 400 });
    img.src = dataUrl;
  });
}

async function renderPdfViaServerFallback(file: File): Promise<ParsedDesignFile> {
  const buf = await file.arrayBuffer();
  const res = await fetch('/api/render-pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/pdf' },
    body: buf,
  });
  if (!res.ok) {
    throw new Error('Server PDF fallback failed');
  }
  const json = (await res.json()) as { dataUrl: string };
  const { width, height } = await measureImageDataUrl(json.dataUrl);
  const ratio = width / Math.max(1, height);
  return {
    dataUrl: json.dataUrl,
    width,
    height,
    fileName: file.name,
    isPdf: true,
    pageCount: 1,
    currentPage: 1,
    isPanoramic: ratio >= 2.1 || ratio <= 0.48,
  };
}

/**
 * Renders a specific page of a PDF file into a crisp high-resolution PNG Data URL.
 * Uses PDF.js in-browser first, with automatic local server fallback for maximum reliability.
 */
export async function renderPdfFilePage(
  file: File,
  pageNumber = 1
): Promise<ParsedDesignFile> {
  try {
    const arrayBuffer = await file.arrayBuffer();
    const data = new Uint8Array(arrayBuffer);
    const loadingTask = pdfjsLib.getDocument({
      data,
      useSystemFonts: true,
    });
    const pdf = await loadingTask.promise;
    const pageCount = pdf.numPages;
    const clampedPage = Math.max(1, Math.min(pageNumber, pageCount));
    const page = await pdf.getPage(clampedPage);

    const baseViewport = page.getViewport({ scale: 1 });
    const maxDim = Math.max(baseViewport.width, baseViewport.height);
    // Keep canvas crisp without exceeding browser max canvas dimension (4096px)
    const targetScale = maxDim > 0 ? Math.min(3.5, Math.max(1.5, 2400 / maxDim)) : 2;
    const viewport = page.getViewport({ scale: targetScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo para leer el PDF.');
    }

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/png');
    const ratio = canvas.width / Math.max(1, canvas.height);

    return {
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      fileName: file.name,
      isPdf: true,
      pageCount,
      currentPage: clampedPage,
      isPanoramic: ratio >= 2.1 || ratio <= 0.48,
    };
  } catch (clientErr) {
    console.warn('PDF.js client render failed, trying server fallback:', clientErr);
    return renderPdfViaServerFallback(file);
  }
}

/**
 * Reads any uploaded design file (PDF, PNG, JPG, SVG, WebP) and detects if it is a panoramic strip/wrap.
 */
export async function readUploadedDesignFile(
  file: File,
  pageNumber = 1
): Promise<ParsedDesignFile> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    return renderPdfFilePage(file, pageNumber);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Archivo vacío'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 800;
        const h = img.naturalHeight || 800;
        const ratio = w / Math.max(1, h);
        resolve({
          dataUrl,
          width: w,
          height: h,
          fileName: file.name,
          isPdf: false,
          pageCount: 1,
          currentPage: 1,
          isPanoramic: ratio >= 2.1 || ratio <= 0.48,
        });
      };
      img.onerror = () =>
        resolve({
          dataUrl,
          width: 800,
          height: 800,
          fileName: file.name,
          isPdf: false,
          pageCount: 1,
          currentPage: 1,
          isPanoramic: false,
        });
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}
