type Vec3 = [number, number, number];

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function vSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vNorm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1e-9;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function vCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Exact affine-mapped textured triangle on HTML5 2D Canvas (Cramer's rule) with subtle anti-seam expansion */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const u1 = sx1 - sx0;
  const v1 = sy1 - sy0;
  const u2 = sx2 - sx0;
  const v2 = sy2 - sy0;
  const det = u1 * v2 - u2 * v1;
  if (Math.abs(det) < 1e-4) return;

  const x1 = dx1 - dx0;
  const y1 = dy1 - dy0;
  const x2 = dx2 - dx0;
  const y2 = dy2 - dy0;

  const a = (x1 * v2 - x2 * v1) / det;
  const b = (y1 * v2 - y2 * v1) / det;
  const c = (u1 * x2 - u2 * x1) / det;
  const d = (u1 * y2 - u2 * y1) / det;
  const e = dx0 - a * sx0 - c * sy0;
  const f = dy0 - b * sx0 - d * sy0;

  // Slightly expand clip triangle outward by 0.75px from centroid to eliminate subpixel anti-aliasing seams
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = (x: number, y: number): [number, number] => {
    const vx = x - cx;
    const vy = y - cy;
    const l = Math.hypot(vx, vy) || 1;
    return [x + (vx / l) * 0.75, y + (vy / l) * 0.75];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/** 3D Hanging Vertical Lanyard centerline + twisted teardrop top fold ("PLAY" reference geometry) */
function sampleHangingCurve(s: number): Vec3 {
  if (s < 0.36) {
    const t = s / 0.36;
    const x = -0.005 - 0.047 * Math.sin(t * Math.PI * 0.5);
    const y = 0.258 - 0.533 * t;
    const z = -0.006 + 0.040 * Math.sin(t * Math.PI * 0.5);
    return [x, y, z];
  }
  if (s <= 0.64) {
    const u = (s - 0.36) / 0.28;
    const ang = u * Math.PI;
    const x = -0.052 * Math.cos(ang) * (0.64 + 0.36 * Math.cos(ang) * Math.cos(ang));
    const y = -0.275 - 0.175 * Math.pow(Math.sin(ang), 0.92);
    const z = 0.034 - 0.132 * Math.pow(Math.sin(ang), 1.15);
    return [x, y, z];
  }
  const t = (s - 0.64) / 0.36;
  const x = 0.052 - 0.048 * (1 - Math.cos(t * Math.PI * 0.5));
  const y = -0.275 + 0.533 * t;
  const z = 0.034 + 0.022 * Math.sin(t * Math.PI);
  return [x, y, z];
}

function sampleHangingFrame(s: number): { P: Vec3; W: Vec3; N: Vec3 } {
  const eps = 0.002;
  const p0 = sampleHangingCurve(Math.max(0, s - eps));
  const p1 = sampleHangingCurve(Math.min(1, s + eps));
  const T = vNorm(vSub(p1, p0));

  let N_hint: Vec3;
  if (s < 0.36) {
    const k = smoothstep(0.65, 1, s / 0.36);
    N_hint = vNorm([-0.45 * k, -0.15 * k, 1 - 0.45 * k]);
  } else if (s <= 0.64) {
    const u = (s - 0.36) / 0.28;
    const ang = u * Math.PI;
    const nx = -0.58 * Math.cos(ang) * Math.sin(ang) * 2 - 0.45 * Math.cos(ang);
    const ny = -0.18 - 0.38 * Math.sin(ang);
    const nz = 0.55 * Math.cos(ang * 2) - 0.35 * Math.sin(ang);
    N_hint = vNorm([nx, ny, nz]);
  } else {
    const k = smoothstep(0, 0.35, (s - 0.64) / 0.36);
    N_hint = vNorm([0.45 * (1 - k), -0.15 * (1 - k), 0.55 + 0.45 * k]);
  }

  const W = vNorm(vCross(N_hint, T));
  const N = vNorm(vCross(T, W));
  return { P: sampleHangingCurve(s), W, N };
}

/** 3D Horizontal Sweeping Loop Close-Up ("GREEN STUFF WORLD" reference geometry!) */
function sampleCloseUpCurve(s: number): Vec3 {
  // s in [0..1]: top-right strap sweeping LEFT into a dramatic 3D teardrop fold, curving back & exiting bottom-right!
  if (s < 0.30) {
    const t = s / 0.30; // 0 (far top-right) -> 1 (entering upper curve of teardrop)
    const x = 0.48 - 0.52 * t;
    const y = -0.115 - 0.018 * Math.sin(t * Math.PI);
    const z = 0.06 + 0.03 * Math.sin(t * Math.PI * 0.5);
    return [x, y, z];
  }
  if (s <= 0.70) {
    // Sweeping 3D horizontal teardrop loop on the left!
    const u = (s - 0.30) / 0.40; // 0 (top-left) -> 0.5 (far left fold apex) -> 1 (bottom-left)
    const ang = u * Math.PI;     // 0 .. pi
    const x = -0.04 - 0.34 * Math.pow(Math.sin(ang), 0.88);
    const y = -0.115 * Math.cos(ang) * (0.86 + 0.14 * Math.cos(ang) * Math.cos(ang)) + 0.025 * Math.sin(ang);
    const z = 0.09 - 0.21 * Math.pow(Math.sin(ang), 1.05);
    return [x, y, z];
  }
  const t = (s - 0.70) / 0.30; // 0 (exiting bottom curve) -> 1 (far bottom-right)
  const x = -0.04 + 0.52 * t;
  const y = 0.115 + 0.025 * Math.sin(t * Math.PI * 0.65) - 0.03 * t;
  const z = 0.09 + 0.05 * Math.sin(t * Math.PI * 0.5);
  return [x, y, z];
}

function sampleCloseUpFrame(s: number): { P: Vec3; W: Vec3; N: Vec3 } {
  const eps = 0.002;
  const p0 = sampleCloseUpCurve(Math.max(0, s - eps));
  const p1 = sampleCloseUpCurve(Math.min(1, s + eps));
  const T = vNorm(vSub(p1, p0));

  let N_hint: Vec3;
  if (s < 0.30) {
    const k = smoothstep(0.5, 1, s / 0.30);
    N_hint = vNorm([-0.22 * k, -0.42 * k, 1 - 0.35 * k]);
  } else if (s <= 0.70) {
    const u = (s - 0.30) / 0.40;
    const ang = u * Math.PI;
    // Smooth 3D ribbon roll: top strap faces up-forward -> far left fold rolls back exposing shadowed inner wall -> bottom strap rolls cleanly forward!
    const nx = -0.26 - 0.45 * Math.sin(ang);
    const ny = -0.52 * Math.cos(ang) - 0.18 * Math.sin(ang * 2);
    const nz = 0.68 * Math.cos(ang * 2) - 0.22 * Math.sin(ang);
    N_hint = vNorm([nx, ny, nz]);
  } else {
    const k = smoothstep(0, 0.45, (s - 0.70) / 0.30);
    N_hint = vNorm([-0.15 * (1 - k), 0.38 * (1 - k), 0.62 + 0.38 * k]);
  }

  const W = vNorm(vCross(N_hint, T));
  const N = vNorm(vCross(T, W));
  return { P: sampleCloseUpCurve(s), W, N };
}

interface RibbonQuad {
  zAvg: number;
  p00: [number, number];
  p01: [number, number];
  p11: [number, number];
  p10: [number, number];
  sx0: number;
  sx1: number;
  darkness: number;
  highlight: number;
}

/**
 * Renders the Full Hanging 3D Lanyard (matching the PLAY reference photo!)
 * with true twisted teardrop neck fold + real photographed buckle & chrome clasp.
 */
export function render3DHangingLanyard(params: {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  ribbonTexture: HTMLCanvasElement;
  claspOnlyImg: HTMLImageElement;
  hardwareFullImg: HTMLImageElement;
  isFullWrap?: boolean;
}) {
  const { ctx, W, H, ribbonTexture, claspOnlyImg, isFullWrap = false } = params;
  const tw = ribbonTexture.width;
  const th = ribbonTexture.height;

  // Align cleanly inside 900x900 studio canvas
  const scaleFactor = H / 1150;
  const camDist = 2.4;
  const scalePx = 960 * scaleFactor * 0.94;
  const ox = W * 0.505;
  const oy = H * 0.49;

  const project = (p: Vec3): [number, number] => {
    const f = camDist / (camDist - p[2]);
    return [ox + p[0] * scalePx * f, oy + p[1] * scalePx * f];
  };

  const nSeg = 148;
  const lightDir = vNorm([-0.38, -0.42, 0.82]);
  const quads: RibbonQuad[] = [];

  for (let i = 0; i < nSeg; i++) {
    const s0 = i / nSeg;
    const s1 = (i + 1) / nSeg;
    const f0 = sampleHangingFrame(s0);
    const f1 = sampleHangingFrame(s1);

    const taper0 = 0.84 + 0.16 * smoothstep(0, 0.08, Math.min(s0, 1 - s0));
    const taper1 = 0.84 + 0.16 * smoothstep(0, 0.08, Math.min(s1, 1 - s1));
    const hw0 = 0.0375 * taper0;
    const hw1 = 0.0375 * taper1;

    const p00_3: Vec3 = [f0.P[0] - f0.W[0] * hw0, f0.P[1] - f0.W[1] * hw0, f0.P[2] - f0.W[2] * hw0];
    const p01_3: Vec3 = [f0.P[0] + f0.W[0] * hw0, f0.P[1] + f0.W[1] * hw0, f0.P[2] + f0.W[2] * hw0];
    const p11_3: Vec3 = [f1.P[0] + f1.W[0] * hw1, f1.P[1] + f1.W[1] * hw1, f1.P[2] + f1.W[2] * hw1];
    const p10_3: Vec3 = [f1.P[0] - f1.W[0] * hw1, f1.P[1] - f1.W[1] * hw1, f1.P[2] - f1.W[2] * hw1];

    const zAvg = (p00_3[2] + p01_3[2] + p11_3[2] + p10_3[2]) * 0.25;
    const sm = (s0 + s1) * 0.5;
    const ndotl = vDot(f0.N, lightDir);

    let darkness = 0;
    let highlight = 0;
    if (ndotl >= 0) {
      darkness = Math.max(0, (1 - ndotl) * 0.26);
      highlight = Math.max(0, (ndotl - 0.65) * 0.22);
    } else {
      // Inner shadowed wall of the 3D teardrop fold!
      darkness = 0.34 + (1 - Math.abs(ndotl)) * 0.24;
    }
    if (sm > 0.42 && sm < 0.58 && zAvg < -0.02) {
      darkness = Math.min(0.65, darkness + 0.14);
    }

    quads.push({
      zAvg,
      p00: project(p00_3),
      p01: project(p01_3),
      p11: project(p11_3),
      p10: project(p10_3),
      sx0: s0 * tw,
      sx1: s1 * tw,
      darkness,
      highlight,
    });
  }

  quads.sort((a, b) => a.zAvg - b.zAvg);

  // Render ribbon onto offscreen buffer first so we can cast a single soft realistic studio drop shadow!
  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = W;
  ribCanvas.height = H;
  const rctx = ribCanvas.getContext('2d')!;

  for (const q of quads) {
    drawTexturedTriangle(
      rctx,
      ribbonTexture,
      q.sx0,
      0,
      q.sx0,
      th,
      q.sx1,
      th,
      q.p00[0],
      q.p00[1],
      q.p01[0],
      q.p01[1],
      q.p11[0],
      q.p11[1]
    );
    drawTexturedTriangle(
      rctx,
      ribbonTexture,
      q.sx0,
      0,
      q.sx1,
      th,
      q.sx1,
      0,
      q.p00[0],
      q.p00[1],
      q.p11[0],
      q.p11[1],
      q.p10[0],
      q.p10[1]
    );

    if (q.darkness > 0.01 || q.highlight > 0.01) {
      rctx.save();
      rctx.beginPath();
      rctx.moveTo(q.p00[0], q.p00[1]);
      rctx.lineTo(q.p01[0], q.p01[1]);
      rctx.lineTo(q.p11[0], q.p11[1]);
      rctx.lineTo(q.p10[0], q.p10[1]);
      rctx.closePath();
      if (q.darkness > 0.01) {
        rctx.fillStyle = `rgba(10, 11, 15, ${q.darkness.toFixed(3)})`;
        rctx.fill();
      }
      if (q.highlight > 0.01) {
        rctx.fillStyle = `rgba(255, 255, 255, ${q.highlight.toFixed(3)})`;
        rctx.fill();
      }
      rctx.restore();
    }
  }

  // Draw hardware geometry position matching lanyard-blank.png
  const hwScale = 0.86 * scaleFactor * 0.94;
  const hwW = claspOnlyImg.naturalWidth * hwScale;
  const hwH = claspOnlyImg.naturalHeight * hwScale;
  const hwX = ox - hwW * 0.506;
  const hwY = oy + 0.258 * scalePx - hwH * 0.623;

  // Draw printed lower short strap right between black buckle & silver swivel clasp!
  const lowerW = hwW * 0.088;
  const lowerH = hwH * 0.105;
  const lowerX = hwX + hwW * 0.464;
  const lowerY = hwY + hwH * 0.72;
  rctx.save();
  rctx.beginPath();
  rctx.roundRect(lowerX, lowerY, lowerW, lowerH, 3);
  rctx.clip();
  // Rotate proportional slice of ribbonTexture vertically onto the lower short strap (matching exact scale of main strap!)
  rctx.translate(lowerX + lowerW / 2, lowerY + lowerH / 2);
  rctx.rotate(Math.PI / 2);
  const cropW = Math.min(tw * 0.16, th * (lowerH / Math.max(1, lowerW)) * 1.15);
  const cropCenter = isFullWrap ? tw * 0.5 : tw * 0.24;
  const cropX = Math.max(0, Math.min(tw - cropW, cropCenter - cropW / 2));
  rctx.drawImage(
    ribbonTexture,
    cropX,
    0,
    cropW,
    th,
    -lowerH / 2,
    -lowerW / 2,
    lowerH,
    lowerW
  );
  // Subtle lower loop satin sheen
  const lSheen = rctx.createLinearGradient(-lowerH / 2, 0, lowerH / 2, 0);
  lSheen.addColorStop(0, 'rgba(0,0,0,0.22)');
  lSheen.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  lSheen.addColorStop(1, 'rgba(0,0,0,0.20)');
  rctx.fillStyle = lSheen;
  rctx.fillRect(-lowerH / 2, -lowerW / 2, lowerH, lowerW);
  rctx.restore();

  // Draw ribbon + hardware onto main canvas with cohesive soft studio shadow
  ctx.save();
  ctx.shadowColor = 'rgba(11, 12, 14, 0.20)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 16;
  ctx.drawImage(ribCanvas, 0, 0);
  ctx.drawImage(claspOnlyImg, hwX, hwY, hwW, hwH);
  ctx.restore();
}

/**
 * Renders the Dramatic 3D Close-Up of the Center Fold ("GREEN STUFF WORLD" style!)
 * Shows the sweeping curved teardrop fold in 3D perspective with cast tabletop shadow.
 */
export function render3DFoldCloseUp(params: {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  ribbonTexture: HTMLCanvasElement;
}) {
  const { ctx, W, H, ribbonTexture } = params;
  const tw = ribbonTexture.width;
  const th = ribbonTexture.height;

  // Focus on the central 62% of the ribbon (so the center logo sits right in the dramatic 3D fold + flanking straps!)
  const camDist = 2.0;
  const scalePx = W * 0.96;
  const ox = W * 0.52;
  const oy = H * 0.50;

  const project = (p: Vec3): [number, number] => {
    const f = camDist / (camDist - p[2]);
    return [ox + p[0] * scalePx * f, oy + p[1] * scalePx * f];
  };

  const nSeg = 140;
  const halfW = 0.088;
  const lightDir = vNorm([-0.25, -0.58, 0.78]);
  const quads: RibbonQuad[] = [];

  for (let i = 0; i < nSeg; i++) {
    const s0 = i / nSeg;
    const s1 = (i + 1) / nSeg;
    const f0 = sampleCloseUpFrame(s0);
    const f1 = sampleCloseUpFrame(s1);

    const p00_3: Vec3 = [f0.P[0] - f0.W[0] * halfW, f0.P[1] - f0.W[1] * halfW, f0.P[2] - f0.W[2] * halfW];
    const p01_3: Vec3 = [f0.P[0] + f0.W[0] * halfW, f0.P[1] + f0.W[1] * halfW, f0.P[2] + f0.W[2] * halfW];
    const p11_3: Vec3 = [f1.P[0] + f1.W[0] * halfW, f1.P[1] + f1.W[1] * halfW, f1.P[2] + f1.W[2] * halfW];
    const p10_3: Vec3 = [f1.P[0] - f1.W[0] * halfW, f1.P[1] - f1.W[1] * halfW, f1.P[2] - f1.W[2] * halfW];

    const zAvg = (p00_3[2] + p01_3[2] + p11_3[2] + p10_3[2]) * 0.25;
    const sm = (s0 + s1) * 0.5;
    const ndotl = vDot(f0.N, lightDir);

    let darkness = 0;
    let highlight = 0;
    if (ndotl >= 0) {
      darkness = Math.max(0, (1 - ndotl) * 0.24);
      highlight = Math.max(0, (ndotl - 0.62) * 0.20);
    } else {
      // Rich shadowed inner curve of the 3D teardrop fold!
      darkness = 0.30 + (1 - Math.abs(ndotl)) * 0.26;
    }
    if (sm > 0.36 && sm < 0.64 && zAvg < 0.0) {
      darkness = Math.min(0.60, darkness + 0.12);
    }

    // Map central 64% of the ribbon (0.18..0.82) cleanly so PWR & CR & Menos Santos show HUGE and crisp!
    const uStart = 0.16 + s0 * 0.68;
    const uEnd = 0.16 + s1 * 0.68;

    quads.push({
      zAvg,
      p00: project(p00_3),
      p01: project(p01_3),
      p11: project(p11_3),
      p10: project(p10_3),
      sx0: uStart * tw,
      sx1: uEnd * tw,
      darkness,
      highlight,
    });
  }

  quads.sort((a, b) => a.zAvg - b.zAvg);

  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = W;
  ribCanvas.height = H;
  const rctx = ribCanvas.getContext('2d')!;

  for (const q of quads) {
    drawTexturedTriangle(
      rctx,
      ribbonTexture,
      q.sx0,
      0,
      q.sx0,
      th,
      q.sx1,
      th,
      q.p00[0],
      q.p00[1],
      q.p01[0],
      q.p01[1],
      q.p11[0],
      q.p11[1]
    );
    drawTexturedTriangle(
      rctx,
      ribbonTexture,
      q.sx0,
      0,
      q.sx1,
      th,
      q.sx1,
      0,
      q.p00[0],
      q.p00[1],
      q.p11[0],
      q.p11[1],
      q.p10[0],
      q.p10[1]
    );

    if (q.darkness > 0.01 || q.highlight > 0.01) {
      rctx.save();
      rctx.beginPath();
      rctx.moveTo(q.p00[0], q.p00[1]);
      rctx.lineTo(q.p01[0], q.p01[1]);
      rctx.lineTo(q.p11[0], q.p11[1]);
      rctx.lineTo(q.p10[0], q.p10[1]);
      rctx.closePath();
      if (q.darkness > 0.01) {
        rctx.fillStyle = `rgba(10, 11, 15, ${q.darkness.toFixed(3)})`;
        rctx.fill();
      }
      if (q.highlight > 0.01) {
        rctx.fillStyle = `rgba(255, 255, 255, ${q.highlight.toFixed(3)})`;
        rctx.fill();
      }
      rctx.restore();
    }
  }

  // Soft studio tabletop shadow beneath the sweeping 3D loop (just like GREEN STUFF WORLD!)
  ctx.save();
  ctx.shadowColor = 'rgba(11, 12, 14, 0.22)';
  ctx.shadowBlur = 38;
  ctx.shadowOffsetX = -6;
  ctx.shadowOffsetY = 26;
  ctx.drawImage(ribCanvas, 0, 0);
  ctx.restore();

  // Subtle editorial micro-caption at bottom right
  ctx.save();
  ctx.fillStyle = 'rgba(102, 104, 112, 0.8)';
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DETALLE 3D · DOBLEZ CENTRAL DEL CUELLO (ARRASTRÁ PARA DESLIZAR EL ARTE)', W / 2, H - 46);
  ctx.restore();
}
