import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw, Compass, Pause, Play } from 'lucide-react';
import { BottleModelId, ProductColorOption, ProductSpec, TechniqueId } from '../data/products';
import { ArtworkTransform } from '../lib/mockupRenderer';
import {
  buildArmyTwillTexture,
  buildGarment3DTextures,
  buildProduct3DTexture,
  buildTruckerMeshTexture,
  buildVisorTwillTexture,
} from '../lib/textureBuilder3d';
import { buildTailored3DGarment } from '../lib/garmentMesh3d';

export type CameraFocusView = 'front' | 'sleeve-left' | 'sleeve-right' | 'back';

interface Product3DViewerProps {
  product: ProductSpec;
  color: ProductColorOption;
  technique: TechniqueId;
  artworkUrl: string | null;
  transform: ArtworkTransform;
  darkStage: boolean;
  focusView?: CameraFocusView;
  focusSeq?: number;
  onRegisterCapture?: (fn: (() => string | null) | null) => void;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Builds a true 3D double-sided twisted ribbon BufferGeometry along a parametric 3D path */
function create3DRibbonGeometry(
  samplePoint: (s: number) => THREE.Vector3,
  sampleNormalHint: (s: number) => THREE.Vector3,
  halfWidthFn: (s: number) => number,
  segments = 150,
  sampleU: (s: number) => number = (s) => s
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const s = i / segments;
    const p = samplePoint(s);
    const p0 = samplePoint(Math.max(0, s - 0.002));
    const p1 = samplePoint(Math.min(1, s + 0.002));
    const T = new THREE.Vector3().subVectors(p1, p0).normalize();
    const Nh = sampleNormalHint(s).normalize();
    const W = new THREE.Vector3().crossVectors(Nh, T).normalize();
    const hw = halfWidthFn(s);

    const left = new THREE.Vector3().copy(p).addScaledVector(W, -hw);
    const right = new THREE.Vector3().copy(p).addScaledVector(W, hw);
    const u = sampleU(s);

    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    uvs.push(u, 0, u, 1);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Creates a sleek beveled rounded-rectangle ExtrudeGeometry centered around X=0, Y=0, Z=0 */
function createRoundedBlockGeo(width: number, height: number, depth: number, radius: number, bevel = 0.018): THREE.ExtrudeGeometry {
  const w = width - bevel * 2;
  const h = height - bevel * 2;
  const r = Math.min(radius, w * 0.45, h * 0.45);
  const hw = w * 0.5;
  const hh = h * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/** Sculpted 3D Ceramic 11oz Mug with hollow interior, rounded lip & ergonomic C-handle */
function build3DMug(
  outerTex: THREE.CanvasTexture,
  color: ProductColorOption
): THREE.Group {
  const group = new THREE.Group();

  // Inner ceramic color (supports Interior Negro / Rojo / Cian / Blanca AAA / Mágica!)
  const innerHex = color.id.startsWith('rim-') || color.id === 'magic' ? color.hex : '#F7F6F3';
  const ceramicInnerMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(innerHex),
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });

  // Outer printed ceramic cylinder (open-ended so UV maps 100% cleanly without distortion!)
  const R = 1.02;
  const H = 2.38;
  const outerGeo = new THREE.CylinderGeometry(R, R * 0.99, H, 96, 1, true);
  const outerMat = new THREE.MeshPhysicalMaterial({
    map: outerTex,
    roughness: color.id === 'magic' ? 0.42 : 0.12,
    metalness: 0.0,
    clearcoat: color.id === 'magic' ? 0.35 : 1.0,
    clearcoatRoughness: 0.06,
  });
  const outerMesh = new THREE.Mesh(outerGeo, outerMat);
  // Rotate +PI/2 so texture seam (u=0/1) hides right behind the handle at +X, and front (+Z) is u=0.75!
  outerMesh.rotation.y = Math.PI / 2;
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  group.add(outerMesh);

  // Inner hollow cavity + rounded lip + bottom base via LatheGeometry!
  const lathePts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -H / 2 + 0.05),
    new THREE.Vector2(R * 0.92, -H / 2 + 0.05),
    new THREE.Vector2(R * 0.985, -H / 2 + 0.01),
    new THREE.Vector2(R * 0.99, -H / 2 + 0.06),
    new THREE.Vector2(R - 0.01, -H / 2 + 0.06),
    new THREE.Vector2(R - 0.005, H / 2 - 0.04),
    // Smooth rounded ceramic drinking lip!
    new THREE.Vector2(R - 0.03, H / 2 + 0.025),
    new THREE.Vector2(R - 0.08, H / 2 + 0.03),
    new THREE.Vector2(R - 0.12, H / 2 - 0.03),
    // Inner cavity wall descending cleanly
    new THREE.Vector2(R - 0.125, -H / 2 + 0.24),
    new THREE.Vector2(R - 0.22, -H / 2 + 0.17),
    new THREE.Vector2(0.0, -H / 2 + 0.16),
  ];
  const innerGeo = new THREE.LatheGeometry(lathePts, 80);
  const innerMesh = new THREE.Mesh(innerGeo, ceramicInnerMat);
  innerMesh.castShadow = true;
  innerMesh.receiveShadow = true;
  group.add(innerMesh);

  // Sculpted ergonomic C-handle on +X side
  const handleCurve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(R - 0.06, 0.72, 0),
    new THREE.Vector3(R + 0.92, 0.86, 0),
    new THREE.Vector3(R + 0.92, -0.82, 0),
    new THREE.Vector3(R - 0.06, -0.68, 0)
  );
  const handleGeo = new THREE.TubeGeometry(handleCurve, 48, 0.135, 24, false);
  handleGeo.scale(1, 1, 0.78); // Slightly oval ergonomic cross-section
  const handleMat = color.id === 'magic' ? ceramicInnerMat : new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color.id.startsWith('rim-') ? color.hex : '#FAF9F7'),
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const handleMesh = new THREE.Mesh(handleGeo, handleMat);
  handleMesh.castShadow = true;
  group.add(handleMesh);

  group.position.y = 0.08;
  return group;
}

/** Sculpted 3D Insulated Stainless-Steel Drinkware (30oz Stepped, 20oz Conical, 800ml Handle Bottle, Sport Steel Flask, & Stemmed Thermal Copa) */
function build3DTumbler(
  outerTex: THREE.CanvasTexture,
  color: ProductColorOption,
  tumblerStyle: BottleModelId = '30oz'
): THREE.Group {
  const group = new THREE.Group();
  const is20oz = tumblerStyle === '20oz';
  const isHandle = tumblerStyle === 'agarradera';
  const isSport = tumblerStyle === 'deportiva';
  const isCopa = tumblerStyle === 'copa';

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd9dee6,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 0.95,
  });

  const baseColor = new THREE.Color(isCopa ? '#18191C' : color.hex || '#FFFFFF');
  const coatMat = new THREE.MeshPhysicalMaterial({
    color: baseColor,
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.14,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.34,
  });

  const printedMat = new THREE.MeshPhysicalMaterial({
    map: outerTex,
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.14,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.34,
  });

  const lidMat = new THREE.MeshPhysicalMaterial({
    color: 0xedf2f7,
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.0,
  });

  const darkAccentMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.46,
    metalness: 0.08,
  });

  const sportCapMat =
    isSport && color.id === 'pink'
      ? new THREE.MeshStandardMaterial({ color: 0xd984a2, roughness: 0.48, metalness: 0.04 })
      : darkAccentMat;

  if (isHandle) {
    // 800ml HANDLE BOTTLE ("Tumbler con agarradera 800 ml")
    const basePts = [
      new THREE.Vector2(0.0, -1.48),
      new THREE.Vector2(0.58, -1.48),
      new THREE.Vector2(0.65, -1.43),
      new THREE.Vector2(0.665, -1.26),
      new THREE.Vector2(0.62, -1.26),
    ];
    const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 80), steelMat);
    baseMesh.castShadow = true;
    group.add(baseMesh);

    const bodyGeo = new THREE.CylinderGeometry(0.67, 0.665, 2.02, 96, 1, true);
    const bodyMesh = new THREE.Mesh(bodyGeo, printedMat);
    bodyMesh.position.y = -0.25;
    bodyMesh.rotation.y = Math.PI;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const shoulderPts = [
      new THREE.Vector2(0.67, 0.76),
      new THREE.Vector2(0.64, 0.84),
      new THREE.Vector2(0.55, 0.88),
      new THREE.Vector2(0.52, 0.88),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(shoulderPts, 80), coatMat));

    const neckPts = [
      new THREE.Vector2(0.55, 0.88),
      new THREE.Vector2(0.555, 1.0),
      new THREE.Vector2(0.50, 1.0),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(neckPts, 80), steelMat));

    // Wide matte-black ribbed screw lid
    const capPts = [
      new THREE.Vector2(0.57, 0.99),
      new THREE.Vector2(0.585, 1.04),
      new THREE.Vector2(0.585, 1.24),
      new THREE.Vector2(0.54, 1.29),
      new THREE.Vector2(0.0, 1.29),
    ];
    const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capPts, 64), darkAccentMat);
    capMesh.castShadow = true;
    group.add(capMesh);

    // Sculpted 3D rectangular carry handle arch on top of the lid
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 1.23, 0),
      new THREE.Vector3(-0.43, 1.52, 0),
      new THREE.Vector3(-0.34, 1.58, 0),
      new THREE.Vector3(0.34, 1.58, 0),
      new THREE.Vector3(0.43, 1.52, 0),
      new THREE.Vector3(0.42, 1.23, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 44, 0.068, 16, false);
    handleGeo.scale(1, 1, 1.45);
    const handleMesh = new THREE.Mesh(handleGeo, darkAccentMat);
    handleMesh.castShadow = true;
    group.add(handleMesh);

    group.scale.setScalar(0.88);
    group.position.y = -0.04;
    return group;
  }

  if (isSport) {
    // BOTELLA DE ACERO DEPORTIVA (Chug Spout Cap + Side Carry Loop)
    const botPts = [
      new THREE.Vector2(0.0, -1.46),
      new THREE.Vector2(0.58, -1.46),
      new THREE.Vector2(0.66, -1.41),
      new THREE.Vector2(0.68, -1.32),
      new THREE.Vector2(0.65, -1.32),
    ];
    const botMesh = new THREE.Mesh(new THREE.LatheGeometry(botPts, 80), coatMat);
    botMesh.castShadow = true;
    group.add(botMesh);

    const bodyGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.98, 96, 1, true);
    const bodyMesh = new THREE.Mesh(bodyGeo, printedMat);
    bodyMesh.position.y = -0.33;
    bodyMesh.rotation.y = Math.PI;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // Rounded bottle shoulder
    const shPts = [
      new THREE.Vector2(0.68, 0.66),
      new THREE.Vector2(0.66, 0.78),
      new THREE.Vector2(0.58, 0.89),
      new THREE.Vector2(0.45, 0.96),
      new THREE.Vector2(0.43, 0.96),
    ];
    const shMesh = new THREE.Mesh(new THREE.LatheGeometry(shPts, 80), coatMat);
    shMesh.castShadow = true;
    group.add(shMesh);

    // Narrow silver steel neck ring
    const neckPts = [
      new THREE.Vector2(0.455, 0.955),
      new THREE.Vector2(0.455, 1.03),
      new THREE.Vector2(0.42, 1.03),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(neckPts, 64), steelMat));

    // Textured screw cap + chug spout top
    const capPts = [
      new THREE.Vector2(0.48, 1.02),
      new THREE.Vector2(0.50, 1.06),
      new THREE.Vector2(0.50, 1.24),
      new THREE.Vector2(0.45, 1.28),
      new THREE.Vector2(0.24, 1.29),
      new THREE.Vector2(0.245, 1.48),
      new THREE.Vector2(0.21, 1.51),
      new THREE.Vector2(0.0, 1.51),
    ];
    const capMesh = new THREE.Mesh(new THREE.LatheGeometry(capPts, 64), sportCapMat);
    capMesh.castShadow = true;
    group.add(capMesh);

    // Curved side carry loop ring hanging off left side of cap
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 1.18, 0),
      new THREE.Vector3(-0.74, 1.06, 0),
      new THREE.Vector3(-0.84, 0.82, 0),
      new THREE.Vector3(-0.72, 0.68, 0),
      new THREE.Vector3(-0.56, 0.80, 0),
      new THREE.Vector3(-0.46, 1.08, 0),
    ]);
    const loopMesh = new THREE.Mesh(
      new THREE.TubeGeometry(loopCurve, 40, 0.045, 12, false),
      sportCapMat
    );
    loopMesh.castShadow = true;
    group.add(loopMesh);

    group.scale.setScalar(0.88);
    group.position.y = -0.02;
    return group;
  }

  if (isCopa) {
    // COPA TÉRMICA NEGRA BORDE ACERO (Stemmed Insulated Wine Goblet!)
    const footStemPts = [
      new THREE.Vector2(0.0, -1.46),
      new THREE.Vector2(0.62, -1.46),
      new THREE.Vector2(0.64, -1.42),
      new THREE.Vector2(0.56, -1.37),
      new THREE.Vector2(0.16, -1.32),
      new THREE.Vector2(0.088, -1.24),
      new THREE.Vector2(0.082, -0.34),
      new THREE.Vector2(0.16, -0.22),
      new THREE.Vector2(0.44, -0.08),
      new THREE.Vector2(0.66, 0.14),
      new THREE.Vector2(0.75, 0.34),
      new THREE.Vector2(0.72, 0.34),
    ];
    const footMesh = new THREE.Mesh(new THREE.LatheGeometry(footStemPts, 80), coatMat);
    footMesh.castShadow = true;
    footMesh.receiveShadow = true;
    group.add(footMesh);

    // Curved printable upper wine bowl (custom Lathe with outward front UV u=0.5 at +Z!)
    const bowlProfile = [
      new THREE.Vector2(0.75, 0.34),
      new THREE.Vector2(0.79, 0.56),
      new THREE.Vector2(0.785, 0.80),
      new THREE.Vector2(0.75, 1.02),
      new THREE.Vector2(0.715, 1.18),
    ];
    const bowlGeo = new THREE.LatheGeometry(bowlProfile, 96);
    // Align seam to back (-Z) and front (+Z) cleanly at u=0.5
    const bowlMesh = new THREE.Mesh(bowlGeo, printedMat);
    bowlMesh.rotation.y = Math.PI * 0.5;
    bowlMesh.castShadow = true;
    bowlMesh.receiveShadow = true;
    group.add(bowlMesh);

    // Brushed silver stainless steel top rim band
    const rimPts = [
      new THREE.Vector2(0.715, 1.18),
      new THREE.Vector2(0.708, 1.33),
      new THREE.Vector2(0.695, 1.35),
      new THREE.Vector2(0.65, 1.35),
      new THREE.Vector2(0.635, 1.24),
      new THREE.Vector2(0.0, 1.24),
    ];
    const rimMesh = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 80), steelMat);
    rimMesh.castShadow = true;
    group.add(rimMesh);

    // Translucent clear acrylic lid
    const lidPts = [
      new THREE.Vector2(0.65, 1.33),
      new THREE.Vector2(0.718, 1.345),
      new THREE.Vector2(0.718, 1.405),
      new THREE.Vector2(0.68, 1.425),
      new THREE.Vector2(0.61, 1.425),
      new THREE.Vector2(0.58, 1.385),
      new THREE.Vector2(0.0, 1.385),
    ];
    group.add(new THREE.Mesh(new THREE.LatheGeometry(lidPts, 80), lidMat));

    group.scale.setScalar(0.92);
    group.position.y = 0.0;
    return group;
  }

  if (is20oz) {
    // 20oz SMOOTH CONICAL SILHOUETTE
    // 1. Brushed stainless bottom base ring
    const basePts = [
      new THREE.Vector2(0.0, -1.38),
      new THREE.Vector2(0.55, -1.38),
      new THREE.Vector2(0.60, -1.35),
      new THREE.Vector2(0.63, -1.12),
      new THREE.Vector2(0.60, -1.12),
    ];
    const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 80), steelMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // 2. Smooth conical powder-coated printable body (u=0.5 faces +Z front!)
    const bodyGeo = new THREE.CylinderGeometry(0.84, 0.63, 2.30, 96, 1, true);
    const bodyMesh = new THREE.Mesh(bodyGeo, printedMat);
    bodyMesh.position.y = 0.03;
    bodyMesh.rotation.y = Math.PI;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // 3. Top brushed stainless rim + inner cavity
    const rimPts = [
      new THREE.Vector2(0.84, 1.18),
      new THREE.Vector2(0.848, 1.33),
      new THREE.Vector2(0.835, 1.35),
      new THREE.Vector2(0.785, 1.35),
      new THREE.Vector2(0.765, 1.24),
      new THREE.Vector2(0.0, 1.24),
    ];
    const rimMesh = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 80), steelMat);
    rimMesh.castShadow = true;
    group.add(rimMesh);

    // 4. Translucent clear acrylic push-in lid + sipping slider
    const lidPts = [
      new THREE.Vector2(0.79, 1.32),
      new THREE.Vector2(0.855, 1.34),
      new THREE.Vector2(0.855, 1.42),
      new THREE.Vector2(0.82, 1.445),
      new THREE.Vector2(0.74, 1.445),
      new THREE.Vector2(0.70, 1.39),
      new THREE.Vector2(0.0, 1.39),
    ];
    const lidMesh = new THREE.Mesh(new THREE.LatheGeometry(lidPts, 80), lidMat);
    group.add(lidMesh);

    const slider = new THREE.Mesh(createRoundedBlockGeo(0.24, 0.045, 0.34, 0.04, 0.008), darkAccentMat);
    slider.position.set(0, 1.42, 0.34);
    group.add(slider);
  } else {
    // 30oz CLASSIC STEPPED YETI SILHOUETTE
    // 1. Brushed stainless bottom base ring
    const basePts = [
      new THREE.Vector2(0.0, -1.42),
      new THREE.Vector2(0.54, -1.42),
      new THREE.Vector2(0.59, -1.39),
      new THREE.Vector2(0.615, -1.16),
      new THREE.Vector2(0.58, -1.16),
    ];
    const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 80), steelMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    group.add(baseMesh);

    // 2. Lower tapered cupholder base + smooth Yeti shoulder step
    const lowerPts = [
      new THREE.Vector2(0.615, -1.16),
      new THREE.Vector2(0.675, -0.32),
      new THREE.Vector2(0.70, -0.22),
      new THREE.Vector2(0.77, -0.12),
      new THREE.Vector2(0.82, -0.05),
      new THREE.Vector2(0.79, -0.05),
    ];
    const lowerMesh = new THREE.Mesh(new THREE.LatheGeometry(lowerPts, 80), coatMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    group.add(lowerMesh);

    // 3. Upper wide printable cylinder (seam on back -Z, front +Z at u=0.5!)
    const upperGeo = new THREE.CylinderGeometry(0.875, 0.82, 1.24, 96, 1, true);
    const upperMesh = new THREE.Mesh(upperGeo, printedMat);
    upperMesh.position.y = 0.57;
    upperMesh.rotation.y = Math.PI;
    upperMesh.castShadow = true;
    upperMesh.receiveShadow = true;
    group.add(upperMesh);

    // 4. Top brushed stainless steel rim band + hollow lip
    const rimPts = [
      new THREE.Vector2(0.875, 1.19),
      new THREE.Vector2(0.885, 1.35),
      new THREE.Vector2(0.87, 1.37),
      new THREE.Vector2(0.815, 1.37),
      new THREE.Vector2(0.795, 1.26),
      new THREE.Vector2(0.0, 1.26),
    ];
    const rimMesh = new THREE.Mesh(new THREE.LatheGeometry(rimPts, 80), steelMat);
    rimMesh.castShadow = true;
    group.add(rimMesh);

    // 5. Clear acrylic push-in lid + sipping slider
    const lidPts = [
      new THREE.Vector2(0.82, 1.34),
      new THREE.Vector2(0.892, 1.36),
      new THREE.Vector2(0.892, 1.445),
      new THREE.Vector2(0.855, 1.47),
      new THREE.Vector2(0.77, 1.47),
      new THREE.Vector2(0.73, 1.415),
      new THREE.Vector2(0.0, 1.415),
    ];
    const lidMesh = new THREE.Mesh(new THREE.LatheGeometry(lidPts, 80), lidMat);
    group.add(lidMesh);

    const slider = new THREE.Mesh(createRoundedBlockGeo(0.25, 0.045, 0.36, 0.04, 0.008), darkAccentMat);
    slider.position.set(0, 1.445, 0.36);
    group.add(slider);
  }

  group.scale.setScalar(0.92);
  group.position.y = 0.0;
  return group;
}

/** Sculpted 3D Hanging Lanyard with true 3D twisted teardrop fold + sleek beveled black buckle + matching printed lower strap + polished chrome clasp */
function build3DLanyard(ribbonTex: THREE.CanvasTexture, isFullWrap: boolean): THREE.Group {
  const group = new THREE.Group();

  const ribbonMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    roughness: 0.48,
    metalness: 0.03,
    envMapIntensity: 0.30,
    side: THREE.DoubleSide,
  });

  // Main continuous 3D twisted teardrop neck loop (exact PLAY photo geometry!)
  const ribbonGeo = create3DRibbonGeometry(
    (s) => {
      if (s < 0.36) {
        const t = s / 0.36;
        const x = -0.04 - 0.30 * Math.sin(t * Math.PI * 0.5);
        const y = -0.88 + 2.58 * t;
        const z = -0.04 + 0.22 * Math.sin(t * Math.PI * 0.5);
        return new THREE.Vector3(x, y, z);
      }
      if (s <= 0.64) {
        const u = (s - 0.36) / 0.28;
        const ang = u * Math.PI;
        const x = -0.34 * Math.cos(ang) * (0.64 + 0.36 * Math.cos(ang) * Math.cos(ang));
        const y = 1.70 + 0.92 * Math.pow(Math.sin(ang), 0.92);
        const z = 0.18 - 0.72 * Math.pow(Math.sin(ang), 1.15);
        return new THREE.Vector3(x, y, z);
      }
      const t = (s - 0.64) / 0.36;
      const x = 0.34 - 0.31 * (1 - Math.cos(t * Math.PI * 0.5));
      const y = 1.70 - 2.58 * t;
      const z = 0.18 + 0.12 * Math.sin(t * Math.PI);
      return new THREE.Vector3(x, y, z);
    },
    (s) => {
      if (s < 0.36) {
        const k = smoothstep(0.62, 1, s / 0.36);
        return new THREE.Vector3(-0.48 * k, 0.18 * k, 1 - 0.45 * k);
      }
      if (s <= 0.64) {
        const u = (s - 0.36) / 0.28;
        const ang = u * Math.PI;
        return new THREE.Vector3(
          -0.55 * Math.cos(ang) * Math.sin(ang) * 2 - 0.45 * Math.cos(ang),
          0.18 + 0.38 * Math.sin(ang),
          0.55 * Math.cos(ang * 2) - 0.35 * Math.sin(ang)
        );
      }
      const k = smoothstep(0, 0.38, (s - 0.64) / 0.36);
      return new THREE.Vector3(0.48 * (1 - k), 0.18 * (1 - k), 0.55 + 0.45 * k);
    },
    (s) => {
      const taper = 0.86 + 0.14 * smoothstep(0, 0.08, Math.min(s, 1 - s));
      return 0.205 * taper;
    },
    180
  );
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.castShadow = true;
  group.add(ribbonMesh);

  // Sleek Beveled Matte-Black Detachable Side-Release Safety Buckle
  const plasticMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.40,
    metalness: 0.10,
  });
  const plasticAccentMat = new THREE.MeshStandardMaterial({
    color: 0x23262c,
    roughness: 0.34,
    metalness: 0.14,
  });

  // Upper female socket housing (beveled rounded profile!)
  const buckleTop = new THREE.Mesh(createRoundedBlockGeo(0.49, 0.34, 0.15, 0.06, 0.022), plasticMat);
  buckleTop.position.set(0, -1.03, 0.06);
  buckleTop.castShadow = true;
  group.add(buckleTop);

  // Center bridge + side-release pinch wings
  const buckleMid = new THREE.Mesh(createRoundedBlockGeo(0.38, 0.20, 0.125, 0.04, 0.015), plasticMat);
  buckleMid.position.set(0, -1.25, 0.06);
  group.add(buckleMid);

  [-1, 1].forEach((s) => {
    const clipTab = new THREE.Mesh(createRoundedBlockGeo(0.085, 0.18, 0.115, 0.03, 0.014), plasticAccentMat);
    clipTab.position.set(s * 0.225, -1.25, 0.06);
    group.add(clipTab);
  });

  // Lower male clip collar (tapered rounded housing where lower ribbon exits cleanly!)
  const buckleBot = new THREE.Mesh(createRoundedBlockGeo(0.47, 0.23, 0.145, 0.055, 0.02), plasticMat);
  buckleBot.position.set(0, -1.43, 0.06);
  buckleBot.castShadow = true;
  group.add(buckleBot);

  // Printed Lower Folded Satin Ribbon Loop (below the black buckle, wrapping seamlessly around the D-ring top bar!)
  // Uses exact vertical proportional UV slice of ribbonTex so the long lanyard design continues at 1:1 true scale!
  const uCenter = isFullWrap ? 0.50 : 0.25;
  const uHalfSpan = 0.072; // 0.144 of 2400px (~345px) over 0.48 height vs 240px over 0.37 width -> ZERO squishing!
  const lowerStrapGeo = create3DRibbonGeometry(
    (s) => {
      if (s < 0.45) {
        // Front face descending cleanly from inside the black buckle down to the chrome D-ring top bar
        const t = s / 0.45;
        const y = -1.50 - 0.50 * t;
        const z = 0.090 - 0.008 * Math.sin(t * Math.PI * 0.5);
        return new THREE.Vector3(0, y, z);
      }
      if (s <= 0.55) {
        // Tight smooth curved satin fold wrapping directly around the horizontal top bar of the D-ring!
        const u = (s - 0.45) / 0.10;
        const ang = u * Math.PI;
        const y = -2.00 - 0.042 * Math.sin(ang);
        const z = 0.060 + 0.030 * Math.cos(ang);
        return new THREE.Vector3(0, y, z);
      }
      // Back face rising cleanly back up into the rear of the black buckle!
      const t = (s - 0.55) / 0.45;
      const y = -2.00 + 0.50 * t;
      const z = 0.030 + 0.008 * Math.sin(t * Math.PI * 0.5);
      return new THREE.Vector3(0, y, z);
    },
    (s) => {
      if (s < 0.45) return new THREE.Vector3(0, 0, 1);
      if (s <= 0.55) {
        const ang = ((s - 0.45) / 0.10) * Math.PI;
        return new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
      }
      return new THREE.Vector3(0, 0, -1);
    },
    () => 0.185,
    64,
    (s) => {
      // Symmetrically map BOTH front descending face & back ascending face cleanly across [uCenter - uHalfSpan .. uCenter + uHalfSpan]!
      if (s < 0.45) {
        const t = s / 0.45;
        return uCenter - uHalfSpan + t * (uHalfSpan * 2);
      }
      if (s <= 0.55) {
        return uCenter + uHalfSpan;
      }
      const t = (s - 0.55) / 0.45;
      return uCenter + uHalfSpan - t * (uHalfSpan * 2);
    }
  );
  const lowerStrapMesh = new THREE.Mesh(lowerStrapGeo, ribbonMat);
  lowerStrapMesh.castShadow = true;
  lowerStrapMesh.receiveShadow = true;
  group.add(lowerStrapMesh);

  // Polished Chrome Flat-Top D-Ring (ribbon wraps cleanly over the horizontal top bar!) + Sculpted Swivel Lobster Clasp
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe9ecf1,
    metalness: 0.96,
    roughness: 0.12,
  });

  // Flat-top D-ring loop: straight bar inside ribbon fold at y=-2.00, tapering smoothly into rounded cradle at y=-2.24
  const dRingCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.18, -2.00, 0.06),
      new THREE.Vector3(0.0, -2.00, 0.06),
      new THREE.Vector3(0.18, -2.00, 0.06),
      new THREE.Vector3(0.20, -2.08, 0.06),
      new THREE.Vector3(0.11, -2.21, 0.06),
      new THREE.Vector3(0.0, -2.24, 0.06),
      new THREE.Vector3(-0.11, -2.21, 0.06),
      new THREE.Vector3(-0.20, -2.08, 0.06),
    ],
    true
  );
  const dRing = new THREE.Mesh(new THREE.TubeGeometry(dRingCurve, 44, 0.028, 14, true), chromeMat);
  dRing.castShadow = true;
  group.add(dRing);

  // Sculpted chrome swivel barrel & collar ring
  const swivelCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.07, 24), chromeMat);
  swivelCollar.position.set(0, -2.28, 0.06);
  group.add(swivelCollar);

  const swivelStem = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.14, 24), chromeMat);
  swivelStem.position.set(0, -2.36, 0.06);
  group.add(swivelStem);

  // Smooth teardrop lobster clasp loop
  const claspCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.0, -2.42, 0.06),
      new THREE.Vector3(0.11, -2.50, 0.06),
      new THREE.Vector3(0.145, -2.67, 0.06),
      new THREE.Vector3(0.095, -2.81, 0.06),
      new THREE.Vector3(0.0, -2.85, 0.06),
      new THREE.Vector3(-0.095, -2.81, 0.06),
      new THREE.Vector3(-0.13, -2.66, 0.06),
      new THREE.Vector3(-0.09, -2.49, 0.06),
    ],
    true
  );
  const claspLoop = new THREE.Mesh(new THREE.TubeGeometry(claspCurve, 44, 0.032, 14, true), chromeMat);
  claspLoop.castShadow = true;
  group.add(claspLoop);

  // Rounded ergonomic thumb trigger nib (NO sharp cube!)
  const triggerNib = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.055, 8, 12), chromeMat);
  triggerNib.rotation.z = Math.PI * 0.42;
  triggerNib.position.set(-0.145, -2.56, 0.06);
  group.add(triggerNib);

  group.scale.setScalar(0.66);
  group.position.y = 0.14;
  return group;
}

/** Sculpted 3D Folded Mini Lanyard / Keychain — clean stitched satin fold directly onto metallic split keyring (NO rivet button!) */
function build3DMiniLanyard(ribbonTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();

  const ribbonMat = new THREE.MeshStandardMaterial({
    map: ribbonTex,
    roughness: 0.46,
    metalness: 0.03,
    envMapIntensity: 0.30,
    side: THREE.DoubleSide,
  });

  // Single continuous closed satin ribbon: loops tightly around the top of the split keyring at bottom (y=-1.46),
  // rises cleanly up the front (+Z), loops smoothly around the top U-bend (y=+1.46), and descends down the back (-Z)
  // back into the stitched fold around the split keyring! ZERO squished box tab, ZERO silver rivet button!
  const strapGeo = create3DRibbonGeometry(
    (s) => {
      if (s < 0.44) {
        const t = s / 0.44;
        const y = -1.44 + 2.89 * t;
        // Pinched flat below stitch seam (t < 0.12), gently pillowed above stitch seam!
        const pillow = smoothstep(0.08, 0.25, t) * Math.sin(t * Math.PI);
        const z = 0.036 + 0.075 * pillow;
        return new THREE.Vector3(0, y, z);
      }
      if (s <= 0.56) {
        const u = (s - 0.44) / 0.12;
        const ang = u * Math.PI; // 0 (front top) -> pi (back top)
        const y = 1.45 + 0.12 * Math.sin(ang);
        const z = 0.036 * Math.cos(ang);
        return new THREE.Vector3(0, y, z);
      }
      const t = (s - 0.56) / 0.44;
      const y = 1.45 - 2.89 * t;
      const pillow = smoothstep(0.08, 0.25, 1 - t) * Math.sin(t * Math.PI);
      const z = -0.036 - 0.075 * pillow;
      return new THREE.Vector3(0, y, z);
    },
    (s) => {
      if (s < 0.44) return new THREE.Vector3(0, 0, 1);
      if (s <= 0.56) {
        const ang = ((s - 0.44) / 0.12) * Math.PI;
        return new THREE.Vector3(0, Math.sin(ang), Math.cos(ang));
      }
      return new THREE.Vector3(0, 0, -1);
    },
    () => 0.30,
    150
  );
  const strapMesh = new THREE.Mesh(strapGeo, ribbonMat);
  strapMesh.castShadow = true;
  strapMesh.receiveShadow = true;
  group.add(strapMesh);

  // Subtle bottom fold cap wrapping cleanly around the top coil of the keyring (uses narrow proportional U slice!)
  const bottomWrapGeo = create3DRibbonGeometry(
    (s) => {
      const ang = s * Math.PI; // 0 (front) -> pi (back)
      const y = -1.43 - 0.048 * Math.sin(ang);
      const z = 0.036 * Math.cos(ang);
      return new THREE.Vector3(0, y, z);
    },
    (s) => {
      const ang = s * Math.PI;
      return new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
    },
    () => 0.30,
    24,
    (s) => 0.01 + s * 0.03
  );
  group.add(new THREE.Mesh(bottomWrapGeo, ribbonMat));

  // Fine horizontal stitched seam bar holding the folded satin flat above the keyring (NO silver rivet!)
  const stitchMat = new THREE.MeshStandardMaterial({
    color: 0xd9dce2,
    roughness: 0.85,
    metalness: 0.0,
  });
  [-1, 1].forEach((sideZ) => {
    const stitchLine = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.54, 4, 8), stitchMat);
    stitchLine.rotation.z = Math.PI / 2;
    stitchLine.position.set(0, -1.10, sideZ * 0.044);
    group.add(stitchLine);
  });

  // Double-coil metallic split keyring
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe8ebf0,
    metalness: 0.96,
    roughness: 0.12,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.038, 18, 48), chromeMat);
  ring1.position.set(0, -1.80, 0.017);
  ring1.castShadow = true;
  group.add(ring1);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.038, 18, 48), chromeMat);
  ring2.position.set(0, -1.80, -0.017);
  ring2.castShadow = true;
  group.add(ring2);

  group.scale.setScalar(0.86);
  group.position.y = 0.25;
  return group;
}

/**
 * Sculpted Pro-Grade 3D 5-Panel Trucker Cap:
 * - Structured high-forehead front foam panel with ZERO-distortion planar UVs centered squarely on +Z
 * - Breathable dark mesh rear panels with authentic back keyhole arch cutout + snapback strap
 * - Thick, solid, rounded pre-curved baseball visor brim with concentric twill stitching (ZERO gap / ZERO sharp corners!)
 */
function build3DCap(
  frontTex: THREE.CanvasTexture,
  color: ProductColorOption,
  capStyle: 'malla' | 'army' = 'malla'
): THREE.Group {
  const group = new THREE.Group();
  const isArmy = capStyle === 'army';
  const bodyHex = color.hex || '#FFFFFF';
  const bodyIsDark = Boolean(color.isDark);

  let rearTex: THREE.CanvasTexture;
  if (isArmy) {
    rearTex = new THREE.CanvasTexture(buildArmyTwillTexture(bodyHex, bodyIsDark));
    rearTex.colorSpace = THREE.SRGBColorSpace;
  } else {
    rearTex = new THREE.CanvasTexture(buildTruckerMeshTexture());
    rearTex.wrapS = THREE.RepeatWrapping;
    rearTex.wrapT = THREE.RepeatWrapping;
    rearTex.repeat.set(10, 6);
    rearTex.colorSpace = THREE.SRGBColorSpace;
  }

  const visorTex = new THREE.CanvasTexture(
    isArmy ? buildVisorTwillTexture(bodyHex, bodyIsDark) : buildVisorTwillTexture('#18191D', true)
  );
  visorTex.colorSpace = THREE.SRGBColorSpace;

  const rearAccentHex = isArmy
    ? new THREE.Color(bodyHex)
    : new THREE.Color(
        color.id === 'olive'
          ? 0x2a3527
          : color.id === 'navy-white' || color.id === 'navy-solid'
            ? 0x162542
            : color.id === 'red-army'
              ? 0x8f1920
              : 0x16171b
      );

  const darkCottonMat = new THREE.MeshStandardMaterial({
    color: rearAccentHex,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    map: visorTex,
    color: isArmy
      ? 0xffffff
      : color.id === 'olive'
        ? 0x4b5c45
        : color.id === 'navy-white' || color.id === 'navy-solid'
          ? 0x3b5380
          : color.id === 'red-army'
            ? 0xc8232c
            : 0xffffff,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  const meshMat = new THREE.MeshStandardMaterial({
    map: rearTex,
    color: isArmy
      ? 0xffffff
      : color.id === 'olive'
        ? 0x4b5c45
        : color.id === 'navy-white' || color.id === 'navy-solid'
          ? 0x3b5380
          : color.id === 'red-army'
            ? 0xc8232c
            : 0xffffff,
    roughness: isArmy ? 0.88 : 0.86,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  const frontFoamMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: isArmy ? 0.86 : 0.78,
    metalness: 0.0,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  // Shared structured Trucker Crown surface function:
  // phi = 0 is DEAD FRONT (+Z), phi in [-PI, +PI], elev in [0 (base) .. 1 (top button)]
  const rx = 1.06;
  const rz = 1.14;
  const crownH = 1.24;
  const frontHalfPhi = 1.04; // ~60 degrees each side -> crisp 120-degree structured front panel!

  const crownPoint = (phi: number, elev: number): THREE.Vector3 => {
    const theta = elev * (Math.PI * 0.5); // 0..pi/2
    const absPhi = Math.abs(phi);
    const frontFactor = 1 - smoothstep(0.65, 1.35, absPhi);

    // Structured trucker forehead stands proud & steeper in front, rounder in back!
    const radialPow = 0.74 * frontFactor + 0.96 * (1 - frontFactor);
    const rFactor = Math.pow(Math.max(0, Math.cos(theta)), radialPow);
    const yFactor = Math.pow(Math.sin(theta), 0.88 * frontFactor + 0.98 * (1 - frontFactor));

    // Gentle forward forehead fullness on front panel
    const foreheadPush = 0.08 * Math.sin(theta * 1.6) * frontFactor;

    const x = rx * Math.sin(phi) * rFactor;
    const z = (rz * Math.cos(phi)) * rFactor + foreheadPush * Math.cos(phi);
    const y = crownH * yFactor;
    return new THREE.Vector3(x, y, z);
  };

  // 1. FRONT FOAM PANEL MESH (phi in [-frontHalfPhi, +frontHalfPhi]) with distortion-free planar UVs!
  {
    const segU = 44;
    const segV = 28;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];

    for (let j = 0; j <= segV; j++) {
      const elev = j / segV;
      for (let i = 0; i <= segU; i++) {
        const uNorm = i / segU;
        const phi = -frontHalfPhi + uNorm * (frontHalfPhi * 2);
        const p = crownPoint(phi, elev);
        pos.push(p.x, p.y, p.z);

        // Clean orthographic front projection -> ZERO pole pinching, logo stays 100% upright & true circle!
        const u = 0.5 + p.x / (rx * 1.82);
        const v = 0.04 + (p.y / crownH) * 0.92;
        uvs.push(u, v);
      }
    }

    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * (segU + 1) + i;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }

    const frontGeo = new THREE.BufferGeometry();
    frontGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    frontGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    frontGeo.setIndex(idx);
    frontGeo.computeVertexNormals();

    const frontMesh = new THREE.Mesh(frontGeo, frontFoamMat);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    group.add(frontMesh);
  }

  // Helper for the smooth semicircular rear keyhole arch height (ZERO stair-steps!)
  const keyholeHalfAngle = 0.44;
  const keyholeHeight = 0.30;
  const getKeyholeMinElev = (phi: number): number => {
    const distFromBack = Math.abs(Math.abs(phi) - Math.PI);
    if (distFromBack >= keyholeHalfAngle) return 0;
    const t = distFromBack / keyholeHalfAngle; // 0 (center back) .. 1 (arch sides)
    return keyholeHeight * Math.sqrt(Math.max(0, 1 - t * t));
  };

  // 2. REAR 4-PANEL BREATHABLE MESH CROWN (smooth continuous arch — ZERO pixelated stair-steps!)
  {
    const segU = 72;
    const segV = 28;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const phiStart = frontHalfPhi;
    const phiSpan = Math.PI * 2 - frontHalfPhi * 2;

    for (let j = 0; j <= segV; j++) {
      const vNorm = j / segV;
      for (let i = 0; i <= segU; i++) {
        const uNorm = i / segU;
        const phiRaw = phiStart + uNorm * phiSpan;
        const phi = phiRaw > Math.PI ? phiRaw - Math.PI * 2 : phiRaw;
        const minElev = getKeyholeMinElev(phi);
        const elev = minElev + vNorm * (1 - minElev);
        const p = crownPoint(phi, elev);
        pos.push(p.x, p.y, p.z);
        uvs.push(uNorm, elev);
      }
    }

    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * (segU + 1) + i;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }

    const backGeo = new THREE.BufferGeometry();
    backGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    backGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    backGeo.setIndex(idx);
    backGeo.computeVertexNormals();

    const backMesh = new THREE.Mesh(backGeo, meshMat);
    backMesh.castShadow = true;
    group.add(backMesh);

    // Smooth cloth binding trim outlining the semicircular keyhole cutout!
    const archPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 24; k++) {
      const phiRaw = Math.PI - keyholeHalfAngle + (k / 24) * (keyholeHalfAngle * 2);
      const phi = phiRaw > Math.PI ? phiRaw - Math.PI * 2 : phiRaw;
      const p = crownPoint(phi, getKeyholeMinElev(phi));
      archPts.push(p.multiplyScalar(1.004));
    }
    const archTrim = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 32, 0.018, 10, false),
      darkCottonMat
    );
    group.add(archTrim);
  }

  // 3. TOP CROWN FABRIC BUTTON + SIDE SEAM PIPING
  const btnMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color.hex || '#FFFFFF'),
    roughness: 0.65,
  });
  const topBtn = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 14), btnMat);
  topBtn.scale.set(1, 0.42, 1);
  topBtn.position.set(0, crownH + 0.015, 0.02);
  group.add(topBtn);

  // Subtle dark cord piping along left & right transitions between front foam and mesh
  [-frontHalfPhi, frontHalfPhi].forEach((seamPhi) => {
    const seamPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 16; k++) {
      const pt = crownPoint(seamPhi, k / 16);
      pt.multiplyScalar(1.006);
      seamPts.push(pt);
    }
    const seamCurve = new THREE.CatmullRomCurve3(seamPts);
    const seamTube = new THREE.Mesh(new THREE.TubeGeometry(seamCurve, 24, 0.012, 8, false), darkCottonMat);
    group.add(seamTube);
  });

  // 4. THICK, SOLID, ROUNDED PRE-CURVED BASEBALL VISOR BRIM (ZERO GAP, ZERO SHARP CORNERS!)
  {
    const segPhi = 56;
    const segR = 14;
    const visorHalfPhi = 1.18; // Hugs smoothly around front ±67.6°
    const brimThickness = 0.052;

    const brimPoint = (phi: number, t: number, yOffset: number): THREE.Vector3 => {
      // Base point anchored flush right into the front oval crown base
      const baseX = rx * 0.985 * Math.sin(phi);
      const baseZ = rz * 0.985 * Math.cos(phi);

      // Smooth rounded baseball bill length: 1.12 dead front, tapers smoothly to 0 right into the temples!
      const u = phi / visorHalfPhi; // -1 .. +1
      const taper = Math.pow(Math.max(0, Math.cos(u * Math.PI * 0.5)), 0.78);
      const billLen = 1.12 * taper;

      // Protrude smoothly forward along a slightly converging natural bill direction
      const dirX = Math.sin(phi * 0.52);
      const dirZ = Math.cos(phi * 0.52);

      const x = baseX + dirX * billLen * t;
      const z = baseZ + dirZ * billLen * t;

      // Smooth curved baseball arch across X & downward pitch — BOTH taper cleanly to 0 at t=0 and at temples (taper=0)!
      const archDrop = 0.20 * (u * u) * t * taper;
      const tipPitch = -0.15 * t * taper;
      // Gently taper thickness to match sweatband right at temple tips
      const y = 0.025 - archDrop + tipPitch + yOffset * (0.35 + 0.65 * taper);
      return new THREE.Vector3(x, y, z);
    };

    const buildSurface = (yOff: number, flipWinding: boolean) => {
      const pos: number[] = [];
      const uvs: number[] = [];
      const idx: number[] = [];
      for (let j = 0; j <= segR; j++) {
        const t = j / segR;
        for (let i = 0; i <= segPhi; i++) {
          const uNorm = i / segPhi;
          const phi = -visorHalfPhi + uNorm * (visorHalfPhi * 2);
          const p = brimPoint(phi, t, yOff);
          pos.push(p.x, p.y, p.z);
          uvs.push(uNorm, t);
        }
      }
      for (let j = 0; j < segR; j++) {
        for (let i = 0; i < segPhi; i++) {
          const a = j * (segPhi + 1) + i;
          const b = a + 1;
          const c = a + (segPhi + 1);
          const d = c + 1;
          if (flipWinding) idx.push(a, d, b, a, c, d);
          else idx.push(a, b, d, a, d, c);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    const topVisor = new THREE.Mesh(buildSurface(brimThickness * 0.5, false), visorMat);
    topVisor.castShadow = true;
    topVisor.receiveShadow = true;
    group.add(topVisor);

    const botVisor = new THREE.Mesh(buildSurface(-brimThickness * 0.5, true), darkCottonMat);
    botVisor.castShadow = true;
    group.add(botVisor);

    // Smooth rounded outer edge lip wrapping around the entire front perimeter of the brim!
    const edgePts: THREE.Vector3[] = [];
    for (let i = 0; i <= segPhi; i++) {
      const phi = -visorHalfPhi + (i / segPhi) * (visorHalfPhi * 2);
      edgePts.push(brimPoint(phi, 1.0, 0));
    }
    const edgeCurve = new THREE.CatmullRomCurve3(edgePts);
    const edgeLip = new THREE.Mesh(
      new THREE.TubeGeometry(edgeCurve, 64, brimThickness * 0.52, 12, false),
      darkCottonMat
    );
    edgeLip.castShadow = true;
    group.add(edgeLip);
  }

  // 5. INNER SWEATBAND (excluding rear keyhole gap) + REAR SNAPBACK PLASTIC ADJUSTER STRAP
  const sweatPts: THREE.Vector3[] = [];
  const sweatStart = -(Math.PI - keyholeHalfAngle + 0.02);
  const sweatEnd = Math.PI - keyholeHalfAngle + 0.02;
  for (let i = 0; i <= 48; i++) {
    const phi = sweatStart + (i / 48) * (sweatEnd - sweatStart);
    const p = crownPoint(phi, 0.01);
    sweatPts.push(new THREE.Vector3(p.x * 0.992, 0.02, p.z * 0.992));
  }
  const sweatBand = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sweatPts), 64, 0.028, 10, false),
    darkCottonMat
  );
  group.add(sweatBand);

  // Rear adjuster strap: Matching cotton fabric + brushed metal buckle on Army cap, matte-black Snapback on Mesh Trucker!
  const snapPts: THREE.Vector3[] = [];
  const snapSpan = keyholeHalfAngle + 0.14;
  for (let i = 0; i <= 20; i++) {
    const phiRaw = Math.PI - snapSpan + (i / 20) * (snapSpan * 2);
    const phi = phiRaw > Math.PI ? phiRaw - Math.PI * 2 : phiRaw;
    const p = crownPoint(phi, 0.05);
    snapPts.push(new THREE.Vector3(p.x * 1.002, 0.065, p.z * 1.002));
  }
  const snapStrap = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(snapPts), 28, 0.042, 10, false),
    isArmy
      ? darkCottonMat
      : new THREE.MeshStandardMaterial({ color: 0x111215, roughness: 0.42, metalness: 0.1 })
  );
  snapStrap.scale.set(1, 1.55, 1);
  group.add(snapStrap);

  if (isArmy) {
    // Classic brushed-steel rectangular slide buckle at rear center of Army cotton strap
    const buckleGeo = createRoundedBlockGeo(0.22, 0.14, 0.06, 0.02, 0.008);
    const buckleMesh = new THREE.Mesh(
      buckleGeo,
      new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.25, metalness: 0.85 })
    );
    const backMid = crownPoint(Math.PI, 0.05);
    buckleMesh.position.set(0, 0.095, backMid.z * 1.02);
    group.add(buckleMesh);
  }

  group.position.set(0, -0.42, -0.22);
  group.scale.setScalar(0.95);
  return group;
}

export const Product3DViewer: React.FC<Product3DViewerProps> = ({
  product,
  color,
  technique,
  artworkUrl,
  transform,
  darkStage,
  focusView,
  focusSeq,
  onRegisterCapture,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(!focusView || focusView === 'front');
  const [activeAngle, setActiveAngle] = useState<CameraFocusView>(focusView ?? 'front');

  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const activeTexturesRef = useRef<THREE.CanvasTexture[]>([]);
  const shadowPlaneRef = useRef<THREE.Mesh | null>(null);
  const isGarment = product.id === 'camiseta' || product.id === 'sueta';

  // Initialize Three.js Studio Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 540;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0.35, 0.45, 5.2);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Procedural HDRI Studio Environment for realistic ceramic clearcoat & chrome reflections!
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    // Balanced three-point studio lighting (preserves exact 2D fabric hues like Oatmeal/Sand without blowing out to white!)
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(3.8, 5.2, 4.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.radius = 6;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xf6f7fb, 0.50);
    fillLight.position.set(-4.5, 2.2, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfff5ec, 0.58);
    rimLight.position.set(0.5, 3.6, -5.0);
    scene.add(rimLight);

    const hemi = new THREE.HemisphereLight(0xffffff, 0xcac6be, 0.42);
    scene.add(hemi);

    // Subtle soft ground shadow receiver plane
    const shadowGeo = new THREE.PlaneGeometry(14, 14);
    const shadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.65;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);
    shadowPlaneRef.current = shadowPlane;

    // Smooth 360° OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.6;
    controls.maxDistance = 8.8;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.6;
    controlsRef.current = controls;

    // Register 3D PNG screenshot exporter for parent MockupStudio
    onRegisterCapture?.(() => {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 540;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let animId = 0;
    const tick = () => {
      animId = requestAnimationFrame(tick);
      controls.update();
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      onRegisterCapture?.(null);
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Sync auto-rotate toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Sync shadow opacity for light/dark stage
  useEffect(() => {
    if (shadowPlaneRef.current) {
      (shadowPlaneRef.current.material as THREE.ShadowMaterial).opacity = darkStage ? 0.38 : 0.16;
    }
  }, [darkStage]);

  const focusCamera = (view: CameraFocusView) => {
    setActiveAngle(view);
    if (!cameraRef.current || !controlsRef.current) return;
    if (view === 'sleeve-left') {
      setAutoRotate(false);
      cameraRef.current.position.set(-4.55, 0.35, 0.32);
      controlsRef.current.target.set(0, 0.14, 0);
    } else if (view === 'sleeve-right') {
      setAutoRotate(false);
      cameraRef.current.position.set(4.55, 0.35, 0.32);
      controlsRef.current.target.set(0, 0.14, 0);
    } else if (view === 'back') {
      setAutoRotate(false);
      cameraRef.current.position.set(0.0, 0.35, -5.1);
      controlsRef.current.target.set(0, 0, 0);
    } else {
      cameraRef.current.position.set(0.32, 0.42, 5.15);
      controlsRef.current.target.set(0, 0, 0);
    }
    controlsRef.current.update();
  };

  // Apply external focus view requests (e.g. clicking "Manga Izq." / "Manga Der." in MockupStudio!)
  useEffect(() => {
    if (!focusView) return;
    focusCamera(focusView);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusView, focusSeq]);

  // Rebuild 3D mesh & live CanvasTexture(s) whenever product, color, artwork, or text changes!
  useEffect(() => {
    let cancelled = false;
    const makeCanvasTexture = (canvas: HTMLCanvasElement) => {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    };

    const updateModel = async () => {
      const scene = sceneRef.current;
      if (!scene) return;

      const isGarmentProduct = product.id === 'camiseta' || product.id === 'sueta';
      let nextGroup: THREE.Group;
      let nextTextures: THREE.CanvasTexture[] = [];

      if (isGarmentProduct) {
        const { front, leftSleeve, rightSleeve } = await buildGarment3DTextures({
          product,
          color,
          technique,
          artworkUrl,
          transform,
        });
        if (cancelled) return;
        const frontTex = makeCanvasTexture(front);
        const leftTex = makeCanvasTexture(leftSleeve);
        const rightTex = makeCanvasTexture(rightSleeve);
        nextTextures = [frontTex, leftTex, rightTex];
        nextGroup = buildTailored3DGarment(
          frontTex,
          color,
          product.id === 'sueta',
          leftTex,
          rightTex
        );
      } else {
        const texCanvas = await buildProduct3DTexture({
          product,
          color,
          technique,
          artworkUrl,
          transform,
        });
        if (cancelled) return;
        const texture = makeCanvasTexture(texCanvas);
        nextTextures = [texture];

        if (product.id === 'taza') {
          nextGroup = build3DMug(texture, color);
        } else if (product.id === 'botella') {
          nextGroup = build3DTumbler(texture, color, transform.tumblerStyle || '30oz');
        } else if (product.id === 'lanyard') {
          nextGroup = build3DLanyard(texture, transform.fullWrapMode);
        } else if (product.id === 'mini-lanyard') {
          nextGroup = build3DMiniLanyard(texture);
        } else {
          nextGroup = build3DCap(texture, color, transform.capStyle || 'malla');
        }
      }

      // Dispose previous group & textures cleanly
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        modelGroupRef.current.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m?.dispose());
          }
        });
      }
      activeTexturesRef.current.forEach((t) => t.dispose());
      activeTexturesRef.current = nextTextures;

      modelGroupRef.current = nextGroup;
      scene.add(nextGroup);
    };

    updateModel();
    return () => {
      cancelled = true;
    };
  }, [product, color, technique, artworkUrl, transform]);

  const resetCamera = () => {
    focusCamera('front');
  };

  return (
    <div className="relative h-full w-full flex items-center justify-center">
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Interactive 360° Controls Pill Overlay */}
      <div className="absolute bottom-2 inset-x-3 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
        {isGarment ? (
          <div
            className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-full p-0.5 backdrop-blur-md ${
              darkStage
                ? 'bg-white/12 ring-1 ring-white/15'
                : 'bg-white/90 shadow-sm ring-1 ring-black/10'
            }`}
          >
            {(
              [
                ['front', 'Frente'],
                ['sleeve-left', 'Manga Izq.'],
                ['sleeve-right', 'Manga Der.'],
                ['back', 'Espalda'],
              ] as const
            ).map(([view, label]) => (
              <button
                key={view}
                type="button"
                onClick={() => focusCamera(view)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                  activeAngle === view
                    ? 'bg-[#0B0C0E] text-white'
                    : darkStage
                      ? 'text-white/80 hover:text-white'
                      : 'text-[#3F4149] hover:text-[#0B0C0E]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div
            className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold backdrop-blur-md ${
              darkStage
                ? 'bg-white/10 text-white/90 ring-1 ring-white/15'
                : 'bg-white/85 text-[#0B0C0E] shadow-sm ring-1 ring-black/10'
            }`}
          >
            <RotateCw className="h-3 w-3 text-[#FF4429]" />
            <span>Arrastrá para rotar 360° · Rueda para zoom</span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-[#FF4429] text-white'
                : darkStage
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-white/90 text-[#0B0C0E] ring-1 ring-black/10 hover:bg-white'
            }`}
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{autoRotate ? 'Pausar' : 'Girar'}</span>
          </button>

          <button
            type="button"
            onClick={resetCamera}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
              darkStage
                ? 'bg-white/15 text-white hover:bg-white/25'
                : 'bg-white/90 text-[#0B0C0E] ring-1 ring-black/10 hover:bg-white'
            }`}
          >
            <Compass className="h-3 w-3" />
            <span>Centrar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
