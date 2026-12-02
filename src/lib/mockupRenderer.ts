import {
  BOTTLE_MODELS,
  BottleModelId,
  ProductSpec,
  ProductColorOption,
  TechniqueId,
} from '../data/products';
import { render3DFoldCloseUp, render3DHangingLanyard } from './lanyard3d';
import { renderHorizontalRibbonCanvas } from './ribbonPattern';

export type FontGroup = 'impacto' | 'moderna' | 'elegante' | 'script';

export interface FontOption {
  id: string;
  label: string;
  group: FontGroup;
  cssFamily: string;
  weight: string;
}

export const TEXT_FONTS: FontOption[] = [
  // Impacto / Streetwear / Lanyards
  { id: 'bebas', label: 'Bebas Neue', group: 'impacto', cssFamily: '"Bebas Neue", sans-serif', weight: '400' },
  { id: 'anton', label: 'Anton', group: 'impacto', cssFamily: '"Anton", sans-serif', weight: '400' },
  { id: 'archivo', label: 'Archivo Black', group: 'impacto', cssFamily: '"Archivo Black", sans-serif', weight: '400' },
  { id: 'oswald', label: 'Oswald', group: 'impacto', cssFamily: '"Oswald", sans-serif', weight: '700' },
  { id: 'righteous', label: 'Righteous', group: 'impacto', cssFamily: '"Righteous", sans-serif', weight: '400' },
  { id: 'marker', label: 'Marker', group: 'impacto', cssFamily: '"Permanent Marker", cursive', weight: '400' },

  // Modernas / Corporativas / Tech
  { id: 'montserrat', label: 'Montserrat', group: 'moderna', cssFamily: '"Montserrat", sans-serif', weight: '800' },
  { id: 'space', label: 'Space Grotesk', group: 'moderna', cssFamily: '"Space Grotesk", sans-serif', weight: '700' },
  { id: 'poppins', label: 'Poppins', group: 'moderna', cssFamily: '"Poppins", sans-serif', weight: '800' },
  { id: 'syne', label: 'Syne', group: 'moderna', cssFamily: '"Syne", sans-serif', weight: '800' },
  { id: 'mono', label: 'JetBrains', group: 'moderna', cssFamily: '"JetBrains Mono", monospace', weight: '700' },

  // Elegantes / Escudos / Eventos
  { id: 'cinzel', label: 'Cinzel', group: 'elegante', cssFamily: '"Cinzel", serif', weight: '700' },
  { id: 'playfair', label: 'Playfair', group: 'elegante', cssFamily: '"Playfair Display", serif', weight: '700' },
  { id: 'abril', label: 'Abril Fatface', group: 'elegante', cssFamily: '"Abril Fatface", serif', weight: '400' },

  // Script / Regalos / Tazas / Manuscritas
  { id: 'pacifico', label: 'Pacifico', group: 'script', cssFamily: '"Pacifico", cursive', weight: '400' },
  { id: 'dancing', label: 'Dancing Script', group: 'script', cssFamily: '"Dancing Script", cursive', weight: '700' },
  { id: 'lobster', label: 'Lobster', group: 'script', cssFamily: '"Lobster", cursive', weight: '400' },
  { id: 'satisfy', label: 'Satisfy', group: 'script', cssFamily: '"Satisfy", cursive', weight: '400' },
];

export function getFontOption(fontId: string): FontOption {
  return TEXT_FONTS.find((f) => f.id === fontId) || TEXT_FONTS[0];
}

export interface ArtworkTransform {
  // Logo / Artwork layer
  x: number; // -1.2 to 1.2 normalized offset (covers sleeves, pocket, lower hem!)
  y: number; // -1.2 to 1.2 normalized offset
  scale: number; // 0.2 to 1.8 (0.2 allows crisp small chest-pocket / sleeve crests!)
  rotation: number; // -180 to 180 degrees
  removeWhiteBg: boolean;
  repeatPattern: boolean; // For lanyards & mini lanyards
  fullWrapMode: boolean; // Finished full-bleed PDF/PNG strip or wrap (cinta completa / taza 360)
  lanyardView: 'full' | 'fold'; // Full hanging lanyard OR close-up of the center fold ("el doblez")
  capStyle?: 'malla' | 'army'; // For caps: Trucker Mesh ('malla') vs Full Cotton Twill ('army')
  tumblerStyle?: BottleModelId; // Thermal drinkware: 30oz, 20oz, agarradera 800ml, deportiva, copa

  // Independent Text layer
  customText: string;
  customTextColor: string;
  textX: number; // -1.2 to 1.2 normalized offset
  textY: number; // -1.2 to 1.2 normalized offset
  textSize: number; // 12 to 96 px base scale
  textRotation: number; // -180 to 180 degrees
  textFont: string; // FontOption['id']
  textTracking: number; // 0 to 18 px extra letter spacing
  textUppercase: boolean;
  textOutline: boolean;
}

const imageCache = new Map<string, HTMLImageElement>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  if (imageCache.has(src)) {
    const cached = imageCache.get(src)!;
    if (cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/** Strips near-white background pixels cleanly from uploaded JPG logos */
function createWhiteStrippedCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const maxDim = 640;
  const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 400) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || 400) * ratio));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    if (minC > 224 && maxC - minC < 24) {
      const whiteness = (minC - 224) / 31;
      d[i + 3] = Math.round(d[i + 3] * (1 - whiteness));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

/** Helper to draw crisp styled text with custom font, letter spacing, multiline & optional outline */
function drawStyledText(
  ctx: CanvasRenderingContext2D,
  transform: ArtworkTransform,
  sizeFactor = 1
) {
  const raw = transform.customText.trim();
  if (!raw) return;

  const fontOpt = getFontOption(transform.textFont);
  const fontSize = Math.max(10, Math.round(transform.textSize * sizeFactor));
  const tracking = transform.textTracking * sizeFactor;
  const lines = raw.split('\n').map((line) => (transform.textUppercase ? line.toUpperCase() : line));
  const lineHeight = fontSize * 1.15;

  ctx.font = `${fontOpt.weight} ${fontSize}px ${fontOpt.cssFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`;
  }

  const startY = -((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    if (transform.textOutline) {
      const isLightText =
        transform.customTextColor.toUpperCase() === '#FFFFFF' ||
        transform.customTextColor.toUpperCase() === '#F6F5F2';
      ctx.lineWidth = Math.max(2, fontSize * 0.11);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = isLightText ? 'rgba(11, 12, 14, 0.92)' : 'rgba(255, 255, 255, 0.95)';
      ctx.strokeText(line, 0, y);
    }
    ctx.fillStyle = transform.customTextColor;
    ctx.fillText(line, 0, y);
  });

  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
  }
}

/**
 * Renders a photorealistic composited product preview onto the provided canvas.
 */
export async function renderProductMockup(params: {
  canvas: HTMLCanvasElement;
  product: ProductSpec;
  color: ProductColorOption;
  technique: TechniqueId;
  artworkUrl: string | null;
  transform: ArtworkTransform;
  showGuides?: boolean;
  activeLayer?: 'art' | 'text';
}) {
  const {
    canvas,
    product,
    color,
    technique,
    artworkUrl,
    transform,
    showGuides = false,
    activeLayer = 'art',
  } = params;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  let baseImg: HTMLImageElement;
  const bottleModel =
    product.id === 'botella'
      ? BOTTLE_MODELS.find((m) => m.id === (transform.tumblerStyle || '30oz'))
      : undefined;
  const resolvedFrontImage =
    product.id === 'gorra' && transform.capStyle === 'army'
      ? '/assets/products/cap-army-blank.png'
      : bottleModel
        ? bottleModel.image
        : product.frontImage;
  try {
    baseImg = await loadImage(resolvedFrontImage);
  } catch {
    try {
      baseImg = await loadImage(product.frontImage);
    } catch {
      return;
    }
  }

  // Fit base product cleanly within canvas with studio padding
  const pad = product.id === 'lanyard' || product.id === 'mini-lanyard' ? 36 : 48;
  const availW = W - pad * 2;
  const availH = H - pad * 2;
  const imgRatio = baseImg.naturalWidth / baseImg.naturalHeight;
  let drawW = availW;
  let drawH = drawW / imgRatio;
  if (drawH > availH) {
    drawH = availH;
    drawW = drawH * imgRatio;
  }
  const drawX = (W - drawW) / 2;
  const drawY = (H - drawH) / 2;

  // Prepare offscreen base layer so color tinting preserves fabric texture & shadows cleanly
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = W;
  baseCanvas.height = H;
  const bctx = baseCanvas.getContext('2d')!;
  bctx.drawImage(baseImg, drawX, drawY, drawW, drawH);

  // Apply realistic color tint per product type
  const isTruckerCap = product.id === 'gorra' && transform.capStyle !== 'army';
  const isCopaBottle = product.id === 'botella' && (transform.tumblerStyle || '30oz') === 'copa';
  const shouldTint =
    color.hex.toUpperCase() !== '#FFFFFF' &&
    !isTruckerCap &&
    !isCopaBottle &&
    !(product.id === 'taza' && color.id.startsWith('rim-'));

  if (shouldTint) {
    const tintLayer = document.createElement('canvas');
    tintLayer.width = W;
    tintLayer.height = H;
    const tctx = tintLayer.getContext('2d')!;
    tctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    tctx.globalCompositeOperation = 'source-atop';

    if (product.id === 'camiseta' || product.id === 'sueta' || product.id === 'polo') {
      const startY =
        drawY +
        drawH * (product.id === 'sueta' ? 0.115 : product.id === 'polo' ? 0.148 : 0.185);
      tctx.fillStyle = color.hex;
      tctx.globalAlpha = color.tintOpacity ?? 0.82;
      tctx.fillRect(drawX, startY, drawW, drawH - (startY - drawY));
    } else if (product.id === 'lanyard') {
      tctx.fillStyle = color.hex;
      tctx.globalAlpha = 0.88;
      // Cover top neck arch + both strands above buckle + short loop below buckle
      tctx.fillRect(drawX, drawY, drawW, drawH * 0.66);
      tctx.fillRect(drawX, drawY + drawH * 0.76, drawW, drawH * 0.095);
    } else if (product.id === 'mini-lanyard') {
      tctx.fillStyle = color.hex;
      tctx.globalAlpha = 0.88;
      tctx.fillRect(drawX, drawY, drawW, drawH * 0.79);
    } else if (product.id === 'gorra') {
      // Army cap is solid structured cotton twill ALL AROUND (crown + sides + visor!)
      tctx.fillStyle = color.hex;
      tctx.globalAlpha =
        color.tintOpacity && color.tintOpacity > 0 ? color.tintOpacity : 0.88;
      tctx.fillRect(drawX, drawY, drawW, drawH);
    } else if (product.id === 'taza' && color.id.startsWith('magic')) {
      tctx.fillStyle = color.hex;
      tctx.globalAlpha = color.tintOpacity ?? 0.76;
      tctx.fillRect(drawX, drawY + drawH * 0.2, drawW, drawH * 0.7);
    } else if (product.id === 'botella') {
      const bStyle = transform.tumblerStyle || '30oz';
      tctx.fillStyle = color.hex;
      tctx.globalAlpha = color.tintOpacity ?? 0.9;
      if (bStyle === 'agarradera') {
        // 800ml handle bottle: keep black handle lid + brushed steel neck (top 29.5%) & steel base (bottom 11.5%) gleaming untouched!
        tctx.fillRect(drawX, drawY + drawH * 0.295, drawW, drawH * 0.59);
      } else if (bStyle === 'deportiva') {
        // Sport steel bottle: keep black chug cap + narrow silver neck ring (top 24.5%) crisp; tint full powder-coated flask!
        tctx.fillRect(drawX, drawY + drawH * 0.245, drawW, drawH * 0.72);
      } else {
        // 30oz & 20oz tumblers: keep top brushed stainless rim, clear lid, and bottom stainless ring 100% gleaming silver!
        tctx.beginPath();
        tctx.moveTo(drawX + drawW * 0.25, drawY + drawH * 0.165);
        tctx.quadraticCurveTo(drawX + drawW * 0.5, drawY + drawH * 0.184, drawX + drawW * 0.75, drawY + drawH * 0.165);
        tctx.lineTo(drawX + drawW * 0.75, drawY + drawH * 0.854);
        tctx.quadraticCurveTo(drawX + drawW * 0.5, drawY + drawH * 0.876, drawX + drawW * 0.25, drawY + drawH * 0.854);
        tctx.closePath();
        tctx.fill();
      }
    }

    bctx.save();
    bctx.globalCompositeOperation = 'multiply';
    bctx.drawImage(tintLayer, 0, 0);
    bctx.restore();
  }

  // Pixel-accurate mesh & visor tinting for Gorra de Malla (keeps white front foam 100% pure white & ZERO background spill!)
  if (isTruckerCap && color.hex.toUpperCase() !== '#18191C') {
    const hexClean = color.hex.replace('#', '');
    const tr = parseInt(hexClean.slice(0, 2), 16) || 24;
    const tg = parseInt(hexClean.slice(2, 4), 16) || 25;
    const tb = parseInt(hexClean.slice(4, 6), 16) || 28;
    const rx = Math.max(0, Math.floor(drawX));
    const ry = Math.max(0, Math.floor(drawY));
    const rw = Math.min(W - rx, Math.ceil(drawW));
    const rh = Math.min(H - ry, Math.ceil(drawH));
    if (rw > 0 && rh > 0) {
      const imgData = bctx.getImageData(rx, ry, rw, rh);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue; // Strictly inside cap alpha!
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = (r + g + b) / 3;
        if (lum >= 165) continue; // Keep white front foam panel & white top button 100% untouched!
        const w = Math.min(1, (165 - lum) / 75);
        const shade = 0.66 + (lum / 85) * 0.56;
        d[i] = Math.round(r * (1 - w) + Math.min(255, tr * shade) * w);
        d[i + 1] = Math.round(g * (1 - w) + Math.min(255, tg * shade) * w);
        d[i + 2] = Math.round(b * (1 - w) + Math.min(255, tb * shade) * w);
      }
      bctx.putImageData(imgData, rx, ry);
    }
  }

  // Colored inner rim accent for ceramic mugs
  if (product.id === 'taza' && color.id.startsWith('rim-')) {
    bctx.save();
    bctx.globalCompositeOperation = 'source-atop';
    bctx.fillStyle = color.hex;
    bctx.globalAlpha = 0.78;
    bctx.beginPath();
    bctx.ellipse(
      drawX + drawW * 0.435,
      drawY + drawH * 0.215,
      drawW * 0.23,
      drawH * 0.025,
      0,
      0,
      Math.PI * 2
    );
    bctx.fill();
    bctx.restore();
  }

  // TRUE 3D SATIN RIBBON ENGINE FOR LANYARDS (Full Hanging 3D Teardrop Fold + 3D Close-Up Sweeping Fold!)
  // Also provides the 3D Close-Up Fold view for Mini Lanyards!
  if (
    product.id === 'lanyard' ||
    (product.id === 'mini-lanyard' && transform.lanyardView === 'fold')
  ) {
    // 1. Prepare artwork source (image or white-stripped canvas)
    let ribArt: HTMLImageElement | HTMLCanvasElement | null = null;
    let rW = 0;
    let rH = 0;
    if (artworkUrl) {
      try {
        const rawArt = await loadImage(artworkUrl);
        ribArt = transform.removeWhiteBg ? createWhiteStrippedCanvas(rawArt) : rawArt;
        rW = ribArt instanceof HTMLImageElement ? ribArt.naturalWidth || 400 : ribArt.width;
        rH = ribArt instanceof HTMLImageElement ? ribArt.naturalHeight || 400 : ribArt.height;
      } catch {
        ribArt = null;
      }
    }

    // 2. Compose crisp horizontal satin ribbon texture with exact interleaved Logo + Text rhythm!
    const isMini = product.id === 'mini-lanyard';
    const texCanvas = renderHorizontalRibbonCanvas({
      tw: isMini ? 1400 : 2400,
      th: 220,
      isMini,
      baseHex: color.hex || '#FFFFFF',
      artSource: ribArt,
      artW: rW,
      artH: rH,
      transform,
      includePreviewSheen: true,
    });

    // 3. Render in TRUE 3D (either Dramatic Close-Up Loop OR Full Hanging Lanyard with Real Buckle/Clasp!)
    ctx.clearRect(0, 0, W, H);
    if (transform.lanyardView === 'fold') {
      render3DFoldCloseUp({ ctx, W, H, ribbonTexture: texCanvas });
    } else {
      try {
        const claspOnlyImg = await loadImage('/assets/products/lanyard-clasp-only.png?v=2');
        const hardwareFullImg = await loadImage('/assets/products/lanyard-hardware.png');
        render3DHangingLanyard({
          ctx,
          W,
          H,
          ribbonTexture: texCanvas,
          claspOnlyImg,
          hardwareFullImg,
          isFullWrap: transform.fullWrapMode,
        });
      } catch {
        // Fallback if hardware image fails to load
        render3DFoldCloseUp({ ctx, W, H, ribbonTexture: texCanvas });
      }
    }
    return;
  }

  // Draw base product onto main canvas with soft studio shadow
  ctx.save();
  ctx.shadowColor = 'rgba(11, 12, 14, 0.18)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.restore();

  // Compute Print Area reference box
  const paX = drawX + product.printArea.x * drawW;
  const paY = drawY + product.printArea.y * drawH;
  const paW = product.printArea.w * drawW;
  const paH = product.printArea.h * drawH;

  // Prepare artwork source (image or white-stripped canvas)
  let artSource: HTMLImageElement | HTMLCanvasElement | null = null;
  let artW = 0;
  let artH = 0;

  if (artworkUrl) {
    try {
      const rawArt = await loadImage(artworkUrl);
      if (transform.removeWhiteBg) {
        artSource = createWhiteStrippedCanvas(rawArt);
        artW = artSource.width;
        artH = artSource.height;
      } else {
        artSource = rawArt;
        artW = rawArt.naturalWidth || 400;
        artH = rawArt.naturalHeight || 400;
      }
    } catch {
      artSource = null;
    }
  }

  // Compose Independent Artwork + Independent Text onto overlay canvas
  const artLayer = document.createElement('canvas');
  artLayer.width = W;
  artLayer.height = H;
  const actx = artLayer.getContext('2d')!;

  if (product.printArea.shape === 'lanyard-strap' || product.printArea.shape === 'mini-strap') {
    const drawLogoAt = (cx: number, cy: number, maxW: number, maxH: number, baseRot: number) => {
      if (!artSource || artW <= 0 || artH <= 0) return;
      actx.save();
      actx.translate(cx, cy);
      actx.rotate(((baseRot + transform.rotation) * Math.PI) / 180);
      const fit = Math.min(maxW / artW, maxH / artH) * transform.scale;
      const rw = artW * fit;
      const rh = artH * fit;
      actx.drawImage(artSource, -rw / 2, -rh / 2, rw, rh);
      actx.restore();
    };

    const drawTextAt = (cx: number, cy: number, baseRot: number, sizeFactor: number) => {
      if (!transform.customText.trim()) return;
      actx.save();
      actx.translate(cx, cy);
      actx.rotate(((baseRot + transform.textRotation) * Math.PI) / 180);
      drawStyledText(actx, transform, sizeFactor);
      actx.restore();
    };

    if (transform.fullWrapMode && artSource && artW > 0 && artH > 0) {
      // FULL-BLEED FINISHED STRIP MODE (e.g., Lanyard.pdf / panoramic PNG!)
      // Normalize strip into a vertical ribbon canvas (height >= width) so horizontal PDFs map seamlessly!
      const stripCanvas = document.createElement('canvas');
      const isHorizontalStrip = artW >= artH;
      if (isHorizontalStrip) {
        stripCanvas.width = artH;
        stripCanvas.height = artW;
        const sctx = stripCanvas.getContext('2d')!;
        sctx.translate(stripCanvas.width / 2, stripCanvas.height / 2);
        sctx.rotate(Math.PI / 2);
        sctx.drawImage(artSource, -artW / 2, -artH / 2, artW, artH);
      } else {
        stripCanvas.width = artW;
        stripCanvas.height = artH;
        const sctx = stripCanvas.getContext('2d')!;
        sctx.drawImage(artSource, 0, 0, artW, artH);
      }

      const sw = stripCanvas.width;
      const sh = stripCanvas.height;

      if (product.printArea.shape === 'lanyard-strap') {
        // CONTINUOUS U-LOOP PATH MAPPING (Left Strand -> Curved Top Neck Fold "El Doblez" -> Right Strand + Lower Loop!)
        actx.save();
        actx.beginPath();
        // Top neck arch + both descending strands right into the matte black buckle (y=0.662)
        actx.rect(drawX + drawW * 0.33, drawY, drawW * 0.36, drawH * 0.665);
        // Short lower ribbon loop below the black safety buckle
        actx.rect(drawX + drawW * 0.43, drawY + drawH * 0.76, drawW * 0.16, drawH * 0.095);
        actx.clip();

        const zoom = Math.max(0.55, Math.min(2.0, transform.scale));
        const panShift = transform.y * sh * 0.22;

        // Helper to sample stripCanvas cleanly with wrap/clamp
        const getSliceY = (normPos: number, span: number) => {
          const center = normPos * sh + panShift;
          return Math.max(0, Math.min(sh - span, center - span / 2));
        };

        // 1. LEFT STRAND (back strand, climbs from buckle up to top-left arch tangent)
        // Maps s in [0.00 .. 0.40] of the panoramic PDF/PNG strip!
        actx.save();
        const leftLen = drawH * 0.545;
        const leftW = drawW * 0.105;
        actx.translate(drawX + drawW * 0.464, drawY + drawH * 0.398);
        actx.rotate((-4.8 * Math.PI) / 180);
        const leftSpan = Math.min(sh * 0.42, (sh * 0.40) / zoom);
        const leftSrcY = getSliceY(0.20, leftSpan);
        // Flip vertically on left strand so reading direction flows smoothly around the neck loop into the top fold!
        actx.scale(1, -1);
        actx.drawImage(
          stripCanvas,
          0,
          leftSrcY,
          sw,
          leftSpan,
          -leftW / 2,
          -leftLen / 2,
          leftW,
          leftLen
        );
        actx.restore();

        // 2. TOP CURVED NECK FOLD ("EL DOBLEZ / CENTRO") — maps s in [0.40 .. 0.60] smoothly in 44 curved tangent slices!
        const archCx = drawX + drawW * 0.505;
        const archCy = drawY + drawH * 0.138;
        const archRx = drawW * 0.068;
        const archRy = drawH * 0.088;
        const archBandW = drawW * 0.096;
        const archSlices = 44;
        const archSpan = Math.min(sh * 0.24, (sh * 0.20) / zoom);
        const archSrcStart = getSliceY(0.50, archSpan);

        for (let i = 0; i < archSlices; i++) {
          const t0 = i / archSlices;
          const t1 = (i + 1) / archSlices;
          const tm = (t0 + t1) * 0.5;
          // Angle along top U-arch: pi (left) -> pi/2 (top center fold!) -> 0 (right)
          const a0 = Math.PI * (1 - t0);
          const a1 = Math.PI * (1 - t1);
          const am = Math.PI * (1 - tm);

          const x0 = archCx + Math.cos(a0) * archRx;
          const y0 = archCy - Math.sin(a0) * archRy;
          const x1 = archCx + Math.cos(a1) * archRx;
          const y1 = archCy - Math.sin(a1) * archRy;
          const xm = archCx + Math.cos(am) * archRx;
          const ym = archCy - Math.sin(am) * archRy;

          const segLen = Math.hypot(x1 - x0, y1 - y0) + 1.8;
          const tangentAngle = Math.atan2(y1 - y0, x1 - x0);
          const srcY = archSrcStart + t0 * archSpan;
          const srcH = Math.max(1, archSpan / archSlices);

          actx.save();
          actx.translate(xm, ym);
          actx.rotate(tangentAngle - Math.PI / 2);
          actx.drawImage(
            stripCanvas,
            0,
            srcY,
            sw,
            srcH,
            -archBandW / 2,
            -segLen / 2,
            archBandW,
            segLen
          );
          actx.restore();
        }

        // 3. RIGHT STRAND (front overlapping strand, descends from top-right arch straight into the black buckle!)
        // Maps s in [0.60 .. 1.00] of the panoramic strip with realistic crossing shadow over left strand!
        actx.save();
        const rightLen = drawH * 0.55;
        const rightW = drawW * 0.108;
        actx.translate(drawX + drawW * 0.541, drawY + drawH * 0.398);
        actx.rotate((5.4 * Math.PI) / 180);
        actx.shadowColor = 'rgba(0,0,0,0.34)';
        actx.shadowBlur = 10;
        actx.shadowOffsetX = -3;
        const rightSpan = Math.min(sh * 0.42, (sh * 0.40) / zoom);
        const rightSrcY = getSliceY(0.80, rightSpan);
        actx.drawImage(
          stripCanvas,
          0,
          rightSrcY,
          sw,
          rightSpan,
          -rightW / 2,
          -rightLen / 2,
          rightW,
          rightLen
        );
        actx.restore();

        // 4. LOWER SHORT LOOP (below black safety buckle, above chrome hook — shows crisp center emblem!)
        actx.save();
        const loopX = drawX + drawW * 0.456;
        const loopY = drawY + drawH * 0.762;
        const loopW = drawW * 0.114;
        const loopH = drawH * 0.095;
        const centerSliceH = Math.max(sw * 0.85, sh * 0.13);
        const centerSliceY = Math.max(0, (sh - centerSliceH) / 2);
        actx.drawImage(stripCanvas, 0, centerSliceY, sw, centerSliceH, loopX, loopY, loopW, loopH);
        actx.restore();

        // Optional independent text overlay on top of full-wrap lanyard
        if (transform.customText.trim()) {
          const textY = drawY + drawH * (0.34 + transform.textY * 0.28);
          const textX = drawX + drawW * (0.50 + transform.textX * 0.12);
          drawTextAt(textX, textY, 0, 0.75);
        }

        actx.restore();
      } else {
        // MINI LANYARD FULL-WRAP STRIP: edge-to-edge along the entire straight satin strap right down to the keyring!
        actx.save();
        actx.beginPath();
        actx.rect(drawX + drawW * 0.415, drawY + drawH * 0.068, drawW * 0.17, drawH * 0.735);
        actx.clip();

        const strapX = drawX + drawW * 0.427;
        const strapY = drawY + drawH * 0.068;
        const strapW = drawW * 0.146;
        const strapH = drawH * 0.735;

        // Calculate clean aspect-preserving slice so artwork fills 100% of strap width cleanly!
        const zoom = Math.max(0.5, Math.min(2.2, transform.scale));
        const visibleRatio = (strapH / strapW) / zoom;
        const srcH = Math.min(sh, sw * visibleRatio);
        const maxPan = Math.max(0, sh - srcH);
        const panNorm = Math.max(0, Math.min(1, 0.5 + transform.y * 0.65));
        const srcY = maxPan * panNorm;

        actx.save();
        actx.translate(strapX + strapW / 2, strapY + strapH / 2);
        actx.rotate((transform.rotation * Math.PI) / 180);
        actx.drawImage(
          stripCanvas,
          0,
          srcY,
          sw,
          srcH,
          -strapW / 2,
          -strapH / 2,
          strapW,
          strapH
        );
        actx.restore();

        if (transform.customText.trim()) {
          const textY = drawY + drawH * (0.42 + transform.textY * 0.34);
          const textX = drawX + drawW * 0.5 + transform.textX * 48;
          drawTextAt(textX, textY, 0, 0.95);
        }

        actx.restore();
      }

      // Mask strictly to the real product silhouette
      actx.globalCompositeOperation = 'destination-in';
      actx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    } else {
      // STANDARD LOGO / REPEATED PATTERN MODE
      actx.save();
      if (product.printArea.shape === 'lanyard-strap') {
        actx.beginPath();
        actx.rect(drawX + drawW * 0.34, drawY + drawH * 0.12, drawW * 0.33, drawH * 0.54);
        actx.clip();
      } else {
        actx.beginPath();
        actx.rect(drawX + drawW * 0.40, drawY + drawH * 0.06, drawW * 0.20, drawH * 0.735);
        actx.clip();
      }

      if (product.printArea.shape === 'lanyard-strap') {
        const logoSteps = transform.repeatPattern ? 4 : 1;
        for (let i = 0; i < logoSteps; i++) {
          const t = logoSteps === 1 ? 0.48 + transform.y * 0.5 : 0.14 + i * 0.22 + transform.y * 0.2;
          const yPos = drawY + drawH * (0.14 + t * 0.50);
          const spread = Math.max(0, (1 - t) * drawW * 0.068);
          const leftX = drawX + drawW * 0.495 - spread + transform.x * 32;
          const rightX = drawX + drawW * 0.505 + spread + transform.x * 32;
          drawLogoAt(leftX, yPos, drawW * 0.085, drawH * 0.085, transform.repeatPattern ? -86 : 0);
          if (t < 0.72) {
            drawLogoAt(rightX, yPos, drawW * 0.085, drawH * 0.085, transform.repeatPattern ? 86 : 0);
          }
        }

        const textSteps = transform.repeatPattern ? 3 : 1;
        for (let i = 0; i < textSteps; i++) {
          const t = textSteps === 1 ? 0.5 + transform.textY * 0.55 : 0.22 + i * 0.27 + transform.textY * 0.2;
          const yPos = drawY + drawH * (0.14 + t * 0.50);
          const spread = Math.max(0, (1 - t) * drawW * 0.068);
          const leftX = drawX + drawW * 0.495 - spread + transform.textX * 36;
          const rightX = drawX + drawW * 0.505 + spread + transform.textX * 36;
          drawTextAt(leftX, yPos, 0, 0.72);
          if (t < 0.72 && transform.repeatPattern) {
            drawTextAt(rightX, yPos, 0, 0.72);
          }
        }
      } else {
        // MINI LANYARD: Uses the EXACT SAME interleaved & duplicated ribbon engine as full Lanyards!
        const miniRibbon = renderHorizontalRibbonCanvas({
          tw: 1400,
          th: 220,
          isMini: true,
          baseHex: color.hex || '#FFFFFF',
          artSource,
          artW,
          artH,
          transform,
          includePreviewSheen: false,
        });
        const strapX = drawX + drawW * 0.427;
        const strapY = drawY + drawH * 0.068;
        const strapW = drawW * 0.146;
        const strapH = drawH * 0.725;
        // Take the visible front half [0 .. 48%] of the double-sided mini lanyard ribbon & orient cleanly down the vertical strap!
        const frontSliceW = miniRibbon.width * 0.48;
        actx.save();
        actx.translate(strapX + strapW / 2, strapY + strapH / 2);
        actx.rotate(Math.PI / 2);
        actx.drawImage(
          miniRibbon,
          0,
          0,
          frontSliceW,
          miniRibbon.height,
          -strapH / 2,
          -strapW / 2,
          strapH,
          strapW
        );
        actx.restore();
      }

      actx.restore();
      actx.globalCompositeOperation = 'destination-in';
      actx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    }
  } else if (product.printArea.shape === 'mug-cylinder') {
    const fullMugW = drawW * 0.50;
    const fullMugH = drawH * 0.62;
    const fullMugX = drawX + drawW * 0.188;
    const fullMugY = drawY + drawH * 0.225;

    const artBuf = document.createElement('canvas');
    artBuf.width = Math.round(fullMugW);
    artBuf.height = Math.round(fullMugH);
    const abctx = artBuf.getContext('2d')!;

    if (artSource && artW > 0 && artH > 0) {
      if (transform.fullWrapMode) {
        // FULL-WRAP PANORAMIC MUG MODE (20×9.5cm PDF/PNG fills full height; drag X rotates wrap 360°!)
        const zoom = Math.max(0.6, Math.min(2.0, transform.scale));
        const drawArtH = artBuf.height * zoom;
        const drawArtW = (artW / artH) * drawArtH;
        const panX = transform.x * Math.max(artBuf.width * 0.5, (drawArtW - artBuf.width) * 0.65);
        const panY = transform.y * artBuf.height * 0.35;
        abctx.drawImage(
          artSource,
          (artBuf.width - drawArtW) / 2 + panX,
          (artBuf.height - drawArtH) / 2 + panY,
          drawArtW,
          drawArtH
        );
      } else {
        abctx.save();
        abctx.translate(
          artBuf.width / 2 + transform.x * artBuf.width * 0.55,
          artBuf.height / 2 + transform.y * artBuf.height * 0.55
        );
        abctx.rotate((transform.rotation * Math.PI) / 180);
        const fit = Math.min((artBuf.width * 0.76) / artW, (artBuf.height * 0.72) / artH) * transform.scale;
        const rw = artW * fit;
        const rh = artH * fit;
        abctx.drawImage(artSource, -rw / 2, -rh / 2, rw, rh);
        abctx.restore();
      }
    }

    if (transform.customText.trim()) {
      abctx.save();
      abctx.translate(
        artBuf.width / 2 + transform.textX * artBuf.width * 0.58,
        artBuf.height / 2 + transform.textY * artBuf.height * 0.58
      );
      abctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText(abctx, transform, 1.05);
      abctx.restore();
    }

    const slices = 38;
    const sliceW = fullMugW / slices;
    actx.save();
    actx.beginPath();
    actx.roundRect(drawX + drawW * 0.192, drawY + drawH * 0.23, drawW * 0.49, drawH * 0.61, 10);
    actx.clip();

    for (let i = 0; i < slices; i++) {
      const u = (i + 0.5) / slices;
      const angle = (u - 0.5) * Math.PI * 0.85;
      const curveDrop = Math.cos(angle) * 9 - 9;
      const srcX = (i / slices) * artBuf.width;
      const srcW = artBuf.width / slices;
      const dstX = fullMugX + i * sliceW;
      actx.drawImage(artBuf, srcX, 0, srcW, artBuf.height, dstX, fullMugY - curveDrop, sliceW + 0.8, fullMugH);
    }
    actx.restore();
  } else if (product.printArea.shape === 'tumbler-cylinder') {
    // Cylindrical wrap rendering for all 5 insulated drinkware models (30oz, 20oz, agarradera 800ml, deportiva, copa)!
    const bStyle = transform.tumblerStyle || '30oz';
    const zone =
      bStyle === '20oz'
        ? { x: 0.305, w: 0.39, y: 0.185, h: 0.65, clipTop: 0.175, clipBot: 0.85 }
        : bStyle === 'agarradera'
          ? { x: 0.375, w: 0.25, y: 0.315, h: 0.55, clipTop: 0.30, clipBot: 0.88 }
          : bStyle === 'deportiva'
            ? { x: 0.395, w: 0.27, y: 0.32, h: 0.58, clipTop: 0.26, clipBot: 0.93 }
            : bStyle === 'copa'
              ? { x: 0.31, w: 0.38, y: 0.195, h: 0.37, clipTop: 0.18, clipBot: 0.57 }
              : { x: 0.295, w: 0.41, y: 0.185, h: 0.44, clipTop: 0.175, clipBot: 0.63 };

    const bodyX = drawX + drawW * zone.x;
    const bodyW = drawW * zone.w;
    const bodyY = drawY + drawH * zone.y;
    const bodyH = drawH * zone.h;

    const artBuf = document.createElement('canvas');
    artBuf.width = Math.max(1, Math.round(bodyW));
    artBuf.height = Math.max(1, Math.round(bodyH));
    const abctx = artBuf.getContext('2d')!;

    if (artSource && artW > 0 && artH > 0) {
      if (transform.fullWrapMode) {
        const zoom = Math.max(0.6, Math.min(2.2, transform.scale));
        const fitH = artBuf.height * zoom;
        const fitW = Math.max(artBuf.width, (artW / artH) * fitH);
        const panX = transform.x * artBuf.width * 0.45;
        const panY = transform.y * artBuf.height * 0.35;
        abctx.drawImage(
          artSource,
          artBuf.width / 2 - fitW / 2 + panX,
          artBuf.height / 2 - fitH / 2 + panY,
          fitW,
          fitH
        );
      } else {
        abctx.save();
        abctx.translate(
          artBuf.width / 2 + transform.x * artBuf.width * 0.42,
          artBuf.height / 2 + transform.y * artBuf.height * 0.44
        );
        abctx.rotate((transform.rotation * Math.PI) / 180);
        const fit = Math.min((artBuf.width * 0.68) / artW, (artBuf.height * 0.62) / artH) * transform.scale;
        const rw = artW * fit;
        const rh = artH * fit;
        abctx.drawImage(artSource, -rw / 2, -rh / 2, rw, rh);
        abctx.restore();
      }
    }

    if (transform.customText.trim()) {
      abctx.save();
      abctx.translate(
        artBuf.width / 2 + transform.textX * artBuf.width * 0.44,
        artBuf.height / 2 + transform.textY * artBuf.height * 0.46
      );
      abctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText(abctx, transform, bStyle === 'agarradera' || bStyle === 'deportiva' ? 0.78 : 0.92);
      abctx.restore();
    }

    const slices = 36;
    const sliceW = bodyW / slices;
    actx.save();
    actx.beginPath();
    actx.rect(bodyX - 8, drawY + drawH * zone.clipTop, bodyW + 16, drawH * (zone.clipBot - zone.clipTop));
    actx.clip();

    for (let i = 0; i < slices; i++) {
      const u = (i + 0.5) / slices;
      const angle = (u - 0.5) * Math.PI * 0.82;
      const curveDrop = Math.cos(angle) * 6 - 6;
      const srcX = (i / slices) * artBuf.width;
      const srcW = artBuf.width / slices;
      const dstX = bodyX + i * sliceW;
      actx.drawImage(artBuf, srcX, 0, srcW, artBuf.height, dstX, bodyY - curveDrop, sliceW + 0.8, bodyH);
    }
    actx.restore();

    // Clip strictly to the exact tumbler/bottle/copa silhouette
    actx.globalCompositeOperation = 'destination-in';
    actx.drawImage(baseImg, drawX, drawY, drawW, drawH);
  } else if (product.printArea.shape === 'cap-crown') {
    // Expanded full front foam panel of the Trucker Cap
    actx.save();
    actx.beginPath();
    actx.ellipse(drawX + drawW * 0.5, drawY + drawH * 0.43, drawW * 0.30, drawH * 0.25, 0, 0, Math.PI * 2);
    actx.clip();

    if (artSource && artW > 0 && artH > 0) {
      actx.save();
      actx.translate(
        drawX + drawW * 0.5 + transform.x * drawW * 0.26,
        drawY + drawH * 0.42 + transform.y * drawH * 0.22
      );
      actx.rotate((transform.rotation * Math.PI) / 180);
      const fit = Math.min((paW * 0.82) / artW, (paH * 0.82) / artH) * transform.scale;
      const rw = artW * fit;
      const rh = artH * fit;
      actx.drawImage(artSource, -rw / 2, -rh / 2, rw, rh);
      actx.restore();
    }

    if (transform.customText.trim()) {
      actx.save();
      actx.translate(
        drawX + drawW * 0.5 + transform.textX * drawW * 0.28,
        drawY + drawH * 0.42 + transform.textY * drawH * 0.25
      );
      actx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText(actx, transform, 1.0);
      actx.restore();
    }
    actx.restore();
  } else {
    // FULL GARMENT / OPEN CANVAS MODE (Camisetas, Suetas, and custom admin products!)
    // Allows placing crests on SLEEVES, CHEST POCKET ("bolsa"), and TEXT all the way down to the bottom hem!
    const hangerCutoffY =
      product.id === 'camiseta'
        ? drawY + drawH * 0.205
        : product.id === 'polo'
          ? drawY + drawH * 0.23
          : product.id === 'sueta'
            ? drawY + drawH * 0.22
            : drawY;

    actx.save();
    actx.beginPath();
    actx.rect(drawX, hangerCutoffY, drawW, drawH - (hangerCutoffY - drawY));
    actx.clip();

    // Center reference is torso center, with wide travel across full garment width & height!
    const centerX = drawX + drawW * 0.5;
    const centerY = drawY + drawH * (product.id === 'sueta' ? 0.50 : 0.51);
    const travelX = drawW * 0.36;
    const travelY = drawH * 0.34;

    // NATURAL SLEEVE MAPPING: when an element sits on a sleeve, auto-align it with the sleeve's
    // real axis (so it follows the arm's slope), foreshorten it horizontally (fabric wraps around the arm),
    // and keep user rotation as a fine-tune offset on top!
    const sleeveMap = (x: number) => {
      if (Math.abs(x) < 0.55) return { rot: 0, squeeze: 1 };
      const side = x < 0 ? 1 : -1; // left sleeve leans clockwise, right counter-clockwise
      const slope = product.id === 'sueta' ? 7 : 27;
      return { rot: side * slope, squeeze: product.id === 'sueta' ? 0.84 : 0.8 };
    };

    // 1. Logo layer (can reach left sleeve, right sleeve, chest pocket, center, or bottom!)
    if (artSource && artW > 0 && artH > 0) {
      const sm = sleeveMap(transform.x);
      actx.save();
      actx.translate(centerX + transform.x * travelX, centerY + transform.y * travelY);
      actx.rotate(((transform.rotation + sm.rot) * Math.PI) / 180);
      actx.scale(sm.squeeze, 1);
      const fit = Math.min((paW * 0.82) / artW, (paH * 0.82) / artH) * transform.scale;
      const rw = artW * fit;
      const rh = artH * fit;
      actx.drawImage(artSource, -rw / 2, -rh / 2, rw, rh);
      actx.restore();
    }

    // 2. Independent Text layer (can go way below chest, onto pocket, bottom hem, or sleeves!)
    if (transform.customText.trim()) {
      const sm = sleeveMap(transform.textX);
      actx.save();
      actx.translate(centerX + transform.textX * travelX, centerY + transform.textY * travelY);
      actx.rotate(((transform.textRotation + sm.rot) * Math.PI) / 180);
      actx.scale(sm.squeeze, 1);
      drawStyledText(actx, transform, 1.05);
      actx.restore();
    }

    actx.restore();

    // Clip cleanly to the exact silhouette of the garment (never spills into the background!)
    actx.globalCompositeOperation = 'destination-in';
    actx.drawImage(baseImg, drawX, drawY, drawW, drawH);
  }

  // Composite artwork & text onto main canvas with physically-informed blending
  ctx.save();
  const useMultiplyBlend = technique === 'sublimacion' && !color.isDark;
  if (useMultiplyBlend) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.94;
  } else {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.96;
  }
  ctx.drawImage(artLayer, 0, 0);
  ctx.restore();

  // Pass subtle fabric/ceramic/satin hardware studio lighting BACK OVER the artwork
  if (product.id === 'taza') {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(drawX + drawW * 0.192, drawY + drawH * 0.23, drawW * 0.49, drawH * 0.61, 10);
    ctx.clip();
    const gloss = ctx.createLinearGradient(drawX + drawW * 0.19, 0, drawX + drawW * 0.68, 0);
    gloss.addColorStop(0, 'rgba(0,0,0,0.16)');
    gloss.addColorStop(0.18, 'rgba(255,255,255,0.42)');
    gloss.addColorStop(0.32, 'rgba(255,255,255,0.06)');
    gloss.addColorStop(0.74, 'rgba(255,255,255,0.16)');
    gloss.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = gloss;
    ctx.fillRect(drawX + drawW * 0.19, drawY + drawH * 0.22, drawW * 0.5, drawH * 0.63);
    ctx.restore();
  } else if (product.id === 'mini-lanyard') {
    // Subtle satin weave sheen & stitch texture across the entire stitched strap (NO rivet button!)
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.28;
    ctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else if (product.id === 'lanyard' && transform.fullWrapMode) {
    // Subtle satin sheen + keep black buckle & silver clasp 100% razor-crisp on top
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.24;
    ctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(drawX + drawW * 0.42, drawY + drawH * 0.658, drawW * 0.18, drawH * 0.112);
    ctx.rect(drawX + drawW * 0.40, drawY + drawH * 0.845, drawW * 0.22, drawH * 0.155);
    ctx.clip();
    ctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  } else if (!useMultiplyBlend && (product.id === 'camiseta' || product.id === 'sueta' || product.id === 'gorra')) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.24;
    ctx.drawImage(baseImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // Optional subtle dashed full-printable-zone guide while dragging or inspecting
  if (showGuides) {
    const isGarment = product.id === 'camiseta' || product.id === 'sueta';
    const gx = isGarment ? drawX + drawW * 0.16 : paX;
    const gy = isGarment ? drawY + drawH * 0.23 : paY;
    const gw = isGarment ? drawW * 0.68 : paW;
    const gh = isGarment ? drawH * 0.66 : paH;

    ctx.save();
    ctx.strokeStyle = activeLayer === 'text' ? 'rgba(0, 168, 232, 0.85)' : 'rgba(255, 68, 41, 0.78)';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.fillStyle = activeLayer === 'text' ? '#00A8E8' : '#FF4429';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillText(
      activeLayer === 'text'
        ? 'ZONA LIBRE · MOVIENDO TEXTO'
        : isGarment
          ? 'ZONA COMPLETA (PECHO · BOLSA · MANGAS)'
          : 'ZONA LIBRE · MOVIENDO LOGO',
      gx + 6,
      gy - 8
    );
    ctx.restore();
  }
}
