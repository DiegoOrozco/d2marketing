import { ProductColorOption, ProductSpec, TechniqueId } from '../data/products';
import { ArtworkTransform, getFontOption, loadImage } from './mockupRenderer';
import { renderHorizontalRibbonCanvas } from './ribbonPattern';

function stripWhiteFromImage(img: HTMLImageElement): HTMLCanvasElement {
  const maxDim = 640;
  const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 400) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || 400) * ratio));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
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
  return c;
}

function drawStyledText3D(
  ctx: CanvasRenderingContext2D,
  transform: ArtworkTransform,
  sizeFactor = 1
) {
  const raw = transform.customText.trim();
  if (!raw) return;
  const fontOpt = getFontOption(transform.textFont);
  const fontSize = Math.max(12, Math.round(transform.textSize * sizeFactor));
  const tracking = transform.textTracking * sizeFactor;
  const lines = raw.split('\n').map((l) => (transform.textUppercase ? l.toUpperCase() : l));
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
}

async function resolveArt(
  artworkUrl: string | null,
  removeWhiteBg: boolean
): Promise<{ src: HTMLImageElement | HTMLCanvasElement; w: number; h: number } | null> {
  if (!artworkUrl) return null;
  try {
    const raw = await loadImage(artworkUrl);
    if (removeWhiteBg) {
      const stripped = stripWhiteFromImage(raw);
      return { src: stripped, w: stripped.width, h: stripped.height };
    }
    return { src: raw, w: raw.naturalWidth || 400, h: raw.naturalHeight || 400 };
  } catch {
    return null;
  }
}

/**
 * Generates a crisp high-res UV texture canvas for any of the 6 3D product models.
 */
export async function buildProduct3DTexture(params: {
  product: ProductSpec;
  color: ProductColorOption;
  technique: TechniqueId;
  artworkUrl: string | null;
  transform: ArtworkTransform;
}): Promise<HTMLCanvasElement> {
  const { product, color, artworkUrl, transform } = params;
  const art = await resolveArt(artworkUrl, transform.removeWhiteBg);

  // 1. CERAMIC MUG 360° OUTER CYLINDER TEXTURE (2048 x 920)
  // Three.js CylinderGeometry UV: u=0 and u=1 meet at +Z (or we rotate cylinder so handle is at +X and seam is at handle!)
  if (product.id === 'taza') {
    const W = 2048;
    const H = 920;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    // Ceramic base glaze color (white AAA or matte dark for magic mug)
    const isMagic = color.id === 'magic';
    ctx.fillStyle = isMagic ? '#1D1F24' : '#FAF9F7';
    ctx.fillRect(0, 0, W, H);

    // Handle sits at seam u=0 / u=1; front face facing viewer sits cleanly centered around u=0.25 and back around u=0.75!
    // Wait: in CylinderGeometry, theta=0 is at +Z (front!), theta=PI/2 is +X (right where handle sits!),
    // so if we rotate the cylinder mesh by -PI/2 around Y, seam u=0/1 sits squarely BEHIND the handle at +X,
    // front face facing camera (+Z) is at u = 0.25, left side (-X) is u = 0.50, back (-Z) is u = 0.75!
    // Better yet: if we rotate cylinder by +PI/2, seam sits at +X (handle!), and center of front (+Z) is at u = 0.75...
    // Easiest & crystal clear: we set mesh.rotation.y = Math.PI / 2 so seam u=0/1 is at +X (right behind the handle!),
    // and the printable 310° wrap runs symmetrically across u in [0.06 .. 0.94], with the FRONT (+Z) at u = 0.25!
    // Let's double check: in Three.js CylinderGeometry, x = R*sin(theta), z = R*cos(theta), u = theta / (2*PI).
    // If mesh.rotation.y = +PI/2: local +Z (theta=0, u=0) rotates to world +X (HANDLE!!).
    // Local +X (theta=PI/2, u=0.25) rotates to world -Z (BACK).
    // Local -Z (theta=PI, u=0.50) rotates to world -X (LEFT SIDE opposite handle).
    // Local -X (theta=3*PI/2, u=0.75) rotates to world +Z (FRONT FACING CAMERA!!).
    // So with mesh.rotation.y = Math.PI / 2:
    //   u = 0.00 / 1.00 -> HANDLE (+X)
    //   u = 0.75        -> FRONT FACING CAMERA (+Z)
    //   u = 0.50        -> OPPOSITE HANDLE (-X)
    //   u = 0.25        -> BACK (-Z)
    const frontCenterX = W * 0.75;

    if (art) {
      if (transform.fullWrapMode) {
        // Full 360° panoramic mug wrap (leaving narrow clean margin under the handle at u=0..0.06 & 0.94..1.0)
        const wrapX = W * 0.06;
        const wrapW = W * 0.88;
        const zoom = Math.max(0.6, Math.min(2.0, transform.scale));
        const drawH = H * 0.90 * zoom;
        const drawW = Math.max(wrapW, (art.w / art.h) * drawH);
        const panX = transform.x * W * 0.35;
        const panY = transform.y * H * 0.25;
        ctx.save();
        ctx.beginPath();
        ctx.rect(wrapX, H * 0.04, wrapW, H * 0.92);
        ctx.clip();
        ctx.drawImage(
          art.src,
          W * 0.5 - drawW / 2 + panX,
          H * 0.5 - drawH / 2 + panY,
          drawW,
          drawH
        );
        ctx.restore();
      } else {
        // Crisp front graphic (centered on u = 0.75 facing viewer!)
        const maxW = W * 0.34;
        const maxH = H * 0.68;
        const fit = Math.min(maxW / art.w, maxH / art.h) * transform.scale;
        ctx.save();
        ctx.translate(
          frontCenterX + transform.x * W * 0.24,
          H * 0.5 + transform.y * H * 0.38
        );
        ctx.rotate((transform.rotation * Math.PI) / 180);
        ctx.drawImage(art.src, (-art.w * fit) / 2, (-art.h * fit) / 2, art.w * fit, art.h * fit);
        ctx.restore();
      }
    }

    if (transform.customText.trim()) {
      ctx.save();
      ctx.translate(
        frontCenterX + transform.textX * W * 0.26,
        H * 0.5 + transform.textY * H * 0.42
      );
      ctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText3D(ctx, transform, 1.9);
      ctx.restore();
    }

    return c;
  }

  // 1B. INSULATED STAINLESS TUMBLER / BOTTLE / COPA 360° OUTER CYLINDER TEXTURE
  if (product.id === 'botella') {
    const style = transform.tumblerStyle || '30oz';
    const isTall = style === '20oz' || style === 'agarradera' || style === 'deportiva';
    const isCopa = style === 'copa';
    const W = 2048;
    const H = isCopa ? 820 : isTall ? 1152 : 900;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = isCopa ? '#18191C' : color.hex || '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle satin powder-coat micro-grain
    ctx.fillStyle = isCopa || color.isDark ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.014)';
    for (let y = 0; y < H; y += 6) {
      ctx.fillRect(0, y, W, 1);
    }

    // LatheGeometry on Copa has front (+Z) at u=0.50 when rotated +PI/2 (phi=PI -> x=0, z=+R), matching Cylinder rotated PI!
    const frontCenterX = W * 0.5;
    if (art) {
      if (transform.fullWrapMode) {
        const zoom = Math.max(0.6, Math.min(2.0, transform.scale));
        const drawH = H * 0.92 * zoom;
        const drawW = Math.max(W, (art.w / art.h) * drawH);
        const panX = transform.x * W * 0.35;
        const panY = transform.y * H * 0.25;
        ctx.drawImage(art.src, W * 0.5 - drawW / 2 + panX, H * 0.5 - drawH / 2 + panY, drawW, drawH);
      } else {
        const maxW = W * 0.28;
        const maxH = H * (isCopa ? 0.68 : isTall ? 0.54 : 0.68);
        const fit = Math.min(maxW / art.w, maxH / art.h) * transform.scale;
        ctx.save();
        ctx.translate(
          frontCenterX + transform.x * W * 0.22,
          H * 0.5 + transform.y * H * 0.36
        );
        ctx.rotate((transform.rotation * Math.PI) / 180);
        ctx.drawImage(art.src, (-art.w * fit) / 2, (-art.h * fit) / 2, art.w * fit, art.h * fit);
        ctx.restore();
      }
    }

    if (transform.customText.trim()) {
      ctx.save();
      ctx.translate(
        frontCenterX + transform.textX * W * 0.24,
        H * 0.5 + transform.textY * H * 0.38
      );
      ctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText3D(ctx, transform, isCopa ? 1.7 : 1.85);
      ctx.restore();
    }

    return c;
  }

  // 2. LANYARD & MINI LANYARD 3D RIBBON TEXTURE (shared exact interleaved Logo+Text engine!)
  if (product.id === 'lanyard' || product.id === 'mini-lanyard') {
    const isMini = product.id === 'mini-lanyard';
    return renderHorizontalRibbonCanvas({
      tw: isMini ? 1400 : 2400,
      th: 240,
      isMini,
      baseHex: color.hex || '#FFFFFF',
      artSource: art?.src || null,
      artW: art?.w || 0,
      artH: art?.h || 0,
      transform,
      includePreviewSheen: true,
    });
  }

  // 3. TRUCKER CAP FRONT FOAM PANEL TEXTURE (1024 x 768) — planar distortion-free UV!
  if (product.id === 'gorra') {
    const isArmy = transform.capStyle === 'army';
    const W = 1024;
    const H = 768;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;

    // Gorra de Malla ALWAYS has a crisp white front foam panel; Gorra Army uses the selected solid color
    ctx.fillStyle = isArmy ? color.hex || '#FFFFFF' : '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Subtle soft foam-fabric micro-texture
    ctx.fillStyle = isArmy && color.isDark ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.018)';
    for (let y = 0; y < H; y += 5) {
      ctx.fillRect(0, y, W, 1);
    }

    if (art) {
      const fit = Math.min((W * 0.44) / art.w, (H * 0.48) / art.h) * transform.scale;
      ctx.save();
      ctx.translate(W * 0.5 + transform.x * W * 0.26, H * 0.56 + transform.y * H * 0.26);
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.drawImage(art.src, (-art.w * fit) / 2, (-art.h * fit) / 2, art.w * fit, art.h * fit);
      ctx.restore();
    }

    if (transform.customText.trim()) {
      ctx.save();
      ctx.translate(W * 0.5 + transform.textX * W * 0.28, H * 0.60 + transform.textY * H * 0.28);
      ctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText3D(ctx, transform, 1.65);
      ctx.restore();
    }

    return c;
  }

  // 4. CAMISETA & SUETA FRONT TEXTURE (fallback when called directly)
  const { front } = await buildGarment3DTextures(params);
  return front;
}

export type GarmentPrintZone = 'front' | 'left-sleeve' | 'right-sleeve';

export function getGarmentElementZone(x: number): GarmentPrintZone {
  if (x <= -0.60) return 'left-sleeve';
  if (x >= 0.60) return 'right-sleeve';
  return 'front';
}

function createFabricCanvas(w: number, h: number, color: ProductColorOption): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color.hex || '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = color.isDark ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.014)';
  for (let y = 0; y < h; y += 5) {
    ctx.fillRect(0, y, w, 1);
  }
  return { canvas, ctx };
}

/**
 * Generates 3 independent high-res UV canvases for 3D Camiseta & Sueta:
 *  - front: Chest, Bolsa/Escudo & Lower Hem (orthographic 1:1 with 2D)
 *  - leftSleeve: True outer lateral face of Left Sleeve (-X, facing sideways, parallel to cuff!)
 *  - rightSleeve: True outer lateral face of Right Sleeve (+X, facing sideways, parallel to cuff!)
 */
export async function buildGarment3DTextures(params: {
  product: ProductSpec;
  color: ProductColorOption;
  technique: TechniqueId;
  artworkUrl: string | null;
  transform: ArtworkTransform;
}): Promise<{
  front: HTMLCanvasElement;
  leftSleeve: HTMLCanvasElement;
  rightSleeve: HTMLCanvasElement;
}> {
  const { product, color, artworkUrl, transform } = params;
  const isHoodie = product.id === 'sueta';
  const art = await resolveArt(artworkUrl, transform.removeWhiteBg);

  const artZone = getGarmentElementZone(transform.x);
  const textZone = getGarmentElementZone(transform.textX);

  // A) FRONT TORSO TEXTURE (1440 x 1244 — exact 1:1 aspect with front orthographic UV!)
  const W = 1440;
  const H = 1244;
  const { canvas: frontCanvas, ctx: frontCtx } = createFabricCanvas(W, H, color);

  const frontX = W * 0.5;
  const frontY = H * (isHoodie ? 0.49 : 0.50);
  const travelX = W * (isHoodie ? 0.49 : 0.48);
  const travelY = H * (isHoodie ? 0.41 : 0.42);

  if (art && artZone === 'front') {
    const maxW = W * (isHoodie ? 0.31 : 0.34);
    const maxH = H * (isHoodie ? 0.30 : 0.34);
    const fit = Math.min(maxW / art.w, maxH / art.h) * transform.scale;
    frontCtx.save();
    frontCtx.translate(frontX + transform.x * travelX, frontY + transform.y * travelY);
    frontCtx.rotate((transform.rotation * Math.PI) / 180);
    frontCtx.drawImage(art.src, (-art.w * fit) / 2, (-art.h * fit) / 2, art.w * fit, art.h * fit);
    frontCtx.restore();
  }

  if (transform.customText.trim() && textZone === 'front') {
    frontCtx.save();
    frontCtx.translate(frontX + transform.textX * travelX, frontY + transform.textY * travelY);
    frontCtx.rotate((transform.textRotation * Math.PI) / 180);
    drawStyledText3D(frontCtx, transform, 1.55);
    frontCtx.restore();
  }

  // B) LEFT & RIGHT OUTER SLEEVE TEXTURES (cylindrical wrap parallel to cuff!)
  const sW = 768;
  const sH = isHoodie ? 1408 : 768;
  const left = createFabricCanvas(sW, sH, color);
  const right = createFabricCanvas(sW, sH, color);

  const drawOnSleeve = (
    ctx: CanvasRenderingContext2D,
    side: -1 | 1,
    zone: 'left-sleeve' | 'right-sleeve'
  ) => {
    const presetX = side * (isHoodie ? 0.68 : 0.72);
    const presetY = isHoodie ? -0.15 : -0.32;
    const baseYFrac = isHoodie ? 0.28 : 0.62; // Just above T-shirt cuff / upper bicep on Hoodie!

    if (art && artZone === zone) {
      const cx = Math.max(sW * 0.24, Math.min(sW * 0.76, sW * 0.5 + (transform.x - presetX) * sW * 0.6));
      const cy = Math.max(
        sH * 0.16,
        Math.min(sH * 0.84, sH * (baseYFrac + (transform.y - presetY) * (isHoodie ? 0.52 : 0.45)))
      );
      const maxArtW = sW * 0.88;
      const maxArtH = sW * 0.88;
      const fit = Math.min(maxArtW / art.w, maxArtH / art.h) * Math.max(0.22, Math.min(0.72, transform.scale));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((transform.rotation * Math.PI) / 180);
      ctx.drawImage(art.src, (-art.w * fit) / 2, (-art.h * fit) / 2, art.w * fit, art.h * fit);
      ctx.restore();
    }

    if (transform.customText.trim() && textZone === zone) {
      const cx = Math.max(sW * 0.22, Math.min(sW * 0.78, sW * 0.5 + (transform.textX - presetX) * sW * 0.6));
      const cy = Math.max(
        sH * 0.16,
        Math.min(sH * 0.84, sH * (baseYFrac + (transform.textY - presetY) * (isHoodie ? 0.52 : 0.45)))
      );
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((transform.textRotation * Math.PI) / 180);
      drawStyledText3D(ctx, transform, isHoodie ? 2.15 : 1.95);
      ctx.restore();
    }
  };

  drawOnSleeve(left.ctx, -1, 'left-sleeve');
  drawOnSleeve(right.ctx, 1, 'right-sleeve');

  return {
    front: frontCanvas,
    leftSleeve: left.canvas,
    rightSleeve: right.canvas,
  };
}

/** Procedural cotton twill texture with authentic concentric baseball visor stitching */
export function buildVisorTwillTexture(baseHex = '#18191D', isDark = true): HTMLCanvasElement {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal cotton twill weave
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
  ctx.lineWidth = 1;
  for (let i = -H; i < W + H; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }

  // 6 crisp concentric horizontal stitch rows (mapped along visor radial V!)
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  [0.18, 0.31, 0.44, 0.57, 0.70, 0.84].forEach((vf) => {
    const y = vf * H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  });

  return c;
}

/** Procedural solid structured cotton-twill texture with panel seams & embroidered eyelets for Gorra Army rear crown */
export function buildArmyTwillTexture(baseHex = '#C8232C', isDark = true): HTMLCanvasElement {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  // Fine woven cotton-twill diagonal rib
  ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.03)';
  ctx.lineWidth = 1;
  for (let i = -H; i < W + H; i += 5) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }

  // 4-panel vertical tonal double-stitch seams across the rear crown
  [0.25, 0.5, 0.75].forEach((uf) => {
    const x = uf * W;
    ctx.strokeStyle = isDark ? 'rgba(0,0,0,0.22)' : 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 3;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    [-6, 6].forEach((dx) => {
      ctx.beginPath();
      ctx.moveTo(x + dx, 0);
      ctx.lineTo(x + dx, H);
      ctx.stroke();
    });
  });

  // Embroidered ventilation eyelets centered near upper-mid of each of the 4 solid cotton panels
  ctx.setLineDash([]);
  [0.125, 0.375, 0.625, 0.875].forEach((uf) => {
    const ex = uf * W;
    const ey = H * 0.42;
    ctx.beginPath();
    ctx.arc(ex, ey, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)';
    ctx.stroke();
  });

  return c;
}

/** Procedural breathable hex-mesh canvas texture for Trucker Cap rear panels */
export function buildTruckerMeshTexture(): HTMLCanvasElement {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#18191D';
  ctx.fillRect(0, 0, s, s);

  ctx.fillStyle = '#090A0C';
  const step = 16;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const ox = (y / step) % 2 === 0 ? 0 : step / 2;
      ctx.beginPath();
      ctx.arc((x + ox) % s, y + 6, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}
