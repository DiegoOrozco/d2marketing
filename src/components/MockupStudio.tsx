import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload,
  Download,
  RotateCcw,
  Sun,
  Moon,
  Sparkles,
  Move,
  Grid,
  Repeat,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Wand2,
  Sliders,
  Layers,
  Eraser,
  Send,
  X,
  ArrowUpRight,
  Type,
  Image as ImageIcon,
  Trash2,
  FileText,
  Maximize2,
  Loader2,
  Box,
  ShoppingBag,
  Plus,
} from 'lucide-react';
import {
  ARMY_CAP_COLORS,
  BOTTLE_MODELS,
  BottleModelId,
  PRODUCTS,
  ProductColorOption,
  ProductId,
  ProductSpec,
  TRUCKER_MESH_COLORS,
  TechniqueId,
  SAMPLE_ART_PRESETS,
  WHATSAPP_NUMBER,
  calculateUnitPrice,
  formatCRC,
} from '../data/products';
import {
  ArtworkTransform,
  FontGroup,
  TEXT_FONTS,
  renderProductMockup,
} from '../lib/mockupRenderer';
import { readUploadedDesignFile, renderPdfFilePage } from '../lib/pdfToImage';
import {
  DEFAULT_D2_OBSERVATIONS,
  PrintDesignSpec,
  ProformaLineItem,
  ProposalRecord,
  buildShareLink,
  createProposal,
} from '../lib/api';
import { downloadAutomaticProformaPdf } from '../lib/proformaPdf';
import { CameraFocusView, Product3DViewer } from './Product3DViewer';

interface MockupStudioProps {
  products: ProductSpec[];
  whatsappNumber?: string;
  selectedProductId: ProductId;
  onSelectProduct: (id: ProductId) => void;
  onArtworkUploaded: (dataUrl: string | null) => void;
  onProposalCreated: (proposal: ProposalRecord) => void;
  onOpenPreview: (id: string) => void;
}

/** Light / pastel bases physically compatible with textile sublimation */
const SUBLIMATION_LIGHT_PALETTES: Record<string, ProductColorOption[]> = {
  camiseta: [
    { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
    { id: 'sand', name: 'Arena Crudo', hex: '#EAE2D5', tintOpacity: 0.35 },
    { id: 'sub-ash', name: 'Gris Jaspe Claro', hex: '#E2E4E8', tintOpacity: 0.36 },
    { id: 'sub-sky', name: 'Celeste Pastel', hex: '#DCEBF5', tintOpacity: 0.36 },
    { id: 'sub-blush', name: 'Rosa Pastel', hex: '#F5E2E6', tintOpacity: 0.34 },
  ],
  polo: [
    { id: 'white', name: 'Blanco', hex: '#FFFFFF', tintOpacity: 0 },
    { id: 'pink', name: 'Rosado', hex: '#E8B8C8', tintOpacity: 0.65 },
  ],
  sueta: [
    { id: 'sub-snow', name: 'Blanco Nieve', hex: '#F6F5F2', tintOpacity: 0.06 },
    { id: 'oat', name: 'Hueso / Crudo', hex: '#DFD8CA', tintOpacity: 0.14 },
    { id: 'sub-melange', name: 'Gris Melange Claro', hex: '#DCDFE4', tintOpacity: 0.32 },
  ],
  gorra: [
    { id: 'classic', name: 'Blanco / Negro', hex: '#FFFFFF', tintOpacity: 0 },
    { id: 'navy-white', name: 'Crema / Marino', hex: '#EDE8DD', tintOpacity: 0.28 },
    { id: 'sub-pearl', name: 'Gris Perla', hex: '#E3E5E9', tintOpacity: 0.32 },
  ],
  botella: [
    { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
    { id: 'yellow', name: 'Amarillo', hex: '#E0D320', tintOpacity: 0.85 },
    { id: 'mint', name: 'Menta', hex: '#32B2C2', tintOpacity: 0.86 },
    { id: 'pink', name: 'Rosado', hex: '#D99AB0', tintOpacity: 0.82 },
  ],
};

const DEFAULT_TRANSFORM: ArtworkTransform = {
  x: 0,
  y: -0.06,
  scale: 1,
  rotation: 0,
  removeWhiteBg: false,
  repeatPattern: false,
  fullWrapMode: false,
  lanyardView: 'full',
  capStyle: 'malla',
  tumblerStyle: '30oz',
  customText: '',
  customTextColor: '#0B0C0E',
  textX: 0,
  textY: 0.28,
  textSize: 34,
  textRotation: 0,
  textFont: 'montserrat',
  textTracking: 1,
  textUppercase: false,
  textOutline: false,
};

export const MockupStudio: React.FC<MockupStudioProps> = ({
  products,
  whatsappNumber = WHATSAPP_NUMBER,
  selectedProductId,
  onSelectProduct,
  onArtworkUploaded,
  onProposalCreated,
  onOpenPreview,
}) => {
  const catalog = products.length > 0 ? products : PRODUCTS;
  const product = catalog.find((p) => p.id === selectedProductId) || catalog[0];
  const [technique, setTechnique] = useState<TechniqueId>(product.defaultTechnique);
  const [colorId, setColorId] = useState<string>(product.colors[0].id);
  const [artworkUrl, setArtworkUrl] = useState<string | null>(SAMPLE_ART_PRESETS[0].dataUrl);
  const [artworkFileName, setArtworkFileName] = useState<string>('Logo D2 Oficial');
  const [transform, setTransform] = useState<ArtworkTransform>(DEFAULT_TRANSFORM);
  const [activeLayer, setActiveLayer] = useState<'art' | 'text'>('art');
  const [fontFilter, setFontFilter] = useState<'all' | FontGroup>('all');
  const [garmentGender, setGarmentGender] = useState<'Hombre' | 'Mujer' | 'Unisex'>('Hombre');
  const [garmentSize, setGarmentSize] = useState<'XS' | 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL'>('M');

  // PDF / File upload state
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadedPdfFile, setUploadedPdfFile] = useState<File | null>(null);
  const [pdfPageInfo, setPdfPageInfo] = useState<{ current: number; total: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Stage visual options
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [focus3DView, setFocus3DView] = useState<CameraFocusView>('front');
  const [focus3DSeq, setFocus3DSeq] = useState(0);
  const [darkStage, setDarkStage] = useState(false);
  const capture3DRef = useRef<(() => string | null) | null>(null);
  const [showGuides, setShowGuides] = useState(false);
  const [tiltEnabled, setTiltEnabled] = useState(true);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; origX: number; origY: number } | null>(null);

  // Order / Multi-Product Quotation Cart State
  const [cartItems, setCartItems] = useState<
    Array<
      ProformaLineItem & {
        productName: string;
        technique: TechniqueId;
        colorName: string;
        previewDataUrl?: string;
        itemNotes?: string;
      }
    >
  >([]);
  const [addedToCartToast, setAddedToCartToast] = useState(false);
  const [quantity, setQuantity] = useState<number>(product.defaultQty);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientCity, setClientCity] = useState('San José');
  const [includeIva, setIncludeIva] = useState(true);
  const [description, setDescription] = useState('');
  const [specialRequest, setSpecialRequest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdRecord, setCreatedRecord] = useState<ProposalRecord | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync defaults when user switches products
  useEffect(() => {
    const next = catalog.find((p) => p.id === selectedProductId) || catalog[0];
    setTechnique(next.defaultTechnique);
    setColorId(next.colors[0].id);
    setQuantity(next.defaultQty);
    const isRibbon = next.id === 'lanyard' || next.id === 'mini-lanyard';
    setTransform((prev) => ({
      ...prev,
      x: 0,
      y: isRibbon ? -0.14 : -0.05,
      rotation: 0,
      scale: isRibbon ? 0.95 : 1,
      repeatPattern: isRibbon,
      textX: 0,
      textY: isRibbon ? 0.16 : 0.3,
      textRotation: 0,
      lanyardView: 'full',
    }));
  }, [selectedProductId, catalog]);

  // Sublimation on garments/army-caps ONLY works on white or very light pastel bases (Gorra de Malla has white front so all mesh colors sublimate!)
  const isSublimationLightOnly =
    technique === 'sublimacion' &&
    product.supportedTechniques.includes('dtf') &&
    !(product.id === 'gorra' && transform.capStyle !== 'army');

  const getPaletteForState = React.useCallback(
    (
      prod: ProductSpec,
      subLightOnly: boolean,
      cStyle?: 'malla' | 'army',
      bStyle?: BottleModelId
    ): ProductColorOption[] => {
      if (prod.id === 'gorra') {
        if (cStyle === 'army') {
          return subLightOnly ? [ARMY_CAP_COLORS[0]] : ARMY_CAP_COLORS;
        }
        return TRUCKER_MESH_COLORS;
      }
      if (prod.id === 'botella') {
        const model = BOTTLE_MODELS.find((m) => m.id === (bStyle || '30oz')) || BOTTLE_MODELS[0];
        if (!subLightOnly) return model.colors;
        const lightOnly = model.colors.filter((c) => !c.isDark);
        return lightOnly.length > 0 ? lightOnly : [model.colors[0]];
      }
      if (!subLightOnly) return prod.colors;
      if (SUBLIMATION_LIGHT_PALETTES[prod.id]) {
        return SUBLIMATION_LIGHT_PALETTES[prod.id];
      }
      const lightOnly = prod.colors.filter((c) => !c.isDark);
      return lightOnly.length > 0 ? lightOnly : [prod.colors[0]];
    },
    []
  );

  const availableColors: ProductColorOption[] = React.useMemo(
    () =>
      getPaletteForState(
        product,
        isSublimationLightOnly,
        transform.capStyle,
        transform.tumblerStyle
      ),
    [getPaletteForState, product, isSublimationLightOnly, transform.capStyle, transform.tumblerStyle]
  );

  const activeColor =
    availableColors.find((c) => c.id === colorId) || availableColors[0] || product.colors[0];

  const handleSelectTechnique = (nextTech: TechniqueId) => {
    setTechnique(nextTech);
    const nextIsSubLight =
      nextTech === 'sublimacion' &&
      product.supportedTechniques.includes('dtf') &&
      !(product.id === 'gorra' && transform.capStyle !== 'army');
    const nextPalette = getPaletteForState(
      product,
      nextIsSubLight,
      transform.capStyle,
      transform.tumblerStyle
    );

    const currentStillValid = nextPalette.some((c) => c.id === colorId);
    if (!currentStillValid) {
      const first = nextPalette[0];
      setColorId(first.id);
      if (!first.isDark) {
        setTransform((prev) => ({ ...prev, customTextColor: '#0B0C0E' }));
        if (artworkUrl?.includes('/assets/brand/d2-logo-white.png')) {
          setArtworkUrl('/assets/brand/logo-transparente.png?v=2');
          setArtworkFileName('Logo D2 Oficial');
        }
      }
    }
  };

  // Auto-recommend DTF when dark garment is chosen (+ auto-switch official D2 demo logo dark <-> white!)
  const handleSelectColor = (newColorId: string) => {
    setColorId(newColorId);
    const chosen = availableColors.find((c) => c.id === newColorId);
    if (chosen?.isDark) {
      if (product.supportedTechniques.includes('dtf')) setTechnique('dtf');
      setTransform((prev) => ({ ...prev, customTextColor: '#FFFFFF' }));
      if (artworkUrl?.includes('/assets/brand/logo-transparente.png') || artworkUrl?.includes('/assets/brand/d2-logo-dark.png')) {
        setArtworkUrl('/assets/brand/d2-logo-white.png?v=2');
        setArtworkFileName('Logo D2 Blanco');
      }
    } else if (chosen && !chosen.isDark) {
      setTransform((prev) => ({ ...prev, customTextColor: '#0B0C0E' }));
      if (artworkUrl?.includes('/assets/brand/d2-logo-white.png')) {
        setArtworkUrl('/assets/brand/logo-transparente.png?v=2');
        setArtworkFileName('Logo D2 Oficial');
      }
    }
  };

  // Render 2D mockup canvas whenever any state changes (and ensure selected Google Font is loaded!)
  useEffect(() => {
    if (viewMode !== '2d') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const run = async () => {
      if (document.fonts && transform.customText.trim()) {
        const fontDef = TEXT_FONTS.find((f) => f.id === transform.textFont);
        if (fontDef) {
          try {
            await document.fonts.load(`${fontDef.weight} 32px ${fontDef.cssFamily}`);
          } catch {
            // Fallback silently if offline
          }
        }
      }
      if (cancelled) return;
      await renderProductMockup({
        canvas,
        product,
        color: activeColor,
        technique,
        artworkUrl,
        transform,
        showGuides: showGuides || isDragging,
        activeLayer,
      });
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [viewMode, product, activeColor, technique, artworkUrl, transform, showGuides, isDragging, activeLayer]);

  const { unitPrice, tierLabel } = calculateUnitPrice(product, quantity);
  const totalPrice = unitPrice * quantity;

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingFile(true);
    setUploadError(null);
    try {
      const parsed = await readUploadedDesignFile(file, 1);
      setArtworkUrl(parsed.dataUrl);
      setArtworkFileName(parsed.fileName);
      setActiveLayer('art');
      onArtworkUploaded(parsed.dataUrl);

      if (parsed.isPdf) {
        setUploadedPdfFile(file);
        setPdfPageInfo(parsed.pageCount > 1 ? { current: 1, total: parsed.pageCount } : null);
      } else {
        setUploadedPdfFile(null);
        setPdfPageInfo(null);
      }

      const supportsFullWrap =
        product.id === 'lanyard' || product.id === 'mini-lanyard' || product.id === 'taza';
      const autoFullWrap = supportsFullWrap && parsed.isPanoramic;

      setTransform((prev) => ({
        ...prev,
        x: 0,
        y: autoFullWrap ? 0 : prev.y,
        scale: autoFullWrap ? 1 : prev.scale,
        rotation: 0,
        fullWrapMode: autoFullWrap,
        repeatPattern: autoFullWrap
          ? false
          : product.id === 'lanyard' || product.id === 'mini-lanyard'
            ? true
            : prev.repeatPattern,
        removeWhiteBg:
          !autoFullWrap &&
          !parsed.isPdf &&
          (file.type === 'image/jpeg' || file.name.toLowerCase().endsWith('.jpg')),
      }));
    } catch (err) {
      console.error(err);
      setUploadError('No pudimos leer ese archivo. Probá con PDF, PNG, JPG o SVG.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSwitchPdfPage = async (pageNum: number) => {
    if (!uploadedPdfFile) return;
    setUploadingFile(true);
    try {
      const parsed = await renderPdfFilePage(uploadedPdfFile, pageNum);
      setArtworkUrl(parsed.dataUrl);
      onArtworkUploaded(parsed.dataUrl);
      setPdfPageInfo({ current: parsed.currentPage, total: parsed.pageCount });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDownloadPng = () => {
    if (viewMode === '3d' && capture3DRef.current) {
      const dataUrl = capture3DRef.current();
      if (dataUrl) {
        const link = document.createElement('a');
        link.download = `D2-3D-${product.id}.png`;
        link.href = dataUrl;
        link.click();
        return;
      }
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `D2-previa-${product.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  // Canvas drag handlers to move EITHER logo OR text independently!
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setIsDragging(true);
    const movingText = activeLayer === 'text' && Boolean(transform.customText.trim());
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: movingText ? transform.textX : transform.x,
      origY: movingText ? transform.textY : transform.y,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (isDragging && dragStartRef.current) {
      const movingText = activeLayer === 'text' && Boolean(transform.customText.trim());
      const sensitivityX = product.id === 'mini-lanyard' || product.id === 'lanyard' ? 0.25 : 0.38;
      const sensitivityY = product.id === 'mini-lanyard' || product.id === 'lanyard' ? 0.45 : 0.36;
      const dx = (e.clientX - dragStartRef.current.clientX) / (rect.width * sensitivityX);
      const dy = (e.clientY - dragStartRef.current.clientY) / (rect.height * sensitivityY);

      if (movingText) {
        setTransform((prev) => ({
          ...prev,
          textX: Math.max(-1.15, Math.min(1.15, dragStartRef.current!.origX + dx)),
          textY: Math.max(-1.15, Math.min(1.15, dragStartRef.current!.origY + dy)),
        }));
      } else {
        setTransform((prev) => ({
          ...prev,
          x: Math.max(-1.15, Math.min(1.15, dragStartRef.current!.origX + dx)),
          y: Math.max(-1.15, Math.min(1.15, dragStartRef.current!.origY + dy)),
        }));
      }
      return;
    }

    if (tiltEnabled) {
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({ rx: -ny * 9, ry: nx * 11 });
    }
  };

  const onPointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const captureCurrentPreview = async (): Promise<string | undefined> => {
    if (viewMode === '3d' && capture3DRef.current) {
      return capture3DRef.current() || undefined;
    }
    if (canvasRef.current) {
      await renderProductMockup({
        canvas: canvasRef.current,
        product,
        color: activeColor,
        technique,
        artworkUrl,
        transform,
        showGuides: false,
        activeLayer,
      });
      return canvasRef.current.toDataURL('image/png');
    }
    return undefined;
  };

  const isCapType = product.id === 'gorra';
  const isTumblerType = product.id === 'botella';
  const activeCapStyle: 'malla' | 'army' = transform.capStyle === 'army' ? 'army' : 'malla';
  const activeTumblerStyle: BottleModelId = (transform.tumblerStyle as BottleModelId) || '30oz';
  const activeBottleModel =
    BOTTLE_MODELS.find((m) => m.id === activeTumblerStyle) || BOTTLE_MODELS[0];
  const resolvedProductName = isCapType
    ? activeCapStyle === 'army'
      ? 'Gorra Army (Tela Cerrada)'
      : 'Gorra de Malla (Trucker)'
    : isTumblerType
      ? activeBottleModel.title
      : product.name;
  const resolvedShortName = isCapType
    ? activeCapStyle === 'army'
      ? 'Gorra Army'
      : 'Gorra Malla'
    : isTumblerType
      ? activeBottleModel.shortTitle
      : product.shortName;
  const resolvedColorName =
    isCapType && activeCapStyle === 'army' && activeColor.id === 'classic'
      ? 'Blanco Puro'
      : activeColor.name;

  const handleAddCurrentToCart = async () => {
    const previewDataUrl = await captureCurrentPreview();
    const fontLabel = TEXT_FONTS.find((f) => f.id === transform.textFont)?.label || transform.textFont;
    const textSnippet = transform.customText.trim()
      ? ` · Texto: "${transform.customText.trim()}" (${fontLabel})`
      : '';
    const extraNote = description.trim() ? ` · ${description.trim()}` : '';
    const garmentMeta = isGarmentType ? ` · ${garmentGender} · Talla ${garmentSize}` : '';
    const lineDesc = `${resolvedProductName} (${resolvedColorName} · ${
      technique === 'dtf' ? 'DTF HD' : 'Sublimación'
    }${garmentMeta})${textSnippet}${extraNote}`;
    const currentDesignSpec: PrintDesignSpec = {
      productId: product.id,
      productName: resolvedProductName,
      technique,
      colorHex: activeColor.hex,
      colorName: resolvedColorName,
      isDarkBase: Boolean(activeColor.isDark),
      artworkUrl: artworkUrl || undefined,
      artworkFileName,
      transform: { ...transform },
    };

    setCartItems((prev) => [
      ...prev,
      {
        id: `cart-${Date.now()}-${prev.length + 1}`,
        description: lineDesc,
        quantity,
        unitPrice,
        unitLabel: 'Unidad',
        productId: product.id,
        productName: `${resolvedShortName} (${resolvedColorName})`,
        technique,
        colorName: resolvedColorName,
        previewUrl: previewDataUrl,
        previewDataUrl,
        designSpec: currentDesignSpec,
        itemNotes: description.trim() || undefined,
      },
    ]);
    setDescription('');
    setAddedToCartToast(true);
    setTimeout(() => setAddedToCartToast(false), 2200);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !clientPhone.trim() || !clientEmail.trim()) return;
    setSubmitting(true);
    try {
      let finalItems = cartItems;
      if (finalItems.length === 0) {
        const previewDataUrl = await captureCurrentPreview();
        const fontLabel = TEXT_FONTS.find((f) => f.id === transform.textFont)?.label || transform.textFont;
        const textMeta = transform.customText.trim()
          ? ` · Texto: "${transform.customText.trim()}" (${fontLabel})`
          : '';
        const currentDesignSpec: PrintDesignSpec = {
          productId: product.id,
          productName: resolvedProductName,
          technique,
          colorHex: activeColor.hex,
          colorName: resolvedColorName,
          isDarkBase: Boolean(activeColor.isDark),
          artworkUrl: artworkUrl || undefined,
          artworkFileName,
          transform: { ...transform },
        };
        const garmentMeta = isGarmentType ? ` · ${garmentGender} · Talla ${garmentSize}` : '';
        finalItems = [
          {
            id: `cart-${Date.now()}`,
            description: `${resolvedProductName} (${resolvedColorName} · ${
              technique === 'dtf' ? 'DTF HD' : 'Sublimación'
            }${garmentMeta})${textMeta}${description.trim() ? ` · ${description.trim()}` : ''}`,
            quantity,
            unitPrice,
            unitLabel: 'Unidad',
            productId: product.id,
            productName: `${resolvedShortName} (${resolvedColorName})`,
            technique,
            colorName: resolvedColorName,
            previewUrl: previewDataUrl,
            previewDataUrl,
            designSpec: currentDesignSpec,
            itemNotes: description.trim() || undefined,
          },
        ];
      }

      const importe = finalItems.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0);
      const iva = includeIva ? Math.round(importe * 0.13) : 0;
      const grandTotal = importe + iva;
      const totalQty = finalItems.reduce((acc, it) => acc + it.quantity, 0);
      const primaryPreview = finalItems[0]?.previewDataUrl;

      const manualMockups = finalItems
        .filter((it) => it.previewDataUrl)
        .map((it, idx) => ({
          id: `item-view-${idx + 1}`,
          label: `Ítem ${idx + 1}: ${it.quantity}× ${it.productName}`,
          url: it.previewDataUrl!,
        }));

      const titleSummary =
        finalItems.length > 1
          ? `Pedido Multi-Producto (${finalItems.length} artículos) · ${clientName.trim()}`
          : `${finalItems[0].productName} · ${clientName.trim()}`;

      const record = await createProposal({
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        clientEmail: clientEmail.trim(),
        projectTitle: titleSummary,
        productId: finalItems[0].productId || product.id,
        productName:
          finalItems.length > 1
            ? `${finalItems.length} artículos combinados`
            : `${resolvedProductName} (${resolvedColorName})`,
        technique: finalItems[0].technique,
        quantity: totalQty,
        unitPrice: Math.round(grandTotal / Math.max(1, totalQty)),
        totalPrice: grandTotal,
        description:
          finalItems.map((it, i) => `${i + 1}) ${it.quantity}× ${it.description}`).join('\n'),
        specialRequest,
        status: specialRequest ? 'solicitud' : 'montaje_listo',
        designerNotes: specialRequest
          ? 'Solicitud recibida con requerimientos especiales. El equipo de D2 preparará los montajes manuales finales y actualizará este mismo enlace.'
          : 'Previa y Proforma generadas automáticamente desde Estudio D2. Revisá cada artículo y confirmá para pasar a producción.',
        estimatedDays: totalQty >= 100 ? '5 a 7 días hábiles' : '3 a 5 días hábiles',
        clientPreviewUrl: primaryPreview,
        clientUploadedArtUrl: artworkUrl || undefined,
        designSpec: finalItems[0]?.designSpec,
        manualMockups,
        proforma: {
          number: `PRO-D2-${Math.floor(200 + Math.random() * 799)}`,
          validDays: 'Vigencia 15 días',
          contactPerson: clientName.trim(),
          city: clientCity.trim() || 'San José',
          paymentMethod: '50% adelanto · 50% contra entrega',
          discountPercent: 0,
          items: finalItems.map((it) => ({
            id: it.id,
            description: it.description,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            unitLabel: 'Unidad',
            productId: it.productId,
            previewUrl: it.previewDataUrl,
            designSpec: it.designSpec,
          })),
          shippingCost: 0,
          includeIva,
          paymentTerms:
            '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
          observations: DEFAULT_D2_OBSERVATIONS,
          accepted: false,
        },
      });

      setCreatedRecord(record);
      setCartItems([]);
      onProposalCreated(record);
    } catch (err) {
      console.error(err);
      alert('No pudimos guardar la solicitud. Verificá la conexión e intentá de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  const isLanyardType = product.id === 'lanyard' || product.id === 'mini-lanyard';
  const supportsFullWrap = isLanyardType || product.id === 'taza' || product.id === 'botella';
  const isGarmentType =
    product.id === 'camiseta' || product.id === 'sueta' || product.id === 'polo';
  const hasText = Boolean(transform.customText.trim());
  const visibleFonts =
    fontFilter === 'all' ? TEXT_FONTS : TEXT_FONTS.filter((f) => f.group === fontFilter);

  const applyGarmentPreset = (
    zone: 'center' | 'pocket' | 'sleeve-left' | 'sleeve-right' | 'bottom',
    targetLayer?: 'art' | 'text'
  ) => {
    const isSueta = product.id === 'sueta';
    const layer = targetLayer ?? activeLayer;
    if (targetLayer && targetLayer !== activeLayer) {
      setActiveLayer(targetLayer);
    }

    // Automatically focus the 3D camera onto the matching angle (side-profile for sleeves, front for chest/pocket!)
    const nextCam: CameraFocusView =
      zone === 'sleeve-left'
        ? 'sleeve-left'
        : zone === 'sleeve-right'
          ? 'sleeve-right'
          : 'front';
    setFocus3DView(nextCam);
    setFocus3DSeq((n) => n + 1);

    if (layer === 'text') {
      if (zone === 'center') {
        setTransform((prev) => ({
          ...prev,
          textX: 0,
          textY: isSueta ? -0.14 : -0.12,
          textSize: Math.max(28, prev.textSize),
          textRotation: 0,
        }));
      } else if (zone === 'pocket') {
        setTransform((prev) => ({
          ...prev,
          textX: isSueta ? 0.30 : 0.33,
          textY: isSueta ? -0.34 : -0.40,
          textSize: Math.min(prev.textSize, 20),
          textRotation: 0,
        }));
      } else if (zone === 'sleeve-left') {
        setTransform((prev) => ({
          ...prev,
          textX: isSueta ? -0.68 : -0.72,
          textY: isSueta ? -0.15 : -0.32,
          textSize: Math.min(prev.textSize, 16),
          textRotation: 0,
        }));
      } else if (zone === 'sleeve-right') {
        setTransform((prev) => ({
          ...prev,
          textX: isSueta ? 0.68 : 0.72,
          textY: isSueta ? -0.15 : -0.32,
          textSize: Math.min(prev.textSize, 16),
          textRotation: 0,
        }));
      } else if (zone === 'bottom') {
        setTransform((prev) => ({
          ...prev,
          textX: 0,
          textY: isSueta ? 0.62 : 0.82,
          textRotation: 0,
        }));
      }
      return;
    }

    // Active layer is 'art' (Logo)
    if (zone === 'center') {
      setTransform((prev) => ({ ...prev, x: 0, y: -0.18, scale: 0.95, rotation: 0 }));
    } else if (zone === 'pocket') {
      setTransform((prev) => ({
        ...prev,
        x: isSueta ? 0.30 : 0.33,
        y: isSueta ? -0.34 : -0.40,
        scale: 0.36,
        rotation: 0,
      }));
    } else if (zone === 'sleeve-left') {
      setTransform((prev) => ({
        ...prev,
        x: isSueta ? -0.68 : -0.72,
        y: isSueta ? -0.15 : -0.32,
        scale: isSueta ? 0.24 : 0.22,
        rotation: 0,
      }));
    } else if (zone === 'sleeve-right') {
      setTransform((prev) => ({
        ...prev,
        x: isSueta ? 0.68 : 0.72,
        y: isSueta ? -0.15 : -0.32,
        scale: isSueta ? 0.24 : 0.22,
        rotation: 0,
      }));
    } else if (zone === 'bottom') {
      setTransform((prev) => ({
        ...prev,
        x: 0,
        y: isSueta ? 0.54 : 0.72,
        scale: 0.55,
        rotation: 0,
      }));
    }
  };

  // Detect whether logo or text is currently placed on a garment sleeve (for 1-click 3D side-profile preview)
  const activeSleeveTarget: CameraFocusView | null = isGarmentType
    ? activeLayer === 'text'
      ? transform.textX <= -0.6
        ? 'sleeve-left'
        : transform.textX >= 0.6
          ? 'sleeve-right'
          : null
      : transform.x <= -0.6
        ? 'sleeve-left'
        : transform.x >= 0.6
          ? 'sleeve-right'
          : null
    : null;

  return (
    <section id="estudio-d2" className="relative mx-auto max-w-[1400px] overflow-x-hidden px-4 sm:px-8 py-10 sm:py-20">
      {/* Section Header */}
      <div className="mb-8 sm:mb-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] text-[#0B0C0E] shadow-sm ring-1 ring-black/8">
            <Sparkles className="h-3.5 w-3.5 text-[#FF4429]" />
            <span>ESTUDIO INTERACTIVO EN VIVO</span>
          </div>
          <h2 className="mt-4 font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0B0C0E]">
            Montá tu diseño y miralo real.
          </h2>
          <p className="mt-2.5 max-w-2xl text-sm sm:text-base text-[#5E6068]">
            Subí tu logo o arte, agregá textos con distintas tipografías, arrastrá cada elemento por
            separado y cotizá al instante. ¿Tenés requerimientos especiales? Lo armamos manualmente y
            te enviamos un <span className="font-semibold text-[#0B0C0E]">link exclusivo de aprobación</span>.
          </p>
        </div>

        {/* Horizontal Quick Product Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {catalog.map((p) => {
            const active = p.id === product.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p.id)}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0B0C0E] text-white shadow-lg shadow-black/15'
                    : 'bg-white text-[#3F4149] hover:bg-[#ECEAE4] ring-1 ring-black/8'
                }`}
              >
                <img src={p.frontImage} alt="" className="h-6 w-6 object-contain" />
                <span>{p.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: Interactive Photorealistic Canvas Stage (7 cols) — sized to fit 100% in viewport + independently scrollable */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto no-scrollbar space-y-3">
          <div
            className={`relative overflow-hidden rounded-[26px] border transition-colors duration-300 ${
              darkStage
                ? 'border-white/10 studio-stage-dark text-white'
                : 'border-black/10 studio-stage-grid text-[#0B0C0E]'
            } shadow-[0_24px_60px_-25px_rgba(11,12,14,0.18)]`}
          >
            {/* Stage Top Bar */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] ${
                    technique === 'dtf' ? 'bg-[#6D28D9] text-white' : 'bg-[#00A8E8] text-white'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  {technique === 'dtf' ? 'DTF HD' : 'SUBLIMACIÓN'}
                </span>
                {isCapType && (
                  <span
                    className={`rounded-full px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] ${
                      activeCapStyle === 'army'
                        ? 'bg-[#FF4429] text-white'
                        : darkStage
                          ? 'bg-white/15 text-white'
                          : 'bg-[#0B0C0E] text-white'
                    }`}
                  >
                    {activeCapStyle === 'army' ? 'GORRA ARMY' : 'GORRA MALLA'}
                  </span>
                )}
                {isTumblerType && (
                  <span
                    className={`rounded-full px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] ${
                      activeTumblerStyle !== '30oz'
                        ? 'bg-[#FF4429] text-white'
                        : darkStage
                          ? 'bg-white/15 text-white'
                          : 'bg-[#0B0C0E] text-white'
                    }`}
                  >
                    {activeBottleModel.shortTitle.toUpperCase()}
                  </span>
                )}
                <span
                  className={`rounded-full px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] ${
                    darkStage ? 'bg-white/10 text-white/80' : 'bg-black/5 text-[#4C4E55]'
                  }`}
                >
                  {resolvedColorName}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {/* 2D Editor <-> 360° True 3D Orbit Model Switcher */}
                <div
                  className={`inline-flex rounded-full p-0.5 ${
                    darkStage ? 'bg-white/12' : 'bg-black/8'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('2d')}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      viewMode === '2d'
                        ? 'bg-[#0B0C0E] text-white shadow-sm'
                        : darkStage
                          ? 'text-white/75 hover:text-white'
                          : 'text-[#4C4E55] hover:text-[#0B0C0E]'
                    }`}
                  >
                    2D
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      viewMode === '3d'
                        ? 'bg-[#FF4429] text-white shadow-md shadow-[#FF4429]/30'
                        : darkStage
                          ? 'text-white/85 hover:text-white'
                          : 'text-[#0B0C0E] hover:bg-white/70'
                    }`}
                  >
                    <Box className="h-3 w-3" />
                    <span>3D 360°</span>
                  </button>
                </div>

                {viewMode === '2d' && (
                  <button
                    type="button"
                    title="Mostrar área de estampado"
                    onClick={() => setShowGuides((v) => !v)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      showGuides
                        ? 'bg-[#FF4429] text-white'
                        : darkStage
                          ? 'bg-white/10 text-white/80 hover:bg-white/20'
                          : 'bg-white/90 text-[#3F4149] ring-1 ring-black/10 hover:bg-white'
                    }`}
                  >
                    <Grid className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Guías</span>
                  </button>
                )}
                <button
                  type="button"
                  title="Alternar iluminación de estudio"
                  onClick={() => setDarkStage((v) => !v)}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                    darkStage
                      ? 'bg-white/15 text-amber-300 hover:bg-white/25'
                      : 'bg-white/90 text-[#3F4149] ring-1 ring-black/10 hover:bg-white'
                  }`}
                >
                  {darkStage ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  title="Descargar previa PNG"
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                    darkStage
                      ? 'bg-white text-[#0B0C0E] hover:bg-white/90'
                      : 'bg-[#0B0C0E] text-white hover:bg-[#FF4429]'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">PNG</span>
                </button>
              </div>
            </div>

            {/* Interactive Stage: 2D Precision Canvas OR True WebGL 360° 3D Model */}
            <div
              className="relative flex items-center justify-center px-4 py-2 sm:py-3"
              style={{ perspective: 1200 }}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
            >
              {viewMode === '3d' ? (
                <div className="relative w-full h-[310px] sm:h-[360px] lg:h-[clamp(290px,43vh,430px)]">
                  <Product3DViewer
                    product={product}
                    color={activeColor}
                    technique={technique}
                    artworkUrl={artworkUrl}
                    transform={transform}
                    darkStage={darkStage}
                    focusView={focus3DView}
                    focusSeq={focus3DSeq}
                    onRegisterCapture={(fn) => {
                      capture3DRef.current = fn;
                    }}
                  />
                </div>
              ) : (
                <>
                  <div
                    style={{
                      transform: tiltEnabled
                        ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                        : 'none',
                      transition: isDragging
                        ? 'none'
                        : 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className="relative h-[310px] sm:h-[360px] lg:h-[clamp(290px,43vh,430px)] aspect-square max-w-full flex items-center justify-center"
                  >
                    <canvas
                      ref={canvasRef}
                      width={900}
                      height={900}
                      onPointerDown={onPointerDown}
                      onPointerMove={onPointerMove}
                      onPointerUp={onPointerUp}
                      onPointerCancel={onPointerUp}
                      className={`h-full w-full touch-none select-none ${
                        isDragging ? 'cursor-grabbing' : 'cursor-grab'
                      }`}
                    />
                  </div>

                  {/* Active Layer Drag Hint + 1-Click 3D Sleeve Profile Shortcut */}
                  <div className="pointer-events-none absolute bottom-2 inset-x-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 rounded-full bg-black/6 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
                      <Move
                        className={`h-3 w-3 ${
                          activeLayer === 'text' ? 'text-[#00A8E8]' : 'text-[#FF4429]'
                        }`}
                      />
                      <span className={darkStage ? 'text-white/80' : 'text-[#3F4149]'}>
                        {activeLayer === 'text' && hasText
                          ? 'Arrastrá para mover el TEXTO libremente'
                          : 'Arrastrá para mover el LOGO / ARTE'}
                      </span>
                    </div>

                    {activeSleeveTarget && (
                      <button
                        type="button"
                        onClick={() => {
                          setFocus3DView(activeSleeveTarget);
                          setFocus3DSeq((n) => n + 1);
                          setViewMode('3d');
                        }}
                        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#FF4429] px-3 py-1 text-[10px] font-bold text-white shadow-md shadow-[#FF4429]/25 transition-transform hover:scale-105 cursor-pointer"
                      >
                        <Box className="h-3 w-3" />
                        <span>Ver perfil de manga en 3D</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Independent Layer Selector + Context-Aware Transform Dock */}
            <div
              className={`border-t px-4 py-3 space-y-2.5 ${
                darkStage ? 'border-white/10 bg-black/35' : 'border-black/8 bg-white/85 backdrop-blur-md'
              }`}
            >
              {/* Layer Switcher Pill Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className={`inline-flex rounded-full p-1 ${
                    darkStage ? 'bg-white/10' : 'bg-[#F0EFEA]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveLayer('art')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                      activeLayer === 'art'
                        ? 'bg-[#FF4429] text-white shadow-sm'
                        : darkStage
                          ? 'text-white/75 hover:text-white'
                          : 'text-[#4C4E55] hover:text-[#0B0C0E]'
                    }`}
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>Mover Logo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveLayer('text')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                      activeLayer === 'text'
                        ? 'bg-[#00A8E8] text-white shadow-sm'
                        : darkStage
                          ? 'text-white/75 hover:text-white'
                          : 'text-[#4C4E55] hover:text-[#0B0C0E]'
                    }`}
                  >
                    <Type className="h-3.5 w-3.5" />
                    <span>Mover Texto</span>
                    {hasText && (
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />
                    )}
                  </button>
                </div>

                {/* Reset Active Layer Position */}
                <button
                  type="button"
                  onClick={() => {
                    if (activeLayer === 'text') {
                      setTransform((prev) => ({
                        ...prev,
                        textX: 0,
                        textY: isLanyardType ? 0.16 : 0.3,
                        textRotation: 0,
                        textSize: 34,
                      }));
                    } else {
                      setTransform((prev) => ({
                        ...prev,
                        x: 0,
                        y: isLanyardType ? -0.14 : -0.05,
                        scale: 1,
                        rotation: 0,
                      }));
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    darkStage
                      ? 'bg-white/10 text-white/80 hover:bg-white/20'
                      : 'bg-[#F3F2EE] text-[#4C4E55] hover:bg-[#E7E5DE]'
                  }`}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Centrar {activeLayer === 'text' ? 'texto' : 'logo'}</span>
                </button>
              </div>

              {/* Context-Aware Sliders (Logo vs Text) */}
              {activeLayer === 'art' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="flex items-center gap-1.5 opacity-80">
                        <Sliders className="h-3 w-3 text-[#FF4429]" /> Tamaño del logo
                      </span>
                      <span className="font-mono-tech">{Math.round(transform.scale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.18}
                      max={1.7}
                      step={0.02}
                      value={transform.scale}
                      onChange={(e) =>
                        setTransform((prev) => ({ ...prev, scale: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-[#FF4429] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="opacity-80">Rotación del logo</span>
                      <span className="font-mono-tech">{transform.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={transform.rotation}
                      onChange={(e) =>
                        setTransform((prev) => ({ ...prev, rotation: parseInt(e.target.value, 10) }))
                      }
                      className="w-full accent-[#0B0C0E] cursor-pointer"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-center">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="opacity-80">Tamaño letra</span>
                      <span className="font-mono-tech">{transform.textSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={14}
                      max={84}
                      step={1}
                      value={transform.textSize}
                      onChange={(e) =>
                        setTransform((prev) => ({ ...prev, textSize: parseInt(e.target.value, 10) }))
                      }
                      className="w-full accent-[#00A8E8] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="opacity-80">Rotación texto</span>
                      <span className="font-mono-tech">{transform.textRotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={transform.textRotation}
                      onChange={(e) =>
                        setTransform((prev) => ({
                          ...prev,
                          textRotation: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-[#00A8E8] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="opacity-80">Espaciado</span>
                      <span className="font-mono-tech">{transform.textTracking}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={1}
                      value={transform.textTracking}
                      onChange={(e) =>
                        setTransform((prev) => ({
                          ...prev,
                          textTracking: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-[#0B0C0E] cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* 1-Click Garment Placement Presets (applies to EITHER Logo OR Text depending on active layer!) */}
              {isGarmentType && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-black/5">
                  <span
                    className={`mr-1 font-mono-tech text-[9px] font-bold uppercase tracking-[0.14em] ${
                      activeLayer === 'text'
                        ? 'text-[#00A8E8]'
                        : darkStage
                          ? 'text-[#FF6B54]'
                          : 'text-[#FF4429]'
                    }`}
                  >
                    {activeLayer === 'text' ? 'Ubicar texto:' : 'Ubicar logo:'}
                  </span>
                  {(
                    [
                      ['center', 'Centro Pecho'],
                      ['pocket', 'Bolsa / Escudo'],
                      ['sleeve-left', 'Manga Izq.'],
                      ['sleeve-right', 'Manga Der.'],
                      ['bottom', 'Abajo / Ruedo'],
                    ] as const
                  ).map(([zone, label]) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => applyGarmentPreset(zone)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                        activeLayer === 'text'
                          ? darkStage
                            ? 'bg-[#00A8E8]/15 text-white/90 hover:bg-[#00A8E8] hover:text-white'
                            : 'bg-[#E9F6FC] text-[#055A7D] hover:bg-[#00A8E8] hover:text-white'
                          : darkStage
                            ? 'bg-white/10 text-white/85 hover:bg-[#FF4429] hover:text-white'
                            : 'bg-[#F3F2EE] text-[#2F3137] hover:bg-[#0B0C0E] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* Quick Tools Row */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/5">
                <button
                  type="button"
                  onClick={() =>
                    setTransform((prev) => ({ ...prev, removeWhiteBg: !prev.removeWhiteBg }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                    transform.removeWhiteBg
                      ? 'bg-[#FF4429] text-white'
                      : darkStage
                        ? 'bg-white/10 text-white/85 hover:bg-white/20'
                        : 'bg-[#F3F2EE] text-[#2F3137] hover:bg-[#E7E5DE]'
                  }`}
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Quitar fondo blanco</span>
                </button>

                {supportsFullWrap && (
                  <button
                    type="button"
                    onClick={() =>
                      setTransform((prev) => ({
                        ...prev,
                        fullWrapMode: !prev.fullWrapMode,
                        repeatPattern: !prev.fullWrapMode ? false : prev.repeatPattern,
                        x: 0,
                        y: 0,
                        scale: 1,
                        rotation: 0,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                      transform.fullWrapMode
                        ? 'bg-[#FF4429] text-white shadow-sm'
                        : darkStage
                          ? 'bg-white/10 text-white/85 hover:bg-white/20'
                          : 'bg-[#F3F2EE] text-[#2F3137] hover:bg-[#E7E5DE]'
                    }`}
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>
                      {isLanyardType ? 'Arte Completo (Cinta)' : 'Arte Completo (Wrap 360°)'}
                    </span>
                  </button>
                )}

                {isLanyardType && (
                  <div
                    className={`inline-flex rounded-full p-0.5 ${
                      darkStage ? 'bg-white/10' : 'bg-[#EFECE6]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setTransform((prev) => ({ ...prev, lanyardView: 'full', x: 0, y: 0 }))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                        transform.lanyardView === 'full'
                          ? 'bg-[#0B0C0E] text-white shadow-sm'
                          : darkStage
                            ? 'text-white/75 hover:text-white'
                            : 'text-[#4C4E55] hover:text-[#0B0C0E]'
                      }`}
                    >
                      Vista Completa
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTransform((prev) => ({ ...prev, lanyardView: 'fold', x: 0, y: 0 }))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                        transform.lanyardView === 'fold'
                          ? 'bg-[#FF4429] text-white shadow-sm'
                          : darkStage
                            ? 'text-white/75 hover:text-white'
                            : 'text-[#4C4E55] hover:text-[#0B0C0E]'
                      }`}
                    >
                      Ver Doblez / Centro
                    </button>
                  </div>
                )}

                {isLanyardType && !transform.fullWrapMode && (
                  <button
                    type="button"
                    onClick={() =>
                      setTransform((prev) => ({ ...prev, repeatPattern: !prev.repeatPattern }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                      transform.repeatPattern
                        ? 'bg-[#0B0C0E] text-white'
                        : 'bg-[#F3F2EE] text-[#2F3137] hover:bg-[#E7E5DE]'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                    <span>Patrón Repetido</span>
                  </button>
                )}

                {activeLayer === 'text' && (
                  <div className="ml-auto flex items-center gap-1">
                    {[
                      { label: '0°', deg: 0 },
                      { label: '-90° Vert.', deg: -90 },
                      { label: '+90° Vert.', deg: 90 },
                    ].map((preset) => (
                      <button
                        key={preset.deg}
                        type="button"
                        onClick={() =>
                          setTransform((prev) => ({ ...prev, textRotation: preset.deg }))
                        }
                        className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-bold transition-colors cursor-pointer ${
                          transform.textRotation === preset.deg
                            ? 'bg-[#00A8E8] text-white'
                            : darkStage
                              ? 'bg-white/10 text-white/75 hover:bg-white/20'
                              : 'bg-[#F3F2EE] text-[#3F4149] hover:bg-[#E7E5DE]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Configuration, Upload, Typography Studio & Live Quote Form (5 cols) */}
        <form onSubmit={handleSubmitOrder} className="lg:col-span-5 space-y-5">
          {/* Card 1: Technique & Base Color */}
          <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm ring-1 ring-black/8 space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#787A82]">
                01 · TÉCNICA Y ACABADO
              </span>
              <span className="text-xs font-semibold text-[#0B0C0E]">{resolvedProductName}</span>
            </div>

            {/* Cap Style Selector: Gorra de Malla (Trucker) vs Gorra Army (Full Cotton Twill) */}
            {isCapType && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2E3036]">Estilo de gorra</span>
                  <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.12em] text-[#FF4429]">
                    {activeCapStyle === 'army' ? 'Tela Cerrada (Army)' : 'Con Malla (Trucker)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: 'malla' as const,
                        title: 'Gorra de Malla',
                        subtitle: 'Frente blanco + malla trasera respirable',
                        img: '/assets/products/cap-blank.png',
                      },
                      {
                        id: 'army' as const,
                        title: 'Gorra Army',
                        subtitle: '100% tela algodón cerrada · Visera al tono',
                        img: '/assets/products/cap-army-blank.png',
                      },
                    ]
                  ).map((opt) => {
                    const selected = activeCapStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTransform((prev) => ({
                            ...prev,
                            capStyle: opt.id,
                          }));
                          const nextSubLight =
                            technique === 'sublimacion' && opt.id === 'army';
                          const nextPool =
                            opt.id === 'army'
                              ? nextSubLight
                                ? [ARMY_CAP_COLORS[0]]
                                : ARMY_CAP_COLORS
                              : TRUCKER_MESH_COLORS;
                          if (!nextPool.some((c) => c.id === colorId)) {
                            setColorId(nextPool[0].id);
                          }
                        }}
                        className={`flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-all border cursor-pointer ${
                          selected
                            ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-md ring-2 ring-[#FF4429]/30'
                            : 'bg-[#F8F7F4] text-[#2F3137] border-black/8 hover:border-black/25'
                        }`}
                      >
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-1 ${
                            selected ? 'bg-white/12' : 'bg-white ring-1 ring-black/6'
                          }`}
                        >
                          <img
                            src={opt.img}
                            alt={opt.title}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold leading-tight">{opt.title}</div>
                          <p
                            className={`mt-0.5 text-[10px] leading-snug ${
                              selected ? 'text-white/70' : 'text-[#666870]'
                            }`}
                          >
                            {opt.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bottle / Tumbler Model Selector (all 5 models: 30oz, 20oz, Agarradera 800ml, Deportiva, Copa) */}
            {isTumblerType && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2E3036]">Modelo de botella</span>
                  <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.12em] text-[#FF4429]">
                    {activeBottleModel.title}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {BOTTLE_MODELS.map((opt) => {
                    const selected = activeTumblerStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setTransform((prev) => ({
                            ...prev,
                            tumblerStyle: opt.id,
                          }));
                          const nextPalette = isSublimationLightOnly
                            ? opt.colors.filter((c) => !c.isDark)
                            : opt.colors;
                          const pool = nextPalette.length > 0 ? nextPalette : opt.colors;
                          if (!pool.some((c) => c.id === colorId)) {
                            setColorId(pool[0].id);
                          }
                        }}
                        className={`flex items-center gap-2 rounded-2xl p-2 text-left transition-all border cursor-pointer ${
                          selected
                            ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-md ring-2 ring-[#FF4429]/30'
                            : 'bg-[#F8F7F4] text-[#2F3137] border-black/8 hover:border-black/25'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl p-1 ${
                            selected ? 'bg-white/12' : 'bg-white ring-1 ring-black/6'
                          }`}
                        >
                          <img
                            src={opt.image}
                            alt={opt.title}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold leading-tight truncate">
                            {opt.shortTitle}
                          </div>
                          <p
                            className={`mt-0.5 text-[9px] leading-snug truncate ${
                              selected ? 'text-white/70' : 'text-[#666870]'
                            }`}
                          >
                            {opt.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Technique Toggle */}
            <div className="grid grid-cols-2 gap-2.5">
              {(['sublimacion', 'dtf'] as TechniqueId[]).map((tech) => {
                const supported = product.supportedTechniques.includes(tech);
                const active = technique === tech;
                return (
                  <button
                    key={tech}
                    type="button"
                    disabled={!supported}
                    onClick={() => handleSelectTechnique(tech)}
                    className={`relative rounded-2xl p-3.5 text-left transition-all border ${
                      !supported
                        ? 'opacity-40 cursor-not-allowed bg-[#F6F5F2] border-transparent'
                        : active
                          ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-md cursor-pointer'
                          : 'bg-[#F8F7F4] text-[#2F3137] border-black/6 hover:border-black/20 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-[0.1em]">
                        {tech === 'sublimacion' ? 'Sublimación' : 'DTF HD'}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          tech === 'sublimacion' ? 'bg-[#00A8E8]' : 'bg-[#8B5CF6]'
                        }`}
                      />
                    </div>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        active ? 'text-white/70' : 'text-[#666870]'
                      }`}
                    >
                      {tech === 'sublimacion'
                        ? 'Tinta fundida, tacto cero en bases claras.'
                        : 'Colores sólidos vibrantes en telas oscuras.'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Color Swatches */}
            <div>
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#2E3036]">Color / Base del producto</span>
                <span className="font-mono-tech text-[11px] text-[#666870]">{resolvedColorName}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {availableColors.map((c) => {
                  const selected = c.id === activeColor.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectColor(c.id)}
                      title={c.name}
                      className={`group relative flex h-9 w-9 items-center justify-center rounded-full transition-all cursor-pointer ${
                        selected
                          ? 'ring-2 ring-[#FF4429] ring-offset-2 scale-105'
                          : 'ring-1 ring-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    >
                      {selected && (
                        <Check
                          className={`h-4 w-4 ${c.isDark ? 'text-white' : 'text-[#0B0C0E]'}`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {isSublimationLightOnly && (
                <p className="mt-2.5 text-[11px] text-[#666870]">
                  La sublimación textil aplica solo en blanco y tonos claros.{' '}
                  <button
                    type="button"
                    onClick={() => handleSelectTechnique('dtf')}
                    className="font-bold text-[#6D28D9] underline underline-offset-2 hover:text-[#FF4429] cursor-pointer"
                  >
                    ¿Querés telas oscuras? Cambiar a DTF HD
                  </button>
                </p>
              )}
            </div>

            {/* Garment Gender (Hombre / Mujer / Unisex) & Sizes (XS - 3XL) */}
            {isGarmentType && (
              <div className="space-y-3 pt-2 border-t border-black/6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2E3036]">Corte / Género y Talla</span>
                  <span className="font-mono-tech text-[11px] text-[#666870]">
                    {garmentGender} · Talla {garmentSize}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Hombre', 'Mujer', 'Unisex'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGarmentGender(g)}
                      className={`rounded-xl py-2 text-xs font-bold transition-all border cursor-pointer ${
                        garmentGender === g
                          ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-sm'
                          : 'bg-[#F8F7F4] text-[#3F4149] border-black/8 hover:border-black/25'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setGarmentSize(sz)}
                      className={`min-w-[40px] rounded-xl px-2.5 py-1.5 font-mono-tech text-[11px] font-bold transition-all border cursor-pointer ${
                        garmentSize === sz
                          ? 'bg-[#FF4429] text-white border-[#FF4429] shadow-sm'
                          : 'bg-[#F8F7F4] text-[#2F3137] border-black/8 hover:border-black/25'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Card 2: Upload Artwork + Full Typography Studio */}
          <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm ring-1 ring-black/8 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#787A82]">
                02 · LOGO Y ESCRITURA
              </span>
              {artworkUrl && (
                <div className="flex items-center gap-1.5">
                  <span className="max-w-[140px] truncate rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[10px] font-medium text-[#4C4E55]">
                    {artworkFileName}
                  </span>
                  <button
                    type="button"
                    title="Quitar logo (dejar solo texto)"
                    onClick={() => {
                      setArtworkUrl(null);
                      setArtworkFileName('');
                      setActiveLayer('text');
                      onArtworkUploaded(null);
                    }}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F3F2EE] text-[#666870] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Drag & Drop Upload Box (PDF + PNG + JPG + SVG + WebP) */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D3D0C8] bg-[#FAF9F6] px-4 py-5 text-center transition-all hover:border-[#FF4429] hover:bg-[#FFF7F5] cursor-pointer"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf,image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B0C0E] text-white shadow-md transition-transform group-hover:scale-105 group-hover:bg-[#FF4429]">
                {uploadingFile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
              </div>
              <p className="mt-2.5 text-sm font-bold text-[#0B0C0E]">
                {uploadingFile
                  ? 'Procesando archivo en alta resolución...'
                  : 'Subí tu arte listo (.PDF / .PNG) o tu logo'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6A6C74]">
                Soporta <strong className="text-[#0B0C0E]">PDF</strong>, PNG, JPG, SVG y WebP ·
                Detecta automáticamente cintas completas y wraps
              </p>
            </div>

            {uploadError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {uploadError}
              </p>
            )}

            {transform.fullWrapMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B0C0E] px-3.5 py-2.5 text-white">
                <div className="flex items-center gap-2 text-[11px] font-semibold">
                  <FileText className="h-3.5 w-3.5 text-[#FF4429]" />
                  <span>Modo Arte Listo activado (montaje directo)</span>
                </div>
                {pdfPageInfo && pdfPageInfo.total > 1 && (
                  <div className="flex items-center gap-1">
                    {Array.from({ length: pdfPageInfo.total }, (_, i) => i + 1).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => handleSwitchPdfPage(pg)}
                        className={`rounded-md px-2 py-0.5 font-mono-tech text-[10px] font-bold cursor-pointer ${
                          pdfPageInfo.current === pg
                            ? 'bg-[#FF4429] text-white'
                            : 'bg-white/15 text-white/80 hover:bg-white/25'
                        }`}
                      >
                        Pág {pg}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Sample Art Presets */}
            <div>
              <p className="mb-2 text-[11px] font-semibold text-[#5E6068]">
                O probá con un diseño de muestra D2:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SAMPLE_ART_PRESETS.map((preset) => {
                  const selected = artworkUrl === preset.dataUrl;
                  const isLightLogo = preset.id === 'd2-official-white';
                  const shortLabel =
                    preset.id === 'd2-official-dark'
                      ? 'D2 Oscuro'
                      : preset.id === 'd2-official-white'
                        ? 'D2 Blanco'
                        : preset.name.split(' ')[0];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setArtworkUrl(preset.dataUrl);
                        setArtworkFileName(`${preset.name} (Demo)`);
                        setUploadedPdfFile(null);
                        setPdfPageInfo(null);
                        setTransform((prev) => ({ ...prev, fullWrapMode: false }));
                        setActiveLayer('art');
                        onArtworkUploaded(preset.dataUrl);
                      }}
                      className={`group flex flex-col items-center rounded-xl p-2 transition-all cursor-pointer border ${
                        selected
                          ? 'border-[#FF4429] bg-[#FFF5F3]'
                          : 'border-black/8 bg-[#F8F7F4] hover:border-black/25'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                          isLightLogo ? 'bg-[#16171C] p-1' : ''
                        }`}
                      >
                        <img
                          src={preset.dataUrl}
                          alt={preset.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <span className="mt-1 w-full truncate text-center text-[10px] font-semibold text-[#33353C]">
                        {shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FULL TYPOGRAPHY STUDIO */}
            <div className="space-y-3.5 rounded-2xl border border-black/8 bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#0B0C0E]">
                  <Type className="h-3.5 w-3.5 text-[#00A8E8]" />
                  <span>Estudio de Escritura y Tipografías</span>
                </span>
                {hasText && (
                  <button
                    type="button"
                    onClick={() => setActiveLayer('text')}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                      activeLayer === 'text'
                        ? 'bg-[#00A8E8] text-white'
                        : 'bg-white text-[#0B0C0E] ring-1 ring-black/10 hover:bg-[#00A8E8] hover:text-white'
                    }`}
                  >
                    {activeLayer === 'text' ? 'Activo en canvas' : 'Mover texto'}
                  </button>
                )}
              </div>

              {/* Multi-line Text Input */}
              <textarea
                rows={2}
                value={transform.customText}
                onFocus={() => {
                  if (transform.customText.trim()) setActiveLayer('text');
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setTransform((prev) => ({ ...prev, customText: val }));
                  if (val.trim()) setActiveLayer('text');
                }}
                placeholder="Escribí aquí (podés usar 2 líneas con Enter)&#10;Ej: JEAN LIMA / PURA VIDA CR"
                className="w-full resize-none rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0B0C0E] placeholder:text-[#989A9F] focus:border-[#00A8E8] focus:outline-none"
              />

              {/* Instant 1-Click Garment Text Placement right under the input! */}
              {isGarmentType && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tech text-[9px] font-bold uppercase tracking-[0.12em] text-[#00A8E8]">
                    Ubicar texto:
                  </span>
                  {(
                    [
                      ['center', 'Centro Pecho'],
                      ['pocket', 'Bolsa / Escudo'],
                      ['sleeve-left', 'Manga Izq.'],
                      ['sleeve-right', 'Manga Der.'],
                      ['bottom', 'Abajo'],
                    ] as const
                  ).map(([zone, label]) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => applyGarmentPreset(zone, 'text')}
                      className="rounded-full bg-[#E9F6FC] px-2.5 py-1 text-[10px] font-bold text-[#055A7D] transition-colors hover:bg-[#00A8E8] hover:text-white cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* Visual Font Picker Grid with Style Filters (18 Google Fonts!) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#666870]">
                    Tipografía ({TEXT_FONTS.length})
                  </p>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', 'Todas'],
                        ['impacto', 'Impacto'],
                        ['moderna', 'Moderna'],
                        ['elegante', 'Elegante'],
                        ['script', 'Script'],
                      ] as const
                    ).map(([grp, label]) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setFontFilter(grp)}
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold transition-colors cursor-pointer ${
                          fontFilter === grp
                            ? 'bg-[#0B0C0E] text-white'
                            : 'bg-white text-[#666870] ring-1 ring-black/8 hover:text-[#0B0C0E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid max-h-[168px] grid-cols-2 sm:grid-cols-3 gap-1.5 overflow-y-auto pr-0.5">
                  {visibleFonts.map((f) => {
                    const selected = transform.textFont === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setTransform((prev) => ({ ...prev, textFont: f.id }));
                          setActiveLayer('text');
                        }}
                        className={`flex flex-col items-center justify-center rounded-xl px-2 py-2 text-center transition-all cursor-pointer border ${
                          selected
                            ? 'border-[#00A8E8] bg-[#0B0C0E] text-white shadow-sm'
                            : 'border-black/8 bg-white text-[#23252C] hover:border-black/25'
                        }`}
                      >
                        <span
                          className="text-sm leading-tight truncate max-w-full"
                          style={{ fontFamily: f.cssFamily, fontWeight: f.weight }}
                        >
                          Abc 123
                        </span>
                        <span
                          className={`mt-0.5 text-[9px] truncate max-w-full ${
                            selected ? 'text-white/70' : 'text-[#787A82]'
                          }`}
                        >
                          {f.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Size + Orientation Quick Controls right inside card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#3B3D44]">
                    <span>Tamaño</span>
                    <span className="font-mono-tech">{transform.textSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={84}
                    step={1}
                    value={transform.textSize}
                    onChange={(e) => {
                      setTransform((prev) => ({ ...prev, textSize: parseInt(e.target.value, 10) }));
                      setActiveLayer('text');
                    }}
                    className="w-full accent-[#00A8E8] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#3B3D44]">
                    <span>Orientación</span>
                    <span className="font-mono-tech">{transform.textRotation}°</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {[
                      { label: 'Horiz.', deg: 0 },
                      { label: 'Vert. ↑', deg: -90 },
                      { label: 'Vert. ↓', deg: 90 },
                    ].map((o) => (
                      <button
                        key={o.deg}
                        type="button"
                        onClick={() => {
                          setTransform((prev) => ({ ...prev, textRotation: o.deg }));
                          setActiveLayer('text');
                        }}
                        className={`flex-1 rounded-lg py-1.5 text-[10px] font-bold transition-colors cursor-pointer ${
                          transform.textRotation === o.deg
                            ? 'bg-[#00A8E8] text-white'
                            : 'bg-white text-[#3F4149] ring-1 ring-black/10 hover:bg-[#ECEAE4]'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Color Swatches + Custom Color Picker + Style Toggles */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/6">
                <div className="flex items-center gap-1.5">
                  {['#0B0C0E', '#FFFFFF', '#FF4429', '#00A8E8', '#D49A3A', '#1F6F4A', '#6D28D9'].map(
                    (hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          setTransform((prev) => ({ ...prev, customTextColor: hex }));
                          setActiveLayer('text');
                        }}
                        className={`h-6 w-6 rounded-full border cursor-pointer transition-transform ${
                          transform.customTextColor.toUpperCase() === hex
                            ? 'ring-2 ring-[#00A8E8] ring-offset-1 scale-110 border-black/25'
                            : 'border-black/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    )
                  )}
                  <label
                    title="Elegir cualquier color"
                    className="relative flex h-6 w-6 items-center justify-center overflow-hidden rounded-full border border-dashed border-black/30 bg-white cursor-pointer"
                  >
                    <input
                      type="color"
                      value={transform.customTextColor}
                      onChange={(e) => {
                        setTransform((prev) => ({ ...prev, customTextColor: e.target.value }));
                        setActiveLayer('text');
                      }}
                      className="absolute inset-0 h-8 w-8 -m-1 cursor-pointer opacity-0"
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{
                        background:
                          'conic-gradient(#FF4429, #FFB800, #00A8E8, #6D28D9, #FF4429)',
                      }}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setTransform((prev) => ({ ...prev, textUppercase: !prev.textUppercase }))
                    }
                    className={`rounded-lg px-2 py-1 font-mono-tech text-[10px] font-bold transition-colors cursor-pointer ${
                      transform.textUppercase
                        ? 'bg-[#0B0C0E] text-white'
                        : 'bg-white text-[#55575E] ring-1 ring-black/10'
                    }`}
                  >
                    AA
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setTransform((prev) => ({ ...prev, textOutline: !prev.textOutline }))
                    }
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                      transform.textOutline
                        ? 'bg-[#0B0C0E] text-white'
                        : 'bg-white text-[#55575E] ring-1 ring-black/10'
                    }`}
                  >
                    Contorno
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Quantity, Colones Live Quote, Description & Special Manual Mockup Request */}
          <div className="rounded-[26px] bg-white p-5 sm:p-6 shadow-sm ring-1 ring-black/8 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#787A82]">
                03 · CANTIDAD, PROFORMA Y CONTACTO
              </span>
              {tierLabel && (
                <span className="rounded-full bg-[#FF4429]/10 px-2.5 py-0.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#FF4429]">
                  Tarifa {tierLabel}
                </span>
              )}
            </div>

            {/* Quick Quantities */}
            <div className="flex flex-wrap items-center gap-1.5">
              {product.quickQtys.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantity(q)}
                  className={`rounded-xl px-3 py-2 font-mono-tech text-xs font-bold transition-all cursor-pointer ${
                    quantity === q
                      ? 'bg-[#0B0C0E] text-white shadow-sm'
                      : 'bg-[#F4F3EF] text-[#3F4149] hover:bg-[#E8E6DF]'
                  }`}
                >
                  {q} uds
                </button>
              ))}
              <input
                type="number"
                min={product.minOrder}
                max={10000}
                value={quantity}
                onChange={(e) =>
                  setQuantity(Math.max(product.minOrder, parseInt(e.target.value || '1', 10)))
                }
                aria-label="Cantidad personalizada"
                className="w-24 rounded-xl border border-black/12 bg-[#FAF9F7] px-3 py-2 font-mono-tech text-xs font-bold text-[#0B0C0E] focus:border-[#0B0C0E] focus:outline-none"
              />
            </div>

            {/* Live Colones Estimate Banner + Multi-Product Add Button */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-2xl bg-[#0B0C0E] px-4 py-4 text-white">
                <div>
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-white/55">
                    ESTE ARTÍCULO ({quantity} UDS)
                  </p>
                  <p className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {formatCRC(totalPrice)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-white/55">
                    CADA UNIDAD
                  </p>
                  <p className="font-mono-tech text-sm font-bold text-[#FF4429]">
                    {formatCRC(unitPrice)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddCurrentToCart}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl border-2 px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] transition-all cursor-pointer ${
                  addedToCartToast
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-[#0B0C0E] bg-white text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white'
                }`}
              >
                {addedToCartToast ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>¡Agregado! Podés diseñar otro producto</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 text-[#FF4429]" />
                    <span>Agregar este producto a mi cotización (Multi-artículo)</span>
                  </>
                )}
              </button>
            </div>

            {/* Multi-Product Quotation Bag (shows whenever 1+ items were added!) */}
            {cartItems.length > 0 && (
              <div className="rounded-2xl border border-[#FF4429]/30 bg-[#FFF8F6] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#0B0C0E]">
                    <ShoppingBag className="h-3.5 w-3.5 text-[#FF4429]" />
                    TU BOLSA DE COTIZACIÓN ({cartItems.length}{' '}
                    {cartItems.length === 1 ? 'ARTÍCULO' : 'ARTÍCULOS'})
                  </span>
                  <span className="font-mono-tech text-xs font-bold text-[#FF4429]">
                    {formatCRC(
                      cartItems.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0) *
                        (includeIva ? 1.13 : 1)
                    )}
                  </span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                  {cartItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2.5 rounded-xl bg-white p-2 ring-1 ring-black/8"
                    >
                      {item.previewDataUrl && (
                        <img
                          src={item.previewDataUrl}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-lg bg-[#F6F5F2] object-contain p-0.5"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#0B0C0E]">
                          {idx + 1}. {item.quantity}× {item.productName}
                        </p>
                        <p className="truncate font-mono-tech text-[10px] text-[#666870]">
                          {formatCRC(item.unitPrice)} c/u ·{' '}
                          <strong className="text-[#0B0C0E]">
                            {formatCRC(item.quantity * item.unitPrice)}
                          </strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCartItems((prev) => prev.filter((c) => c.id !== item.id))
                        }
                        className="rounded-lg p-1.5 text-[#888] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Quitar artículo"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-[#5E6068]">
                  Cambiá de producto arriba para seguir agregando artículos a la misma proforma, o
                  completá tus datos abajo para generar el link de aprobación.
                </p>
              </div>
            )}

            {/* Optional IVA 13% & City */}
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                  Ciudad / Provincia
                </label>
                <input
                  type="text"
                  value={clientCity}
                  onChange={(e) => setClientCity(e.target.value)}
                  placeholder="Ej: San José / Guanacaste"
                  className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3 py-2 text-xs font-medium text-[#0B0C0E] focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                />
              </div>
              <label className="mt-4 flex items-center gap-2 rounded-xl border border-black/10 bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-[#0B0C0E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeIva}
                  onChange={(e) => setIncludeIva(e.target.checked)}
                  className="accent-[#FF4429]"
                />
                <span>Incluir IVA (13%)</span>
              </label>
            </div>

            {/* Contact & Proforma Delivery Inputs (WhatsApp + Email REQUIRED!) */}
            <div className="rounded-2xl border border-[#0B0C0E]/10 bg-[#FAF9F6] p-3.5 space-y-3">
              <p className="text-[11px] font-bold text-[#0B0C0E] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#FF4429]" />
                <span>Datos para enviarte tu Proforma Definitiva + Link de Previa</span>
              </p>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                  Tu nombre o empresa *
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ej: Café Pacífico CR"
                  className="w-full rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0B0C0E] focus:border-[#0B0C0E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                    WhatsApp de contacto *
                  </label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="Ej: 8888-0000"
                    className="w-full rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0B0C0E] focus:border-[#0B0C0E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                    Correo para proforma *
                  </label>
                  <input
                    type="email"
                    required
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="Ej: compras@tuempresa.com"
                    className="w-full rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-xs font-medium text-[#0B0C0E] focus:border-[#0B0C0E] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                Descripción, tallas o requerimientos especiales
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contanos tallas, si querés diseño doble cara, ubicación especial en manga/espalda, empaque o fecha límite..."
                className="w-full resize-none rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-xs font-medium text-[#0B0C0E] placeholder:text-[#989A9F] focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Special Request -> Manual Mockup Link Toggle */}
            <label
              className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-all cursor-pointer ${
                specialRequest
                  ? 'border-[#FF4429] bg-[#FFF5F3]'
                  : 'border-black/8 bg-[#FAF9F6] hover:border-black/20'
              }`}
            >
              <input
                type="checkbox"
                checked={specialRequest}
                onChange={(e) => setSpecialRequest(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#FF4429]"
              />
              <div className="text-xs">
                <p className="font-bold text-[#0B0C0E] flex items-center gap-1.5">
                  <Wand2 className="h-3.5 w-3.5 text-[#FF4429]" />
                  <span>Tengo requerimientos especiales (Montaje Manual D2)</span>
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#5E6068]">
                  Nuestro equipo de diseño monta tu arte manualmente y te enviamos un{' '}
                  <strong className="text-[#0B0C0E]">link privado</strong> para que revisés y aprobés
                  antes de producir.
                </p>
              </div>
            </label>

            {/* Primary Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#FF4429] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#FF4429]/25 hover:bg-[#E4371E] disabled:opacity-60 transition-all cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Generando previa y proforma...'
                  : cartItems.length > 0
                    ? `Generar Proforma de ${cartItems.length} ${
                        cartItems.length === 1 ? 'Artículo' : 'Artículos'
                      } y Link VIP`
                    : specialRequest
                      ? 'Solicitar Montaje Manual y Proforma'
                      : 'Solicitar Proforma Definitiva y Ver Link'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Confirmation Modal with Shareable Link + WhatsApp + Taller D2 Shortcut */}
      <AnimatePresence>
        {createdRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg overflow-hidden rounded-[28px] bg-white shadow-2xl ring-1 ring-black/10"
            >
              <button
                type="button"
                onClick={() => setCreatedRecord(null)}
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-black/5 text-[#0B0C0E] hover:bg-black/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="bg-[#0B0C0E] px-6 py-6 text-white">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#FF4429] px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em]">
                  <Check className="h-3.5 w-3.5" />
                  <span>SOLICITUD REGISTRADA · {createdRecord.code}</span>
                </div>
                <h3 className="mt-3 font-display text-2xl font-bold">
                  ¡Tu previa ya tiene link exclusivo!
                </h3>
                <p className="mt-1 text-xs text-white/70">
                  {createdRecord.specialRequest
                    ? 'Quedó en cola del Taller D2 para montaje manual. Cuando subamos el render final, este mismo link se actualizará.'
                    : 'Podés abrir tu sala de aprobación ahora mismo o enviarla directo a nuestro WhatsApp.'}
                </p>
              </div>

              <div className="p-6 space-y-4">
                {createdRecord.clientPreviewUrl && (
                  <div className="flex items-center gap-4 rounded-2xl bg-[#F6F5F2] p-3 ring-1 ring-black/6">
                    <img
                      src={createdRecord.clientPreviewUrl}
                      alt="Previa generada"
                      className="h-20 w-20 rounded-xl bg-white object-contain p-1 ring-1 ring-black/5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0B0C0E]">
                        {createdRecord.projectTitle}
                      </p>
                      <p className="text-xs text-[#5E6068]">
                        {createdRecord.quantity} uds · {formatCRC(createdRecord.totalPrice)}
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-white px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold uppercase text-[#0B0C0E] ring-1 ring-black/8">
                        {createdRecord.technique === 'dtf' ? 'DTF HD' : 'Sublimación'}
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#666870]">
                    LINK COMPARTIBLE DE VISUALIZACIÓN
                  </label>
                  <div className="flex items-center gap-2 rounded-xl border border-black/12 bg-[#FAF9F7] p-2">
                    <code className="flex-1 truncate px-2 font-mono-tech text-xs text-[#0B0C0E]">
                      {buildShareLink(createdRecord.id)}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(buildShareLink(createdRecord.id));
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B0C0E] px-3 py-2 text-[11px] font-bold text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const id = createdRecord.id;
                      setCreatedRecord(null);
                      onOpenPreview(id);
                    }}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0B0C0E] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#23252C] cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Ver Sala de Previa</span>
                  </button>

                  <a
                    href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                      `¡Hola D2 Marketing Group! Acabo de crear mi solicitud ${createdRecord.code} (${createdRecord.quantity} uds de ${createdRecord.productName}). Aquí está mi link de previa: ${buildShareLink(
                        createdRecord.id
                      )}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-[#0B0C0E] hover:brightness-95"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Enviar por WhatsApp</span>
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => downloadAutomaticProformaPdf(createdRecord)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-black/15 bg-[#FAF9F6] px-4 py-3 text-xs font-bold text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4 text-[#FF4429]" />
                  <span>Descargar Proforma Automática (.PDF)</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
