import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowDownRight,
  Wand2,
  RotateCw,
} from 'lucide-react';
import { PRODUCTS, ProductId, ProductSpec } from '../data/products';
import { ArtworkTransform, renderProductMockup } from '../lib/mockupRenderer';

interface StudioHangingRackProps {
  products: ProductSpec[];
  selectedProductId: ProductId;
  onSelectProduct: (id: ProductId) => void;
  onCustomizeProduct: (id: ProductId) => void;
}

/**
 * Official D2 Marketing Group transparent brand assets from logos-marca/logo-transparente.png.
 * The showroom gallery ALWAYS uses bright/white studio bases with D2 Marketing Group's own official logo!
 */
const D2_BRAND_LOGO_TRANSPARENT = '/assets/brand/logo-transparente.png?v=2';
const D2_BRAND_MARK_DARK = '/assets/brand/d2-mark-dark.png?v=2';

function getD2BrandArtForProduct(productId: string): string {
  if (productId === 'lanyard') return D2_BRAND_MARK_DARK;
  return D2_BRAND_LOGO_TRANSPARENT;
}

/**
 * Maps a discrete circular slot offset (-2, -1, 0, +1, +2, ±3) to its exact angle (radians)
 * along the 3D circular carousel ring so every product sits squarely ON the brushed-chrome ellipse
 * with generous horizontal separation and authentic depth perspective!
 */
function getSlotAngleRad(offset: number): number {
  if (offset === 0) return 0;
  const sign = offset > 0 ? 1 : -1;
  const abs = Math.abs(offset);
  if (abs === 1) return sign * ((46 * Math.PI) / 180);
  if (abs === 2) return sign * ((104 * Math.PI) / 180);
  if (abs === 3) return sign * ((154 * Math.PI) / 180);
  return Math.PI;
}

/**
 * Renders a single product physically hooked onto the revolving circular chrome carousel ring.
 * transformOrigin is pinned to '50% 0%' (exact hook-to-ring contact point) so hooks NEVER float or detach!
 */
const CarouselProductPiece: React.FC<{
  product: ProductSpec;
  isActive: boolean;
  offset: number;
  ringCx: number;
  ringCy: number;
  ringRx: number;
  ringRy: number;
  isMobile: boolean;
  onClick: () => void;
}> = ({ product, isActive, offset, ringCy, ringRx, ringRy, isMobile, onClick }) => {
  const isGarment =
    product.id === 'camiseta' || product.id === 'sueta' || product.id === 'polo';
  const hasRealSidePhoto = Boolean(product.sideImage);
  const displayArtUrl = getD2BrandArtForProduct(product.id);

  // For Lanyard & Mini Lanyard, render a real clipped ribbon mockup with official D2 branding
  const isRibbonProduct = product.id === 'lanyard' || product.id === 'mini-lanyard';
  const [renderedRibbonUrl, setRenderedRibbonUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isRibbonProduct) return;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 760;

    const d2WhiteRibbon =
      product.colors.find((c) => c.id === 'white' || c.hex.toUpperCase() === '#FFFFFF') || {
        id: 'white',
        name: 'Base Blanca',
        hex: '#FFFFFF',
      };

    const isMini = product.id === 'mini-lanyard';
    const rackTransform: ArtworkTransform = {
      x: 0,
      y: 0,
      scale: isMini ? 0.80 : 0.78,
      rotation: 0,
      removeWhiteBg: false,
      repeatPattern: true,
      fullWrapMode: false,
      lanyardView: 'full',
      customText: isMini ? '' : 'MARKETING GROUP',
      customTextColor: '#1F1716',
      textX: 0,
      textY: 0,
      textSize: 24,
      textRotation: 0,
      textFont: 'montserrat',
      textTracking: 2,
      textUppercase: true,
      textOutline: false,
    };

    renderProductMockup({
      canvas,
      product,
      color: d2WhiteRibbon,
      technique: 'sublimacion',
      artworkUrl: isMini ? D2_BRAND_LOGO_TRANSPARENT : D2_BRAND_MARK_DARK,
      transform: rackTransform,
      showGuides: false,
    }).then(() => {
      if (!cancelled) {
        setRenderedRibbonUrl(canvas.toDataURL('image/png'));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isRibbonProduct, product]);

  // Exact parametric position on the 3D rotating circular carousel ellipse!
  const angle = getSlotAngleRad(offset);
  const absOff = Math.abs(offset);
  const posX = Math.sin(angle) * ringRx;
  const posY = ringCy + Math.cos(angle) * ringRy;

  // Authentic perspective scale, opacity & layering around the 360° circular ring
  const scale =
    absOff === 0 ? 1.0 : absOff === 1 ? (isMobile ? 0.72 : 0.78) : absOff === 2 ? 0.58 : 0.44;
  const opacity =
    absOff === 0
      ? 1
      : absOff === 1
        ? isMobile
          ? 0.78
          : 0.94
        : absOff === 2
          ? isMobile
            ? 0
            : 0.62
          : isMobile
            ? 0
            : 0.24;
  const zIndex = absOff === 0 ? 35 : absOff === 1 ? 24 : absOff === 2 ? 14 : 8;
  const isClickable = absOff <= (isMobile ? 1 : 2);

  const showingSideGarment = !isActive && hasRealSidePhoto && Boolean(product.sideImage);

  // Calibrated top alignment so EVERY product's hook / suspension stem connects with ZERO air gap!
  const getProductTopOffsetClass = () => {
    if (isGarment) {
      if (showingSideGarment) {
        return product.id === 'sueta' ? '-mt-[6px]' : '-mt-[11px]';
      }
      return '-mt-[13px]';
    }
    if (product.id === 'lanyard') return '-mt-[36px]';
    if (product.id === 'mini-lanyard') return '-mt-[24px]';
    // Cap (top alpha = 17%), Mug (top alpha = 19%) & Tumbler (top alpha = 7.4%): meet the vertical display stem cleanly!
    if (product.id === 'gorra') return '-mt-[48px] sm:-mt-[54px]';
    if (product.id === 'taza') return '-mt-[50px] sm:-mt-[58px]';
    if (product.id === 'botella') return '-mt-[22px] sm:-mt-[26px]';
    return 'mt-0';
  };

  // Official D2 Marketing Group artwork overlay on active front product
  const renderFrontArtworkOverlay = () => {
    if (!isActive) return null;

    if (product.id === 'camiseta') {
      return (
        <div
          className="pointer-events-none absolute flex items-center justify-center"
          style={{ left: '36%', top: '32%', width: '28%', height: '28%' }}
        >
          <img
            src={displayArtUrl}
            alt="D2 Marketing Group en camiseta"
            className="max-h-full max-w-full object-contain"
            style={{ mixBlendMode: 'multiply', opacity: 0.94 }}
          />
        </div>
      );
    }

    if (product.id === 'polo') {
      return (
        <>
          {/* Crisp Polo Placket + 2 Buttons */}
          <div
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-b-sm border border-black/15 bg-[#F4F3EF]/95 shadow-sm"
            style={{ top: '21.5%', width: '4.2%', height: '13%' }}
          >
            <span className="mx-auto mt-2 block h-1.5 w-1.5 rounded-full bg-[#3A3D45]/75" />
            <span className="mx-auto mt-2.5 block h-1.5 w-1.5 rounded-full bg-[#3A3D45]/75" />
          </div>
          {/* Official D2 Chest Crest (Escudo) */}
          <div
            className="pointer-events-none absolute flex items-center justify-center"
            style={{ left: '54%', top: '31%', width: '13%', height: '13%' }}
          >
            <img
              src={displayArtUrl}
              alt="D2 Marketing Group en Polo Waffit"
              className="max-h-full max-w-full object-contain"
              style={{ mixBlendMode: 'multiply', opacity: 0.94 }}
            />
          </div>
        </>
      );
    }

    if (product.id === 'sueta') {
      return (
        <div
          className="pointer-events-none absolute flex items-center justify-center"
          style={{ left: '36.5%', top: '35%', width: '27%', height: '21%' }}
        >
          <img
            src={displayArtUrl}
            alt="D2 Marketing Group en sueta"
            className="max-h-full max-w-full object-contain"
            style={{ mixBlendMode: 'multiply', opacity: 0.92 }}
          />
        </div>
      );
    }

    if (product.id === 'gorra') {
      return (
        <div
          className="pointer-events-none absolute flex items-center justify-center"
          style={{ left: '37%', top: '28%', width: '26%', height: '22%' }}
        >
          <img
            src={displayArtUrl}
            alt="D2 Marketing Group en gorra"
            className="max-h-full max-w-full object-contain"
            style={{ mixBlendMode: 'multiply', opacity: 0.94 }}
          />
        </div>
      );
    }

    if (product.id === 'taza') {
      return (
        <div
          className="pointer-events-none absolute flex items-center justify-center"
          style={{ left: '29%', top: '36%', width: '28%', height: '28%' }}
        >
          <img
            src={displayArtUrl}
            alt="D2 Marketing Group en taza"
            className="max-h-full max-w-full object-contain"
            style={{ mixBlendMode: 'multiply', opacity: 0.92 }}
          />
        </div>
      );
    }

    if (product.id === 'botella') {
      return (
        <div
          className="pointer-events-none absolute flex items-center justify-center"
          style={{ left: '36.5%', top: '26%', width: '27%', height: '26%' }}
        >
          <img
            src={displayArtUrl}
            alt="D2 Marketing Group en botella tumbler"
            className="max-h-full max-w-full object-contain"
            style={{ mixBlendMode: 'multiply', opacity: 0.92 }}
          />
        </div>
      );
    }

    return null;
  };

  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={isActive ? `Personalizar ${product.name}` : `Ver ${product.name}`}
      initial={false}
      animate={{
        x: posX,
        y: posY,
        scale,
        opacity,
        zIndex,
      }}
      transition={{
        type: 'spring',
        stiffness: 185,
        damping: 25,
        mass: 0.95,
      }}
      style={{
        transformOrigin: '50% 0%',
        pointerEvents: isClickable ? 'auto' : 'none',
        perspective: 1100,
      }}
      className="group absolute top-0 left-1/2 -ml-[150px] sm:-ml-[175px] w-[300px] sm:w-[350px] flex flex-col items-center focus:outline-none cursor-pointer"
    >
      {/* Physical Machined Chrome Carousel Ring Clasp — ALWAYS clamped directly around the rotating rail! */}
      <div className="relative z-30 flex flex-col items-center -mt-[8px]">
        {/* Split chrome collar gripping the circular tube */}
        <div className="h-[15px] w-[14px] rounded-full bg-gradient-to-b from-[#F4F6F9] via-[#9EA6B2] to-[#3A3F4A] shadow-[0_2px_6px_rgba(0,0,0,0.65)] ring-1 ring-white/50 flex items-center justify-center">
          <div className="h-[4px] w-[4px] rounded-full bg-[#191B20] ring-1 ring-white/30" />
        </div>

        {/* Dedicated physical connector stem per product category (ZERO floating air gaps!) */}
        {isGarment ? (
          /* Short swivel eyelet right where the coat hanger hook loops onto the carousel ring */
          <div className="-mt-[2px] h-[6px] w-[4px] rounded-b-full bg-gradient-to-b from-[#D2D7DF] to-[#6B727E]" />
        ) : product.id === 'gorra' || product.id === 'taza' || product.id === 'botella' ? (
          /* Sleek brushed-steel display stem + matte-black grip clip reaching straight to the cap button / mug / tumbler lid! */
          <>
            <div
              className={`${
                product.id === 'botella' ? 'h-[16px] sm:h-[20px]' : 'h-[44px] sm:h-[52px]'
              } w-[2.5px] bg-gradient-to-b from-[#E5E9F0] via-[#9DA5B2] to-[#565D69] shadow-sm`}
            />
            <div className="h-[11px] w-[24px] rounded-sm bg-gradient-to-b from-[#3E434E] to-[#12141A] shadow-md ring-1 ring-white/25" />
          </>
        ) : (
          /* Lanyard / Mini-Lanyard short swivel clip directly holding the satin ribbon */
          <>
            <div className="h-[14px] w-[3px] bg-gradient-to-b from-[#DFE3EA] to-[#7D8490]" />
            <div className="h-[12px] w-[26px] rounded-sm bg-gradient-to-b from-[#3D424D] to-[#111318] shadow-md ring-1 ring-white/25" />
          </>
        )}
      </div>

      {/* Product Body Container with authentic 3D pivot & gentle hanger sway */}
      <div
        className={`relative z-20 w-full flex items-start justify-center ${getProductTopOffsetClass()} ${
          isActive ? 'animate-hanger-settle' : ''
        }`}
      >
        <motion.div
          initial={false}
          animate={{
            rotateY: isActive ? 0 : hasRealSidePhoto ? 0 : offset < 0 ? 52 : -52,
            scaleX: isActive ? 1 : hasRealSidePhoto ? 0.94 : 0.68,
            filter: isActive
              ? 'drop-shadow(0px 26px 32px rgba(0,0,0,0.58))'
              : 'drop-shadow(0px 14px 18px rgba(0,0,0,0.42))',
          }}
          transition={{
            duration: 0.5,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative flex h-[285px] sm:h-[345px] w-full items-start justify-center"
        >
          {showingSideGarment && product.sideImage ? (
            <img
              src={product.sideImage}
              alt={`${product.name} vista perfil`}
              draggable={false}
              className={`h-full w-auto max-w-[165px] sm:max-w-[190px] object-contain select-none transition-transform duration-300 group-hover:scale-[1.03] ${
                offset > 0 ? '-scale-x-100' : ''
              }`}
            />
          ) : (
            <div
              className={`relative flex items-start justify-center ${
                product.id === 'gorra' || product.id === 'taza' || product.id === 'botella'
                  ? 'h-[260px] sm:h-[310px] aspect-square'
                  : 'h-full w-full'
              }`}
            >
              <img
                src={isRibbonProduct && renderedRibbonUrl ? renderedRibbonUrl : product.frontImage}
                alt={product.name}
                draggable={false}
                className={`h-full w-auto object-contain select-none transition-transform duration-300 ${
                  isActive ? 'group-hover:scale-[1.02]' : ''
                }`}
              />
              {renderFrontArtworkOverlay()}
            </div>
          )}

          {!isActive && absOff === 1 && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <span className="whitespace-nowrap rounded-full bg-white/95 px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#0B0C0E] shadow-lg">
                {product.shortName}
              </span>
            </div>
          )}
        </motion.div>
      </div>
    </motion.button>
  );
};

export const StudioHangingRack: React.FC<StudioHangingRackProps> = ({
  products,
  selectedProductId,
  onSelectProduct,
  onCustomizeProduct,
}) => {
  const catalog = products.length > 0 ? products : PRODUCTS;
  const activeIndexRaw = catalog.findIndex((p) => p.id === selectedProductId);
  const activeIndex = activeIndexRaw >= 0 ? activeIndexRaw : 0;
  const activeProduct = catalog[activeIndex] || catalog[0];

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageW, setStageW] = useState(1140);
  const [spinSteps, setSpinSteps] = useState(0);
  const prevIndexRef = useRef(activeIndex);
  const touchStartX = useRef<number | null>(null);

  // Measure carousel stage width so the chrome ellipse & every hook align with sub-pixel precision on all screens!
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setStageW(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Track continuous carousel rotation direction so the hub & spokes visibly revolve smoothly!
  useEffect(() => {
    const prev = prevIndexRef.current;
    if (prev !== activeIndex) {
      let delta = activeIndex - prev;
      const half = catalog.length / 2;
      if (delta > half) delta -= catalog.length;
      if (delta < -half) delta += catalog.length;
      setSpinSteps((s) => s + delta);
      prevIndexRef.current = activeIndex;
    }
  }, [activeIndex, catalog.length]);

  const stepProduct = (dir: -1 | 1) => {
    const nextIdx = (activeIndex + dir + catalog.length) % catalog.length;
    onSelectProduct(catalog[nextIdx].id);
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') stepProduct(-1);
      if (e.key === 'ArrowRight') stepProduct(1);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, catalog]);

  const getCircularOffset = (idx: number) => {
    let diff = idx - activeIndex;
    const half = catalog.length / 2;
    if (diff > half) diff -= catalog.length;
    if (diff < -half) diff += catalog.length;
    return diff;
  };

  // Shared 3D perspective carousel ellipse dimensions (used identically by SVG ring + spokes + product hooks!)
  const isMobile = stageW < 640;
  const ringCx = stageW / 2;
  const ringCy = isMobile ? 54 : 66;
  const ringRx = isMobile
    ? Math.max(132, stageW * 0.39)
    : Math.min(435, stageW * 0.40);
  const ringRy = isMobile ? 22 : Math.min(36, stageW * 0.032);

  // Compute exact spoke endpoints around the revolving ring for all catalog slots
  const spokeAngles = catalog.map((_, idx) => getSlotAngleRad(getCircularOffset(idx)));

  return (
    <section
      id="showroom-riel"
      className="relative w-full overflow-hidden border-b border-white/10 studio-fluted-wall text-white"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 45) {
          stepProduct(delta > 0 ? -1 : 1);
        }
      }}
    >
      {/* Subtle top editorial meta strip */}
      <div className="relative z-30 mx-auto flex max-w-[1360px] items-center justify-between px-4 sm:px-8 pt-4 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-2 w-2 rounded-full bg-[#FF4429]" />
          <span className="font-mono-tech text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.22em] text-white/70">
            SHOWROOM D2 MARKETING GROUP · COSTA RICA
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-white/65 ring-1 ring-white/12">
            <RotateCw className="h-3 w-3 text-[#FF4429]" />
            <span>Estante Giratorio 360°</span>
          </span>
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-white/85 backdrop-blur-sm ring-1 ring-white/15">
            {String(activeIndex + 1).padStart(2, '0')} / {String(catalog.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* 3D REVOLVING CIRCULAR BOUTIQUE CAROUSEL STAGE */}
      <div ref={stageRef} className="relative mx-auto mt-1 h-[390px] sm:h-[465px] max-w-[1260px]">
        {/* SVG LAYER A (BACK, z-10): Ceiling Suspension Pole + Back Half of Revolving Chrome Ring + Radial Spokes + Revolving Hub */}
        <svg
          width={stageW}
          height={ringCy + ringRy + 26}
          viewBox={`0 0 ${stageW} ${ringCy + ringRy + 26}`}
          className="pointer-events-none absolute top-0 left-0 z-10 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="d2ChromeFront" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="32%" stopColor="#E4E8EE" />
              <stop offset="68%" stopColor="#8E96A4" />
              <stop offset="100%" stopColor="#3B404B" />
            </linearGradient>
            <linearGradient id="d2ChromeBack" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#A6AEBC" />
              <stop offset="50%" stopColor="#666D7A" />
              <stop offset="100%" stopColor="#2B2F38" />
            </linearGradient>
            <linearGradient id="d2PoleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#4F5563" />
              <stop offset="30%" stopColor="#F5F7FA" />
              <stop offset="60%" stopColor="#A4ACB8" />
              <stop offset="100%" stopColor="#363B45" />
            </linearGradient>
            <radialGradient id="d2HubGrad" cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ECEFF4" />
              <stop offset="55%" stopColor="#8D95A3" />
              <stop offset="100%" stopColor="#252932" />
            </radialGradient>
            <filter id="d2RingShadow" x="-10%" y="-40%" width="120%" height="220%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.6" />
            </filter>
          </defs>

          {/* Architectural Ceiling Mount Plate & Central Vertical Suspension Shaft */}
          <rect
            x={ringCx - 26}
            y={-6}
            width={52}
            height={10}
            rx={4}
            fill="url(#d2ChromeBack)"
          />
          <rect
            x={ringCx - 5}
            y={0}
            width={10}
            height={ringCy}
            fill="url(#d2PoleGrad)"
          />

          {/* Subtle Side Ceiling Tension Wires for Luxury Boutique Rigging Feel */}
          <line
            x1={ringCx - ringRx * 0.62}
            y1={-4}
            x2={ringCx - ringRx * 0.56}
            y2={ringCy - ringRy * 0.82}
            stroke="rgba(220,226,236,0.22)"
            strokeWidth={1.5}
          />
          <line
            x1={ringCx + ringRx * 0.62}
            y1={-4}
            x2={ringCx + ringRx * 0.56}
            y2={ringCy - ringRy * 0.82}
            stroke="rgba(220,226,236,0.22)"
            strokeWidth={1.5}
          />

          {/* Back Half of the Revolving Circular Chrome Rail (Upper Ellipse Arc) */}
          <path
            d={`M ${ringCx - ringRx} ${ringCy} A ${ringRx} ${ringRy} 0 0 1 ${ringCx + ringRx} ${ringCy}`}
            fill="none"
            stroke="url(#d2ChromeBack)"
            strokeWidth={isMobile ? 6 : 8}
            strokeLinecap="round"
            filter="url(#d2RingShadow)"
          />

          {/* Radial Spokes connecting Central Rotating Hub to each Carousel Station */}
          {spokeAngles.map((ang, i) => {
            const sx = ringCx + Math.sin(ang) * ringRx;
            const sy = ringCy + Math.cos(ang) * ringRy;
            const isFrontSpoke = Math.cos(ang) >= 0;
            return (
              <line
                key={i}
                x1={ringCx}
                y1={ringCy}
                x2={sx}
                y2={sy}
                stroke={isFrontSpoke ? 'rgba(228,233,242,0.42)' : 'rgba(160,168,182,0.24)'}
                strokeWidth={isFrontSpoke ? 2.2 : 1.5}
              />
            );
          })}

          {/* Central Machined Revolving Hub Collar (rotates visually on every click!) */}
          <ellipse
            cx={ringCx}
            cy={ringCy + 3}
            rx={30}
            ry={10}
            fill="#0D0F14"
            opacity={0.75}
          />
          <ellipse
            cx={ringCx}
            cy={ringCy}
            rx={28}
            ry={9}
            fill="url(#d2HubGrad)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth={1}
          />
          {/* Animated revolving index pins on the hub so the spin is unmistakably tactile */}
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = ((deg + spinSteps * -60) * Math.PI) / 180;
            const bx = ringCx + Math.sin(rad) * 18;
            const by = ringCy + Math.cos(rad) * 5.2;
            return (
              <circle
                key={deg}
                cx={bx}
                cy={by}
                r={1.9}
                fill={Math.cos(rad) > 0 ? '#FF4429' : '#2E323C'}
                opacity={Math.cos(rad) > 0 ? 0.95 : 0.65}
              />
            );
          })}
        </svg>

        {/* SVG LAYER B (FRONT ARC, z-18): Front Half of Revolving Chrome Ring (passes IN FRONT of back products, BEHIND front clasps!) */}
        <svg
          width={stageW}
          height={ringCy + ringRy + 26}
          viewBox={`0 0 ${stageW} ${ringCy + ringRy + 26}`}
          className="pointer-events-none absolute top-0 left-0 z-[18] overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="d2ChromeFrontArc" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="32%" stopColor="#E4E8EE" />
              <stop offset="68%" stopColor="#8E96A4" />
              <stop offset="100%" stopColor="#3B404B" />
            </linearGradient>
            <filter id="d2RingShadowFront" x="-10%" y="-40%" width="120%" height="220%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.6" />
            </filter>
          </defs>
          {/* Polished Brushed-Chrome Front Ring Tube */}
          <path
            d={`M ${ringCx - ringRx} ${ringCy} A ${ringRx} ${ringRy} 0 0 0 ${ringCx + ringRx} ${ringCy}`}
            fill="none"
            stroke="url(#d2ChromeFrontArc)"
            strokeWidth={isMobile ? 8 : 11}
            strokeLinecap="round"
            filter="url(#d2RingShadowFront)"
          />
          {/* Crisp Top Specular Metallic Highlight along Front Ring */}
          <path
            d={`M ${ringCx - ringRx + 6} ${ringCy} A ${ringRx - 6} ${ringRy - 2} 0 0 0 ${ringCx + ringRx - 6} ${ringCy}`}
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </svg>

        {/* Subtle Architectural Ground Shadow Ring echoing the Circular Carousel Footprint */}
        <div
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 h-10 rounded-full opacity-55"
          style={{
            width: `${Math.round(ringRx * 1.85)}px`,
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.22) 55%, transparent 78%)',
          }}
        />

        {/* All 6 Products Physically Hooked onto the Circular Carousel Ring */}
        {catalog.map((product, idx) => {
          const offset = getCircularOffset(idx);
          const isActive = offset === 0;
          return (
            <CarouselProductPiece
              key={product.id}
              product={product}
              isActive={isActive}
              offset={offset}
              ringCx={ringCx}
              ringCy={ringCy}
              ringRx={ringRx}
              ringRy={ringRy}
              isMobile={isMobile}
              onClick={() => {
                if (isActive) {
                  onCustomizeProduct(product.id);
                } else {
                  onSelectProduct(product.id);
                }
              }}
            />
          );
        })}

        {/* Left / Right Carousel Rotation Controls */}
        <button
          type="button"
          onClick={() => stepProduct(-1)}
          aria-label="Girar estante a la izquierda"
          className="absolute left-3 sm:left-6 top-[56%] z-40 -translate-y-1/2 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/12 text-white shadow-lg shadow-black/35 backdrop-blur-md ring-1 ring-white/20 hover:bg-[#FF4429] hover:ring-[#FF4429] transition-all cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => stepProduct(1)}
          aria-label="Girar estante a la derecha"
          className="absolute right-3 sm:right-6 top-[56%] z-40 -translate-y-1/2 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white/12 text-white shadow-lg shadow-black/35 backdrop-blur-md ring-1 ring-white/20 hover:bg-[#FF4429] hover:ring-[#FF4429] transition-all cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Editorial Typography Readout Under Active Product (High-Contrast on Dark Fluted Wall) */}
      <div className="relative z-30 mx-auto max-w-[960px] px-4 pb-9 sm:pb-12 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeProduct.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center"
          >
            {activeProduct.promoBadge && (
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] text-white backdrop-blur-sm ring-1 ring-white/15">
                <Sparkles className="h-3 w-3 text-[#FF4429]" />
                {activeProduct.promoBadge}
              </span>
            )}

            <h1 className="font-display text-2xl sm:text-4xl font-medium uppercase tracking-[0.28em] text-white">
              {activeProduct.rackTitle}
            </h1>

            <p className="mt-2 font-mono-tech text-base sm:text-lg font-medium tracking-[0.14em] text-white/90">
              {activeProduct.rackPriceDisplay}
              <span className="mx-2.5 text-white/30">·</span>
              <span className="font-sans text-xs sm:text-sm tracking-[0.06em] text-white/65">
                {activeProduct.rackSubtitle}
              </span>
            </p>

            <button
              type="button"
              onClick={() => onCustomizeProduct(activeProduct.id)}
              className="group mt-4 inline-flex items-center gap-2.5 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-white/70 hover:text-white transition-colors cursor-pointer"
            >
              <span>TOCÁ DE NUEVO PARA PERSONALIZAR</span>
              <ArrowDownRight className="h-4 w-4 text-[#FF4429] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </button>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onCustomizeProduct(activeProduct.id)}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#FF4429] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-xl shadow-[#FF4429]/25 hover:brightness-110 transition-all cursor-pointer"
              >
                <Wand2 className="h-4 w-4" />
                <span>Subir mi diseño en {activeProduct.shortName}</span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Minimalist Product Rail Selector Pills */}
        <div className="mt-7 flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1 px-1">
          {catalog.map((p) => {
            const active = p.id === activeProduct.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p.id)}
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#0B0C0E] shadow-md'
                    : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white ring-1 ring-white/12'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
