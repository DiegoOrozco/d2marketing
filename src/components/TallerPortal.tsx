import React, { useState, useRef } from 'react';
import {
  Plus,
  Upload,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Trash2,
  Wand2,
  Sparkles,
  ImagePlus,
  CheckCircle2,
  Clock,
  AlertCircle,
  ArrowLeft,
  Package,
  SlidersHorizontal,
  Share2,
  FileText,
  Mail,
  Paperclip,
  Download,
  PenTool,
  Printer,
} from 'lucide-react';
import {
  ProductId,
  ProductSpec,
  TechniqueId,
  WHATSAPP_NUMBER,
  calculateUnitPrice,
  formatCRC,
} from '../data/products';
import {
  BusinessConfig,
  ProformaData,
  ProformaLineItem,
  PromoCardConfig,
  ProposalMockupImage,
  ProposalRecord,
  SiteConfig,
  buildShareLink,
  computeProformaTotals,
  createProposal,
  deleteProposal,
  updateProposal,
} from '../lib/api';
import { AdminCatalogEditor } from './AdminCatalogEditor';
import { AdminBusinessEditor } from './AdminBusinessEditor';
import { readUploadedDesignFile } from '../lib/pdfToImage';
import { downloadAutomaticProformaPdf } from '../lib/proformaPdf';
import {
  downloadIllustratorSvg,
  downloadPrintReadyPdf,
  downloadPrintReadyPng,
  getPrintBoardDimensions,
} from '../lib/productionExport';

interface TallerPortalProps {
  proposals: ProposalRecord[];
  siteConfig: SiteConfig;
  onSaveSiteConfig: (next: SiteConfig) => Promise<void>;
  onResetSiteConfig: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onOpenPreview: (id: string) => void;
  onBackHome: () => void;
}

export const TallerPortal: React.FC<TallerPortalProps> = ({
  proposals,
  siteConfig,
  onSaveSiteConfig,
  onResetSiteConfig,
  onRefresh,
  onOpenPreview,
  onBackHome,
}) => {
  const [adminTab, setAdminTab] = useState<'montajes' | 'catalogo' | 'negocio'>('montajes');
  const [selectedId, setSelectedId] = useState<string | 'new'>(proposals[0]?.id || 'new');
  const [statusFilter, setStatusFilter] = useState<'all' | ProposalRecord['status']>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create-new manual mockup state
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientEmail, setNewClientEmail] = useState('');
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProductId, setNewProductId] = useState<ProductId>('lanyard');
  const [newTechnique, setNewTechnique] = useState<TechniqueId>('sublimacion');
  const [newQty, setNewQty] = useState(50);
  const [newNotes, setNewNotes] = useState('');
  const [newEstimatedDays, setNewEstimatedDays] = useState('3 a 5 días hábiles');
  const [newUploads, setNewUploads] = useState<ProposalMockupImage[]>([]);
  const [newProformaFile, setNewProformaFile] = useState<{ url: string; name: string } | null>(null);

  // Edit existing proposal state
  const activeProposal = proposals.find((p) => p.id === selectedId) || null;
  const [editNotes, setEditNotes] = useState(activeProposal?.designerNotes || '');
  const [editDays, setEditDays] = useState(activeProposal?.estimatedDays || '3 a 5 días hábiles');
  const [editProforma, setEditProforma] = useState<ProformaData | null>(null);
  const [savedProformaToast, setSavedProformaToast] = useState(false);

  const newFileRef = useRef<HTMLInputElement | null>(null);
  const newProformaFileRef = useRef<HTMLInputElement | null>(null);
  const addRenderRef = useRef<HTMLInputElement | null>(null);
  const attachProformaRef = useRef<HTMLInputElement | null>(null);

  const buildInitialProforma = (p: ProposalRecord): ProformaData =>
    p.proforma || {
      number: `PRO-${p.code}`,
      validDays: 'Válida por 7 días naturales',
      items: [
        {
          id: 'li-1',
          description: `${p.productName} (${p.technique === 'dtf' ? 'DTF HD' : 'Sublimación Full Color'})`,
          quantity: p.quantity,
          unitPrice: p.unitPrice,
        },
      ],
      shippingCost: 0,
      includeIva: false,
      paymentTerms:
        '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
      accepted: p.status === 'aprobado',
    };

  React.useEffect(() => {
    if (activeProposal) {
      setEditNotes(activeProposal.designerNotes || '');
      setEditDays(activeProposal.estimatedDays || '3 a 5 días hábiles');
      setEditProforma(buildInitialProforma(activeProposal));
    }
  }, [activeProposal?.id, activeProposal?.updatedAt]);

  const selectProposal = (p: ProposalRecord) => {
    setSelectedId(p.id);
    setEditNotes(p.designerNotes || '');
    setEditDays(p.estimatedDays || '3 a 5 días hábiles');
    setEditProforma(buildInitialProforma(p));
  };

  const readFilesAsDataUrls = (files: FileList | null, cb: (imgs: ProposalMockupImage[]) => void) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    Promise.all(
      list.map(async (file, i) => {
        try {
          const parsed = await readUploadedDesignFile(file, 1);
          return {
            id: `up-${Date.now()}-${i}`,
            label: file.name.replace(/\.[^.]+$/, '').slice(0, 28) || `Montaje ${i + 1}`,
            url: parsed.dataUrl,
          };
        } catch {
          return { id: `err-${i}`, label: '', url: '' };
        }
      })
    ).then((imgs) => cb(imgs.filter((im) => im.url)));
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientName.trim()) return;
    setSaving(true);
    try {
      const prod =
        siteConfig.products.find((p) => p.id === newProductId) || siteConfig.products[0];
      const { unitPrice } = calculateUnitPrice(prod, newQty);
      const created = await createProposal({
        clientName: newClientName.trim(),
        clientPhone: newClientPhone.trim(),
        clientEmail: newClientEmail.trim() || undefined,
        projectTitle: newProjectTitle.trim() || `${prod.shortName} Especial · ${newClientName.trim()}`,
        productId: prod.id,
        productName: prod.name,
        technique: newTechnique,
        quantity: newQty,
        unitPrice,
        totalPrice: unitPrice * newQty,
        description: `Montaje manual personalizado preparado en Taller D2 para ${newClientName.trim()}.`,
        specialRequest: true,
        status: 'montaje_listo',
        designerNotes:
          newNotes.trim() ||
          'Montaje manual y proforma definitiva listos para tu revisión. Revisá colores, cantidades y confirmá al final.',
        estimatedDays: newEstimatedDays,
        manualMockups: newUploads,
        proforma: {
          number: `PRO-D2-${Math.floor(200 + Math.random() * 799)}`,
          validDays: 'Válida por 7 días naturales',
          items: [
            {
              id: 'li-1',
              description: `${prod.name} (${newTechnique === 'dtf' ? 'DTF HD' : 'Sublimación Full Color'})`,
              quantity: newQty,
              unitPrice,
            },
          ],
          shippingCost: 0,
          includeIva: false,
          paymentTerms:
            '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
          attachedFileUrl: newProformaFile?.url,
          attachedFileName: newProformaFile?.name,
          accepted: false,
        },
      });
      await onRefresh();
      selectProposal(created);
      setNewClientName('');
      setNewClientPhone('');
      setNewClientEmail('');
      setNewProjectTitle('');
      setNewNotes('');
      setNewUploads([]);
      setNewProformaFile(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAttachRendersToExisting = async (imgs: ProposalMockupImage[]) => {
    if (!activeProposal || imgs.length === 0) return;
    setSaving(true);
    try {
      const merged = [...activeProposal.manualMockups, ...imgs];
      await updateProposal(activeProposal.id, {
        manualMockups: merged,
        status: 'montaje_listo',
      });
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const readRawFileAsDataUrl = (file: File | undefined, cb: (url: string, name: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        cb(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveExistingDetails = async () => {
    if (!activeProposal || !editProforma) return;
    setSaving(true);
    try {
      const totals = computeProformaTotals(editProforma, activeProposal.totalPrice);
      const totalQty = editProforma.items.reduce((acc, it) => acc + Math.max(0, it.quantity), 0) || activeProposal.quantity;
      await updateProposal(activeProposal.id, {
        designerNotes: editNotes,
        quantity: totalQty,
        totalPrice: totals.grandTotal,
        unitPrice: Math.round(totals.grandTotal / Math.max(1, totalQty)),
        estimatedDays: editDays,
        proforma: editProforma,
        status: activeProposal.status === 'solicitud' ? 'montaje_listo' : activeProposal.status,
      });
      await onRefresh();
      setSavedProformaToast(true);
      setTimeout(() => setSavedProformaToast(false), 2200);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = (id: string) => {
    navigator.clipboard?.writeText(buildShareLink(id));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filtered = proposals.filter((p) =>
    statusFilter === 'all' ? true : p.status === statusFilter
  );

  const badgeForStatus = (status: ProposalRecord['status']) => {
    switch (status) {
      case 'aprobado':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Aprobado
          </span>
        );
      case 'ajustes':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FF4429]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#C92B14]">
            <AlertCircle className="h-3 w-3" /> Ajustes
          </span>
        );
      case 'solicitud':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
            <Clock className="h-3 w-3" /> Por Montar
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#00A8E8]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#006994]">
            <Sparkles className="h-3 w-3" /> Link Listo
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F5F2] pb-20">
      {/* Header Band */}
      <div className="border-b border-black/8 bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBackHome}
              className="mb-3 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#666870] hover:text-[#0B0C0E] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver al sitio público</span>
            </button>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-[#FF4429]" />
              <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.2em] text-[#5E6068]">
                PANEL ADMINISTRADOR · D2 MARKETING GROUP
              </span>
            </div>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#0B0C0E]">
              Admin &amp; Taller D2
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5E6068]">
              Editá tus productos, precios, colores y promos en tiempo real, o subí montajes
              manuales para enviar links exclusivos de aprobación a tus clientes.
            </p>
          </div>

          {adminTab === 'montajes' && (
            <button
              type="button"
              onClick={() => setSelectedId('new')}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0B0C0E] px-6 py-3.5 text-xs font-bold uppercase tracking-[0.15em] text-white shadow-lg shadow-black/15 hover:bg-[#FF4429] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo Montaje Manual</span>
            </button>
          )}
        </div>

        {/* Admin Section Tabs */}
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 flex items-center gap-2 overflow-x-auto no-scrollbar pb-4">
          {(
            [
              ['montajes', 'Montajes & Links VIP', Share2, proposals.length],
              ['catalogo', 'Catálogo y Precios', Package, siteConfig.products.length],
              ['negocio', 'Negocio y Promos', SlidersHorizontal, siteConfig.promos.length],
            ] as const
          ).map(([tabId, label, Icon, count]) => {
            const active = adminTab === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setAdminTab(tabId)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0B0C0E] text-white shadow-md'
                    : 'bg-[#F4F3EF] text-[#4C4E55] hover:bg-[#E7E5DE]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#FF4429]' : ''}`} />
                <span>{label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] ${
                    active ? 'bg-white/15 text-white' : 'bg-white text-[#555]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 2: CATALOG & PRICING ADMIN */}
      {adminTab === 'catalogo' && (
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 pt-8">
          <AdminCatalogEditor
            products={siteConfig.products}
            onSaveProducts={async (nextProducts: ProductSpec[]) => {
              await onSaveSiteConfig({ ...siteConfig, products: nextProducts });
            }}
            onResetDefaults={onResetSiteConfig}
          />
        </div>
      )}

      {/* TAB 3: BUSINESS & PROMOS ADMIN */}
      {adminTab === 'negocio' && (
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 pt-8">
          <AdminBusinessEditor
            business={siteConfig.business}
            promos={siteConfig.promos}
            products={siteConfig.products}
            onSave={async (business: BusinessConfig, promos: PromoCardConfig[]) => {
              await onSaveSiteConfig({ ...siteConfig, business, promos });
            }}
          />
        </div>
      )}

      {/* TAB 1: MONTAJES & SHARE LINKS WORKSPACE */}
      {adminTab === 'montajes' && (
      <div className="mx-auto max-w-[1400px] px-4 sm:px-8 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT: Queue of Proposals (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                ['all', 'Todos'],
                ['solicitud', 'Por Montar'],
                ['montaje_listo', 'Listos'],
                ['aprobado', 'Aprobados'],
                ['ajustes', 'Ajustes'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                  statusFilter === val
                    ? 'bg-[#0B0C0E] text-white'
                    : 'bg-white text-[#55575E] ring-1 ring-black/8 hover:bg-[#ECEAE4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filtered.map((p) => {
              const selected = selectedId === p.id;
              const thumb = p.manualMockups[0]?.url || p.clientPreviewUrl;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectProposal(p)}
                  className={`w-full rounded-2xl p-3.5 text-left transition-all cursor-pointer border ${
                    selected
                      ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-lg'
                      : 'bg-white text-[#0B0C0E] border-black/8 hover:border-black/25'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F3F2EE] ring-1 ring-black/10">
                      {thumb ? (
                        <img src={thumb} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#999]">
                          <Wand2 className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono-tech text-[10px] font-bold ${
                            selected ? 'text-[#FF4429]' : 'text-[#666870]'
                          }`}
                        >
                          {p.code}
                        </span>
                        {badgeForStatus(p.status)}
                      </div>
                      <p className="mt-1 truncate text-sm font-bold">{p.projectTitle}</p>
                      <p
                        className={`mt-0.5 truncate text-xs ${
                          selected ? 'text-white/70' : 'text-[#666870]'
                        }`}
                      >
                        {p.clientName} · {p.quantity} uds · {formatCRC(p.totalPrice)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Detail / Upload Manual Mockups OR Create New (8 cols) */}
        <div className="lg:col-span-8">
          {selectedId === 'new' || !activeProposal ? (
            <form
              onSubmit={handleCreateManual}
              className="rounded-[28px] bg-white p-6 sm:p-8 shadow-sm ring-1 ring-black/8 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-black/8 pb-4">
                <div>
                  <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF4429]">
                    NUEVO LINK EXCLUSIVO
                  </span>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#0B0C0E]">
                    Subir Montaje Manual para un Cliente
                  </h2>
                </div>
                <Wand2 className="h-6 w-6 text-[#0B0C0E]/30" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                    Nombre del cliente / empresa *
                  </label>
                  <input
                    type="text"
                    required
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    placeholder="Ej: Hotel Tamarindo Vista"
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-4 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                    WhatsApp del cliente
                  </label>
                  <input
                    type="tel"
                    value={newClientPhone}
                    onChange={(e) => setNewClientPhone(e.target.value)}
                    placeholder="Ej: 8812-3456"
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-4 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                    Correo del cliente
                  </label>
                  <input
                    type="email"
                    value={newClientEmail}
                    onChange={(e) => setNewClientEmail(e.target.value)}
                    placeholder="Ej: compras@hotel.cr"
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-4 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                  Título del proyecto
                </label>
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="Ej: Uniformes Staff Temporada Alta (DTF Espalda + Pecho)"
                  className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-4 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">Producto</label>
                  <select
                    value={newProductId}
                    onChange={(e) => setNewProductId(e.target.value as ProductId)}
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:outline-none"
                  >
                    {siteConfig.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">Técnica</label>
                  <select
                    value={newTechnique}
                    onChange={(e) => setNewTechnique(e.target.value as TechniqueId)}
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:outline-none"
                  >
                    <option value="sublimacion">Sublimación Full Color</option>
                    <option value="dtf">DTF Alta Definición</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">Cantidad</label>
                  <input
                    type="number"
                    min={1}
                    value={newQty}
                    onChange={(e) => setNewQty(Math.max(1, parseInt(e.target.value || '1', 10)))}
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 font-mono-tech text-sm font-bold focus:border-[#0B0C0E] focus:outline-none"
                  />
                </div>
              </div>

              {/* Manual Render Multi-Upload */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#3B3D44]">
                  Imágenes del montaje manual (podés subir varias vistas: frente, espalda, detalle)
                </label>
                <div
                  onClick={() => newFileRef.current?.click()}
                  className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D3D0C8] bg-[#FAF9F6] px-5 py-8 text-center hover:border-[#FF4429] hover:bg-[#FFF7F5] transition-colors cursor-pointer"
                >
                  <input
                    ref={newFileRef}
                    type="file"
                    multiple
                    accept="application/pdf,.pdf,image/*"
                    className="hidden"
                    onChange={(e) =>
                      readFilesAsDataUrls(e.target.files, (imgs) =>
                        setNewUploads((prev) => [...prev, ...imgs])
                      )
                    }
                  />
                  <Upload className="h-7 w-7 text-[#FF4429]" />
                  <p className="mt-2.5 text-sm font-bold text-[#0B0C0E]">
                    Subí tus renders de Photoshop / Illustrator aquí
                  </p>
                  <p className="text-xs text-[#666870]">PNG o JPG alta resolución</p>
                </div>

                {newUploads.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {newUploads.map((img, i) => (
                      <div
                        key={img.id}
                        className="relative overflow-hidden rounded-xl border border-black/10 bg-[#F6F5F2] p-2"
                      >
                        <img
                          src={img.url}
                          alt={img.label}
                          className="h-28 w-full rounded-lg object-cover bg-white"
                        />
                        <input
                          type="text"
                          value={img.label}
                          onChange={(e) =>
                            setNewUploads((prev) =>
                              prev.map((item, idx) =>
                                idx === i ? { ...item, label: e.target.value } : item
                              )
                            )
                          }
                          className="mt-1.5 w-full rounded-md bg-white px-2 py-1 text-[11px] font-medium"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setNewUploads((prev) => prev.filter((u) => u.id !== img.id))
                          }
                          className="absolute right-3 top-3 rounded-full bg-black/75 p-1 text-white hover:bg-[#FF4429] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                    Notas del diseñador D2 para el cliente
                  </label>
                  <textarea
                    rows={3}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Ej: Ajustamos el tamaño del logo a 26cm y calibramos el naranja corporativo..."
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-xs focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                    Tiempo estimado de entrega
                  </label>
                  <input
                    type="text"
                    value={newEstimatedDays}
                    onChange={(e) => setNewEstimatedDays(e.target.value)}
                    className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Optional Proforma PDF Attachment for New Manual Mockup */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9F6] p-4 ring-1 ring-black/8">
                <div className="flex items-center gap-2.5 text-xs">
                  <FileText className="h-5 w-5 text-[#FF4429]" />
                  <div>
                    <p className="font-bold text-[#0B0C0E]">Adjuntar Proforma Definitiva (PDF / Imagen)</p>
                    <p className="text-[11px] text-[#666870]">
                      {newProformaFile ? `Adjunto: ${newProformaFile.name}` : 'Opcional: además se genera automáticamente el cuadro de proforma.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => newProformaFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-4 py-2 text-[11px] font-bold text-white hover:bg-[#FF4429] cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  <span>{newProformaFile ? 'Cambiar archivo' : 'Adjuntar PDF'}</span>
                </button>
                <input
                  ref={newProformaFileRef}
                  type="file"
                  accept="application/pdf,.pdf,image/*"
                  className="hidden"
                  onChange={(e) =>
                    readRawFileAsDataUrl(e.target.files?.[0], (url, name) =>
                      setNewProformaFile({ url, name })
                    )
                  }
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FF4429] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#FF4429]/25 hover:bg-[#E4371E] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>{saving ? 'Generando enlace...' : 'Publicar Montaje, Proforma y Link VIP'}</span>
              </button>
            </form>
          ) : (
            <div className="rounded-[28px] bg-white p-6 sm:p-8 shadow-sm ring-1 ring-black/8 space-y-6">
              {/* Top Action Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/8 pb-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-tech text-xs font-bold text-[#FF4429]">
                      {activeProposal.code}
                    </span>
                    {badgeForStatus(activeProposal.status)}
                  </div>
                  <h2 className="mt-1.5 font-display text-2xl font-bold text-[#0B0C0E]">
                    {activeProposal.projectTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#666870]">
                    Cliente: <strong className="text-[#0B0C0E]">{activeProposal.clientName}</strong> ·
                    WhatsApp: <strong>{activeProposal.clientPhone || 'N/D'}</strong> · Correo:{' '}
                    <strong>{activeProposal.clientEmail || 'N/D'}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm('¿Eliminar este proyecto del Taller D2?')) return;
                    await deleteProposal(activeProposal.id);
                    await onRefresh();
                    setSelectedId('new');
                  }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F5F2] text-[#666870] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  title="Eliminar proyecto"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Shareable Link Box (Hero utility for D2 owner!) */}
              <div className="rounded-2xl bg-[#0B0C0E] p-4 sm:p-5 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF4429]">
                    LINK COMPARTIBLE PARA EL CLIENTE
                  </span>
                  <span className="text-[11px] text-white/60">Listo para enviar</span>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <code className="flex-1 truncate rounded-xl bg-white/10 px-3.5 py-2.5 font-mono-tech text-xs text-white">
                    {buildShareLink(activeProposal.id)}
                  </code>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(activeProposal.id)}
                      className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0B0C0E] hover:bg-[#F3F2EE] cursor-pointer"
                    >
                      {copiedId === activeProposal.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedId === activeProposal.id ? 'Copiado' : 'Copiar'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPreview(activeProposal.id)}
                      className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-xl bg-[#FF4429] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E4371E] cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Ver Previa</span>
                    </button>
                    <a
                      href={`https://wa.me/${(activeProposal.clientPhone || WHATSAPP_NUMBER).replace(
                        /\D/g,
                        ''
                      )}?text=${encodeURIComponent(
                        `¡Hola ${activeProposal.clientName}! Ya tenemos listo tu montaje personalizado y tu Proforma Definitiva (${
                          editProforma?.number || activeProposal.code
                        }) en D2 Marketing Group. Podés visualizar ambos y confirmar aquí: ${buildShareLink(
                          activeProposal.id
                        )}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center rounded-xl bg-[#25D366] p-2.5 text-[#0B0C0E] hover:brightness-95"
                      title="Enviar link y proforma por WhatsApp"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </a>
                    {activeProposal.clientEmail && (
                      <a
                        href={`mailto:${encodeURIComponent(
                          activeProposal.clientEmail
                        )}?subject=${encodeURIComponent(
                          `Proforma Definitiva y Previa D2 — ${activeProposal.projectTitle}`
                        )}&body=${encodeURIComponent(
                          `Hola ${activeProposal.clientName},\n\nTe compartimos el enlace privado donde podés visualizar tu montaje personalizado junto con la Proforma Definitiva (${
                            editProforma?.number || activeProposal.code
                          }) para confirmar y pasar a producción:\n\n${buildShareLink(
                            activeProposal.id
                          )}\n\nSaludos,\nD2 Marketing Group · Costa Rica\nWhatsApp: +506 7154-2038`
                        )}`}
                        className="inline-flex items-center justify-center rounded-xl bg-[#00A8E8] p-2.5 text-white hover:brightness-95"
                        title={`Enviar por correo a ${activeProposal.clientEmail}`}
                      >
                        <Mail className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Client Brief & Feedback */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#F6F5F2] p-4">
                  <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#666870]">
                    REQUERIMIENTO DEL CLIENTE
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#2F3137]">
                    {activeProposal.description || 'Sin notas adicionales.'}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F6F5F2] p-4">
                  <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#666870]">
                    RESPUESTA DEL CLIENTE EN EL LINK
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#2F3137]">
                    {activeProposal.clientFeedback ||
                      'Aún pendiente de revisión por parte del cliente.'}
                  </p>
                </div>
              </div>

              {/* PRODUCTION ARTWORK EXPORT SUITE (Adobe Illustrator SVG + Print-Scale PDF + 300-DPI PNG!) */}
              {(() => {
                const specsFromItems = (activeProposal.proforma?.items || [])
                  .map((it, idx) =>
                    it.designSpec
                      ? {
                          key: it.id || `item-${idx}`,
                          label: `Ítem ${idx + 1} · ${it.quantity}× ${it.designSpec.productName} (${it.designSpec.colorName})`,
                          spec: it.designSpec,
                        }
                      : null
                  )
                  .filter(Boolean) as Array<{
                  key: string;
                  label: string;
                  spec: NonNullable<ProformaLineItem['designSpec']>;
                }>;

                const exportEntries =
                  specsFromItems.length > 0
                    ? specsFromItems
                    : activeProposal.designSpec
                      ? [
                          {
                            key: 'primary-spec',
                            label: `${activeProposal.quantity}× ${activeProposal.designSpec.productName} (${activeProposal.designSpec.colorName})`,
                            spec: activeProposal.designSpec,
                          },
                        ]
                      : [];

                if (exportEntries.length === 0 && !activeProposal.clientUploadedArtUrl) return null;

                return (
                  <div className="rounded-2xl border border-[#0B0C0E]/12 bg-[#FAF9F6] p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF4429]">
                          <PenTool className="h-3.5 w-3.5" />
                          <span>ARCHIVOS DE PRODUCCIÓN · LISTOS PARA ILLUSTRATOR E IMPRESIÓN</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5E6068]">
                          Descargá el diseño que montó el cliente en capas editables (`.SVG` para Adobe
                          Illustrator), `.PDF` a escala real en cm, o `.PNG` alta resolución limpio sin mockup.
                        </p>
                      </div>
                    </div>

                    {exportEntries.length > 0 ? (
                      <div className="space-y-2.5">
                        {exportEntries.map(({ key, label, spec }) => {
                          const dims = getPrintBoardDimensions(spec.productId, spec.technique);
                          return (
                            <div
                              key={key}
                              className="rounded-xl bg-white p-3.5 ring-1 ring-black/8 flex flex-col gap-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-4 w-4 rounded-full ring-1 ring-black/20 shrink-0"
                                    style={{ backgroundColor: spec.colorHex }}
                                    title={spec.colorName}
                                  />
                                  <span className="text-xs font-bold text-[#0B0C0E]">{label}</span>
                                </div>
                                <span className="rounded-full bg-[#F4F3EF] px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#4C4E55]">
                                  {dims.label}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => downloadIllustratorSvg(spec, activeProposal.code)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B0C0E] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
                                  title="Abre nativamente en Adobe Illustrator con capas separadas (Fondo, Logo y Texto Editable) a tamaño real en mm"
                                >
                                  <PenTool className="h-3.5 w-3.5" />
                                  <span>SVG Editable (Illustrator)</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => downloadPrintReadyPng(spec, activeProposal.code)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A8E8] px-3.5 py-2 text-[11px] font-bold text-white hover:brightness-95 transition-all cursor-pointer"
                                  title="PNG de alta resolución limpio para impresión (fondo transparente para DTF)"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  <span>PNG Impresión (300 DPI)</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => downloadPrintReadyPdf(spec, activeProposal.code)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4F3EF] px-3.5 py-2 text-[11px] font-bold text-[#0B0C0E] hover:bg-[#E7E5DE] transition-colors cursor-pointer"
                                  title="PDF al tamaño físico exacto en centímetros"
                                >
                                  <Printer className="h-3.5 w-3.5 text-[#FF4429]" />
                                  <span>PDF Escala Real</span>
                                </button>

                                {spec.artworkUrl && (
                                  <a
                                    href={spec.artworkUrl}
                                    download={`${activeProposal.code}-${spec.productId}-logo-original`}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-black/15 bg-white px-3 py-2 text-[11px] font-semibold text-[#3D3F46] hover:bg-[#F4F3EF]"
                                  >
                                    <Paperclip className="h-3.5 w-3.5" />
                                    <span>Logo Original</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      activeProposal.clientUploadedArtUrl && (
                        <a
                          href={activeProposal.clientUploadedArtUrl}
                          download={`${activeProposal.code}-arte-original`}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#0B0C0E] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#FF4429]"
                        >
                          <Download className="h-4 w-4" />
                          <span>Descargar Arte Original Subido por el Cliente</span>
                        </a>
                      )
                    )}
                  </div>
                );
              })()}

              {/* Uploaded Manual Mockups Gallery + Add More Button */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#666870]">
                    VISTAS EN LA SALA DE PREVIAS ({activeProposal.manualMockups.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => addRenderRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Subir Montaje Manual</span>
                  </button>
                  <input
                    ref={addRenderRef}
                    type="file"
                    multiple
                    accept="application/pdf,.pdf,image/*"
                    className="hidden"
                    onChange={(e) =>
                      readFilesAsDataUrls(e.target.files, handleAttachRendersToExisting)
                    }
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {activeProposal.manualMockups.map((m) => (
                    <div
                      key={m.id}
                      className="group relative overflow-hidden rounded-2xl border border-black/8 bg-[#FAF9F7] p-2"
                    >
                      <img
                        src={m.url}
                        alt={m.label}
                        className="h-36 w-full rounded-xl object-cover bg-white"
                      />
                      <p className="mt-2 truncate px-1 text-xs font-semibold text-[#0B0C0E]">
                        {m.label}
                      </p>
                      <button
                        type="button"
                        onClick={async () => {
                          const next = activeProposal.manualMockups.filter((im) => im.id !== m.id);
                          await updateProposal(activeProposal.id, { manualMockups: next });
                          await onRefresh();
                        }}
                        className="absolute right-3 top-3 rounded-full bg-black/75 p-1.5 text-white opacity-0 group-hover:opacity-100 hover:bg-[#FF4429] transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* PROFORMA DEFINITIVA EDITOR + PDF ATTACHMENT */}
              {editProforma && (
                <div className="rounded-2xl border border-black/10 bg-[#FAF9F6] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#FF4429]" />
                      <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B0C0E]">
                        PROFORMA DEFINITIVA ({editProforma.number})
                      </span>
                    </div>
                    {editProforma.accepted ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aceptada por {editProforma.acceptedBy || activeProposal.clientName}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[10px] font-bold text-amber-800">
                        Pendiente de confirmación del cliente
                      </span>
                    )}
                  </div>

                  {/* Line Items */}
                  <div className="space-y-2">
                    {editProforma.items.map((item: ProformaLineItem, idx: number) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 gap-2 items-center rounded-xl bg-white p-2.5 ring-1 ring-black/6"
                      >
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            setEditProforma({
                              ...editProforma,
                              items: editProforma.items.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              ),
                            })
                          }
                          placeholder="Descripción del artículo o servicio"
                          className="col-span-6 rounded-lg border border-black/10 px-2.5 py-1.5 text-xs font-medium"
                        />
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            setEditProforma({
                              ...editProforma,
                              items: editProforma.items.map((it, i) =>
                                i === idx
                                  ? { ...it, quantity: Math.max(1, parseInt(e.target.value || '1', 10)) }
                                  : it
                              ),
                            })
                          }
                          className="col-span-2 rounded-lg border border-black/10 px-2 py-1.5 font-mono-tech text-xs font-bold text-center"
                        />
                        <input
                          type="number"
                          min={0}
                          value={item.unitPrice}
                          onChange={(e) =>
                            setEditProforma({
                              ...editProforma,
                              items: editProforma.items.map((it, i) =>
                                i === idx
                                  ? { ...it, unitPrice: Math.max(0, parseInt(e.target.value || '0', 10)) }
                                  : it
                              ),
                            })
                          }
                          className="col-span-3 rounded-lg border border-black/10 px-2 py-1.5 font-mono-tech text-xs font-bold text-right"
                        />
                        <button
                          type="button"
                          disabled={editProforma.items.length <= 1}
                          onClick={() =>
                            setEditProforma({
                              ...editProforma,
                              items: editProforma.items.filter((_, i) => i !== idx),
                            })
                          }
                          className="col-span-1 flex justify-center text-[#888] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setEditProforma({
                          ...editProforma,
                          items: [
                            ...editProforma.items,
                            {
                              id: `li-${Date.now()}`,
                              description: 'Servicio adicional / Empaque / Envío',
                              quantity: 1,
                              unitPrice: 3500,
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#0B0C0E] ring-1 ring-black/10 hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Agregar línea a proforma
                    </button>
                  </div>

                  {/* Discount %, Shipping, IVA & Total Row */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                        Descuento (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editProforma.discountPercent || 0}
                        onChange={(e) =>
                          setEditProforma({
                            ...editProforma,
                            discountPercent: Math.max(
                              0,
                              Math.min(100, parseFloat(e.target.value || '0'))
                            ),
                          })
                        }
                        className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 font-mono-tech text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                        Envío (₡)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editProforma.shippingCost}
                        onChange={(e) =>
                          setEditProforma({
                            ...editProforma,
                            shippingCost: Math.max(0, parseInt(e.target.value || '0', 10)),
                          })
                        }
                        className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 font-mono-tech text-xs font-bold"
                      />
                    </div>
                    <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-[#0B0C0E] ring-1 ring-black/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editProforma.includeIva}
                        onChange={(e) =>
                          setEditProforma({ ...editProforma, includeIva: e.target.checked })
                        }
                        className="accent-[#FF4429]"
                      />
                      <span>IVA (13%)</span>
                    </label>
                    <div className="rounded-xl bg-[#0B0C0E] px-3.5 py-2 text-right text-white">
                      <p className="font-mono-tech text-[9px] uppercase text-white/60">TOTAL PROFORMA</p>
                      <p className="font-mono-tech text-sm font-bold text-[#FF4429]">
                        {formatCRC(computeProformaTotals(editProforma, activeProposal.totalPrice).grandTotal)}
                      </p>
                    </div>
                  </div>

                  {/* Attach PDF / Image Proforma File */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-black/8">
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-bold text-[#0B0C0E]">Archivo adjunto de proforma (opcional)</p>
                      <p className="truncate text-[11px] text-[#666870]">
                        {editProforma.attachedFileName || 'Ningún PDF adjunto (el cliente igual ve el cuadro oficial).'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => attachProformaRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#FF4429] cursor-pointer"
                      >
                        <Paperclip className="h-3 w-3" />
                        <span>{editProforma.attachedFileUrl ? 'Cambiar PDF' : 'Adjuntar PDF'}</span>
                      </button>
                      <input
                        ref={attachProformaRef}
                        type="file"
                        accept="application/pdf,.pdf,image/*"
                        className="hidden"
                        onChange={(e) =>
                          readRawFileAsDataUrl(e.target.files?.[0], (url, name) =>
                            setEditProforma({
                              ...editProforma,
                              attachedFileUrl: url,
                              attachedFileName: name,
                            })
                          )
                        }
                      />
                    </div>
                  </div>

                  {/* Payment Terms & Designer Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                        Condiciones de pago / SINPE
                      </label>
                      <input
                        type="text"
                        value={editProforma.paymentTerms}
                        onChange={(e) =>
                          setEditProforma({ ...editProforma, paymentTerms: e.target.value })
                        }
                        className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#3B3D44]">
                        Nota del diseñador D2
                      </label>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveExistingDetails}
                      className="w-full rounded-xl bg-[#FF4429] px-4 py-3 text-xs font-bold uppercase tracking-[0.15em] text-white hover:bg-[#E4371E] transition-colors cursor-pointer"
                    >
                      {saving
                        ? 'Guardando proforma...'
                        : savedProformaToast
                          ? '✓ Proforma Actualizada'
                          : 'Guardar Proforma en el Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadAutomaticProformaPdf({
                          ...activeProposal,
                          designerNotes: editNotes,
                          proforma: editProforma,
                        })
                      }
                      className="w-full rounded-xl bg-[#0B0C0E] px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-[#23252C] transition-colors cursor-pointer"
                    >
                      Descargar PDF Automático
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
