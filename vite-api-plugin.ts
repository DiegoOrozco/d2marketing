import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import type { Plugin, ViteDevServer } from 'vite';

export interface ProposalMockupImage {
  id: string;
  label: string;
  url: string;
}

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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'proposals.json');
const CONFIG_FILE = path.join(DATA_DIR, 'site-config.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const SESSION_COOKIE_NAME = 'd2_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const DEFAULT_ADMIN_PASSWORD = process.env.D2_ADMIN_PASSWORD || 'D2Admin2026!';

interface AdminAuthRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

const activeSessions = new Map<string, number>(); // token -> expiresAt timestamp
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function readOrInitAuth(): AdminAuthRecord {
  ensureDirs();
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8')) as AdminAuthRecord;
      if (parsed?.salt && parsed?.hash) return parsed;
    } catch {
      // fall through to re-init
    }
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const record: AdminAuthRecord = {
    salt,
    hash: hashPassword(DEFAULT_ADMIN_PASSWORD, salt),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf-8');
  return record;
}

function verifyAdminPassword(candidate: string): boolean {
  if (!candidate || typeof candidate !== 'string') return false;
  const record = readOrInitAuth();
  const candidateBuf = Buffer.from(hashPassword(candidate, record.salt), 'hex');
  const expectedBuf = Buffer.from(record.hash, 'hex');
  if (candidateBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, expectedBuf);
}

function saveNewAdminPassword(newPassword: string) {
  ensureDirs();
  const salt = crypto.randomBytes(16).toString('hex');
  const record: AdminAuthRecord = {
    salt,
    hash: hashPassword(newPassword, salt),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf-8');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function getSessionToken(req: { headers?: Record<string, string | string[] | undefined> }): string | null {
  const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : undefined;
  const cookies = parseCookies(cookieHeader);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isAdminAuthenticated(req: { headers?: Record<string, string | string[] | undefined> }): boolean {
  const token = getSessionToken(req);
  if (!token) return false;
  const expiresAt = activeSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function createAdminSession(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isHttpsRequest(req: { headers?: Record<string, string | string[] | undefined> }): boolean {
  const proto = req.headers?.['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return false;
}

function buildSessionCookie(
  token: string,
  maxAgeSeconds: number,
  req?: { headers?: Record<string, string | string[] | undefined> }
): string {
  const secureFlag = req && isHttpsRequest(req) ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secureFlag}`;
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DEFAULT_D2_OBSERVATIONS =
  'Cotización debe ser confirmada por representante autorizado o con OC adjunta. El cliente asume las comisiones bancarias. Vigencia 15 días de oferta. Precios pueden variar si se realizan cambios en la solicitud. Toda información aquí plasmada, creatividad y presupuestos aquí descritos son totalmente confidenciales y propiedad exclusiva de D2 Marketing Group.';

const SEED_PROPOSALS: ProposalRecord[] = [
  {
    id: 'congreso-asofaho-2026',
    code: 'D2-2026-104',
    clientName: 'ASOFAHO Costa Rica',
    clientPhone: '7154-2038',
    clientEmail: 'eventos@asofaho.cr',
    projectTitle: 'Lanyards Oficiales IV Jornada Clínica',
    productId: 'lanyard',
    productName: 'Lanyard Full Color 2cm',
    technique: 'sublimacion',
    quantity: 100,
    unitPrice: 1000,
    totalPrice: 100000,
    description:
      'Impresión doble cara en cinta satinada premium de 2cm, tono dorado terracota y azul marino con logo repetido, broche desmontable negro y gancho metálico giratorio.',
    specialRequest: true,
    status: 'montaje_listo',
    designerNotes:
      'Ajustamos el contraste del dorado para que en sublimación sobre satín quede vibrante y legible a distancia. Se incluyó alineación simétrica en el broche desmontable.',
    estimatedDays: '3 a 4 días hábiles',
    manualMockups: [
      {
        id: 'm1',
        label: 'Vista de Producción — Lote Completo',
        url: '/assets/showcase/lanyard-showcase.png',
      },
      {
        id: 'm2',
        label: 'Kit Corporativo de Referencia',
        url: '/assets/showcase/kit-corporativo.png',
      },
    ],
    proforma: {
      number: 'PRO-D2-2026-104',
      validDays: 'Vigencia 15 días',
      contactPerson: 'Comité Organizador',
      city: 'San José',
      paymentMethod: '50% adelanto · 50% contra entrega',
      discountPercent: 0,
      items: [
        {
          id: 'li-1',
          description: 'Lanyards 2cm Full Color doble cara + broche negro + mosquetón',
          quantity: 100,
          unitPrice: 1000,
          unitLabel: 'Unidad',
          previewUrl: '/assets/showcase/lanyard-showcase.png',
        },
        {
          id: 'li-2',
          description: 'Kit Taza 11oz + Gorra Trucker sublimada para expositores VIP',
          quantity: 15,
          unitPrice: 7500,
          unitLabel: 'Unidad',
          previewUrl: '/assets/showcase/kit-corporativo.png',
        },
      ],
      shippingCost: 0,
      includeIva: true,
      paymentTerms: '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
      observations: DEFAULT_D2_OBSERVATIONS,
      accepted: false,
    },
    createdAt: '2026-11-28T15:30:00.000Z',
    updatedAt: '2026-11-29T10:15:00.000Z',
  },
  {
    id: 'volcan-streetwear-dtf',
    code: 'D2-2026-109',
    clientName: 'Café & Surf Volcán',
    clientPhone: '8842-1190',
    projectTitle: 'Colección Hoodies Edición Limitada DTF',
    productId: 'sueta',
    productName: 'Sueta Hoodie Heavyweight',
    technique: 'dtf',
    quantity: 25,
    unitPrice: 14500,
    totalPrice: 362500,
    description:
      'Suetas negras 320gsm con arte espalda completa en DTF de alta opacidad, tacto suave y colores coral/cian. Requerimiento especial de ubicación 4cm bajo cuello.',
    specialRequest: true,
    status: 'montaje_listo',
    designerNotes:
      'Montaje preparado en perfil de color CMYK+W para máxima intensidad sobre algodón negro. Lista para aprobar tallas y arrancar planchado.',
    estimatedDays: '5 días hábiles',
    manualMockups: [
      {
        id: 'm3',
        label: 'Montaje Espalda — Estudio',
        url: '/assets/showcase/dtf-hoodie-showcase.png',
      },
    ],
    createdAt: '2026-11-29T18:20:00.000Z',
    updatedAt: '2026-11-30T09:40:00.000Z',
  },
  {
    id: 'kit-bienvenida-prime',
    code: 'D2-2026-112',
    clientName: 'Estudio Creativo Pacífico',
    clientPhone: '8710-4402',
    projectTitle: 'Welcome Kit Corporativo (Taza + Gorra + Lanyard)',
    productId: 'taza',
    productName: 'Taza Cerámica 11oz + Kit',
    technique: 'sublimacion',
    quantity: 40,
    unitPrice: 8900,
    totalPrice: 356000,
    description:
      'Kit de bienvenida para nuevos ingresos: taza cerámica 11oz sublimada, gorra trucker minimalista y lanyard con mosquetón plateado.',
    specialRequest: true,
    status: 'aprobado',
    designerNotes:
      'Propuesta unificada en paleta monocromática cálida con acabado de empaque listo para entrega en San José y Guanacaste.',
    estimatedDays: '4 a 5 días hábiles',
    manualMockups: [
      {
        id: 'm4',
        label: 'Propuesta Integral del Kit',
        url: '/assets/showcase/kit-corporativo.png',
      },
    ],
    clientFeedback: '¡Nos encantó la composición! Aprobado para iniciar producción.',
    createdAt: '2026-11-27T11:00:00.000Z',
    updatedAt: '2026-11-30T11:05:00.000Z',
  },
];

function readProposals(): ProposalRecord[] {
  ensureDirs();
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED_PROPOSALS, null, 2), 'utf-8');
    return [...SEED_PROPOSALS];
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as ProposalRecord[];
  } catch {
    return [...SEED_PROPOSALS];
  }
}

function writeProposals(list: ProposalRecord[]) {
  ensureDirs();
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

function saveDataUrlIfNeeded(maybeDataUrl: string | undefined, prefix: string): string | undefined {
  if (!maybeDataUrl) return undefined;
  if (!maybeDataUrl.startsWith('data:')) return maybeDataUrl;

  ensureDirs();
  const match = maybeDataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) return maybeDataUrl;

  const mime = match[1].toLowerCase();
  let ext: string | null = null;
  if (mime === 'application/pdf') ext = 'pdf';
  else if (mime === 'image/jpeg' || mime === 'image/jpg') ext = 'jpg';
  else if (mime === 'image/png') ext = 'png';
  else if (mime === 'image/webp') ext = 'webp';

  // Strict allowlist: block SVG/HTML/arbitrary MIME uploads to prevent stored XSS
  if (!ext) return null;

  const safePrefix = (prefix || 'art').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'art';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 12 * 1024 * 1024) return null;
  const filename = `${safePrefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(fullPath, buffer);
  return `/uploads/${filename}`;
}

/** Recursively scans a JSON object and persists any base64 image data URLs to public/uploads/ */
function persistImagesInObject(obj: unknown, prefix = 'cms'): unknown {
  if (typeof obj === 'string') {
    if (obj.startsWith('data:image/')) {
      return saveDataUrlIfNeeded(obj, prefix) || obj;
    }
    return obj;
  }
  if (Array.isArray(obj)) {
    return obj.map((item, i) => persistImagesInObject(item, `${prefix}-${i}`));
  }
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      out[k] = persistImagesInObject(v, `${prefix}-${k}`);
    }
    return out;
  }
  return obj;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32) || 'proyecto'
  );
}

const MAX_BODY_BYTES = 18 * 1024 * 1024; // 18 MB hard cap

function readJsonBody(req: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;
    req.on('data', (chunk: Buffer | string) => {
      if (aborted) return;
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        aborted = true;
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function d2ApiPlugin(): Plugin {
  const attachMiddleware = (server: ViteDevServer) => {
    server.middlewares.use(async (req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

      const urlObj = new URL(req.url || '/', 'http://localhost');
      const pathname = urlObj.pathname;

      // Native PDF -> PNG fallback renderer (handles complex Illustrator/CMYK PDFs cleanly!)
      if (pathname === '/api/render-pdf' && req.method === 'POST') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        try {
          const chunks: Buffer[] = [];
          let pdfBytes = 0;
          await new Promise<void>((resolve, reject) => {
            req.on('data', (c: Buffer | string) => {
              const buf = typeof c === 'string' ? Buffer.from(c) : c;
              pdfBytes += buf.length;
              if (pdfBytes > 25 * 1024 * 1024) {
                reject(new Error('PDF_TOO_LARGE'));
                return;
              }
              chunks.push(buf);
            });
            req.on('end', () => resolve());
            req.on('error', reject);
          });
          const pdfBuf = Buffer.concat(chunks);
          const tmpId = `d2-pdf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
          const inPdf = path.join(os.tmpdir(), `${tmpId}.pdf`);
          const outPng = path.join(os.tmpdir(), `${tmpId}.png`);
          fs.writeFileSync(inPdf, pdfBuf);

          await new Promise<void>((resolve, reject) => {
            execFile('sips', ['-s', 'format', 'png', '-Z', '2400', inPdf, '--out', outPng], (err) => {
              if (err) reject(err);
              else resolve();
            });
          });

          const pngBuf = fs.readFileSync(outPng);
          try {
            fs.unlinkSync(inPdf);
            fs.unlinkSync(outPng);
          } catch {
            // ignore cleanup errors
          }
          res.statusCode = 200;
          res.end(JSON.stringify({ dataUrl: `data:image/png;base64,${pngBuf.toString('base64')}` }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'PDF convert failed' }));
        }
        return;
      }

      // Admin Authentication API (Login, Session Check, Logout, Change Password)
      if (pathname.startsWith('/api/admin/')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        try {
          if (pathname === '/api/admin/session' && req.method === 'GET') {
            res.statusCode = 200;
            res.end(JSON.stringify({ authenticated: isAdminAuthenticated(req) }));
            return;
          }

          if (pathname === '/api/admin/login' && req.method === 'POST') {
            const clientIp = req.socket?.remoteAddress || 'local';
            const now = Date.now();
            const entry = loginAttempts.get(clientIp);
            if (entry && now < entry.resetAt && entry.count >= 8) {
              res.statusCode = 429;
              res.end(JSON.stringify({ error: 'Demasiados intentos. Esperá 1 minuto e intentá de nuevo.' }));
              return;
            }

            const body = await readJsonBody(req);
            const password = typeof body.password === 'string' ? body.password : '';
            if (!verifyAdminPassword(password)) {
              const nextCount = entry && now < entry.resetAt ? entry.count + 1 : 1;
              loginAttempts.set(clientIp, { count: nextCount, resetAt: now + 60_000 });
              res.statusCode = 401;
              res.end(JSON.stringify({ error: 'Contraseña incorrecta.' }));
              return;
            }

            loginAttempts.delete(clientIp);
            const token = createAdminSession();
            res.setHeader('Set-Cookie', buildSessionCookie(token, Math.floor(SESSION_TTL_MS / 1000), req));
            res.statusCode = 200;
            res.end(JSON.stringify({ authenticated: true }));
            return;
          }

          if (pathname === '/api/admin/logout' && req.method === 'POST') {
            const token = getSessionToken(req);
            if (token) activeSessions.delete(token);
            res.setHeader('Set-Cookie', buildSessionCookie('', 0, req));
            res.statusCode = 200;
            res.end(JSON.stringify({ authenticated: false }));
            return;
          }

          if (pathname === '/api/admin/change-password' && req.method === 'POST') {
            if (!isAdminAuthenticated(req)) {
              res.statusCode = 401;
              res.end(JSON.stringify({ error: 'Sesión de administrador requerida.' }));
              return;
            }
            const body = await readJsonBody(req);
            const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
            const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';

            if (!verifyAdminPassword(currentPassword)) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'La contraseña actual no coincide.' }));
              return;
            }
            if (newPassword.length < 6) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' }));
              return;
            }

            saveNewAdminPassword(newPassword);
            // Invalidate all other sessions, issue a fresh token for current admin
            const oldToken = getSessionToken(req);
            activeSessions.clear();
            if (oldToken) {
              const freshToken = createAdminSession();
              res.setHeader('Set-Cookie', buildSessionCookie(freshToken, Math.floor(SESSION_TTL_MS / 1000), req));
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true }));
            return;
          }

          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Not found' }));
          return;
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Auth error' }));
          return;
        }
      }

      // Site Config CMS API (Products, Promos, Business Settings)
      if (pathname === '/api/config') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        try {
          ensureDirs();
          if (req.method === 'GET') {
            if (!fs.existsSync(CONFIG_FILE)) {
              res.statusCode = 200;
              res.end(JSON.stringify(null));
              return;
            }
            const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
            res.statusCode = 200;
            res.end(raw);
            return;
          }

          if (req.method === 'PUT' || req.method === 'POST') {
            if (!isAdminAuthenticated(req)) {
              res.statusCode = 401;
              res.end(JSON.stringify({ error: 'Acceso restringido al administrador.' }));
              return;
            }
            const body = await readJsonBody(req);
            const cleaned = persistImagesInObject(body, 'cms');
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(cleaned, null, 2), 'utf-8');
            res.statusCode = 200;
            res.end(JSON.stringify(cleaned));
            return;
          }

          if (req.method === 'DELETE') {
            if (!isAdminAuthenticated(req)) {
              res.statusCode = 401;
              res.end(JSON.stringify({ error: 'Acceso restringido al administrador.' }));
              return;
            }
            if (fs.existsSync(CONFIG_FILE)) {
              fs.unlinkSync(CONFIG_FILE);
            }
            res.statusCode = 200;
            res.end(JSON.stringify({ reset: true }));
            return;
          }
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Config error' }));
          return;
        }
      }

      if (!pathname.startsWith('/api/proposals')) {
        return next();
      }

      res.setHeader('Content-Type', 'application/json; charset=utf-8');

      try {
        const parts = pathname.replace(/^\/api\/proposals\/?/, '').split('/').filter(Boolean);
        const itemId = parts[0];

        if (req.method === 'GET' && !itemId) {
          if (!isAdminAuthenticated(req)) {
            res.statusCode = 401;
            res.end(JSON.stringify({ error: 'Acceso restringido al administrador.' }));
            return;
          }
          const items = readProposals();
          res.statusCode = 200;
          res.end(JSON.stringify(items));
          return;
        }

        if (req.method === 'GET' && itemId) {
          const items = readProposals();
          const found = items.find((p) => p.id === itemId || p.code.toLowerCase() === itemId.toLowerCase());
          if (!found) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Propuesta no encontrada' }));
            return;
          }
          res.statusCode = 200;
          res.end(JSON.stringify(found));
          return;
        }

        if (req.method === 'POST' && !itemId) {
          const isAdmin = isAdminAuthenticated(req);
          const body = await readJsonBody(req);
          const items = readProposals();
          const now = new Date().toISOString();
          const randNum = Math.floor(200 + Math.random() * 799);
          const clientName = String(body.clientName || 'Cliente D2');
          const projectTitle = String(body.projectTitle || `${body.productName || 'Personalizado'} — ${clientName}`);
          const baseSlug = slugify(`${clientName}-${body.productId || 'd2'}`);
          const id = `${baseSlug}-${randNum}`;
          const code = `D2-2026-${randNum}`;

          const clientPreviewUrl = saveDataUrlIfNeeded(
            typeof body.clientPreviewUrl === 'string' ? body.clientPreviewUrl : undefined,
            'preview'
          );
          const clientUploadedArtUrl = saveDataUrlIfNeeded(
            typeof body.clientUploadedArtUrl === 'string' ? body.clientUploadedArtUrl : undefined,
            'art'
          );

          const rawManual = isAdmin && Array.isArray(body.manualMockups) ? body.manualMockups : [];
          const manualMockups: ProposalMockupImage[] = rawManual
            .map((m: Record<string, unknown>, idx: number) => {
              const savedUrl = saveDataUrlIfNeeded(typeof m.url === 'string' ? m.url : undefined, `manual-${idx}`);
              if (!savedUrl) return null;
              return {
                id: String(m.id || `img-${Date.now()}-${idx}`),
                label: String(m.label || `Vista ${idx + 1}`),
                url: savedUrl,
              };
            })
            .filter(Boolean) as ProposalMockupImage[];

          const rawProforma = body.proforma && typeof body.proforma === 'object'
            ? (body.proforma as Record<string, unknown>)
            : null;

          const sanitizeDesignSpec = (rawSpec: unknown, prefix: string): PrintDesignSpec | undefined => {
            if (!rawSpec || typeof rawSpec !== 'object') return undefined;
            const s = rawSpec as Record<string, unknown>;
            return {
              productId: String(s.productId || 'camiseta'),
              productName: String(s.productName || 'Producto Personalizado'),
              technique: s.technique === 'dtf' ? 'dtf' : 'sublimacion',
              colorHex: String(s.colorHex || '#FFFFFF'),
              colorName: String(s.colorName || 'Blanco'),
              isDarkBase: Boolean(s.isDarkBase),
              artworkUrl: saveDataUrlIfNeeded(
                typeof s.artworkUrl === 'string' ? s.artworkUrl : undefined,
                `${prefix}-art`
              ),
              artworkFileName: typeof s.artworkFileName === 'string' ? s.artworkFileName : undefined,
              transform:
                s.transform && typeof s.transform === 'object'
                  ? (s.transform as Record<string, unknown>)
                  : {},
            };
          };

          const normalizeItems = (rawItems: unknown): ProformaLineItem[] => {
            if (!Array.isArray(rawItems)) return [];
            return rawItems.map((it: Record<string, unknown>, idx: number) => ({
              id: String(it.id || `li-${Date.now()}-${idx}`),
              description: String(it.description || 'Producto personalizado'),
              quantity: Math.max(1, Number(it.quantity || 1)),
              unitPrice: Math.max(0, Number(it.unitPrice || 0)),
              unitLabel: String(it.unitLabel || 'Unidad'),
              productId: typeof it.productId === 'string' ? it.productId : undefined,
              previewUrl: saveDataUrlIfNeeded(
                typeof it.previewUrl === 'string' ? it.previewUrl : undefined,
                `item-${idx}`
              ),
              designSpec: sanitizeDesignSpec(it.designSpec, `item-${idx}`),
            }));
          };

          const proforma: ProformaData = rawProforma
            ? {
                number: String(rawProforma.number || `PRO-${code}`),
                validDays: String(rawProforma.validDays || 'Vigencia 15 días'),
                contactPerson: rawProforma.contactPerson ? String(rawProforma.contactPerson) : undefined,
                city: rawProforma.city ? String(rawProforma.city) : 'San José',
                paymentMethod: rawProforma.paymentMethod
                  ? String(rawProforma.paymentMethod)
                  : 'Contado / SINPE 50%',
                discountPercent: Number(rawProforma.discountPercent || 0),
                items: Array.isArray(rawProforma.items)
                  ? normalizeItems(rawProforma.items)
                  : [
                      {
                        id: 'li-1',
                        description: String(body.productName || 'Producto Personalizado'),
                        quantity: Number(body.quantity || 12),
                        unitPrice: Number(body.unitPrice || 0),
                        unitLabel: 'Unidad',
                        previewUrl: clientPreviewUrl,
                      },
                    ],
                shippingCost: Number(rawProforma.shippingCost || 0),
                includeIva: Boolean(rawProforma.includeIva ?? true),
                paymentTerms: String(
                  rawProforma.paymentTerms ||
                    '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.'
                ),
                observations: String(rawProforma.observations || DEFAULT_D2_OBSERVATIONS),
                attachedFileUrl: saveDataUrlIfNeeded(
                  typeof rawProforma.attachedFileUrl === 'string'
                    ? rawProforma.attachedFileUrl
                    : undefined,
                  'proforma'
                ),
                attachedFileName: rawProforma.attachedFileName
                  ? String(rawProforma.attachedFileName)
                  : undefined,
                accepted: Boolean(rawProforma.accepted),
                acceptedAt: rawProforma.acceptedAt ? String(rawProforma.acceptedAt) : undefined,
                acceptedBy: rawProforma.acceptedBy ? String(rawProforma.acceptedBy) : undefined,
              }
            : {
                number: `PRO-${code}`,
                validDays: 'Vigencia 15 días',
                city: 'San José',
                paymentMethod: '50% adelanto · 50% contra entrega',
                discountPercent: 0,
                items: [
                  {
                    id: 'li-1',
                    description: `${String(body.productName || 'Producto Personalizado')} (${
                      body.technique === 'dtf' ? 'DTF HD' : 'Sublimación Full Color'
                    })`,
                    quantity: Number(body.quantity || 12),
                    unitPrice: Number(body.unitPrice || 0),
                    unitLabel: 'Unidad',
                    previewUrl: clientPreviewUrl,
                  },
                ],
                shippingCost: 0,
                includeIva: true,
                paymentTerms:
                  '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
                observations: DEFAULT_D2_OBSERVATIONS,
                accepted: false,
              };

          const record: ProposalRecord = {
            id,
            code,
            clientName,
            clientPhone: String(body.clientPhone || ''),
            clientEmail: body.clientEmail ? String(body.clientEmail) : undefined,
            projectTitle,
            productId: String(body.productId || 'camiseta'),
            productName: String(body.productName || 'Producto Personalizado'),
            technique: body.technique === 'dtf' ? 'dtf' : 'sublimacion',
            quantity: Number(body.quantity || 12),
            unitPrice: Number(body.unitPrice || 0),
            totalPrice: Number(body.totalPrice || 0),
            description: String(body.description || ''),
            specialRequest: Boolean(body.specialRequest),
            status:
              isAdmin && (body.status === 'montaje_listo' || manualMockups.length > 0)
                ? 'montaje_listo'
                : 'solicitud',
            designerNotes: isAdmin ? String(body.designerNotes || '') : '',
            estimatedDays: String(body.estimatedDays || '3 a 5 días hábiles'),
            clientPreviewUrl,
            clientUploadedArtUrl,
            designSpec: sanitizeDesignSpec(body.designSpec, 'primary'),
            manualMockups,
            proforma,
            createdAt: now,
            updatedAt: now,
          };

          items.unshift(record);
          writeProposals(items);
          res.statusCode = 201;
          res.end(JSON.stringify(record));
          return;
        }

        if (req.method === 'PATCH' && itemId) {
          const isAdmin = isAdminAuthenticated(req);
          const body = await readJsonBody(req);
          const items = readProposals();
          const idx = items.findIndex((p) => p.id === itemId);
          if (idx === -1) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Propuesta no encontrada' }));
            return;
          }

          const current = items[idx];

          // Non-admin clients on /previa/:id may ONLY approve or request adjustments on their own link!
          if (!isAdmin) {
            const requestedStatus = body.status;
            if (requestedStatus !== 'aprobado' && requestedStatus !== 'ajustes') {
              res.statusCode = 401;
              res.end(JSON.stringify({ error: 'Solo el administrador puede editar esta propuesta.' }));
              return;
            }
            const pfBody = body.proforma && typeof body.proforma === 'object'
              ? (body.proforma as Record<string, unknown>)
              : null;
            const nextProforma = current.proforma
              ? {
                  ...current.proforma,
                  ...(requestedStatus === 'aprobado' && pfBody?.accepted
                    ? {
                        accepted: true,
                        acceptedAt: new Date().toISOString(),
                        acceptedBy:
                          typeof pfBody.acceptedBy === 'string' && pfBody.acceptedBy.trim()
                            ? pfBody.acceptedBy.trim().slice(0, 120)
                            : current.clientName,
                      }
                    : {}),
                }
              : current.proforma;

            const clientUpdated: ProposalRecord = {
              ...current,
              status: requestedStatus,
              clientFeedback:
                typeof body.clientFeedback === 'string'
                  ? body.clientFeedback.slice(0, 1000)
                  : current.clientFeedback,
              proforma: nextProforma,
              updatedAt: new Date().toISOString(),
            };
            items[idx] = clientUpdated;
            writeProposals(items);
            res.statusCode = 200;
            res.end(JSON.stringify(clientUpdated));
            return;
          }

          let manualMockups = current.manualMockups;

          if (Array.isArray(body.manualMockups)) {
            manualMockups = body.manualMockups
              .map((m: Record<string, unknown>, i: number) => {
                const savedUrl = saveDataUrlIfNeeded(typeof m.url === 'string' ? m.url : undefined, `manual-${i}`);
                if (!savedUrl) return null;
                return {
                  id: String(m.id || `img-${Date.now()}-${i}`),
                  label: String(m.label || `Montaje ${i + 1}`),
                  url: savedUrl,
                };
              })
              .filter(Boolean) as ProposalMockupImage[];
          }

          let nextProforma = current.proforma;
          if (body.proforma && typeof body.proforma === 'object') {
            const pf = body.proforma as Record<string, unknown>;
            const nextItems = Array.isArray(pf.items)
              ? (pf.items as Record<string, unknown>[]).map((it, idx) => ({
                  id: String(it.id || `li-${Date.now()}-${idx}`),
                  description: String(it.description || 'Producto'),
                  quantity: Math.max(1, Number(it.quantity || 1)),
                  unitPrice: Math.max(0, Number(it.unitPrice || 0)),
                  unitLabel: String(it.unitLabel || 'Unidad'),
                  productId: typeof it.productId === 'string' ? it.productId : undefined,
                  previewUrl: saveDataUrlIfNeeded(
                    typeof it.previewUrl === 'string' ? it.previewUrl : undefined,
                    `item-${idx}`
                  ),
                  designSpec:
                    it.designSpec && typeof it.designSpec === 'object'
                      ? (it.designSpec as PrintDesignSpec)
                      : current.proforma?.items?.[idx]?.designSpec,
                }))
              : current.proforma?.items || [];

            nextProforma = {
              number: String(pf.number || current.proforma?.number || `PRO-${current.code}`),
              validDays: String(pf.validDays || current.proforma?.validDays || 'Vigencia 15 días'),
              contactPerson:
                typeof pf.contactPerson === 'string'
                  ? pf.contactPerson
                  : current.proforma?.contactPerson,
              city: typeof pf.city === 'string' ? pf.city : current.proforma?.city || 'San José',
              paymentMethod:
                typeof pf.paymentMethod === 'string'
                  ? pf.paymentMethod
                  : current.proforma?.paymentMethod || '50% adelanto · 50% contra entrega',
              discountPercent: Number(pf.discountPercent ?? current.proforma?.discountPercent ?? 0),
              items: nextItems,
              shippingCost: Number(pf.shippingCost ?? current.proforma?.shippingCost ?? 0),
              includeIva: Boolean(pf.includeIva ?? current.proforma?.includeIva ?? true),
              paymentTerms: String(
                pf.paymentTerms ??
                  current.proforma?.paymentTerms ??
                  '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.'
              ),
              observations: String(
                pf.observations ?? current.proforma?.observations ?? DEFAULT_D2_OBSERVATIONS
              ),
              attachedFileUrl:
                pf.attachedFileUrl === null
                  ? undefined
                  : saveDataUrlIfNeeded(
                      typeof pf.attachedFileUrl === 'string'
                        ? pf.attachedFileUrl
                        : current.proforma?.attachedFileUrl,
                      'proforma'
                    ),
              attachedFileName:
                pf.attachedFileUrl === null
                  ? undefined
                  : typeof pf.attachedFileName === 'string'
                    ? pf.attachedFileName
                    : current.proforma?.attachedFileName,
              accepted: Boolean(pf.accepted ?? current.proforma?.accepted ?? false),
              acceptedAt:
                typeof pf.acceptedAt === 'string' ? pf.acceptedAt : current.proforma?.acceptedAt,
              acceptedBy:
                typeof pf.acceptedBy === 'string' ? pf.acceptedBy : current.proforma?.acceptedBy,
            };
          }

          const updated: ProposalRecord = {
            ...current,
            ...(typeof body.projectTitle === 'string' ? { projectTitle: body.projectTitle } : {}),
            ...(typeof body.clientEmail === 'string' ? { clientEmail: body.clientEmail } : {}),
            ...(typeof body.clientPhone === 'string' ? { clientPhone: body.clientPhone } : {}),
            ...(typeof body.designerNotes === 'string' ? { designerNotes: body.designerNotes } : {}),
            ...(typeof body.estimatedDays === 'string' ? { estimatedDays: body.estimatedDays } : {}),
            ...(typeof body.quantity === 'number' ? { quantity: body.quantity } : {}),
            ...(typeof body.unitPrice === 'number' ? { unitPrice: body.unitPrice } : {}),
            ...(typeof body.totalPrice === 'number' ? { totalPrice: body.totalPrice } : {}),
            ...(typeof body.clientFeedback === 'string' ? { clientFeedback: body.clientFeedback } : {}),
            ...(body.status === 'solicitud' ||
            body.status === 'montaje_listo' ||
            body.status === 'aprobado' ||
            body.status === 'ajustes'
              ? { status: body.status }
              : {}),
            manualMockups,
            proforma: nextProforma,
            updatedAt: new Date().toISOString(),
          };

          items[idx] = updated;
          writeProposals(items);
          res.statusCode = 200;
          res.end(JSON.stringify(updated));
          return;
        }

        if (req.method === 'DELETE' && itemId) {
          if (!isAdminAuthenticated(req)) {
            res.statusCode = 401;
            res.end(JSON.stringify({ error: 'Acceso restringido al administrador.' }));
            return;
          }
          const items = readProposals();
          const filtered = items.filter((p) => p.id !== itemId);
          writeProposals(filtered);
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true }));
          return;
        }

        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'Method not allowed' }));
      } catch (err) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }));
      }
    });
  };

  return {
    name: 'd2-proposals-api',
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
  };
}
