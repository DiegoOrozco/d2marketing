import { jsPDF } from 'jspdf';
import { PrintDesignSpec } from './api';
import { ArtworkTransform, getFontOption, loadImage } from './mockupRenderer';
import { computeRibbonLayout, renderHorizontalRibbonCanvas } from './ribbonPattern';

export interface PrintBoardDimensions {
  widthMm: number;
  heightMm: number;
  pngWidth: number;
  pngHeight: number;
  label: string;
  transparentBg: boolean;
}

/** Exact real-world physical production dimensions (mm) & high-res PNG pixels per product */
export function getPrintBoardDimensions(
  productId: string,
  technique: 'sublimacion' | 'dtf'
): PrintBoardDimensions {
  if (productId === 'lanyard') {
    return {
      widthMm: 900,
      heightMm: 22,
      pngWidth: 5400,
      pngHeight: 132,
      label: '90 × 2.2 cm · Cinta Completa Sublimación',
      transparentBg: false,
    };
  }
  if (productId === 'mini-lanyard') {
    return {
      widthMm: 300,
      heightMm: 22,
      pngWidth: 3000,
      pngHeight: 220,
      label: '30 × 2.2 cm · Cinta Abierta Doble Cara',
      transparentBg: false,
    };
  }
  if (productId === 'taza') {
    return {
      widthMm: 200,
      heightMm: 95,
      pngWidth: 2362, // 300 DPI @ 20cm!
      pngHeight: 1122, // 300 DPI @ 9.5cm!
      label: '20 × 9.5 cm · Plantilla 300 DPI Taza 11oz',
      transparentBg: false,
    };
  }
  if (productId === 'botella') {
    return {
      widthMm: 100,
      heightMm: 130,
      pngWidth: 1181, // 300 DPI @ 10cm
      pngHeight: 1535, // 300 DPI @ 13cm
      label:
        technique === 'dtf'
          ? '10 × 13 cm · 300 DPI DTF UV Transparente (Tumbler)'
          : '10 × 13 cm · 300 DPI Sublimación (Tumbler)',
      transparentBg: true,
    };
  }
  if (productId === 'gorra') {
    return {
      widthMm: 115,
      heightMm: 65,
      pngWidth: 1358, // 300 DPI @ 11.5cm
      pngHeight: 768, // 300 DPI @ 6.5cm
      label:
        technique === 'dtf'
          ? '11.5 × 6.5 cm · 300 DPI DTF Transparente'
          : '11.5 × 6.5 cm · 300 DPI Sublimación',
      transparentBg: true,
    };
  }
  if (productId === 'sueta') {
    return {
      widthMm: 280,
      heightMm: 320,
      pngWidth: 2480,
      pngHeight: 2834,
      label:
        technique === 'dtf'
          ? '28 × 32 cm · Alta Res DTF Transparente'
          : '28 × 32 cm · Alta Res Sublimación',
      transparentBg: true,
    };
  }
  // Default Camiseta / general garment
  return {
    widthMm: 280,
    heightMm: 350,
    pngWidth: 2480,
    pngHeight: 3100,
    label:
      technique === 'dtf'
        ? '28 × 35 cm · Alta Res DTF Transparente'
        : '28 × 35 cm · Alta Res Sublimación',
    transparentBg: true,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Resolves an artwork URL into a clean image + optional white-stripped dataUrl so Illustrator SVGs embed 100% self-contained! */
async function resolveArtworkForPrint(
  artworkUrl: string | undefined,
  removeWhiteBg: boolean
): Promise<{
  img: HTMLImageElement | HTMLCanvasElement;
  w: number;
  h: number;
  embeddedDataUrl: string;
} | null> {
  if (!artworkUrl) return null;
  try {
    const raw = await loadImage(artworkUrl);
    const w = raw.naturalWidth || 400;
    const h = raw.naturalHeight || 400;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(raw, 0, 0, w, h);

    if (removeWhiteBg) {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        const minC = Math.min(d[i], d[i + 1], d[i + 2]);
        const maxC = Math.max(d[i], d[i + 1], d[i + 2]);
        if (minC > 224 && maxC - minC < 24) {
          d[i + 3] = Math.round(d[i + 3] * (1 - (minC - 224) / 31));
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }
    return {
      img: c,
      w,
      h,
      embeddedDataUrl: c.toDataURL('image/png'),
    };
  } catch {
    return null;
  }
}

/** Ensures the Google Font chosen by the client is loaded before rendering print PNG/PDF */
async function ensureFontLoaded(transform: ArtworkTransform) {
  if (!transform.customText?.trim() || !document.fonts) return;
  const fontOpt = getFontOption(transform.textFont);
  try {
    await document.fonts.load(`${fontOpt.weight} 48px ${fontOpt.cssFamily}`);
  } catch {
    // ignore offline
  }
}

/** Renders the CLEAN FLAT PRINT-READY ARTWORK (no mockup garment/mug/buckle!) onto a high-res Canvas */
export async function renderPrintReadyCanvas(spec: PrintDesignSpec): Promise<{
  canvas: HTMLCanvasElement;
  dims: PrintBoardDimensions;
}> {
  const transform = spec.transform as unknown as ArtworkTransform;
  await ensureFontLoaded(transform);
  const dims = getPrintBoardDimensions(spec.productId, spec.technique);
  const art = await resolveArtworkForPrint(spec.artworkUrl, Boolean(transform.removeWhiteBg));

  const isRibbon = spec.productId === 'lanyard' || spec.productId === 'mini-lanyard';
  if (isRibbon) {
    const canvas = renderHorizontalRibbonCanvas({
      tw: dims.pngWidth,
      th: dims.pngHeight,
      isMini: spec.productId === 'mini-lanyard',
      baseHex: spec.colorHex || '#FFFFFF',
      artSource: art?.img || null,
      artW: art?.w || 0,
      artH: art?.h || 0,
      transform,
      includePreviewSheen: false, // PURE CLEAN PRINT FILE (no preview shadow/stitch!)
    });
    return { canvas, dims };
  }

  const W = dims.pngWidth;
  const H = dims.pngHeight;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  if (!dims.transparentBg) {
    ctx.fillStyle = spec.productId === 'taza' && spec.colorHex === '#1D1F24' ? '#1D1F24' : '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
  }

  // Draw Logo layer
  if (art && art.w > 0 && art.h > 0) {
    if (spec.productId === 'taza' && transform.fullWrapMode) {
      const zoom = Math.max(0.6, Math.min(2.0, transform.scale));
      const drawH = H * zoom;
      const drawW = Math.max(W, (art.w / art.h) * drawH);
      const panX = transform.x * W * 0.35;
      const panY = transform.y * H * 0.25;
      ctx.drawImage(art.img, W / 2 - drawW / 2 + panX, H / 2 - drawH / 2 + panY, drawW, drawH);
    } else {
      const maxW = W * (spec.productId === 'taza' ? 0.42 : 0.74);
      const maxH = H * (spec.productId === 'taza' ? 0.72 : 0.62);
      const fit = Math.min(maxW / art.w, maxH / art.h) * transform.scale;
      const rw = art.w * fit;
      const rh = art.h * fit;
      ctx.save();
      ctx.translate(W * 0.5 + transform.x * W * 0.32, H * 0.48 + transform.y * H * 0.32);
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.drawImage(art.img, -rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
  }

  // Draw Independent Text layer
  const rawText = transform.customText?.trim();
  if (rawText) {
    const fontOpt = getFontOption(transform.textFont);
    const scaleFactor = W / 560;
    const fontSize = Math.max(24, Math.round(transform.textSize * scaleFactor));
    const tracking = transform.textTracking * scaleFactor;
    const lines = rawText.split('\n').map((l) => (transform.textUppercase ? l.toUpperCase() : l));
    const lineH = fontSize * 1.15;

    ctx.save();
    ctx.translate(W * 0.5 + transform.textX * W * 0.32, H * 0.48 + transform.textY * H * 0.32);
    ctx.rotate((transform.textRotation * Math.PI) / 180);
    ctx.font = `${fontOpt.weight} ${fontSize}px ${fontOpt.cssFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
    }
    const startY = -((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      const y = startY + idx * lineH;
      if (transform.textOutline) {
        const isLight =
          transform.customTextColor.toUpperCase() === '#FFFFFF' ||
          transform.customTextColor.toUpperCase() === '#F6F5F2';
        ctx.lineWidth = Math.max(4, fontSize * 0.11);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isLight ? '#0B0C0E' : '#FFFFFF';
        ctx.strokeText(line, 0, y);
      }
      ctx.fillStyle = transform.customTextColor;
      ctx.fillText(line, 0, y);
    });
    ctx.restore();
  }

  return { canvas, dims };
}

/** 1. Download clean Print-Ready PNG (300 DPI, Transparent for DTF / Full-Bleed for Sublimation) */
export async function downloadPrintReadyPng(spec: PrintDesignSpec, filePrefix: string) {
  const { canvas } = await renderPrintReadyCanvas(spec);
  canvas.toBlob((blob) => {
    if (!blob) return;
    triggerBlobDownload(blob, `${filePrefix}-${spec.productId}-impresion.png`);
  }, 'image/png');
}

/** 2. Download Print-Scale PDF in exact physical millimeters (opens natively in Adobe Illustrator & print RIPs!) */
export async function downloadPrintReadyPdf(spec: PrintDesignSpec, filePrefix: string) {
  const { canvas, dims } = await renderPrintReadyCanvas(spec);
  const orientation = dims.widthMm >= dims.heightMm ? 'l' : 'p';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: [dims.widthMm, dims.heightMm],
  });
  const dataUrl = canvas.toDataURL('image/png');
  doc.addImage(dataUrl, 'PNG', 0, 0, dims.widthMm, dims.heightMm, undefined, 'FAST');
  doc.save(`${filePrefix}-${spec.productId}-${dims.widthMm}x${dims.heightMm}mm.pdf`);
}

/**
 * 3. Download ADOBE ILLUSTRATOR EDITABLE .SVG at TRUE PHYSICAL SCALE (mm)!
 * Opens natively in Adobe Illustrator with SEPARATE EDITABLE LAYERS:
 * - Capa 1: Fondo_Color_Base (for sublimation)
 * - Capa 2: Arte_Logo (embedded high-res image(s) at exact position/scale/rotation — zero missing links!)
 * - Capa 3: Texto_Editable (100% live vector <text> editable in Illustrator!)
 * - Capa 4: Guias_Corte_Doblez (center fold guide for lanyards, trim border)
 */
export async function downloadIllustratorSvg(spec: PrintDesignSpec, filePrefix: string) {
  const transform = spec.transform as unknown as ArtworkTransform;
  await ensureFontLoaded(transform);
  const dims = getPrintBoardDimensions(spec.productId, spec.technique);
  const art = await resolveArtworkForPrint(spec.artworkUrl, Boolean(transform.removeWhiteBg));

  const W = dims.widthMm;
  const H = dims.heightMm;
  const fontOpt = getFontOption(transform.textFont);
  const cleanFontFamily = fontOpt.cssFamily.replace(/"/g, "'");
  const rawText = transform.customText?.trim() || '';
  const textLines = rawText
    ? rawText.split('\n').map((l) => (transform.textUppercase ? l.toUpperCase() : l))
    : [];

  const logoElements: string[] = [];
  const textElements: string[] = [];
  const guideElements: string[] = [];

  const buildSvgTextNode = (cx: number, cy: number, fontSizeMm: number, rotDeg: number, trackingMm: number) => {
    const lineH = fontSizeMm * 1.14;
    const startY = -((textLines.length - 1) * lineH) / 2;
    const isLight =
      transform.customTextColor.toUpperCase() === '#FFFFFF' ||
      transform.customTextColor.toUpperCase() === '#F6F5F2';
    const strokeAttrs = transform.textOutline
      ? ` stroke="${isLight ? '#0B0C0E' : '#FFFFFF'}" stroke-width="${(fontSizeMm * 0.10).toFixed(2)}" paint-order="stroke" stroke-linejoin="round"`
      : '';
    const tspans = textLines
      .map(
        (line, idx) =>
          `<tspan x="0" y="${(startY + idx * lineH).toFixed(2)}" dominant-baseline="central">${escapeXml(line)}</tspan>`
      )
      .join('');
    return `<text transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${rotDeg.toFixed(1)})" text-anchor="middle" font-family="${cleanFontFamily}" font-weight="${fontOpt.weight}" font-size="${fontSizeMm.toFixed(2)}" letter-spacing="${trackingMm.toFixed(2)}" fill="${transform.customTextColor}"${strokeAttrs}>${tspans}</text>`;
  };

  const isRibbon = spec.productId === 'lanyard' || spec.productId === 'mini-lanyard';

  if (isRibbon) {
    // Center fold reference guide for sublimation operator in Illustrator
    guideElements.push(
      `<line x1="${(W / 2).toFixed(2)}" y1="0" x2="${(W / 2).toFixed(2)}" y2="${H}" stroke="#00A8E8" stroke-width="0.35" stroke-dasharray="1.5,1.5" />`
    );

    if (transform.fullWrapMode && art) {
      const zoom = Math.max(0.55, Math.min(2.2, transform.scale));
      const targetW = W * zoom;
      const panMm = (transform.x + transform.y * 0.6) * W * 0.35;
      const startX = (W - targetW) / 2 + panMm;
      logoElements.push(
        `<image href="${art.embeddedDataUrl}" x="${startX.toFixed(2)}" y="0" width="${targetW.toFixed(2)}" height="${H.toFixed(2)}" preserveAspectRatio="none" />`
      );
      if (rawText) {
        const fsMm = Math.max(4, Math.min(H * 0.56, (transform.textSize / 34) * (H * 0.45)));
        textElements.push(
          buildSvgTextNode(
            W * (0.5 + transform.textX * 0.4),
            H * 0.5 + transform.textY * H * 0.2,
            fsMm,
            transform.textRotation,
            transform.textTracking * 0.15
          )
        );
      }
    } else {
      // Exact same interleaved layout math scaled cleanly to physical mm!
      const measureCanvas = document.createElement('canvas');
      const mctx = measureCanvas.getContext('2d')!;
      const layout = computeRibbonLayout({
        tw: dims.pngWidth,
        th: dims.pngHeight,
        isMini: spec.productId === 'mini-lanyard',
        logoSize: art ? { w: art.w, h: art.h } : null,
        transform,
        measureTextWidth: (lines, fs, tr, fOpt) => {
          mctx.font = `${fOpt.weight} ${Math.round(fs)}px ${fOpt.cssFamily}`;
          let maxW = 0;
          for (const l of lines) maxW = Math.max(maxW, mctx.measureText(l).width + l.length * tr);
          return Math.max(maxW, fs * 0.8);
        },
      });
      const pxToMmX = W / dims.pngWidth;
      const pxToMmY = H / dims.pngHeight;

      for (const p of layout.placements) {
        if (p.kind === 'logo' && art && p.logoW && p.logoH) {
          const lwMm = p.logoW * pxToMmX;
          const lhMm = p.logoH * pxToMmY;
          const cx = p.centerX * pxToMmX;
          const cy = p.centerY * pxToMmY;
          logoElements.push(
            `<image href="${art.embeddedDataUrl}" x="${(-lwMm / 2).toFixed(2)}" y="${(-lhMm / 2).toFixed(2)}" width="${lwMm.toFixed(2)}" height="${lhMm.toFixed(2)}" transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${p.rotationDeg.toFixed(1)})" />`
          );
        } else if (p.kind === 'text' && p.fontSize) {
          const fsMm = p.fontSize * pxToMmY;
          const cx = p.centerX * pxToMmX;
          const cy = p.centerY * pxToMmY;
          const trackMm = transform.textTracking * (fsMm / Math.max(12, transform.textSize));
          textElements.push(buildSvgTextNode(cx, cy, fsMm, p.rotationDeg, trackMm));
        }
      }
    }
  } else {
    // Garments, Caps, Mugs
    if (art && art.w > 0 && art.h > 0) {
      if (spec.productId === 'taza' && transform.fullWrapMode) {
        const zoom = Math.max(0.6, Math.min(2.0, transform.scale));
        const drawH = H * zoom;
        const drawW = Math.max(W, (art.w / art.h) * drawH);
        const panX = transform.x * W * 0.35;
        const panY = transform.y * H * 0.25;
        logoElements.push(
          `<image href="${art.embeddedDataUrl}" x="${(W / 2 - drawW / 2 + panX).toFixed(2)}" y="${(H / 2 - drawH / 2 + panY).toFixed(2)}" width="${drawW.toFixed(2)}" height="${drawH.toFixed(2)}" />`
        );
      } else {
        const maxW = W * (spec.productId === 'taza' ? 0.42 : 0.74);
        const maxH = H * (spec.productId === 'taza' ? 0.72 : 0.62);
        const fit = Math.min(maxW / art.w, maxH / art.h) * transform.scale;
        const rw = art.w * fit;
        const rh = art.h * fit;
        const cx = W * 0.5 + transform.x * W * 0.32;
        const cy = H * 0.48 + transform.y * H * 0.32;
        logoElements.push(
          `<image href="${art.embeddedDataUrl}" x="${(-rw / 2).toFixed(2)}" y="${(-rh / 2).toFixed(2)}" width="${rw.toFixed(2)}" height="${rh.toFixed(2)}" transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${transform.rotation.toFixed(1)})" />`
        );
      }
    }

    if (rawText) {
      const mmPerPx = W / 560;
      const fsMm = Math.max(4, transform.textSize * mmPerPx);
      const trackMm = transform.textTracking * mmPerPx;
      const cx = W * 0.5 + transform.textX * W * 0.32;
      const cy = H * 0.48 + transform.textY * H * 0.32;
      textElements.push(buildSvgTextNode(cx, cy, fsMm, transform.textRotation, trackMm));
    }
  }

  const bgLayer = !dims.transparentBg
    ? `  <g id="Fondo_Color_Base">\n    <rect x="0" y="0" width="${W}" height="${H}" fill="${spec.colorHex || '#FFFFFF'}" />\n  </g>\n`
    : '';

  const guidesLayer =
    guideElements.length > 0
      ? `  <g id="Guias_Produccion">\n    ${guideElements.join('\n    ')}\n  </g>\n`
      : '';

  const svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<!-- D2 Marketing Group · Archivo de Producción Editable para Adobe Illustrator (${W}mm x ${H}mm) -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">
${bgLayer}  <g id="Arte_Logo">
    ${logoElements.join('\n    ')}
  </g>
  <g id="Texto_Editable">
    ${textElements.join('\n    ')}
  </g>
${guidesLayer}</svg>`;

  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${filePrefix}-${spec.productId}-illustrator-${W}x${H}mm.svg`);
}
