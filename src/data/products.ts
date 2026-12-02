export type ProductId = string;

export type TechniqueId = 'sublimacion' | 'dtf';

export type BottleModelId = '30oz' | '20oz' | 'agarradera' | 'deportiva' | 'copa';

export interface BottleModelSpec {
  id: BottleModelId;
  title: string;
  shortTitle: string;
  subtitle: string;
  image: string;
  colors: ProductColorOption[];
}

export const BOTTLE_MODELS: BottleModelSpec[] = [
  {
    id: '30oz',
    title: 'Tumbler 30 oz',
    shortTitle: 'Tumbler 30oz',
    subtitle: 'Clásico escalonado · 12 colores',
    image: '/assets/products/tumbler-30oz-blank.png',
    colors: [
      { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'red', name: 'Rojo', hex: '#A61B23', isDark: true, tintOpacity: 0.90 },
      { id: 'black', name: 'Negro', hex: '#18191C', isDark: true, tintOpacity: 0.90 },
      { id: 'yellow', name: 'Amarillo', hex: '#E0D320', tintOpacity: 0.85 },
      { id: 'grey', name: 'Gris', hex: '#545961', isDark: true, tintOpacity: 0.88 },
      { id: 'navy', name: 'Azul Oscuro', hex: '#1B2848', isDark: true, tintOpacity: 0.90 },
      { id: 'aquamarine', name: 'Aquamarino', hex: '#105575', isDark: true, tintOpacity: 0.90 },
      { id: 'moss', name: 'Verde Musgo', hex: '#3F4B35', isDark: true, tintOpacity: 0.88 },
      { id: 'mint', name: 'Menta', hex: '#32B2C2', tintOpacity: 0.86 },
      { id: 'pink', name: 'Rosado', hex: '#D99AB0', tintOpacity: 0.82 },
      { id: 'fuchsia', name: 'Fucsia', hex: '#C8427D', isDark: true, tintOpacity: 0.88 },
      { id: 'royal', name: 'Azul Rey', hex: '#183B84', isDark: true, tintOpacity: 0.90 },
    ],
  },
  {
    id: '20oz',
    title: 'Cónico 20 oz',
    shortTitle: 'Cónico 20oz',
    subtitle: 'Silueta cónica lisa · 5 colores',
    image: '/assets/products/tumbler-20oz-blank.png',
    colors: [
      { id: 'grey', name: 'Gris', hex: '#545961', isDark: true, tintOpacity: 0.88 },
      { id: 'navy', name: 'Azul Oscuro', hex: '#1B2848', isDark: true, tintOpacity: 0.90 },
      { id: 'aquamarine', name: 'Aquamarino', hex: '#105575', isDark: true, tintOpacity: 0.90 },
      { id: 'yellow', name: 'Amarillo', hex: '#EFE972', tintOpacity: 0.82 },
      { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
    ],
  },
  {
    id: 'agarradera',
    title: 'Agarradera 800 ml',
    shortTitle: 'Agarradera 800ml',
    subtitle: 'Tapa con asa · 4 colores',
    image: '/assets/products/bottle-handle-800-blank.png',
    colors: [
      { id: 'fuchsia', name: 'Fucsia', hex: '#EB3865', isDark: true, tintOpacity: 0.90 },
      { id: 'black', name: 'Negro', hex: '#1B1C1F', isDark: true, tintOpacity: 0.92 },
      { id: 'navy', name: 'Azul', hex: '#2D3F5F', isDark: true, tintOpacity: 0.90 },
      { id: 'mint', name: 'Menta', hex: '#25A39B', tintOpacity: 0.88 },
    ],
  },
  {
    id: 'deportiva',
    title: 'Botella Deportiva',
    shortTitle: 'Botella Acero',
    subtitle: 'Boquilla + argolla · 3 colores',
    image: '/assets/products/bottle-sport-blank.png',
    colors: [
      { id: 'black', name: 'Negro', hex: '#222428', isDark: true, tintOpacity: 0.92 },
      { id: 'navy', name: 'Azul Marino', hex: '#2A3B5B', isDark: true, tintOpacity: 0.90 },
      { id: 'pink', name: 'Rosado', hex: '#E091AE', tintOpacity: 0.84 },
    ],
  },
  {
    id: 'copa',
    title: 'Copa Térmica',
    shortTitle: 'Copa Térmica',
    subtitle: 'Negra mate borde acero',
    image: '/assets/products/copa-termica-blank.png',
    colors: [
      { id: 'black', name: 'Negro Borde Acero', hex: '#18191C', isDark: true, tintOpacity: 0 },
    ],
  },
];

export const TRUCKER_MESH_COLORS: ProductColorOption[] = [
  { id: 'mesh-black', name: 'Frente Blanco / Malla Negra', hex: '#18191C', isDark: false, tintOpacity: 0 },
  { id: 'mesh-navy', name: 'Frente Blanco / Malla Azul Marino', hex: '#1D2E4C', isDark: false, tintOpacity: 0 },
  { id: 'mesh-royal', name: 'Frente Blanco / Malla Azul Rey', hex: '#1A459C', isDark: false, tintOpacity: 0 },
  { id: 'mesh-red', name: 'Frente Blanco / Malla Roja', hex: '#C8232C', isDark: false, tintOpacity: 0 },
  { id: 'mesh-olive', name: 'Frente Blanco / Malla Verde Militar', hex: '#394635', isDark: false, tintOpacity: 0 },
  { id: 'mesh-fuchsia', name: 'Frente Blanco / Malla Fucsia', hex: '#C8427D', isDark: false, tintOpacity: 0 },
  { id: 'mesh-grey', name: 'Frente Blanco / Malla Gris', hex: '#5A6068', isDark: false, tintOpacity: 0 },
];

export const ARMY_CAP_COLORS: ProductColorOption[] = [
  { id: 'army-white', name: 'Blanca (Sublimación / DTF)', hex: '#FFFFFF', isDark: false, tintOpacity: 0 },
  { id: 'army-black', name: 'Negro (Solo DTF)', hex: '#18191C', isDark: true, tintOpacity: 0.88 },
  { id: 'army-red', name: 'Rojo (Solo DTF)', hex: '#C8232C', isDark: true, tintOpacity: 0.90 },
  { id: 'army-navy', name: 'Azul Marino (Solo DTF)', hex: '#1D2E4C', isDark: true, tintOpacity: 0.88 },
  { id: 'army-olive', name: 'Verde Militar (Solo DTF)', hex: '#394635', isDark: true, tintOpacity: 0.84 },
  { id: 'army-grey', name: 'Gris (Solo DTF)', hex: '#545961', isDark: true, tintOpacity: 0.84 },
];

export interface PriceTier {
  minQty: number;
  unitPrice: number;
  label?: string;
}

export interface ProductColorOption {
  id: string;
  name: string;
  hex: string;
  isDark?: boolean;
  /** For mug inner/rim or cap mesh/brim or garment tint */
  tintOpacity?: number;
}

export interface ProductSpec {
  id: ProductId;
  name: string;
  shortName: string;
  rackTitle: string;
  rackSubtitle: string;
  rackPriceDisplay: string;
  promoBadge?: string;
  description: string;
  specs: string[];
  frontImage: string;
  sideImage?: string;
  supportedTechniques: TechniqueId[];
  defaultTechnique: TechniqueId;
  minOrder: number;
  defaultQty: number;
  quickQtys: number[];
  pricingTiers: PriceTier[];
  colors: ProductColorOption[];
  /** Normalized print region [0..1] on the studio product image */
  printArea: {
    x: number;
    y: number;
    w: number;
    h: number;
    shape: 'rect' | 'mug-cylinder' | 'tumbler-cylinder' | 'cap-crown' | 'lanyard-strap' | 'mini-strap';
  };
  /** Signature accent color for the rack showcase card */
  rackMoodColor: string;
  rackSampleGraphic: 'd2-crest' | 'volcan' | 'asofaho' | 'jiujitsu' | 'pura-vida' | 'cafe';
}

export const WHATSAPP_NUMBER = '50671542038';
export const INSTAGRAM_HANDLE = 'd2_marketinggroup';

export const PRODUCTS: ProductSpec[] = [
  {
    id: 'camiseta',
    name: 'Camiseta Personalizada',
    shortName: 'Camiseta',
    rackTitle: 'CAMISETA STUDIO',
    rackSubtitle: 'Sublimación Full Color · DTF HD',
    rackPriceDisplay: '₡6 500',
    promoBadge: 'DTF & Sublimación',
    description:
      'Algodón peinado 200gsm para DTF de alto relieve o tacto algodón sublimable con tintas de penetración total.',
    specs: ['Tallas XS a 3XL', 'Estampado frente, espalda y mangas', 'DTF apto para telas oscuras'],
    frontImage: '/assets/products/shirt-blank.png',
    sideImage: '/assets/products/shirt-side.png',
    supportedTechniques: ['sublimacion', 'dtf'],
    defaultTechnique: 'dtf',
    minOrder: 1,
    defaultQty: 12,
    quickQtys: [1, 12, 25, 50, 100],
    pricingTiers: [
      { minQty: 1, unitPrice: 7500 },
      { minQty: 12, unitPrice: 6500, label: 'Pack Equipo' },
      { minQty: 25, unitPrice: 5800 },
      { minQty: 50, unitPrice: 5200, label: 'Corporativo' },
      { minQty: 100, unitPrice: 4600, label: 'Mayorista' },
    ],
    colors: [
      { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'obsidian', name: 'Negro Carbón', hex: '#18191D', isDark: true, tintOpacity: 0.88 },
      { id: 'sand', name: 'Arena Crudo', hex: '#DDD3C2', tintOpacity: 0.55 },
      { id: 'navy', name: 'Azul Marino', hex: '#1D2D48', isDark: true, tintOpacity: 0.85 },
      { id: 'terracotta', name: 'Rojo Sello', hex: '#B42A2A', isDark: true, tintOpacity: 0.82 },
      { id: 'forest', name: 'Verde Bosque', hex: '#1F4232', isDark: true, tintOpacity: 0.84 },
    ],
    printArea: { x: 0.305, y: 0.255, w: 0.39, h: 0.44, shape: 'rect' },
    rackMoodColor: '#B82925',
    rackSampleGraphic: 'volcan',
  },
  {
    id: 'polo',
    name: 'Camiseta Polo Waffit',
    shortName: 'Polo Waffit',
    rackTitle: 'POLO WAFFIT',
    rackSubtitle: '100% Poliéster · Caballero & Dama',
    rackPriceDisplay: '₡7 500',
    promoBadge: 'Cuello Polo · 7 Colores',
    description:
      'Camiseta tipo Polo Waffit 100% poliéster transpirable con cuello tejido y aletilla de botones. Disponible en corte Caballero y Dama (tallas S a XL).',
    specs: ['100% Poliéster Waffit', 'Corte Caballero y Dama (S–XL)', 'Cuello polo con botones'],
    frontImage: '/assets/products/polo-waffit-blank.png',
    sideImage: '/assets/products/shirt-side.png',
    supportedTechniques: ['dtf', 'sublimacion'],
    defaultTechnique: 'dtf',
    minOrder: 1,
    defaultQty: 12,
    quickQtys: [1, 12, 25, 50, 100],
    pricingTiers: [
      { minQty: 1, unitPrice: 8500 },
      { minQty: 12, unitPrice: 7500, label: 'Pack Equipo' },
      { minQty: 25, unitPrice: 6800 },
      { minQty: 50, unitPrice: 6200, label: 'Corporativo' },
      { minQty: 100, unitPrice: 5600, label: 'Mayorista' },
    ],
    colors: [
      { id: 'white', name: 'Blanco', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'red', name: 'Rojo', hex: '#C81D25', isDark: true, tintOpacity: 0.88 },
      { id: 'black', name: 'Negro', hex: '#18191D', isDark: true, tintOpacity: 0.90 },
      { id: 'royal', name: 'Azul Rey', hex: '#1D429B', isDark: true, tintOpacity: 0.88 },
      { id: 'navy', name: 'Azul Navy', hex: '#1E2A44', isDark: true, tintOpacity: 0.88 },
      { id: 'grey', name: 'Gris', hex: '#6E737B', isDark: true, tintOpacity: 0.82 },
      { id: 'pink', name: 'Rosado', hex: '#E8B8C8', tintOpacity: 0.65 },
    ],
    printArea: { x: 0.305, y: 0.28, w: 0.39, h: 0.44, shape: 'rect' },
    rackMoodColor: '#1D429B',
    rackSampleGraphic: 'd2-crest',
  },
  {
    id: 'lanyard',
    name: 'Lanyard Full Color 2cm',
    shortName: 'Lanyard',
    rackTitle: 'LANYARD PRO 2CM',
    rackSubtitle: 'Pack 100 uds · Doble Cara Satinada',
    rackPriceDisplay: '₡1 000 c/u',
    promoBadge: 'PROMO 100 × ₡100.000',
    description:
      'Nuestro bestseller corporativo. Cinta satinada ultra suave con sublimación doble cara, broche desmontable y gancho metálico giratorio.',
    specs: ['Ancho 2cm · Largo 90cm', 'Impresión doble cara full color', 'Incluye broche + mosquetón metálico'],
    frontImage: '/assets/products/lanyard-blank.png?v=3',
    supportedTechniques: ['sublimacion'],
    defaultTechnique: 'sublimacion',
    minOrder: 12,
    defaultQty: 100,
    quickQtys: [12, 25, 50, 100, 250],
    pricingTiers: [
      { minQty: 12, unitPrice: 1650 },
      { minQty: 25, unitPrice: 1400 },
      { minQty: 50, unitPrice: 1200 },
      { minQty: 100, unitPrice: 1000, label: 'Promo D2' },
      { minQty: 250, unitPrice: 880, label: 'Evento Masivo' },
    ],
    colors: [
      { id: 'white', name: 'Base Blanca', hex: '#FFFFFF' },
      { id: 'obsidian', name: 'Negro Mate', hex: '#141518', isDark: true },
      { id: 'gold', name: 'Dorado Terracota', hex: '#C9954B' },
      { id: 'navy', name: 'Azul Corporativo', hex: '#16284C', isDark: true },
      { id: 'coral', name: 'Rojo Vibrante', hex: '#D93829', isDark: true },
      { id: 'sage', name: 'Verde Salvia', hex: '#4B6B5C', isDark: true },
    ],
    printArea: { x: 0.34, y: 0.08, w: 0.32, h: 0.62, shape: 'lanyard-strap' },
    rackMoodColor: '#C9954B',
    rackSampleGraphic: 'asofaho',
  },
  {
    id: 'sueta',
    name: 'Sueta Hoodie Heavyweight',
    shortName: 'Sueta',
    rackTitle: 'SUETA HEAVY DTF',
    rackSubtitle: 'Algodón 320gsm · DTF Alta Opacidad',
    rackPriceDisplay: '₡15 500',
    promoBadge: 'Streetwear DTF',
    description:
      'Sueta con capucha y bolsillo canguro de gramaje premium. Estampado DTF elástico, ultra nítido y resistente a lavadas.',
    specs: ['Fleece 320gsm suave interior', 'DTF colores vibrantes sobre oscuro', 'Opción frente + espalda gigante'],
    frontImage: '/assets/products/hoodie-blank.png',
    sideImage: '/assets/products/hoodie-side.png',
    supportedTechniques: ['dtf', 'sublimacion'],
    defaultTechnique: 'dtf',
    minOrder: 1,
    defaultQty: 12,
    quickQtys: [1, 6, 12, 25, 50],
    pricingTiers: [
      { minQty: 1, unitPrice: 17500 },
      { minQty: 6, unitPrice: 16200 },
      { minQty: 12, unitPrice: 15500, label: 'Pack Marca' },
      { minQty: 25, unitPrice: 14500 },
      { minQty: 50, unitPrice: 13200, label: 'Colección' },
    ],
    colors: [
      { id: 'oat', name: 'Hueso / Crudo', hex: '#DFD8CA', tintOpacity: 0.14 },
      { id: 'obsidian', name: 'Negro Street', hex: '#15161A', isDark: true, tintOpacity: 0.88 },
      { id: 'slate', name: 'Gris Grafito', hex: '#3D414A', isDark: true, tintOpacity: 0.78 },
      { id: 'ocean', name: 'Azul Profundo', hex: '#1E3F66', isDark: true, tintOpacity: 0.84 },
      { id: 'burgundy', name: 'Vino Tinto', hex: '#5D1C26', isDark: true, tintOpacity: 0.85 },
    ],
    printArea: { x: 0.315, y: 0.31, w: 0.37, h: 0.31, shape: 'rect' },
    rackMoodColor: '#1B5E99',
    rackSampleGraphic: 'd2-crest',
  },
  {
    id: 'mini-lanyard',
    name: 'Mini Lanyard / Llavero',
    shortName: 'Mini Lanyard',
    rackTitle: 'MINI LANYARD',
    rackSubtitle: 'Pack 50 uds · Argolla Metálica',
    rackPriceDisplay: '₡800 c/u',
    promoBadge: 'PROMO 50 × ₡40.000',
    description:
      'Llavero corto tipo lanyard sublimado a todo color en ambos lados. Ideal para marcas, academias, carros, motos y recuerdos.',
    specs: ['Largo compacto 15cm', 'Argolla metálica reforzada', 'Full color doble cara sin límite de tintas'],
    frontImage: '/assets/products/mini-lanyard-blank.png?v=2',
    supportedTechniques: ['sublimacion'],
    defaultTechnique: 'sublimacion',
    minOrder: 12,
    defaultQty: 50,
    quickQtys: [12, 25, 50, 100, 200],
    pricingTiers: [
      { minQty: 12, unitPrice: 1200 },
      { minQty: 25, unitPrice: 980 },
      { minQty: 50, unitPrice: 800, label: 'Promo D2' },
      { minQty: 100, unitPrice: 700 },
      { minQty: 200, unitPrice: 620, label: 'Mayorista' },
    ],
    colors: [
      { id: 'white', name: 'Base Blanca', hex: '#FFFFFF' },
      { id: 'obsidian', name: 'Negro Cinturón', hex: '#141518', isDark: true },
      { id: 'purple', name: 'Morado Dojo', hex: '#582C83', isDark: true },
      { id: 'copper', name: 'Café Cobre', hex: '#8F4D26', isDark: true },
      { id: 'crimson', name: 'Rojo Flight', hex: '#C81E2B', isDark: true },
    ],
    printArea: { x: 0.38, y: 0.14, w: 0.24, h: 0.56, shape: 'mini-strap' },
    rackMoodColor: '#582C83',
    rackSampleGraphic: 'jiujitsu',
  },
  {
    id: 'gorra',
    name: 'Gorra Trucker Personalizada',
    shortName: 'Gorra',
    rackTitle: 'GORRA TRUCKER',
    rackSubtitle: 'Frente Sublimable o DTF Full Color',
    rackPriceDisplay: '₡4 500',
    promoBadge: 'Malla Premium',
    description:
      'Gorra trucker clásica de visera curva, frente acolchado de alta definición para sublimación nítida o DTF sobre color sólido.',
    specs: ['Disponible en Malla (Trucker) o Army (Tela)', 'Panel frontal amplio 11×6.5cm', 'Ajuste trasero cómodo · Sublimación o DTF'],
    frontImage: '/assets/products/cap-blank.png',
    supportedTechniques: ['sublimacion', 'dtf'],
    defaultTechnique: 'sublimacion',
    minOrder: 1,
    defaultQty: 25,
    quickQtys: [1, 12, 25, 50, 100],
    pricingTiers: [
      { minQty: 1, unitPrice: 5500 },
      { minQty: 12, unitPrice: 4500, label: 'Pack Marca' },
      { minQty: 25, unitPrice: 3900 },
      { minQty: 50, unitPrice: 3400, label: 'Corporativo' },
      { minQty: 100, unitPrice: 2950 },
    ],
    colors: [
      { id: 'classic', name: 'Blanco / Negro', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'navy-white', name: 'Crema / Arena', hex: '#EDE8DD', tintOpacity: 0.35 },
      { id: 'red-army', name: 'Rojo Vibrante (DTF)', hex: '#C8232C', isDark: true, tintOpacity: 0.90 },
      { id: 'all-black', name: 'Full Negro (DTF)', hex: '#18191C', isDark: true, tintOpacity: 0.88 },
      { id: 'navy-solid', name: 'Azul Marino (DTF)', hex: '#1D2E4C', isDark: true, tintOpacity: 0.88 },
      { id: 'olive', name: 'Verde Militar (DTF)', hex: '#394635', isDark: true, tintOpacity: 0.84 },
    ],
    printArea: { x: 0.27, y: 0.24, w: 0.46, h: 0.34, shape: 'cap-crown' },
    rackMoodColor: '#266146',
    rackSampleGraphic: 'cafe',
  },
  {
    id: 'taza',
    name: 'Taza Cerámica 11oz AAA',
    shortName: 'Taza 11oz',
    rackTitle: 'TAZA CERÁMICA 11OZ',
    rackSubtitle: 'Brillo AAA · Sublimación Panorámica',
    rackPriceDisplay: '₡3 500',
    promoBadge: 'Envolvente 360°',
    description:
      'Cerámica calidad AAA con recubrimiento polimérico de alto brillo. Colores fotográficos resistentes al microondas y lavavajillas.',
    specs: ['Capacidad 11oz (325ml)', 'Área envolvente 20×9.5cm', 'Disponible blanca, borde color y mágica'],
    frontImage: '/assets/products/mug-blank.png',
    supportedTechniques: ['sublimacion'],
    defaultTechnique: 'sublimacion',
    minOrder: 1,
    defaultQty: 24,
    quickQtys: [1, 12, 24, 50, 100],
    pricingTiers: [
      { minQty: 1, unitPrice: 4200 },
      { minQty: 12, unitPrice: 3500 },
      { minQty: 24, unitPrice: 3100, label: 'Pack Oficina' },
      { minQty: 50, unitPrice: 2700, label: 'Corporativo' },
      { minQty: 100, unitPrice: 2350 },
    ],
    colors: [
      { id: 'gloss-white', name: 'Blanca AAA 11oz', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'rim-black', name: 'Interior Negro 11oz', hex: '#15161A', isDark: false, tintOpacity: 0 },
      { id: 'rim-coral', name: 'Interior Rojo 11oz', hex: '#E1392B', isDark: false, tintOpacity: 0 },
      { id: 'rim-cyan', name: 'Interior Cian 11oz', hex: '#0095D9', isDark: false, tintOpacity: 0 },
      { id: 'magic', name: 'Mágica Tradicional 11oz', hex: '#1D1F24', isDark: true, tintOpacity: 0.72 },
      { id: 'magic-glitter', name: 'Mágica Escarchada 11oz', hex: '#23262E', isDark: true, tintOpacity: 0.76 },
      { id: 'magic-15oz', name: 'Mágica Grande 15oz', hex: '#181A1F', isDark: true, tintOpacity: 0.74 },
    ],
    printArea: { x: 0.16, y: 0.25, w: 0.56, h: 0.54, shape: 'mug-cylinder' },
    rackMoodColor: '#0095D9',
    rackSampleGraphic: 'pura-vida',
  },
  {
    id: 'botella',
    name: 'Botella Tumbler Térmico',
    shortName: 'Botella',
    rackTitle: 'TUMBLER TÉRMICO',
    rackSubtitle: '30oz Clásico & 20oz Cónico · Acero Inox',
    rackPriceDisplay: '₡6 500',
    promoBadge: '30oz & 20oz · 12 Colores',
    description:
      'Termo Tumbler de acero inoxidable con doble pared térmica (frío y calor) y tapa acrílica hermética. Disponible en silueta clásica 30oz escalonada o cónica 20oz en 12 colores.',
    specs: [
      'Acero inoxidable térmico frío/calor',
      'Modelos 30oz Clásico y 20oz Cónico',
      '12 colores vibrantes · Tapa acrílica',
    ],
    frontImage: '/assets/products/tumbler-30oz-blank.png',
    supportedTechniques: ['dtf', 'sublimacion'],
    defaultTechnique: 'dtf',
    minOrder: 1,
    defaultQty: 12,
    quickQtys: [1, 12, 25, 50, 100],
    pricingTiers: [
      { minQty: 1, unitPrice: 7500 },
      { minQty: 12, unitPrice: 6500, label: 'Pack Equipo' },
      { minQty: 25, unitPrice: 5900 },
      { minQty: 50, unitPrice: 5400, label: 'Corporativo' },
      { minQty: 100, unitPrice: 4900, label: 'Mayorista' },
    ],
    colors: [
      { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
      { id: 'red', name: 'Rojo', hex: '#A61B23', isDark: true, tintOpacity: 0.90 },
      { id: 'black', name: 'Negro', hex: '#18191C', isDark: true, tintOpacity: 0.90 },
      { id: 'yellow', name: 'Amarillo', hex: '#E0D320', tintOpacity: 0.85 },
      { id: 'grey', name: 'Gris', hex: '#545961', isDark: true, tintOpacity: 0.88 },
      { id: 'navy', name: 'Azul Oscuro', hex: '#1B2848', isDark: true, tintOpacity: 0.90 },
      { id: 'aquamarine', name: 'Aquamarino', hex: '#105575', isDark: true, tintOpacity: 0.90 },
      { id: 'moss', name: 'Verde Musgo', hex: '#3F4B35', isDark: true, tintOpacity: 0.88 },
      { id: 'mint', name: 'Menta', hex: '#32B2C2', tintOpacity: 0.86 },
      { id: 'pink', name: 'Rosado', hex: '#D99AB0', tintOpacity: 0.82 },
      { id: 'fuchsia', name: 'Fucsia', hex: '#C8427D', isDark: true, tintOpacity: 0.88 },
      { id: 'royal', name: 'Azul Rey', hex: '#183B84', isDark: true, tintOpacity: 0.90 },
    ],
    printArea: { x: 0.30, y: 0.21, w: 0.40, h: 0.44, shape: 'tumbler-cylinder' },
    rackMoodColor: '#105575',
    rackSampleGraphic: 'd2-crest',
  },
];

export function getProductById(id: string): ProductSpec {
  return PRODUCTS.find((p) => p.id === id) || PRODUCTS[0];
}

export function calculateUnitPrice(product: ProductSpec, qty: number): { unitPrice: number; tierLabel?: string } {
  let matched = product.pricingTiers[0];
  for (const tier of product.pricingTiers) {
    if (qty >= tier.minQty) {
      matched = tier;
    }
  }
  return { unitPrice: matched.unitPrice, tierLabel: matched.label };
}

export function formatCRC(amount: number): string {
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `₡${formatted}`;
}

/** Built-in high-craft vector artwork presets as Data URLs so anyone can test the live mockup engine immediately */
export interface SampleArtPreset {
  id: string;
  name: string;
  category: string;
  dataUrl: string;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const SAMPLE_ART_PRESETS: SampleArtPreset[] = [
  {
    id: 'd2-official-dark',
    name: 'Logo D2 Oficial',
    category: 'D2 Marketing Group',
    dataUrl: '/assets/brand/logo-transparente.png?v=2',
  },
  {
    id: 'd2-official-white',
    name: 'Logo D2 Blanco',
    category: 'Prendas Oscuras',
    dataUrl: '/assets/brand/d2-logo-white.png?v=2',
  },
];
