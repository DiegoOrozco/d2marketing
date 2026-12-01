import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  MessageSquarePlus,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  Copy,
  Check,
  ArrowLeft,
  Clock,
  Sparkles,
  MessageCircle,
  Layers,
  ShieldCheck,
  Send,
  FileText,
  Download,
  Printer,
  Mail,
  Phone,
} from 'lucide-react';
import {
  DEFAULT_D2_OBSERVATIONS,
  ProposalRecord,
  buildShareLink,
  computeProformaTotals,
  fetchProposalById,
  updateProposal,
} from '../lib/api';
import { WHATSAPP_NUMBER, formatCRC } from '../data/products';
import { downloadAutomaticProformaPdf } from '../lib/proformaPdf';
import { D2Logo } from './D2Logo';

interface ClientPreviewRoomProps {
  proposalId: string;
  onBackHome: () => void;
  onProposalUpdated?: (updated: ProposalRecord) => void;
}

const STATUS_META: Record<
  ProposalRecord['status'],
  { label: string; tone: string; dot: string }
> = {
  solicitud: {
    label: 'En Preparación Manual por D2',
    tone: 'bg-amber-500/15 text-amber-800 ring-amber-500/30',
    dot: 'bg-amber-500',
  },
  montaje_listo: {
    label: 'Montaje y Proforma Listos para Aprobación',
    tone: 'bg-[#00A8E8]/15 text-[#006994] ring-[#00A8E8]/30',
    dot: 'bg-[#00A8E8]',
  },
  aprobado: {
    label: 'Proforma y Diseño Aprobados · En Producción',
    tone: 'bg-emerald-500/15 text-emerald-800 ring-emerald-500/30',
    dot: 'bg-emerald-500',
  },
  ajustes: {
    label: 'Ajustes Solicitados por Cliente',
    tone: 'bg-[#FF4429]/15 text-[#C92B14] ring-[#FF4429]/30',
    dot: 'bg-[#FF4429]',
  },
};

export const ClientPreviewRoom: React.FC<ClientPreviewRoomProps> = ({
  proposalId,
  onBackHome,
  onProposalUpdated,
}) => {
  const [proposal, setProposal] = useState<ProposalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [darkBackdrop, setDarkBackdrop] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [copied, setCopied] = useState(false);
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionText, setRevisionText] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  // Explicit Proforma Agreement State
  const [proformaAgreed, setProformaAgreed] = useState(false);
  const [approverName, setApproverName] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchProposalById(proposalId).then((data) => {
      if (!active) return;
      setProposal(data);
      setApproverName(data?.clientName || '');
      setProformaAgreed(Boolean(data?.proforma?.accepted));
      setActiveImageIdx(0);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [proposalId]);

  if (loading) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center gap-4 px-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#0B0C0E] border-t-transparent" />
        <p className="font-mono-tech text-xs uppercase tracking-[0.2em] text-[#666870]">
          Preparando sala de visualización y proforma D2...
        </p>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center px-4 text-center">
        <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-[#FF4429]">
          ERROR 404 · ENLACE NO ENCONTRADO
        </span>
        <h2 className="mt-3 font-display text-3xl font-bold text-[#0B0C0E]">
          No encontramos este montaje
        </h2>
        <p className="mt-2 max-w-md text-sm text-[#666870]">
          El enlace puede haber expirado o tener un código distinto. Revisá el link enviado por D2
          Marketing Group o volvé al showroom.
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0B0C0E] px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white hover:bg-[#FF4429] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Ir al Showroom D2</span>
        </button>
      </div>
    );
  }

  const effectiveProforma = proposal.proforma || {
    number: `PRO-${proposal.code}`,
    validDays: 'Vigencia 15 días',
    contactPerson: proposal.clientName,
    city: 'San José',
    paymentMethod: '50% adelanto · 50% contra entrega',
    discountPercent: 0,
    items: [
      {
        id: 'default-1',
        description: `${proposal.productName} (${proposal.technique === 'dtf' ? 'DTF HD' : 'Sublimación Full Color'})`,
        quantity: proposal.quantity,
        unitPrice: proposal.unitPrice,
        unitLabel: 'Unidad',
      },
    ],
    shippingCost: 0,
    includeIva: true,
    paymentTerms:
      '50% adelanto para iniciar producción (SINPE Móvil 7154-2038) · 50% contra entrega.',
    observations: DEFAULT_D2_OBSERVATIONS,
    accepted: proposal.status === 'aprobado',
  };

  // Merge manual mockups + any per-item previews so every item in a multi-product order is inspectable!
  const itemPreviewImages = effectiveProforma.items
    .map((it, idx) =>
      it.previewUrl
        ? {
            id: `pf-item-${it.id}`,
            label: `Ítem ${idx + 1}: ${it.quantity}× ${it.description.slice(0, 32)}`,
            url: it.previewUrl,
          }
        : null
    )
    .filter(Boolean) as Array<{ id: string; label: string; url: string }>;

  const mergedByUrl = new Map<string, { id: string; label: string; url: string }>();
  for (const m of proposal.manualMockups) mergedByUrl.set(m.url, m);
  for (const im of itemPreviewImages) {
    if (!mergedByUrl.has(im.url)) mergedByUrl.set(im.url, im);
  }
  const galleryImages =
    mergedByUrl.size > 0
      ? Array.from(mergedByUrl.values())
      : proposal.clientPreviewUrl
        ? [{ id: 'auto', label: 'Previa Interactiva', url: proposal.clientPreviewUrl }]
        : [{ id: 'fallback', label: 'Muestra D2', url: '/assets/showcase/kit-corporativo.png' }];

  const currentImg = galleryImages[activeImageIdx] || galleryImages[0];
  const statusMeta = STATUS_META[proposal.status];

  const focusItemPreview = (previewUrl?: string) => {
    if (!previewUrl) return;
    const foundIdx = galleryImages.findIndex((g) => g.url === previewUrl);
    if (foundIdx >= 0) {
      setActiveImageIdx(foundIdx);
      setZoomed(false);
    }
  };

  const totals = computeProformaTotals(effectiveProforma, proposal.totalPrice);

  const handleApprove = async () => {
    if (!proformaAgreed) return;
    setSavingAction(true);
    try {
      const signer = approverName.trim() || proposal.clientName;
      const nowIso = new Date().toISOString();
      const updated = await updateProposal(proposal.id, {
        status: 'aprobado',
        clientFeedback: `Proforma ${effectiveProforma.number} y montaje visual aprobados por ${signer} (${formatCRC(
          totals.grandTotal
        )}).`,
        proforma: {
          ...effectiveProforma,
          accepted: true,
          acceptedAt: nowIso,
          acceptedBy: signer,
        },
      });
      setProposal(updated);
      onProposalUpdated?.(updated);
      setShowRevisionForm(false);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSubmitRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionText.trim()) return;
    setSavingAction(true);
    try {
      const updated = await updateProposal(proposal.id, {
        status: 'ajustes',
        clientFeedback: revisionText.trim(),
      });
      setProposal(updated);
      onProposalUpdated?.(updated);
      setRevisionText('');
      setShowRevisionForm(false);
    } finally {
      setSavingAction(false);
    }
  };

  const shareUrl = buildShareLink(proposal.id);

  return (
    <div className="min-h-screen studio-fluted-wall pb-20">
      {/* Top VIP Presentation Sub-bar */}
      <div className="border-b border-black/8 bg-white/85 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 sm:px-8 py-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F2EE] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Showroom</span>
            </button>
            <div className="hidden sm:block h-5 w-px bg-black/10" />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech text-xs font-bold text-[#0B0C0E]">
                {proposal.code}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] ring-1 ${statusMeta.tone}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadAutomaticProformaPdf(proposal)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F2EE] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B0C0E] hover:bg-[#FF4429] hover:text-white transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Descargar Proforma PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#F3F2EE] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B0C0E] hover:bg-[#E7E5DE] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Link Copiado' : 'Compartir'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Presentation Stage */}
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 pt-8 sm:pt-12">
        {/* Personalized Client Welcome */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FF4429]">
              SALA DE APROBACIÓN &amp; PROFORMA · {proposal.clientName.toUpperCase()}
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0B0C0E]">
              {proposal.projectTitle}
            </h1>
          </div>
          <div className="flex items-center gap-2.5 rounded-2xl bg-white/90 px-4 py-3 shadow-sm ring-1 ring-black/8">
            <D2Logo variant="badge" className="h-9 w-9" />
            <div>
              <p className="text-[11px] font-bold text-[#0B0C0E]">D2 Marketing Group</p>
              <p className="font-mono-tech text-[10px] text-[#666870]">
                {effectiveProforma.number} · Costa Rica
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Museum-Grade Visual Mockup Stage + Designer Notes (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div
              className={`relative overflow-hidden rounded-[30px] border transition-colors duration-300 ${
                darkBackdrop
                  ? 'border-white/10 studio-stage-dark text-white'
                  : 'border-black/10 bg-white text-[#0B0C0E]'
              } shadow-[0_32px_70px_-28px_rgba(11,12,14,0.22)]`}
            >
              {/* Frame Top Controls */}
              <div className="flex items-center justify-between px-5 pt-5">
                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] ${
                    darkBackdrop ? 'bg-white/10 text-white' : 'bg-[#F4F3EF] text-[#0B0C0E]'
                  }`}
                >
                  <Sparkles className="h-3 w-3 text-[#FF4429]" />
                  {currentImg.label}
                </span>

                <div className="flex items-center gap-1.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => setZoomed((v) => !v)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors cursor-pointer ${
                      zoomed
                        ? 'bg-[#FF4429] text-white'
                        : darkBackdrop
                          ? 'bg-white/10 text-white hover:bg-white/20'
                          : 'bg-[#F4F3EF] text-[#0B0C0E] hover:bg-[#E7E5DE]'
                    }`}
                  >
                    {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    <span>{zoomed ? '100%' : 'Zoom 1.6×'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDarkBackdrop((v) => !v)}
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer ${
                      darkBackdrop
                        ? 'bg-white/15 text-amber-300'
                        : 'bg-[#F4F3EF] text-[#0B0C0E] hover:bg-[#E7E5DE]'
                    }`}
                  >
                    {darkBackdrop ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Interactive Presentation Image */}
              <div
                className="relative flex min-h-[360px] sm:min-h-[470px] items-center justify-center overflow-hidden p-6 sm:p-10"
                style={{ perspective: 1200 }}
                onMouseMove={(e) => {
                  if (zoomed) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = (e.clientX - rect.left) / rect.width - 0.5;
                  const ny = (e.clientY - rect.top) / rect.height - 0.5;
                  setTilt({ rx: -ny * 7, ry: nx * 9 });
                }}
                onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentImg.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: zoomed ? 1.55 : 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transform: zoomed
                        ? 'none'
                        : `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                    }}
                    className="relative flex items-center justify-center"
                  >
                    <img
                      src={currentImg.url}
                      alt={currentImg.label}
                      className="max-h-[420px] w-auto rounded-2xl object-contain shadow-[0_24px_50px_-15px_rgba(0,0,0,0.28)]"
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Approved Ribbon Overlay */}
                {proposal.status === 'aprobado' && (
                  <div className="pointer-events-none absolute bottom-5 right-5 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-xl">
                    <ShieldCheck className="h-4 w-4" />
                    <span>PROFORMA Y DISEÑO APROBADOS</span>
                  </div>
                )}
              </div>

              {/* Multi-View Thumbnail Bar */}
              {galleryImages.length > 1 && (
                <div
                  className={`flex items-center gap-3 overflow-x-auto border-t px-5 py-4 print:hidden ${
                    darkBackdrop ? 'border-white/10 bg-black/25' : 'border-black/8 bg-[#FAF9F7]'
                  }`}
                >
                  {galleryImages.map((img, idx) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => {
                        setActiveImageIdx(idx);
                        setZoomed(false);
                      }}
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl p-1.5 pr-3 transition-all cursor-pointer ${
                        idx === activeImageIdx
                          ? 'bg-[#0B0C0E] text-white ring-2 ring-[#FF4429]'
                          : darkBackdrop
                            ? 'bg-white/10 text-white/75 hover:bg-white/20'
                            : 'bg-white text-[#3D3F46] ring-1 ring-black/10 hover:ring-black/25'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="h-11 w-11 rounded-lg object-cover bg-white"
                      />
                      <span className="text-[11px] font-semibold">{img.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Technical Notes Card under Stage */}
            <div className="rounded-[26px] bg-white p-6 shadow-sm ring-1 ring-black/8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#0B0C0E]">
                  <Layers className="h-3.5 w-3.5 text-[#FF4429]" />
                  DETALLES TÉCNICOS Y NOTAS DEL TALLER D2
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F6] px-3 py-1 text-[11px] font-semibold text-[#4C4E55] ring-1 ring-black/6">
                  <Clock className="h-3.5 w-3.5 text-[#FF4429]" />
                  Entrega: {proposal.estimatedDays}
                </span>
              </div>

              {proposal.designerNotes && (
                <p className="rounded-2xl bg-[#FAF9F6] p-4 text-xs leading-relaxed text-[#2F3137] ring-1 ring-black/5">
                  {proposal.designerNotes}
                </p>
              )}

              {proposal.description && (
                <p className="text-xs leading-relaxed text-[#5E6068]">
                  <strong className="text-[#0B0C0E]">Especificaciones:</strong> {proposal.description}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT: Official Proforma Definitiva Card + Explicit Confirmation Box (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            {/* OFFICIAL PROFORMA DOCUMENT CARD */}
            <div className="overflow-hidden rounded-[28px] bg-white shadow-md ring-1 ring-black/10">
              {/* Proforma Letterhead */}
              <div className="bg-[#0B0C0E] px-6 py-5 text-white flex items-center justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF4429]">
                    PROFORMA DEFINITIVA
                  </p>
                  <h2 className="mt-0.5 font-display text-xl font-bold">
                    {effectiveProforma.number}
                  </h2>
                </div>
                <span className="rounded-full bg-white/10 px-3 py-1 font-mono-tech text-[10px] uppercase tracking-wider text-white/80">
                  {effectiveProforma.validDays}
                </span>
              </div>

              <div className="p-6 space-y-5">
                {/* Client Contact Summary */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF9F6] px-4 py-3 text-xs ring-1 ring-black/6">
                  <div>
                    <p className="font-bold text-[#0B0C0E]">{proposal.clientName}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#5E6068]">
                      {proposal.clientPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-[#FF4429]" />
                          {proposal.clientPhone}
                        </span>
                      )}
                      {proposal.clientEmail && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-[#00A8E8]" />
                          {proposal.clientEmail}
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 font-mono-tech text-[10px] font-bold uppercase text-white ${
                      proposal.technique === 'dtf' ? 'bg-[#6D28D9]' : 'bg-[#00A8E8]'
                    }`}
                  >
                    {proposal.technique === 'dtf' ? 'DTF HD' : 'Sublimación'}
                  </span>
                </div>

                {/* Line Items Table (clickable rows focus each item's visual mockup!) */}
                <div className="overflow-hidden rounded-2xl border border-black/8">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F6F5F2] font-mono-tech text-[10px] uppercase tracking-wider text-[#666870]">
                      <tr>
                        <th className="px-3 py-2.5">#</th>
                        <th className="px-2 py-2.5">Descripción</th>
                        <th className="px-2 py-2.5 text-center">Cant.</th>
                        <th className="px-3 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/6">
                      {effectiveProforma.items.map((item, idx) => {
                        const isFocused = Boolean(
                          item.previewUrl && currentImg.url === item.previewUrl
                        );
                        return (
                          <tr
                            key={item.id}
                            onClick={() => focusItemPreview(item.previewUrl)}
                            className={`transition-colors ${
                              item.previewUrl ? 'cursor-pointer hover:bg-[#FAF9F6]' : ''
                            } ${isFocused ? 'bg-[#FFF7F5]' : ''}`}
                          >
                            <td className="px-3 py-3 font-mono-tech text-[11px] font-bold text-[#FF4429]">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-3">
                              <div className="flex items-start gap-2">
                                {item.previewUrl && (
                                  <img
                                    src={item.previewUrl}
                                    alt=""
                                    className="mt-0.5 h-8 w-8 shrink-0 rounded-md bg-[#F4F3EF] object-contain p-0.5 ring-1 ring-black/8"
                                  />
                                )}
                                <div>
                                  <p className="font-semibold text-[#0B0C0E] leading-snug">
                                    {item.description}
                                  </p>
                                  <p className="font-mono-tech text-[10px] text-[#787A82]">
                                    {formatCRC(item.unitPrice)} / {item.unitLabel || 'Unidad'}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-2 py-3 text-center font-mono-tech font-bold text-[#0B0C0E]">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-3 text-right font-mono-tech font-bold text-[#0B0C0E]">
                              {formatCRC(item.quantity * item.unitPrice)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Totals Breakdown (D2 Official Format: Importe / Descuento / Subtotal / IVA 13% / TOTAL) */}
                <div className="space-y-2 border-t border-black/8 pt-4 text-xs">
                  <div className="flex justify-between text-[#5E6068]">
                    <span>Importe</span>
                    <span className="font-mono-tech font-semibold text-[#0B0C0E]">
                      {formatCRC(totals.importe)}
                    </span>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Descuento ({totals.discountPercent}%)</span>
                      <span className="font-mono-tech font-semibold">
                        -{formatCRC(totals.discountAmount)}
                      </span>
                    </div>
                  )}
                  {totals.shipping > 0 && (
                    <div className="flex justify-between text-[#5E6068]">
                      <span>Envío / Mensajería</span>
                      <span className="font-mono-tech font-semibold text-[#0B0C0E]">
                        {formatCRC(totals.shipping)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5E6068]">
                    <span>Subtotal</span>
                    <span className="font-mono-tech font-semibold text-[#0B0C0E]">
                      {formatCRC(totals.subtotal)}
                    </span>
                  </div>
                  {effectiveProforma.includeIva && (
                    <div className="flex justify-between text-[#5E6068]">
                      <span>IVA (13%)</span>
                      <span className="font-mono-tech font-semibold text-[#0B0C0E]">
                        {formatCRC(totals.iva)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-black/10 pt-3">
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-[#0B0C0E]">
                      Total Definitivo
                    </span>
                    <span className="font-display text-2xl font-bold text-[#0B0C0E]">
                      {formatCRC(totals.grandTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#FFF5F3] px-3.5 py-2.5 text-[11px] font-semibold text-[#B92A14]">
                    <span>Adelanto 50% (SINPE)</span>
                    <span className="font-mono-tech font-bold">{formatCRC(totals.deposit50)}</span>
                  </div>
                </div>

                {/* Payment Terms & D2 Official Observaciones */}
                <div className="space-y-2 text-[11px] leading-relaxed text-[#5E6068]">
                  <p>
                    <strong className="text-[#0B0C0E]">Forma de pago:</strong>{' '}
                    {effectiveProforma.paymentMethod || '50% adelanto · 50% contra entrega'} —{' '}
                    {effectiveProforma.paymentTerms}
                  </p>
                  <p className="rounded-xl bg-[#FAF9F6] p-3 text-[10px] leading-relaxed text-[#666870] ring-1 ring-black/6">
                    <strong className="text-[#0B0C0E]">Observaciones:</strong>{' '}
                    {effectiveProforma.observations || DEFAULT_D2_OBSERVATIONS}
                  </p>
                </div>

                {/* Automatic Branded Proforma PDF Download + Optional Manual PDF Attachment */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => downloadAutomaticProformaPdf(proposal)}
                    className="flex w-full items-center justify-between rounded-2xl bg-[#F6F5F2] px-4 py-3 text-xs font-bold text-[#0B0C0E] ring-1 ring-black/10 hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-[#FF4429]" />
                      <span>Descargar Proforma Oficial (.PDF)</span>
                    </span>
                    <Download className="h-4 w-4" />
                  </button>

                  {effectiveProforma.attachedFileUrl && (
                    <a
                      href={effectiveProforma.attachedFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-between rounded-2xl border border-[#0B0C0E]/15 bg-white px-4 py-3 text-xs font-bold text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 text-[#00A8E8] shrink-0" />
                        <span className="truncate">
                          {effectiveProforma.attachedFileName || 'Documento Adjunto D2 (PDF)'}
                        </span>
                      </span>
                      <Download className="h-4 w-4 shrink-0" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* EXPLICIT PROFORMA + DESIGN CONFIRMATION CTA CARD */}
            <div className="rounded-[28px] bg-[#0B0C0E] p-6 text-white shadow-xl space-y-4 print:hidden">
              {proposal.status === 'aprobado' && effectiveProforma.accepted ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-emerald-400">
                    <CheckCircle2 className="h-6 w-6" />
                    <h3 className="font-display text-xl font-bold text-white">
                      ¡Proforma y Montaje Confirmados!
                    </h3>
                  </div>
                  <div className="rounded-2xl bg-white/8 p-3.5 text-xs space-y-1 text-white/85">
                    <p>
                      <span className="text-white/55">Autorizado por:</span>{' '}
                      <strong>{effectiveProforma.acceptedBy || proposal.clientName}</strong>
                    </p>
                    {effectiveProforma.acceptedAt && (
                      <p>
                        <span className="text-white/55">Fecha de confirmación:</span>{' '}
                        <span className="font-mono-tech">
                          {new Date(effectiveProforma.acceptedAt).toLocaleString('es-CR')}
                        </span>
                      </p>
                    )}
                    <p>
                      <span className="text-white/55">Total aprobado:</span>{' '}
                      <strong className="text-[#FF4429]">{formatCRC(totals.grandTotal)}</strong>
                    </p>
                  </div>
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
                      `¡Hola D2! Acabo de CONFIRMAR mi Proforma ${effectiveProforma.number} y aprobar el montaje de "${proposal.projectTitle}" por ${formatCRC(
                        totals.grandTotal
                      )}. ¡Listos para coordinar el adelanto del 50% (${formatCRC(
                        totals.deposit50
                      )})!`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-5 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-[#0B0C0E]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Coordinar SINPE 50% por WhatsApp</span>
                  </a>
                </div>
              ) : (
                <>
                  <div>
                    <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#FF4429]">
                      CONFIRMACIÓN OFICIAL DEL CLIENTE
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold">
                      Confirmá que estás de acuerdo con la proforma y el montaje
                    </h3>
                  </div>

                  {/* Approver Name */}
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-white/70">
                      Nombre de quien autoriza el pedido
                    </label>
                    <input
                      type="text"
                      value={approverName}
                      onChange={(e) => setApproverName(e.target.value)}
                      placeholder="Tu nombre completo"
                      className="w-full rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-medium text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#FF4429]"
                    />
                  </div>

                  {/* Mandatory Explicit Proforma Agreement Checkbox */}
                  <label
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-all cursor-pointer ${
                      proformaAgreed
                        ? 'border-emerald-400/60 bg-emerald-500/15'
                        : 'border-white/15 bg-white/5 hover:border-white/30'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={proformaAgreed}
                      onChange={(e) => setProformaAgreed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[#FF4429]"
                    />
                    <span className="text-xs leading-relaxed text-white/90">
                      Confirmo que revisé el <strong>montaje visual</strong> y estoy de acuerdo con
                      los precios ({formatCRC(totals.grandTotal)}), cantidades y condiciones de la{' '}
                      <strong>Proforma {effectiveProforma.number}</strong>.
                    </span>
                  </label>

                  <button
                    type="button"
                    disabled={savingAction || !proformaAgreed}
                    onClick={handleApprove}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FF4429] px-5 py-4 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#FF4429]/25 hover:bg-[#E73A20] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirmar Proforma y Aprobar Producción</span>
                  </button>

                  {!proformaAgreed && (
                    <p className="text-center text-[11px] text-white/55">
                      Marcá la casilla superior para habilitar la confirmación oficial.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowRevisionForm((v) => !v)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white/10 px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-white hover:bg-white/20 transition-all cursor-pointer"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    <span>Solicitar Ajustes en Diseño o Proforma</span>
                  </button>

                  {showRevisionForm && (
                    <form
                      onSubmit={handleSubmitRevision}
                      className="space-y-3 pt-2 border-t border-white/10"
                    >
                      <textarea
                        rows={3}
                        required
                        value={revisionText}
                        onChange={(e) => setRevisionText(e.target.value)}
                        placeholder="Indicá qué querés ajustar en el montaje o en las cantidades/detalles de la proforma..."
                        className="w-full rounded-xl bg-white/10 p-3 text-xs text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#FF4429]"
                      />
                      <button
                        type="submit"
                        disabled={savingAction}
                        className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0B0C0E] hover:bg-white/90 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Enviar solicitud de ajuste a D2</span>
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>

            {proposal.clientFeedback && (
              <div className="rounded-2xl border border-emerald-600/20 bg-emerald-50/80 p-4">
                <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-800">
                  ÚLTIMA CONFIRMACIÓN / COMENTARIO
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-950">
                  “{proposal.clientFeedback}”
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
