import {
  INSTAGRAM_HANDLE,
  PRODUCTS,
  ProductSpec,
  WHATSAPP_NUMBER,
} from '../data/products';

export interface ProposalMockupImage {
  id: string;
  label: string;
  url: string;
}

export const DEFAULT_D2_OBSERVATIONS =
  'Cotización debe ser confirmada por representante autorizado o con OC adjunta. El cliente asume las comisiones bancarias. Vigencia 15 días de oferta. Precios pueden variar si se realizan cambios en la solicitud. Toda información aquí plasmada, creatividad y presupuestos aquí descritos son totalmente confidenciales y propiedad exclusiva de D2 Marketing Group.';

export interface PrintDesignSpec {
  productId: string;
  productName: string;
  technique: 'sublimacion' | 'dtf';
  colorHex: string;
  colorName: string;
  isDarkBase?: boolean;
  artworkUrl?: string;
  artworkFileName?: string;
  transform: Record<string, unknown>;
}

export interface ProformaLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitLabel?: string;
  productId?: string;
  previewUrl?: string;
  designSpec?: PrintDesignSpec;
}

export interface ProformaData {
  number: string;
  validDays: string;
  contactPerson?: string;
  city?: string;
  paymentMethod?: string;
  discountPercent?: number;
  items: ProformaLineItem[];
  shippingCost: number;
  includeIva: boolean;
  paymentTerms: string;
  observations?: string;
  attachedFileUrl?: string;
  attachedFileName?: string;
  accepted: boolean;
  acceptedAt?: string;
  acceptedBy?: string;
}

export interface ProposalRecord {
  id: string;
  code: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  projectTitle: string;
  productId: string;
  productName: string;
  technique: 'sublimacion' | 'dtf';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  description: string;
  specialRequest: boolean;
  status: 'solicitud' | 'montaje_listo' | 'aprobado' | 'ajustes';
  designerNotes: string;
  estimatedDays: string;
  clientPreviewUrl?: string;
  clientUploadedArtUrl?: string;
  designSpec?: PrintDesignSpec;
  manualMockups: ProposalMockupImage[];
  proforma?: ProformaData;
  clientFeedback?: string;
  createdAt: string;
  updatedAt: string;
}

export function computeProformaTotals(proforma?: ProformaData, fallbackTotal = 0) {
  if (!proforma || proforma.items.length === 0) {
    return {
      importe: fallbackTotal,
      discountPercent: 0,
      discountAmount: 0,
      subtotal: fallbackTotal,
      shipping: 0,
      iva: 0,
      grandTotal: fallbackTotal,
      deposit50: Math.round(fallbackTotal * 0.5),
    };
  }
  const importe = proforma.items.reduce(
    (acc, item) => acc + Math.max(0, item.quantity) * Math.max(0, item.unitPrice),
    0
  );
  const discountPercent = Math.max(0, Math.min(100, proforma.discountPercent || 0));
  const discountAmount = Math.round(importe * (discountPercent / 100));
  const shipping = Math.max(0, proforma.shippingCost || 0);
  const subtotal = Math.max(0, importe - discountAmount) + shipping;
  const iva = proforma.includeIva ? Math.round(subtotal * 0.13) : 0;
  const grandTotal = subtotal + iva;
  return {
    importe,
    discountPercent,
    discountAmount,
    subtotal,
    shipping,
    iva,
    grandTotal,
    deposit50: Math.round(grandTotal * 0.5),
  };
}

export interface PromoCardConfig {
  id: string;
  badge: string;
  eyebrow: string;
  title: string;
  priceHighlight: string;
  description: string;
  imageUrl: string;
  linkedProductId: string;
  style: 'hero-dark' | 'light-card' | 'dark-split' | 'light-split';
}

export interface BusinessConfig {
  brandName: string;
  tagline: string;
  whatsapp: string;
  whatsappDisplay: string;
  instagram: string;
  location: string;
  shippingNote: string;
}

export interface SiteConfig {
  business: BusinessConfig;
  products: ProductSpec[];
  promos: PromoCardConfig[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  business: {
    brandName: 'D2 Marketing Group',
    tagline: 'ATELIER · SUBLIMACIÓN & DTF',
    whatsapp: WHATSAPP_NUMBER,
    whatsappDisplay: '+506 7154-2038',
    instagram: INSTAGRAM_HANDLE,
    location: 'Costa Rica · Envíos a todo el país',
    shippingNote: 'Producción rápida 2 a 5 días hábiles · SINPE Móvil y Transferencia',
  },
  products: PRODUCTS,
  promos: [
    {
      id: 'promo-100-lanyards',
      badge: 'BESTSELLER D2',
      eyebrow: 'LLEVA 100 UNIDADES · DOBLE CARA FULL COLOR',
      title: '₡100.000',
      priceHighlight: '₡1.000 c/u · Con broche + gancho',
      description:
        'Cinta satinada de 2cm sublimada de borde a borde. Perfectos para congresos, empresas, gimnasios y festivales.',
      imageUrl: '/assets/showcase/lanyard-showcase.png',
      linkedProductId: 'lanyard',
      style: 'hero-dark',
    },
    {
      id: 'promo-50-mini',
      badge: 'PROMO LLAVEROS',
      eyebrow: '50 MINI LANYARDS · ARGOLLA METÁLICA',
      title: '₡40.000',
      priceHighlight: '₡800 c/u',
      description:
        'Llaveros cortos sublimados doble cara sin límite de colores. Ideales para marcas, academias y eventos.',
      imageUrl: '/assets/products/mini-lanyard-blank.png?v=2',
      linkedProductId: 'mini-lanyard',
      style: 'light-card',
    },
    {
      id: 'promo-dtf-streetwear',
      badge: 'DTF ALTA DEFINICIÓN',
      eyebrow: 'ALGODÓN PESADO · COLORES SOBRE OSCURO',
      title: 'Camisetas & Suetas para tu Marca',
      priceHighlight: 'Desde 1 unidad',
      description:
        'Colores ultra vibrantes sobre negro o cualquier color de tela. Estampado suave, flexible y sin grietas.',
      imageUrl: '/assets/showcase/dtf-hoodie-showcase.png',
      linkedProductId: 'sueta',
      style: 'dark-split',
    },
    {
      id: 'promo-kit-corporativo',
      badge: 'KITS CORPORATIVOS',
      eyebrow: 'EMPRESAS & REGALOS PERSONALIZADOS',
      title: 'Combos Taza + Gorra + Lanyard',
      priceHighlight: 'Cotización por lote',
      description:
        'Armamos cajas de regalo, kits de bienvenida para empresas y combos de temporada coordinados con tu marca.',
      imageUrl: '/assets/showcase/kit-corporativo.png',
      linkedProductId: 'taza',
      style: 'light-split',
    },
  ],
};

const CONFIG_STORAGE_KEY = 'd2_marketing_site_config_v1';

// Admin Authentication Helpers (HttpOnly session cookie backed by server)
export async function checkAdminSession(): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/session', { credentials: 'same-origin' });
    if (!res.ok) return false;
    const data = (await res.json()) as { authenticated?: boolean };
    return Boolean(data.authenticated);
  } catch {
    return false;
  }
}

export async function loginAdmin(password: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = (await res.json().catch(() => ({}))) as { authenticated?: boolean; error?: string };
    if (!res.ok || !data.authenticated) {
      return { ok: false, error: data.error || 'Contraseña incorrecta.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor.' };
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
  } catch {
    // ignore
  }
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      return { ok: false, error: data.error || 'No se pudo actualizar la contraseña.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor.' };
  }
}

export async function fetchSiteConfig(): Promise<SiteConfig> {
  try {
    const res = await fetch('/api/config');
    if (res.ok) {
      const data = (await res.json()) as SiteConfig | null;
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        try {
          localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(data));
        } catch {
          // ignore
        }
        return data;
      }
    }
  } catch {
    // fallback below
  }
  try {
    const cached = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SiteConfig;
      if (parsed?.products?.length) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SITE_CONFIG;
}

export async function saveSiteConfig(config: SiteConfig): Promise<SiteConfig> {
  const res = await fetch('/api/config', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    throw new Error(res.status === 401 ? 'Sesión expirada. Iniciá sesión nuevamente.' : 'No se pudo guardar la configuración');
  }
  const saved = (await res.json()) as SiteConfig;
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // ignore
  }
  return saved;
}

export async function resetSiteConfig(): Promise<SiteConfig> {
  const res = await fetch('/api/config', { method: 'DELETE', credentials: 'same-origin' });
  if (!res.ok) {
    throw new Error('Acceso denegado');
  }
  try {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_SITE_CONFIG;
}

export async function fetchProposals(): Promise<ProposalRecord[]> {
  const res = await fetch('/api/proposals', { credentials: 'same-origin' });
  if (!res.ok) {
    if (res.status === 401) throw new Error('UNAUTHORIZED');
    throw new Error('API unavailable');
  }
  return (await res.json()) as ProposalRecord[];
}

export async function fetchProposalById(id: string): Promise<ProposalRecord | null> {
  try {
    const res = await fetch(`/api/proposals/${encodeURIComponent(id)}`, { credentials: 'same-origin' });
    if (!res.ok) return null;
    return (await res.json()) as ProposalRecord;
  } catch {
    return null;
  }
}

export async function createProposal(
  payload: Partial<ProposalRecord> & {
    clientName: string;
    productId: string;
    productName: string;
  }
): Promise<ProposalRecord> {
  const res = await fetch('/api/proposals', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('No se pudo guardar la solicitud');
  }
  return (await res.json()) as ProposalRecord;
}

export async function updateProposal(
  id: string,
  payload: Partial<ProposalRecord>
): Promise<ProposalRecord> {
  const res = await fetch(`/api/proposals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('No se pudo actualizar el montaje');
  }
  return (await res.json()) as ProposalRecord;
}

export async function deleteProposal(id: string): Promise<void> {
  const res = await fetch(`/api/proposals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (!res.ok) {
    throw new Error('No se pudo eliminar');
  }
}

export function buildShareLink(id: string): string {
  return `${window.location.origin}/previa/${id}`;
}
