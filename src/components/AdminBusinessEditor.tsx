import React, { useState } from 'react';
import {
  Save,
  Check,
  Plus,
  Trash2,
  Upload,
  Building2,
  Sparkles,
} from 'lucide-react';
import { BusinessConfig, PromoCardConfig } from '../lib/api';
import { ProductSpec } from '../data/products';

interface AdminBusinessEditorProps {
  business: BusinessConfig;
  promos: PromoCardConfig[];
  products: ProductSpec[];
  onSave: (business: BusinessConfig, promos: PromoCardConfig[]) => Promise<void>;
}

export const AdminBusinessEditor: React.FC<AdminBusinessEditorProps> = ({
  business,
  promos,
  products,
  onSave,
}) => {
  const [biz, setBiz] = useState<BusinessConfig>(business);
  const [promoList, setPromoList] = useState<PromoCardConfig[]>(promos);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  React.useEffect(() => {
    setBiz(business);
    setPromoList(promos);
  }, [business, promos]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(biz, promoList);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  const updatePromo = (idx: number, patch: Partial<PromoCardConfig>) => {
    setPromoList((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handlePromoImageUpload = (idx: number, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updatePromo(idx, { imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-8">
      {/* Top Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-[#0B0C0E] px-6 py-4 text-white">
        <div>
          <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#FF4429]">
            CONFIGURACIÓN GLOBAL DEL SITIO
          </p>
          <p className="text-sm font-semibold">
            Editá los datos de D2 Marketing Group, direcciones y tarjetas de promos de la portada.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-[#FF4429] px-6 py-2.5 text-xs font-bold uppercase tracking-[0.15em] text-white hover:bg-[#E4371E] cursor-pointer"
        >
          {savedToast ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          <span>{saving ? 'Guardando...' : savedToast ? '¡Todo Guardado!' : 'Guardar Todo'}</span>
        </button>
      </div>

      {/* Business Identity & Contact Card */}
      <div className="rounded-[28px] bg-white p-6 sm:p-8 shadow-sm ring-1 ring-black/8 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-black/8 pb-4">
          <Building2 className="h-5 w-5 text-[#FF4429]" />
          <h2 className="font-display text-xl font-bold text-[#0B0C0E]">
            Datos de tu Empresa y Contacto
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              Nombre de la empresa
            </label>
            <input
              type="text"
              value={biz.brandName}
              onChange={(e) => setBiz({ ...biz, brandName: e.target.value })}
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              Subtítulo / Tagline
            </label>
            <input
              type="text"
              value={biz.tagline}
              onChange={(e) => setBiz({ ...biz, tagline: e.target.value })}
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              WhatsApp (solo números con código país)
            </label>
            <input
              type="text"
              value={biz.whatsapp}
              onChange={(e) => setBiz({ ...biz, whatsapp: e.target.value.replace(/\D/g, '') })}
              placeholder="50671542038"
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 font-mono-tech text-sm font-bold focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              WhatsApp visible en sitio
            </label>
            <input
              type="text"
              value={biz.whatsappDisplay}
              onChange={(e) => setBiz({ ...biz, whatsappDisplay: e.target.value })}
              placeholder="+506 7154-2038"
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              Usuario Instagram (sin @)
            </label>
            <input
              type="text"
              value={biz.instagram}
              onChange={(e) => setBiz({ ...biz, instagram: e.target.value.replace(/^@/, '') })}
              placeholder="d2_marketinggroup"
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
              Dirección / Ubicación
            </label>
            <input
              type="text"
              value={biz.location}
              onChange={(e) => setBiz({ ...biz, location: e.target.value })}
              className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
            Nota de envíos / tiempos / métodos de pago
          </label>
          <input
            type="text"
            value={biz.shippingNote}
            onChange={(e) => setBiz({ ...biz, shippingNote: e.target.value })}
            className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Homepage Promos Editor */}
      <div className="rounded-[28px] bg-white p-6 sm:p-8 shadow-sm ring-1 ring-black/8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#FF4429]" />
            <h2 className="font-display text-xl font-bold text-[#0B0C0E]">
              Tarjetas de Promos en Portada ({promoList.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={() =>
              setPromoList((prev) => [
                ...prev,
                {
                  id: `promo-${Date.now().toString(36)}`,
                  badge: 'PROMO ESPECIAL',
                  eyebrow: 'OFERTA DE TEMPORADA',
                  title: 'Pack Personalizado',
                  priceHighlight: 'Consultar precio',
                  description: 'Editá esta descripción y subí una foto atractiva de tu combo.',
                  imageUrl: '/assets/showcase/kit-corporativo.png',
                  linkedProductId: products[0]?.id || 'camiseta',
                  style: 'light-split',
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-4 py-2 text-xs font-bold text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Agregar Promo</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {promoList.map((promo, idx) => (
            <div
              key={promo.id}
              className="rounded-2xl border border-black/10 bg-[#FAF9F6] p-4 space-y-3"
            >
              <div className="flex items-center gap-3">
                <img
                  src={promo.imageUrl}
                  alt={promo.title}
                  className="h-16 w-16 shrink-0 rounded-xl bg-white object-cover ring-1 ring-black/10"
                />
                <div className="min-w-0 flex-1">
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-3 py-1 text-[10px] font-bold text-white hover:bg-[#FF4429] cursor-pointer">
                    <Upload className="h-3 w-3" />
                    <span>Cambiar imagen</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePromoImageUpload(idx, e.target.files?.[0])}
                    />
                  </label>
                  <p className="mt-1 truncate font-mono-tech text-[10px] text-[#666870]">
                    {promo.badge}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPromoList((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-full p-2 text-[#888] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  title="Eliminar promo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-[#666870]">Badge</label>
                  <input
                    type="text"
                    value={promo.badge}
                    onChange={(e) => updatePromo(idx, { badge: e.target.value })}
                    className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#666870]">
                    Precio / Destacado
                  </label>
                  <input
                    type="text"
                    value={promo.priceHighlight}
                    onChange={(e) => updatePromo(idx, { priceHighlight: e.target.value })}
                    className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 font-mono-tech text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#666870]">Título principal</label>
                <input
                  type="text"
                  value={promo.title}
                  onChange={(e) => updatePromo(idx, { title: e.target.value })}
                  className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#666870]">
                  Subtítulo superior (eyebrow)
                </label>
                <input
                  type="text"
                  value={promo.eyebrow}
                  onChange={(e) => updatePromo(idx, { eyebrow: e.target.value })}
                  className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#666870]">Descripción</label>
                <textarea
                  rows={2}
                  value={promo.description}
                  onChange={(e) => updatePromo(idx, { description: e.target.value })}
                  className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-[#666870]">
                  Al tocar, abrir producto:
                </label>
                <select
                  value={promo.linkedProductId}
                  onChange={(e) => updatePromo(idx, { linkedProductId: e.target.value })}
                  className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};
