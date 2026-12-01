import { ArtworkTransform, FontOption, getFontOption } from './mockupRenderer';

export interface RibbonPlacement {
  kind: 'logo' | 'text';
  centerX: number;
  centerY: number;
  logoW?: number;
  logoH?: number;
  fontSize?: number;
  rotationDeg: number;
}

export interface RibbonLayoutResult {
  placements: RibbonPlacement[];
  exactGapPx: number;
  fontOpt: FontOption;
}

/**
 * Computes mathematically uniform, zero-overlap placements along a horizontal ribbon [tw x th].
 * - Logo + Text -> STRICT INTERLEAVED rhythm: [LOGO] — gap — [TEXT] — gap — [LOGO] — gap — [TEXT]
 * - Logo only   -> Uniformly duplicated logos across full length (both Lanyards & Mini Lanyards!)
 * - Text only   -> Uniformly duplicated text phrases without ever colliding
 */
export function computeRibbonLayout(params: {
  tw: number;
  th: number;
  isMini: boolean;
  logoSize: { w: number; h: number } | null;
  transform: ArtworkTransform;
  measureTextWidth: (textLines: string[], fontSize: number, tracking: number, fontOpt: FontOption) => number;
}): RibbonLayoutResult {
  const { tw, th, isMini, logoSize, transform, measureTextWidth } = params;
  const fontOpt = getFontOption(transform.textFont);
  const rawText = transform.customText.trim();
  const hasText = Boolean(rawText);
  const hasLogo = Boolean(logoSize && logoSize.w > 0 && logoSize.h > 0);
  const textLines = hasText
    ? rawText.split('\n').map((l) => (transform.textUppercase ? l.toUpperCase() : l))
    : [];

  const placements: RibbonPlacement[] = [];
  if (!hasLogo && !hasText) {
    return { placements, exactGapPx: 0, fontOpt };
  }

  // Base logo dimensions scaled to fit cleanly inside ribbon height
  let logoH = th * 0.70 * Math.max(0.35, Math.min(1.45, transform.scale));
  let logoW = hasLogo ? logoH * (logoSize!.w / logoSize!.h) : 0;
  // Cap extreme wide logos so they don't eat the whole ribbon
  const maxSingleLogoW = isMini ? tw * 0.24 : tw * 0.16;
  if (logoW > maxSingleLogoW && logoW > 0) {
    const clampRatio = maxSingleLogoW / logoW;
    logoW *= clampRatio;
    logoH *= clampRatio;
  }

  // Base text dimensions scaled proportionally to ribbon height
  const baseFontScale = (th / 240) * 2.05;
  let fontSize = Math.max(24, Math.min(th * 0.56, transform.textSize * baseFontScale));
  let tracking = transform.textTracking * baseFontScale;
  let textW = hasText ? measureTextWidth(textLines, fontSize, tracking, fontOpt) : 0;

  const minGap = th * (isMini ? 0.30 : 0.38);
  const logoShiftY = transform.y * th * 0.18;
  const textShiftY = transform.textY * th * 0.18;
  const panShiftX = transform.x * (tw * 0.08);

  // CASE 1: BOTH LOGO & TEXT -> EXACT INTERLEAVED [LOGO] — gap — [TEXT] — gap!
  if (hasLogo && hasText) {
    const naturalPairW = logoW + textW + minGap * 2;
    const targetPairs = transform.repeatPattern
      ? Math.max(2, Math.min(isMini ? 3 : 6, Math.round(tw / Math.max(th * 1.4, naturalPairW))))
      : 2;

    const step = tw / targetPairs;
    // Ensure logo + text ALWAYS fit inside one cell with clean breathing room!
    const maxContentW = step - minGap * 1.3;
    if (logoW + textW > maxContentW && logoW + textW > 0) {
      const shrink = Math.max(0.35, maxContentW / (logoW + textW));
      logoW *= shrink;
      logoH *= shrink;
      fontSize = Math.max(18, fontSize * shrink);
      tracking *= shrink;
      textW = measureTextWidth(textLines, fontSize, tracking, fontOpt);
    }

    const exactGap = Math.max(minGap * 0.45, (step - logoW - textW) / 2);

    for (let i = 0; i < targetPairs; i++) {
      const cellStart = i * step + panShiftX;
      const logoCx = cellStart + exactGap * 0.5 + logoW * 0.5;
      const textCx = cellStart + exactGap * 0.5 + logoW + exactGap + textW * 0.5;

      // Wrap smoothly inside [0 .. tw]
      const wrapX = (x: number) => ((x % tw) + tw) % tw;

      placements.push({
        kind: 'logo',
        centerX: wrapX(logoCx),
        centerY: th * 0.5 + logoShiftY,
        logoW,
        logoH,
        rotationDeg: transform.rotation,
      });
      placements.push({
        kind: 'text',
        centerX: wrapX(textCx),
        centerY: th * 0.5 + textShiftY,
        fontSize,
        rotationDeg: transform.textRotation,
      });
    }

    return { placements, exactGapPx: exactGap, fontOpt };
  }

  // CASE 2: LOGO ONLY -> Uniformly duplicated across the entire Lanyard or Mini Lanyard!
  if (hasLogo) {
    const count = transform.repeatPattern ? (isMini ? 6 : 8) : 2;
    const step = tw / count;
    const maxW = step * 0.74;
    if (logoW > maxW) {
      const r = maxW / logoW;
      logoW *= r;
      logoH *= r;
    }
    const exactGap = Math.max(0, step - logoW);

    for (let i = 0; i < count; i++) {
      const cx = (((i + 0.5) * step + panShiftX) % tw + tw) % tw;
      placements.push({
        kind: 'logo',
        centerX: cx,
        centerY: th * 0.5 + logoShiftY,
        logoW,
        logoH,
        rotationDeg: transform.rotation,
      });
    }
    return { placements, exactGapPx: exactGap, fontOpt };
  }

  // CASE 3: TEXT ONLY -> Uniformly spaced phrases with exact gaps!
  const desiredCount = transform.repeatPattern
    ? Math.max(2, Math.min(isMini ? 4 : 6, Math.floor(tw / Math.max(th * 1.1, textW + minGap * 1.4))))
    : 2;
  const step = tw / desiredCount;
  if (textW > step * 0.82 && textW > 0) {
    const shrink = (step * 0.82) / textW;
    fontSize = Math.max(18, fontSize * shrink);
  }
  const exactGap = Math.max(0, step - textW);
  for (let i = 0; i < desiredCount; i++) {
    const cx = (((i + 0.5) * step + transform.textX * (tw * 0.08)) % tw + tw) % tw;
    placements.push({
      kind: 'text',
      centerX: cx,
      centerY: th * 0.5 + textShiftY,
      fontSize,
      rotationDeg: transform.textRotation,
    });
  }
  return { placements, exactGapPx: exactGap, fontOpt };
}

/**
 * Composes a complete horizontal ribbon canvas [tw x th] with background color,
 * either Full-Wrap panoramic artwork OR exact Interleaved Logo + Text rhythm,
 * and optional satin weave edge shading/micro-stitching for 2D/3D previews.
 */
export function renderHorizontalRibbonCanvas(params: {
  tw: number;
  th: number;
  isMini: boolean;
  baseHex: string;
  artSource: HTMLImageElement | HTMLCanvasElement | null;
  artW: number;
  artH: number;
  transform: ArtworkTransform;
  includePreviewSheen?: boolean;
}): HTMLCanvasElement {
  const {
    tw,
    th,
    isMini,
    baseHex,
    artSource,
    artW,
    artH,
    transform,
    includePreviewSheen = true,
  } = params;

  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex || '#FFFFFF';
  ctx.fillRect(0, 0, tw, th);

  // Normalize vertical panoramic art horizontally when in fullWrapMode
  let preparedArt: HTMLCanvasElement | HTMLImageElement | null = artSource;
  let pw = artW;
  let ph = artH;
  if (artSource && artW > 0 && artH > 0 && artH > artW * 1.35) {
    const horiz = document.createElement('canvas');
    horiz.width = artH;
    horiz.height = artW;
    const hctx = horiz.getContext('2d')!;
    hctx.translate(horiz.width / 2, horiz.height / 2);
    hctx.rotate(-Math.PI / 2);
    hctx.drawImage(artSource, -artW / 2, -artH / 2, artW, artH);
    preparedArt = horiz;
    pw = horiz.width;
    ph = horiz.height;
  }

  const drawTextLineBlock = (fontSize: number) => {
    const raw = transform.customText.trim();
    if (!raw) return;
    const fontOpt = getFontOption(transform.textFont);
    const tracking = transform.textTracking * (fontSize / Math.max(12, transform.textSize));
    const lines = raw.split('\n').map((l) => (transform.textUppercase ? l.toUpperCase() : l));
    const lineH = fontSize * 1.12;

    ctx.font = `${fontOpt.weight} ${Math.round(fontSize)}px ${fontOpt.cssFamily}`;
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
        ctx.lineWidth = Math.max(2, fontSize * 0.11);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = isLight ? 'rgba(11,12,14,0.92)' : 'rgba(255,255,255,0.95)';
        ctx.strokeText(line, 0, y);
      }
      ctx.fillStyle = transform.customTextColor;
      ctx.fillText(line, 0, y);
    });
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
    }
  };

  if (transform.fullWrapMode && preparedArt && pw > 0 && ph > 0) {
    // Full panoramic PDF/PNG strip edge-to-edge
    const zoom = Math.max(0.55, Math.min(2.2, transform.scale));
    const targetW = tw * zoom;
    const panPx = (transform.x + transform.y * 0.6) * tw * 0.35;
    const startX = (tw - targetW) / 2 + panPx;
    for (let k = -1; k <= 1; k++) {
      ctx.drawImage(preparedArt, startX + k * targetW, 0, targetW, th);
    }
    // Optional text overlay on top of full-wrap panoramic strip
    if (transform.customText.trim()) {
      const baseFontScale = (th / 240) * 2.05;
      const fs = Math.max(24, Math.min(th * 0.56, transform.textSize * baseFontScale));
      ctx.save();
      ctx.translate(tw * (0.5 + transform.textX * 0.4), th * 0.5 + transform.textY * th * 0.22);
      ctx.rotate((transform.textRotation * Math.PI) / 180);
      drawTextLineBlock(fs);
      ctx.restore();
    }
  } else {
    // EXACT INTERLEAVED / REPEATED RHYTHM ENGINE!
    const layout = computeRibbonLayout({
      tw,
      th,
      isMini,
      logoSize: preparedArt && pw > 0 && ph > 0 ? { w: pw, h: ph } : null,
      transform,
      measureTextWidth: (lines, fs, tr, fontOpt) => {
        ctx.save();
        ctx.font = `${fontOpt.weight} ${Math.round(fs)}px ${fontOpt.cssFamily}`;
        if ('letterSpacing' in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tr}px`;
        }
        let maxW = 0;
        for (const l of lines) {
          maxW = Math.max(maxW, ctx.measureText(l).width);
        }
        ctx.restore();
        return Math.max(maxW, fs * 0.8);
      },
    });

    for (const p of layout.placements) {
      if (p.kind === 'logo' && preparedArt && p.logoW && p.logoH) {
        ctx.save();
        ctx.translate(p.centerX, p.centerY);
        ctx.rotate((p.rotationDeg * Math.PI) / 180);
        ctx.drawImage(preparedArt, -p.logoW / 2, -p.logoH / 2, p.logoW, p.logoH);
        ctx.restore();
      } else if (p.kind === 'text' && p.fontSize) {
        ctx.save();
        ctx.translate(p.centerX, p.centerY);
        ctx.rotate((p.rotationDeg * Math.PI) / 180);
        drawTextLineBlock(p.fontSize);
        ctx.restore();
      }
    }
  }

  if (includePreviewSheen) {
    const edgeGrad = ctx.createLinearGradient(0, 0, 0, th);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0.20)');
    edgeGrad.addColorStop(0.07, 'rgba(255,255,255,0.12)');
    edgeGrad.addColorStop(0.5, 'rgba(255,255,255,0.02)');
    edgeGrad.addColorStop(0.93, 'rgba(255,255,255,0.10)');
    edgeGrad.addColorStop(1, 'rgba(0,0,0,0.20)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, tw, th);

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(tw, 8);
    ctx.moveTo(0, th - 8);
    ctx.lineTo(tw, th - 8);
    ctx.stroke();
  }

  return canvas;
}
