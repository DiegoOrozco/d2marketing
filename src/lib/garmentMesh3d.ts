import * as THREE from 'three';
import { ProductColorOption } from '../data/products';

type Vec3 = [number, number, number];
type Quad = [number, number, number, number];

interface QuadMesh {
  verts: Vec3[];
  faces: Quad[];
}

/**
 * True Catmull-Clark Subdivision Surface step on an all-quad open manifold mesh.
 * Produces C2-smooth organic ghost-mannequin apparel geometry (zero sharp seams, zero creases!).
 */
function catmullClarkStep(mesh: QuadMesh): QuadMesh {
  const { verts, faces } = mesh;
  const nV = verts.length;
  const nF = faces.length;

  // 1. Face centroids
  const facePts: Vec3[] = new Array(nF);
  for (let fi = 0; fi < nF; fi++) {
    const f = faces[fi];
    const v0 = verts[f[0]];
    const v1 = verts[f[1]];
    const v2 = verts[f[2]];
    const v3 = verts[f[3]];
    facePts[fi] = [
      (v0[0] + v1[0] + v2[0] + v3[0]) * 0.25,
      (v0[1] + v1[1] + v2[1] + v3[1]) * 0.25,
      (v0[2] + v1[2] + v2[2] + v3[2]) * 0.25,
    ];
  }

  // 2. Edge & vertex adjacency
  const edgeFaces = new Map<string, number[]>();
  const edgeVerts = new Map<string, [number, number]>();
  const vertFaces: number[][] = Array.from({ length: nV }, () => []);
  const vertEdges: Set<string>[] = Array.from({ length: nV }, () => new Set<string>());

  const edgeKey = (a: number, b: number) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  for (let fi = 0; fi < nF; fi++) {
    const f = faces[fi];
    for (let i = 0; i < 4; i++) {
      const a = f[i];
      const b = f[(i + 1) & 3];
      vertFaces[a].push(fi);
      const key = edgeKey(a, b);
      let list = edgeFaces.get(key);
      if (!list) {
        list = [];
        edgeFaces.set(key, list);
        edgeVerts.set(key, a < b ? [a, b] : [b, a]);
      }
      list.push(fi);
      vertEdges[a].add(key);
      vertEdges[b].add(key);
    }
  }

  // 3. Edge points & boundary detection
  const edgeIndex = new Map<string, number>();
  const edgePts: Vec3[] = [];
  const boundaryEdges = new Set<string>();

  edgeFaces.forEach((flist, key) => {
    const [a, b] = edgeVerts.get(key)!;
    const va = verts[a];
    const vb = verts[b];
    edgeIndex.set(key, nV + nF + edgePts.length);
    if (flist.length === 2) {
      const f0 = facePts[flist[0]];
      const f1 = facePts[flist[1]];
      edgePts.push([
        (va[0] + vb[0] + f0[0] + f1[0]) * 0.25,
        (va[1] + vb[1] + f0[1] + f1[1]) * 0.25,
        (va[2] + vb[2] + f0[2] + f1[2]) * 0.25,
      ]);
    } else {
      boundaryEdges.add(key);
      edgePts.push([
        (va[0] + vb[0]) * 0.5,
        (va[1] + vb[1]) * 0.5,
        (va[2] + vb[2]) * 0.5,
      ]);
    }
  });

  // 4. Updated original vertices (interior Catmull-Clark + smooth boundary curve rule)
  const newVerts: Vec3[] = new Array(nV);
  for (let vi = 0; vi < nV; vi++) {
    const v = verts[vi];
    const bNeighbors: number[] = [];
    vertEdges[vi].forEach((key) => {
      if (boundaryEdges.has(key)) {
        const [a, b] = edgeVerts.get(key)!;
        bNeighbors.push(a === vi ? b : a);
      }
    });

    if (bNeighbors.length === 2) {
      const n0 = verts[bNeighbors[0]];
      const n1 = verts[bNeighbors[1]];
      newVerts[vi] = [
        (n0[0] + 6 * v[0] + n1[0]) / 8,
        (n0[1] + 6 * v[1] + n1[1]) / 8,
        (n0[2] + 6 * v[2] + n1[2]) / 8,
      ];
    } else if (bNeighbors.length > 0) {
      newVerts[vi] = [v[0], v[1], v[2]];
    } else {
      const fList = vertFaces[vi];
      const n = fList.length;
      if (n === 0) {
        newVerts[vi] = [v[0], v[1], v[2]];
        continue;
      }
      let fx = 0, fy = 0, fz = 0;
      for (let k = 0; k < n; k++) {
        const fp = facePts[fList[k]];
        fx += fp[0]; fy += fp[1]; fz += fp[2];
      }
      fx /= n; fy /= n; fz /= n;

      let rx = 0, ry = 0, rz = 0;
      const eCount = vertEdges[vi].size;
      vertEdges[vi].forEach((key) => {
        const [a, b] = edgeVerts.get(key)!;
        rx += (verts[a][0] + verts[b][0]) * 0.5;
        ry += (verts[a][1] + verts[b][1]) * 0.5;
        rz += (verts[a][2] + verts[b][2]) * 0.5;
      });
      rx /= eCount; ry /= eCount; rz /= eCount;

      newVerts[vi] = [
        (fx + 2 * rx + (n - 3) * v[0]) / n,
        (fy + 2 * ry + (n - 3) * v[1]) / n,
        (fz + 2 * rz + (n - 3) * v[2]) / n,
      ];
    }
  }

  const allVerts = newVerts.concat(facePts, edgePts);

  // 5. Subdivided quad faces (preserving exact outward winding order)
  const newFaces: Quad[] = new Array(nF * 4);
  let outIdx = 0;
  for (let fi = 0; fi < nF; fi++) {
    const f = faces[fi];
    const fp = nV + fi;
    for (let i = 0; i < 4; i++) {
      const vc = f[i];
      const vn = f[(i + 1) & 3];
      const vp = f[(i + 3) & 3];
      const en = edgeIndex.get(edgeKey(vc, vn))!;
      const ep = edgeIndex.get(edgeKey(vp, vc))!;
      newFaces[outIdx++] = [vc, en, fp, ep];
    }
  }

  return { verts: allVerts, faces: newFaces };
}

function subdivideQuadMesh(mesh: QuadMesh, levels: number): QuadMesh {
  let cur = mesh;
  for (let l = 0; l < levels; l++) {
    cur = catmullClarkStep(cur);
  }
  return cur;
}

/**
 * Builds the all-quad Ghost-Mannequin T-Shirt / Hoodie torso+shoulders+sleeves+collar control cage.
 * Verified across Front, 3/4, Side, and Back views: zero creases, zero shoulder ledges, zero seams!
 */
function buildGarmentBodyCage(isHoodie: boolean): QuadMesh {
  const verts: Vec3[] = [];
  const faces: Quad[] = [];
  const addV = (x: number, y: number, z: number): number => {
    verts.push([x, y, z]);
    return verts.length - 1;
  };

  // 12-gon horizontal torso profile (CCW viewed from +Y -> guaranteed outward normals!)
  const angles12: Array<[number, number]> = [
    [0.0, 1.0],
    [0.42, 0.96],
    [0.78, 0.76],
    [1.0, 0.0],
    [0.78, -0.76],
    [0.42, -0.96],
    [0.0, -1.0],
    [-0.42, -0.96],
    [-0.78, -0.76],
    [-1.0, 0.0],
    [-0.78, 0.76],
    [-0.42, 0.96],
  ];

  const sW = isHoodie ? 1.07 : 1.0;
  const sD = isHoodie ? 1.15 : 1.0;

  const torsoSpecs: Array<[number, number, number, number]> = [
    [-1.32, (isHoodie ? 0.82 : 0.88) * sW, 0.35 * sD, 0.34 * sD], // R0: bottom hem / cinched hoodie waistband
    [-1.12, (isHoodie ? 0.90 : 0.87) * sW, 0.39 * sD, 0.36 * sD], // R1: lower torso / above waistband
    [-0.52, 0.88 * sW, 0.42 * sD, 0.38 * sD], // R2: mid waist
    [0.30, 0.93 * sW, 0.44 * sD, 0.40 * sD], // R3: armpit level
    [0.72, 0.96 * sW, 0.42 * sD, 0.40 * sD], // R4: mid armhole
    [1.06, 0.96 * sW, 0.30 * sD, 0.30 * sD], // R5: athletic shoulder top level
  ];

  const rings: Array<Array<number | null>> = [];
  for (let rIdx = 0; rIdx < torsoSpecs.length; rIdx++) {
    const [y, rx, rzf, rzb] = torsoSpecs[rIdx];
    const ring: Array<number | null> = [];
    for (let k = 0; k < 12; k++) {
      // Omit side-center vertices at R4 so left & right 8-gon armholes stay cleanly open!
      if (rIdx === 4 && (k === 3 || k === 9)) {
        ring.push(null);
        continue;
      }
      const [ax, az] = angles12[k];
      const rz = az >= 0 ? rzf : rzb;
      let vy = y;
      if (rIdx === 5) {
        if (k === 3 || k === 9) vy = isHoodie ? 1.02 : 1.04;
        else if (k === 2 || k === 4 || k === 8 || k === 10) vy = isHoodie ? 1.07 : 1.09;
        else if (k === 0 || k === 1 || k === 11) vy = isHoodie ? 1.00 : 0.96;
        else vy = 1.20;
      }
      ring.push(addV(ax * rx, vy, az * rz));
    }
    rings.push(ring);
  }

  const R = (r: number, k: number) => rings[r][k] as number;

  // Lower torso R0 -> R3
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 12; k++) {
      const kn = (k + 1) % 12;
      faces.push([R(r, k), R(r, kn), R(r + 1, kn), R(r + 1, k)]);
    }
  }
  // Upper torso R3 -> R5 skipping left/right armholes
  for (const r of [3, 4]) {
    for (let k = 0; k < 12; k++) {
      if (k === 2 || k === 3 || k === 8 || k === 9) continue;
      const kn = (k + 1) % 12;
      faces.push([R(r, k), R(r, kn), R(r + 1, kn), R(r + 1, k)]);
    }
  }

  // Wide, relaxed anatomical Crew-Neck / Hoodie Neckline Ring N[0..7]
  const neckRx = isHoodie ? 0.45 : 0.43;
  const neckRz = isHoodie ? 0.31 : 0.28;
  const neckYFront = isHoodie ? 1.00 : 0.95;
  const neckYSide = 1.23;
  const neckYBack = 1.26;

  const N = [
    addV(0.0, neckYFront, neckRz),
    addV(neckRx * 0.72, neckYFront + 0.11, neckRz * 0.72),
    addV(neckRx, neckYSide, 0.0),
    addV(neckRx * 0.72, neckYBack - 0.01, -neckRz * 0.72),
    addV(0.0, neckYBack, -neckRz),
    addV(-neckRx * 0.72, neckYBack - 0.01, -neckRz * 0.72),
    addV(-neckRx, neckYSide, 0.0),
    addV(-neckRx * 0.72, neckYFront + 0.11, neckRz * 0.72),
  ];

  // Smooth anatomical trapezius / shoulder cap midpoints
  const shMidR = addV(0.74 * sW, 1.18, 0.0);
  const shMidL = addV(-0.74 * sW, 1.18, 0.0);

  // Front chest -> neck
  faces.push([R(5, 11), R(5, 0), N[0], N[7]]);
  faces.push([R(5, 0), R(5, 1), N[1], N[0]]);
  // Right 2x2 all-quad rounded shoulder cap
  faces.push([R(5, 1), R(5, 2), shMidR, N[1]]);
  faces.push([shMidR, R(5, 2), R(5, 3), R(5, 4)]);
  faces.push([shMidR, R(5, 4), R(5, 5), N[3]]);
  faces.push([N[1], shMidR, N[3], N[2]]);
  // Upper back -> neck
  faces.push([R(5, 5), R(5, 6), N[4], N[3]]);
  faces.push([R(5, 6), R(5, 7), N[5], N[4]]);
  // Left 2x2 all-quad rounded shoulder cap
  faces.push([R(5, 7), R(5, 8), shMidL, N[5]]);
  faces.push([shMidL, R(5, 8), R(5, 9), R(5, 10)]);
  faces.push([shMidL, R(5, 10), R(5, 11), N[7]]);
  faces.push([N[5], shMidL, N[7], N[6]]);

  // Seamless 8-gon sleeves extruded directly from the open torso armhole rings!
  const rightArmRing = [R(5, 3), R(5, 2), R(4, 2), R(3, 2), R(3, 3), R(3, 4), R(4, 4), R(5, 4)];
  const leftArmRing = [R(5, 9), R(5, 8), R(4, 8), R(3, 8), R(3, 9), R(3, 10), R(4, 10), R(5, 10)];

  const sideDefs: Array<[1 | -1, number[]]> = [
    [1, rightArmRing],
    [-1, leftArmRing],
  ];

  for (const [side, startRing] of sideDefs) {
    const ringUV: Array<[number, number]> =
      side === 1
        ? [
            [1, 0],
            [0.71, 0.71],
            [0, 1],
            [-0.71, 0.71],
            [-1, 0],
            [-0.71, -0.71],
            [0, -1],
            [0.71, -0.71],
          ]
        : [
            [1, 0],
            [0.71, -0.71],
            [0, -1],
            [-0.71, -0.71],
            [-1, 0],
            [-0.71, 0.71],
            [0, 1],
            [0.71, 0.71],
          ];

    const stations: Array<[number, number, number, number, number, number, number]> = !isHoodie
      ? [
          [side * 1.13, 0.63, 0.01, 0.30, 0.27, 0.56, -0.83],
          [side * 1.30, 0.38, 0.01, 0.26, 0.24, 0.54, -0.84],
          [side * 1.44, 0.16, 0.01, 0.24, 0.22, 0.54, -0.84],
          [side * 1.42, 0.17, 0.01, 0.20, 0.18, 0.54, -0.84],
        ]
      : [
          [side * 1.16, 0.58, 0.01, 0.36, 0.33, 0.42, -0.91],
          [side * 1.30, 0.14, 0.02, 0.32, 0.30, 0.28, -0.96],
          [side * 1.38, -0.38, 0.04, 0.28, 0.26, 0.20, -0.98],
          [side * 1.44, -0.86, 0.05, 0.26, 0.24, 0.18, -0.98],
          [side * 1.46, -1.03, 0.06, 0.19, 0.18, 0.16, -0.99],
          [side * 1.47, -1.16, 0.06, 0.18, 0.17, 0.16, -0.99],
          [side * 1.46, -1.15, 0.06, 0.15, 0.14, 0.16, -0.99],
        ];

    let prevRing = startRing;
    for (const [cx, cy, cz, ru, rz, ax, ay] of stations) {
      let upx = -ay * side;
      let upy = Math.abs(ax);
      const ul = Math.hypot(upx, upy) || 1;
      upx /= ul;
      upy /= ul;
      const curRing = ringUV.map(([cu, cs]) =>
        addV(cx + upx * cu * ru, cy + upy * cu * ru, cz + cs * rz)
      );
      for (let i = 0; i < 8; i++) {
        const inext = (i + 1) % 8;
        faces.push([prevRing[i], prevRing[inext], curRing[inext], curRing[i]]);
      }
      prevRing = curRing;
    }
  }

  // Turned-in low-profile crew-neck rib collar (tucked cleanly down inside hood on hoodies so no bar shows through!)
  const collarUp = N.map((vi) =>
    addV(
      verts[vi][0] * (isHoodie ? 0.90 : 0.96),
      verts[vi][1] + (isHoodie ? -0.05 : 0.055),
      verts[vi][2] * (isHoodie ? 0.90 : 0.96)
    )
  );
  const collarIn = N.map((vi) =>
    addV(
      verts[vi][0] * (isHoodie ? 0.86 : 0.91),
      verts[vi][1] + (isHoodie ? -0.09 : 0.040),
      verts[vi][2] * (isHoodie ? 0.86 : 0.91)
    )
  );
  const collarDn = N.map((vi) =>
    addV(
      verts[vi][0] * (isHoodie ? 0.86 : 0.91),
      verts[vi][1] - (isHoodie ? 0.13 : 0.055),
      verts[vi][2] * (isHoodie ? 0.86 : 0.91)
    )
  );
  let prevCol = N;
  for (const nxt of [collarUp, collarIn, collarDn]) {
    for (let i = 0; i < 8; i++) {
      const inext = (i + 1) % 8;
      faces.push([prevCol[i], prevCol[inext], nxt[inext], nxt[i]]);
    }
    prevCol = nxt;
  }

  // Turned-in bottom hem lip (solid fabric edge thickness!)
  const hemIn = Array.from({ length: 12 }, (_, k) => {
    const v = verts[R(0, k)];
    return addV(v[0] * 0.96, v[1] + 0.03, v[2] * 0.94);
  });
  for (let k = 0; k < 12; k++) {
    const kn = (k + 1) % 12;
    faces.push([R(0, kn), R(0, k), hemIn[k], hemIn[kn]]);
  }

  return { verts, faces };
}

/**
 * Closed, softly draped heavyweight streetwear hood (Catmull-Clark all-quad control cage).
 * Matches hoodie-blank.png from front AND drapes naturally over the upper back from side/back!
 */
function buildDrapedHoodCage(): QuadMesh {
  const verts: Vec3[] = [];
  const faces: Quad[] = [];
  const addV = (p: Vec3): number => {
    verts.push([p[0], p[1], p[2]]);
    return verts.length - 1;
  };

  const outerGrid: Vec3[][] = [
    // j=0: inner plush rolled fleece rim tucked smoothly inside the hood opening
    [
      [0.04, 0.96, 0.28],
      [0.40, 1.20, 0.09],
      [0.47, 1.44, -0.11],
      [0.0, 1.47, -0.25],
      [-0.47, 1.44, -0.11],
      [-0.40, 1.20, 0.09],
      [-0.04, 0.96, 0.28],
    ],
    // j=1: front outer crossover framing rim
    [
      [0.06, 0.99, 0.35],
      [0.48, 1.24, 0.17],
      [0.54, 1.50, -0.05],
      [0.0, 1.53, -0.20],
      [-0.54, 1.50, -0.05],
      [-0.48, 1.24, 0.17],
      [-0.06, 0.99, 0.35],
    ],
    // j=2: mid hood arching softly behind neck
    [
      [0.28, 1.08, 0.10],
      [0.54, 1.26, -0.16],
      [0.54, 1.42, -0.42],
      [0.0, 1.43, -0.56],
      [-0.54, 1.42, -0.42],
      [-0.54, 1.26, -0.16],
      [-0.28, 1.08, 0.10],
    ],
    // j=3: upper-back draped pouch
    [
      [0.36, 1.15, -0.24],
      [0.48, 1.06, -0.48],
      [0.40, 1.06, -0.66],
      [0.0, 1.04, -0.72],
      [-0.40, 1.06, -0.66],
      [-0.48, 1.06, -0.48],
      [-0.36, 1.15, -0.24],
    ],
    // j=4: lower draped tail resting softly on shoulder blades
    [
      [0.24, 1.06, -0.35],
      [0.28, 0.84, -0.50],
      [0.18, 0.78, -0.58],
      [0.0, 0.75, -0.60],
      [-0.18, 0.78, -0.58],
      [-0.28, 0.84, -0.50],
      [-0.24, 1.06, -0.35],
    ],
    // j=5: tucked flush against upper back (watertight closed pouch!)
    [
      [0.16, 1.02, -0.33],
      [0.18, 0.86, -0.38],
      [0.10, 0.82, -0.40],
      [0.0, 0.80, -0.40],
      [-0.10, 0.82, -0.40],
      [-0.18, 0.86, -0.38],
      [-0.16, 1.02, -0.33],
    ],
  ];

  const gridIds = outerGrid.map((row) => row.map(addV));
  for (let j = 0; j < gridIds.length - 1; j++) {
    for (let i = 0; i < gridIds[0].length - 1; i++) {
      faces.push([gridIds[j][i], gridIds[j + 1][i], gridIds[j + 1][i + 1], gridIds[j][i + 1]]);
    }
  }
  return { verts, faces };
}

/** Tailored 3D Kangaroo Pocket (Catmull-Clark quad cage) with clear relief standing proudly off the hoodie belly */
function buildKangarooPocketCage(): QuadMesh {
  const verts: Vec3[] = [];
  const faces: Quad[] = [];
  const addV = (x: number, y: number, z: number): number => {
    verts.push([x, y, z]);
    return verts.length - 1;
  };

  // Authentic trapezoidal hoodie pocket: wider at bottom (0.62) tapering up to top opening (0.40)
  // Notice belly surface Z is ~0.44..0.48 at center, so pocket protrudes cleanly to ~0.53..0.55!
  const rows: Array<[number, number, number, number]> = [
    [-1.12, 0.63, 0.43, 0.50], // bottom sewn edge right above ribbed waistband
    [-0.90, 0.58, 0.46, 0.56], // lower pocket belly
    [-0.64, 0.48, 0.48, 0.57], // upper pocket belly
    [-0.45, 0.41, 0.47, 0.52], // top sewn horizontal border
  ];
  const xsNorm = [-1.0, -0.84, -0.40, 0.40, 0.84, 1.0];

  const g = rows.map(([y, hw, ze, zp], rIdx) => {
    const isTB = rIdx === 0 || rIdx === rows.length - 1;
    return xsNorm.map((xn) => {
      const isLR = Math.abs(xn) > 0.95;
      const bellyCurve = Math.sqrt(Math.max(0.22, 1.0 - Math.pow((xn * hw) / 1.02, 2)));
      const z = (isTB || isLR ? ze : zp) * bellyCurve + (isTB || isLR ? 0.005 : 0.025);
      return addV(xn * hw, y, z);
    });
  });

  for (let j = 0; j < g.length - 1; j++) {
    for (let i = 0; i < g[0].length - 1; i++) {
      faces.push([g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]]);
    }
  }
  return { verts, faces };
}

/** Converts a subdivided QuadMesh into a smooth Three.js BufferGeometry with optional 4-Zone Seamless Garment UV split (Front Torso + Solid + Left Outer Sleeve + Right Outer Sleeve) */
function quadMeshToThreeGeometry(
  mesh: QuadMesh,
  options?: {
    splitFrontPrintZone?: boolean;
    isHoodie?: boolean;
    addSubtleClothDrape?: boolean;
  }
): THREE.BufferGeometry {
  const { verts, faces } = mesh;
  const nV = verts.length;
  const isHoodie = Boolean(options?.isHoodie);
  const splitZones = Boolean(options?.splitFrontPrintZone);

  // 1. Apply optional cloth drape to welded positions first
  const finalVerts: Vec3[] = new Array(nV);
  for (let i = 0; i < nV; i++) {
    let [x, y, z] = verts[i];
    if (options?.addSubtleClothDrape && Math.abs(x) < 0.88 && y > -1.24 && y < 0.80) {
      const env = Math.sin(((y - -1.24) / 2.04) * Math.PI) * Math.max(0, 1 - (x / 0.88) ** 2);
      const ripple = (0.008 * Math.sin(x * 7.5 + y * 3.4) + 0.005 * Math.cos(x * 11.0 - y * 2.2)) * env;
      z += Math.sign(z || 1) * ripple;
    }
    finalVerts[i] = [x, y, z];
  }

  // 2. Simple single-material path (hood, pocket, etc.)
  if (!splitZones) {
    const positions = new Float32Array(nV * 3);
    const uvs = new Float32Array(nV * 2);
    for (let i = 0; i < nV; i++) {
      const [x, y, z] = finalVerts[i];
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      uvs[i * 2] = 0.5 + x / 3.08;
      uvs[i * 2 + 1] = (y + 1.34) / 2.66;
    }
    const indices: number[] = [];
    for (let fi = 0; fi < faces.length; fi++) {
      const [a, b, c, d] = faces[fi];
      indices.push(a, b, c, a, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // 3. Pre-compute welded smooth vertex normals across the entire garment FIRST!
  //    Copying these welded normals into all 4 UV material groups guarantees 100% invisible shading transitions!
  const smoothNorms: Vec3[] = Array.from({ length: nV }, () => [0, 0, 0]);
  const faceNorms: Vec3[] = new Array(faces.length);
  for (let fi = 0; fi < faces.length; fi++) {
    const [a, b, c, d] = faces[fi];
    const va = finalVerts[a], vb = finalVerts[b], vc = finalVerts[c], vd = finalVerts[d];
    const e1x = vc[0] - va[0], e1y = vc[1] - va[1], e1z = vc[2] - va[2];
    const e2x = vd[0] - vb[0], e2y = vd[1] - vb[1], e2z = vd[2] - vb[2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz) || 1;
    const ux = nx / len, uy = ny / len, uz = nz / len;
    faceNorms[fi] = [ux, uy, uz];
    for (const vi of [a, b, c, d]) {
      smoothNorms[vi][0] += nx;
      smoothNorms[vi][1] += ny;
      smoothNorms[vi][2] += nz;
    }
  }
  for (let i = 0; i < nV; i++) {
    const [nx, ny, nz] = smoothNorms[i];
    const len = Math.hypot(nx, ny, nz) || 1;
    smoothNorms[i] = [nx / len, ny / len, nz / len];
  }

  // 4. Sleeve axis parameters (parallel to arm & cuff ring so outer sleeve text is 100% parallel to the hem!)
  const sleeveAx = isHoodie ? 0.20 : 0.54;
  const sleeveAy = isHoodie ? -0.98 : -0.84;
  const sleeveStartX = isHoodie ? 1.00 : 0.94;
  const sleeveSMin = isHoodie ? -1.10 : -0.64;
  const sleeveSMax = isHoodie ? 0.66 : 0.20;
  const sleeveSSpan = sleeveSMax - sleeveSMin; // 1.76 hoodie, 0.84 tshirt
  const sleeveR = isHoodie ? 0.30 : 0.26;
  const sleeveSpanU = isHoodie ? 0.96 : 0.84;

  // Front torso planar UV params (1440 x 1244 exact 1:1 with 2D mockup)
  const uvSpanX = isHoodie ? 3.24 : 3.08;
  const yBottom = -1.34;
  const yTop = 1.32;

  // 5. Partition faces into 4 material groups:
  //    0 = Front Torso, 1 = Solid Fabric (Back/Collar/Inner), 2 = Left Outer Sleeve (-X), 3 = Right Outer Sleeve (+X)
  const buckets: Quad[][] = [[], [], [], []];

  for (let fi = 0; fi < faces.length; fi++) {
    const q = faces[fi];
    const va = finalVerts[q[0]], vb = finalVerts[q[1]], vc = finalVerts[q[2]], vd = finalVerts[q[3]];
    const cx = (va[0] + vb[0] + vc[0] + vd[0]) * 0.25;
    const cy = (va[1] + vb[1] + vc[1] + vd[1]) * 0.25;
    const cz = (va[2] + vb[2] + vc[2] + vd[2]) * 0.25;
    const [fnx, fny, fnz] = faceNorms[fi];

    if (Math.abs(cx) > sleeveStartX) {
      const side: -1 | 1 = cx < 0 ? -1 : 1;
      const outX = side * -sleeveAy; // +side * 0.84 (tshirt) or +side * 0.98 (hoodie)
      const outY = sleeveAx;         // +0.54 (tshirt) or +0.20 (hoodie)
      const nOut = fnx * outX + fny * outY;
      const s = cx * (-side * sleeveAx) + cy * (-sleeveAy);

      if (nOut > 0.10 && s > sleeveSMin + 0.01 && s < sleeveSMax - 0.01) {
        buckets[side === -1 ? 2 : 3].push(q);
        continue;
      }
    }

    const isFrontTorso =
      Math.abs(cx) <= sleeveStartX + 0.02 &&
      cz > 0.02 &&
      fnz > 0.12 &&
      cy > -1.30 &&
      cy < 1.12;

    if (isFrontTorso) {
      buckets[0].push(q);
    } else {
      buckets[1].push(q);
    }
  }

  // 6. Emit compact per-group vertices with dedicated distortion-free UVs & shared welded smooth normals
  const outPositions: number[] = [];
  const outNormals: number[] = [];
  const outUvs: number[] = [];
  const outIndices: number[] = [];
  const groupRanges: Array<{ start: number; count: number; matIndex: number }> = [];

  for (let matIndex = 0; matIndex < 4; matIndex++) {
    const groupFaces = buckets[matIndex];
    const start = outIndices.length;
    const localMap = new Map<number, number>();

    const getLocalVertex = (origVi: number): number => {
      const existing = localMap.get(origVi);
      if (existing !== undefined) return existing;

      const idx = outPositions.length / 3;
      const [x, y, z] = finalVerts[origVi];
      const [nx, ny, nz] = smoothNorms[origVi];
      outPositions.push(x, y, z);
      outNormals.push(nx, ny, nz);

      if (matIndex === 2 || matIndex === 3) {
        const side: -1 | 1 = matIndex === 2 ? -1 : 1;
        const outX = side * -sleeveAy;
        const outY = sleeveAx;
        const vnOut = Math.max(0.05, nx * outX + ny * outY);
        const ang = Math.atan2(nz, vnOut);
        const s = x * (-side * sleeveAx) + y * (-sleeveAy);
        const u = 0.5 + (-side) * ((ang * sleeveR) / sleeveSpanU);
        const v = (s - sleeveSMin) / sleeveSSpan;
        outUvs.push(u, v);
      } else {
        outUvs.push(0.5 + x / uvSpanX, (y - yBottom) / (yTop - yBottom));
      }

      localMap.set(origVi, idx);
      return idx;
    };

    for (let i = 0; i < groupFaces.length; i++) {
      const [a, b, c, d] = groupFaces[i];
      const ia = getLocalVertex(a);
      const ib = getLocalVertex(b);
      const ic = getLocalVertex(c);
      const id = getLocalVertex(d);
      outIndices.push(ia, ib, ic, ia, ic, id);
    }

    groupRanges.push({ start, count: outIndices.length - start, matIndex });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(outNormals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(outUvs, 2));
  geo.setIndex(outIndices);
  geo.clearGroups();
  for (const g of groupRanges) {
    if (g.count > 0) {
      geo.addGroup(g.start, g.count, g.matIndex);
    }
  }
  return geo;
}

// Memoize the base subdivided quad topologies (identical across color/artwork changes -> instant texture updates!)
let cachedTshirtBody: QuadMesh | null = null;
let cachedHoodieBody: QuadMesh | null = null;
let cachedHoodieHood: QuadMesh | null = null;
let cachedHoodiePocket: QuadMesh | null = null;

function getSubdividedGarmentMeshes(isHoodie: boolean) {
  if (!isHoodie) {
    if (!cachedTshirtBody) {
      cachedTshirtBody = subdivideQuadMesh(buildGarmentBodyCage(false), 3);
    }
    return { body: cachedTshirtBody, hood: null, pocket: null };
  }
  if (!cachedHoodieBody) {
    cachedHoodieBody = subdivideQuadMesh(buildGarmentBodyCage(true), 3);
    cachedHoodieHood = subdivideQuadMesh(buildDrapedHoodCage(), 3);
    cachedHoodiePocket = subdivideQuadMesh(buildKangarooPocketCage(), 3);
  }
  return {
    body: cachedHoodieBody,
    hood: cachedHoodieHood!,
    pocket: cachedHoodiePocket!,
  };
}

/**
 * Builds a studio-sculpted Catmull-Clark 3D T-Shirt or Heavyweight Hoodie for Product3DViewer.
 * - Single watertight ghost-mannequin manifold (zero creases, zero shoulder ledges, zero seams!)
 * - Pure distortion-free front chest UV projection matching 2D mockup 1:1
 * - Closed softly-draped streetwear hood + beveled kangaroo pocket on hoodies
 */
export function buildTailored3DGarment(
  frontTex: THREE.CanvasTexture,
  color: ProductColorOption,
  isHoodie: boolean,
  leftSleeveTex?: THREE.CanvasTexture,
  rightSleeveTex?: THREE.CanvasTexture,
  isPolo = false
): THREE.Group {
  const group = new THREE.Group();

  const fabricColor = new THREE.Color(color.hex || '#FFFFFF');
  const innerShade = fabricColor.clone().multiplyScalar(0.54);
  const pocketShade = color.isDark
    ? fabricColor.clone().offsetHSL(0, 0, 0.02)
    : fabricColor.clone().multiplyScalar(0.975);
  const stitchColor = color.isDark
    ? fabricColor.clone().offsetHSL(0, 0, 0.16)
    : fabricColor.clone().multiplyScalar(0.76);
  const slitShadowColor = color.isDark
    ? new THREE.Color('#060708')
    : fabricColor.clone().multiplyScalar(0.55);

  const fabricRoughness = isHoodie ? 0.91 : 0.87;

  // Low envMapIntensity (0.26) keeps cotton/fleece matte & faithful to exact 2D colors (prevents HDRI white blowout!)
  const frontPrintedMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: fabricRoughness,
    metalness: 0.0,
    envMapIntensity: 0.26,
    side: THREE.FrontSide,
  });

  const solidMat = new THREE.MeshStandardMaterial({
    color: fabricColor,
    roughness: fabricRoughness,
    metalness: 0.0,
    envMapIntensity: 0.26,
    side: THREE.FrontSide,
  });

  const leftSleeveMat = leftSleeveTex
    ? new THREE.MeshStandardMaterial({
        map: leftSleeveTex,
        roughness: fabricRoughness,
        metalness: 0.0,
        envMapIntensity: 0.26,
        side: THREE.FrontSide,
      })
    : solidMat;

  const rightSleeveMat = rightSleeveTex
    ? new THREE.MeshStandardMaterial({
        map: rightSleeveTex,
        roughness: fabricRoughness,
        metalness: 0.0,
        envMapIntensity: 0.26,
        side: THREE.FrontSide,
      })
    : solidMat;

  const pocketMat = new THREE.MeshStandardMaterial({
    color: pocketShade,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.24,
    side: THREE.FrontSide,
  });

  const stitchMat = new THREE.MeshStandardMaterial({
    color: stitchColor,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });

  const slitMat = new THREE.MeshStandardMaterial({
    color: slitShadowColor,
    roughness: 0.98,
    metalness: 0.0,
    envMapIntensity: 0.1,
  });

  const innerMat = new THREE.MeshStandardMaterial({
    color: innerShade,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.18,
    side: THREE.BackSide,
  });

  const { body, hood, pocket } = getSubdividedGarmentMeshes(isHoodie);

  // 1. Main Ghost-Mannequin Body + Shoulders + Sleeves + Collar (single continuous C2-smooth mesh with 4 seamless UV zones!)
  const bodyGeo = quadMeshToThreeGeometry(body, {
    splitFrontPrintZone: true,
    isHoodie,
    addSubtleClothDrape: true,
  });
  const bodyOuter = new THREE.Mesh(bodyGeo, [
    frontPrintedMat,
    solidMat,
    leftSleeveMat,
    rightSleeveMat,
  ]);
  bodyOuter.castShadow = true;
  bodyOuter.receiveShadow = true;
  group.add(bodyOuter);

  // Shaded interior lining visible naturally inside open neckline, cuffs & hem
  const bodyInner = new THREE.Mesh(bodyGeo, innerMat);
  group.add(bodyInner);

  // 2. Hoodie Extras: Closed Softly-Draped Streetwear Hood + High-Relief Kangaroo Pocket with Visible Slits & Topstitching!
  if (isHoodie && hood && pocket) {
    const hoodGeo = quadMeshToThreeGeometry(hood, { splitFrontPrintZone: false });
    const hoodOuter = new THREE.Mesh(hoodGeo, solidMat);
    hoodOuter.castShadow = true;
    hoodOuter.receiveShadow = true;
    group.add(hoodOuter);
    group.add(new THREE.Mesh(hoodGeo, innerMat));

    const pocketGeo = quadMeshToThreeGeometry(pocket, { splitFrontPrintZone: false });
    const pocketMesh = new THREE.Mesh(pocketGeo, pocketMat);
    pocketMesh.castShadow = true;
    pocketMesh.receiveShadow = true;
    group.add(pocketMesh);

    // Helper to compute smooth point along hoodie belly curve for crisp pocket seams & hand openings
    const pocketZ = (x: number, y: number, extraZ: number) => {
      const belly = Math.sqrt(Math.max(0.22, 1.0 - Math.pow(x / 1.02, 2)));
      const yFactor = 0.45 + 0.03 * Math.sin(((y + 1.12) / 0.67) * Math.PI);
      return yFactor * belly + extraZ;
    };

    // Crisp horizontal topstitch & bottom stitch across kangaroo pocket (clearly visible on Oatmeal/White & Dark!)
    const topPts: THREE.Vector3[] = [];
    const botPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 18; i++) {
      const t = -1 + (i / 18) * 2;
      const xt = t * 0.39;
      topPts.push(new THREE.Vector3(xt, -0.47, pocketZ(xt, -0.47, 0.048)));
      const xb = t * 0.59;
      botPts.push(new THREE.Vector3(xb, -1.10, pocketZ(xb, -1.10, 0.034)));
    }
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topPts), 24, 0.008, 6, false), stitchMat),
      new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(botPts), 24, 0.008, 6, false), stitchMat)
    );

    // Curved diagonal left & right hand-entry openings (recessed shadow + hem welt!) matching hoodie-blank.png!
    [-1, 1].forEach((side) => {
      const slitPts: THREE.Vector3[] = [];
      const weltPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12; // 0 = top corner -> 1 = lower outer edge
        const x = side * (0.39 + 0.20 * Math.pow(u, 0.85));
        const y = -0.47 - 0.56 * u;
        slitPts.push(new THREE.Vector3(x + side * 0.012, y, pocketZ(x, y, 0.032)));
        weltPts.push(new THREE.Vector3(x - side * 0.006, y, pocketZ(x, y, 0.056)));
      }
      group.add(
        new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slitPts), 20, 0.012, 6, false), slitMat),
        new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts), 20, 0.009, 6, false), stitchMat)
      );
    });
  }

  // 3. Polo Waffit Extras: Structured Turn-Down Folded Polo Collar + Grey Waffit Contrast Trim on Collar & Cuffs + Grey Inner V-Placket + Tonal Buttons!
  if (isPolo && !isHoodie) {
    const collarMat = new THREE.MeshStandardMaterial({
      color: fabricColor,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.26,
      side: THREE.DoubleSide,
    });
    // Authentic Unicrese Polo Waffit grey contrast rib trim (collar outer edge, sleeve cuffs & inner placket!)
    const greyRibMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7B8089'),
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.24,
      side: THREE.DoubleSide,
    });
    // Tonal buttons matching exact shirt fabric color ("Botones de calidad del mismo tono de la tela")
    const buttonMat = new THREE.MeshStandardMaterial({
      color: fabricColor.clone().multiplyScalar(0.92),
      roughness: 0.28,
      metalness: 0.08,
      envMapIntensity: 0.45,
    });

    // A) Sculpted 3D Turn-Down Polo Collar Mesh (wraps from front-right V-opening -> right shoulder -> back -> left shoulder -> front-left V-opening!)
    const segU = 56;
    const segV = 4; // 0=neck base, 1=upper stand crest, 2=mid outer fold, 3=outer pointed lapel edge, 4=grey rib border!
    const colPos: number[] = [];
    const colIdx: number[] = [];
    const bodyFaces: number[] = [];
    const trimFaces: number[] = [];

    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      // ang=0 is +Z (FRONT); wrap from +0.20 rad around back (PI) to 2*PI - 0.20 rad so the V-neck opens cleanly IN FRONT!
      const ang = 0.20 + u * (Math.PI * 2 - 0.40);
      const sx = Math.sin(ang);
      const cz = Math.cos(ang);
      const backFactor = (1 - cz) * 0.5; // 0 at front tips, 1 at center back
      const endFlare = Math.pow(Math.max(0, cz), 1.6); // flares pointed collar tips forward/outward at front!

      // Base neck ring point matching garment neckline
      const bx = 0.43 * sx;
      const bz = 0.285 * cz;
      const by = 0.96 + 0.30 * backFactor;

      // Stand crest (rises smoothly around neck)
      const cx = 0.445 * sx;
      const czz = 0.295 * cz;
      const cy = by + 0.13 + 0.03 * backFactor;

      // Outer folded lapel width & drop (wider pointed tips in front, tailored fold in back)
      const drop = 0.17 + 0.06 * endFlare;
      const flareOut = 0.13 + 0.09 * endFlare;
      const ox = bx + sx * flareOut + (i < segU / 2 ? 1 : -1) * 0.04 * endFlare;
      const oz = bz + cz * (0.09 + 0.08 * endFlare);
      const oy = cy - drop;

      const pts = [
        [bx, by, bz],
        [cx, cy, czz],
        [(cx + ox) * 0.5 + sx * 0.015, (cy + oy) * 0.5 + 0.02, (czz + oz) * 0.5],
        [ox * 0.965 + cx * 0.035, oy + 0.018, oz * 0.965 + czz * 0.035],
        [ox, oy, oz],
      ];
      for (const p of pts) {
        colPos.push(p[0], p[1], p[2]);
      }
    }

    const stride = segV + 1;
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        if (j === segV - 1) {
          // Outer edge strip = signature grey Waffit contrast rib tipping!
          trimFaces.push(a, b, c, a, c, d);
        } else {
          bodyFaces.push(a, b, c, a, c, d);
        }
      }
    }
    colIdx.push(...bodyFaces, ...trimFaces);
    const colGeo = new THREE.BufferGeometry();
    colGeo.setAttribute('position', new THREE.Float32BufferAttribute(colPos, 3));
    colGeo.setIndex(colIdx);
    colGeo.clearGroups();
    colGeo.addGroup(0, bodyFaces.length, 0);
    colGeo.addGroup(bodyFaces.length, trimFaces.length, 1);
    colGeo.computeVertexNormals();
    const colMesh = new THREE.Mesh(colGeo, [collarMat, greyRibMat]);
    colMesh.castShadow = true;
    colMesh.receiveShadow = true;
    group.add(colMesh);

    // B) Grey Waffit Inner Back-Neck Tape & Open V-Placket Contrast Trim
    const innerPlacketGeo = new THREE.BoxGeometry(0.11, 0.24, 0.026);
    const innerPlacket = new THREE.Mesh(innerPlacketGeo, greyRibMat);
    innerPlacket.position.set(0.038, 0.87, 0.335);
    innerPlacket.rotation.z = -0.22;
    innerPlacket.rotation.x = -0.18;
    group.add(innerPlacket);

    // C) Front Vertical Button Placket (matching shirt color with subtle grey left piping!)
    const placketGeo = new THREE.BoxGeometry(0.125, 0.42, 0.032);
    const placketMesh = new THREE.Mesh(placketGeo, collarMat);
    placketMesh.position.set(0, 0.69, 0.395);
    placketMesh.rotation.x = -0.13;
    placketMesh.castShadow = true;
    group.add(placketMesh);

    const placketEdge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.42, 0.034), greyRibMat);
    placketEdge.position.set(-0.062, 0.69, 0.395);
    placketEdge.rotation.x = -0.13;
    group.add(placketEdge);

    // D) 2 Glossy Tonal Polo Buttons (matching fabric color!)
    [0.79, 0.63].forEach((by) => {
      const bz = 0.398 + (0.79 - by) * 0.13;
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 20), buttonMat);
      btn.rotation.x = Math.PI / 2 - 0.13;
      btn.position.set(0, by, bz + 0.016);
      group.add(btn);
    });

    // E) Signature Grey Waffit Contrast Rib Bands around BOTH Short-Sleeve Cuffs!
    ([-1, 1] as const).forEach((side) => {
      const cx = side * 1.44;
      const cy = 0.16;
      const cz = 0.01;
      const upx = 0.84 * side;
      const upy = 0.54;
      const cuffPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const th = (k / 24) * Math.PI * 2;
        const cu = Math.cos(th);
        const cs = Math.sin(th);
        cuffPts.push(new THREE.Vector3(cx + upx * cu * 0.242, cy + upy * cu * 0.242, cz + cs * 0.222));
      }
      const cuffRing = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cuffPts, true), 36, 0.022, 10, true),
        greyRibMat
      );
      cuffRing.castShadow = true;
      group.add(cuffRing);
    });
  }

  group.scale.setScalar(0.86);
  group.position.y = isHoodie ? -0.02 : 0.0;
  return group;
}
