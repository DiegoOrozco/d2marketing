import React, { useState, useRef } from 'react';
import {
  Plus,
  Trash2,
  Upload,
  Save,
  Check,
  RotateCcw,
  Package,
  Palette,
  DollarSign,
} from 'lucide-react';
import {
  PriceTier,
  ProductColorOption,
  ProductSpec,
  TechniqueId,
  formatCRC,
} from '../data/products';

interface AdminCatalogEditorProps {
  products: ProductSpec[];
  onSaveProducts: (next: ProductSpec[]) => Promise<void>;
  onResetDefaults: () => Promise<void>;
}

export const AdminCatalogEditor: React.FC<AdminCatalogEditorProps> = ({
  products,
  onSaveProducts,
  onResetDefaults,
}) => {
  const [list, setList] = useState<ProductSpec[]>(products);
  const [activeId, setActiveId] = useState<string>(products[0]?.id || '');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    setList(products);
    if (!products.some((p) => p.id === activeId) && products[0]) {
      setActiveId(products[0].id);
    }
  }, [products]);

  const active = list.find((p) => p.id === activeId) || list[0];

  const updateActive = (patch: Partial<ProductSpec>) => {
    if (!active) return;
    setList((prev) => prev.map((p) => (p.id === active.id ? { ...p, ...patch } : p)));
  };

  const handleAddProduct = () => {
    const newId = `producto-${Date.now().toString(36)}`;
    const created: ProductSpec = {
      id: newId,
      name: 'Nuevo Producto Personalizado',
      shortName: 'Nuevo Prod.',
      rackTitle: 'NUEVO PRODUCTO',
      rackSubtitle: 'Sublimación Full Color · DTF HD',
      rackPriceDisplay: '₡5 000',
      promoBadge: 'NUEVO EN D2',
      description: 'Descripción editable de tu nuevo producto sublimable o DTF.',
      specs: ['Impresión full color', 'Calidad premium D2', 'Descuento por volumen'],
      frontImage: '/assets/products/mug-blank.png',
      supportedTechniques: ['sublimacion', 'dtf'],
      defaultTechnique: 'sublimacion',
      minOrder: 1,
      defaultQty: 12,
      quickQtys: [1, 12, 25, 50, 100],
      pricingTiers: [
        { minQty: 1, unitPrice: 5500 },
        { minQty: 12, unitPrice: 4800, label: 'Pack' },
        { minQty: 50, unitPrice: 4200, label: 'Mayorista' },
      ],
      colors: [
        { id: 'white', name: 'Blanco Puro', hex: '#FFFFFF', tintOpacity: 0 },
        { id: 'obsidian', name: 'Negro', hex: '#18191D', isDark: true, tintOpacity: 0.85 },
      ],
      printArea: { x: 0.28, y: 0.26, w: 0.44, h: 0.44, shape: 'rect' },
      rackMoodColor: '#FF4429',
      rackSampleGraphic: 'd2-crest',
    };
    setList((prev) => [...prev, created]);
    setActiveId(newId);
  };

  const handleDeleteProduct = (id: string) => {
    if (list.length <= 1) {
      alert('Debés dejar al menos 1 producto activo en el catálogo.');
      return;
    }
    if (!confirm('¿Eliminar este producto del showroom y personalizador?')) return;
    const next = list.filter((p) => p.id !== id);
    setList(next);
    setActiveId(next[0].id);
  };

  const handleUploadImage = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateActive({ frontImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePersist = async () => {
    setSaving(true);
    try {
      await onSaveProducts(list);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2400);
    } finally {
      setSaving(false);
    }
  };

  const toggleTechnique = (tech: TechniqueId) => {
    if (!active) return;
    const has = active.supportedTechniques.includes(tech);
    let next = has
      ? active.supportedTechniques.filter((t) => t !== tech)
      : [...active.supportedTechniques, tech];
    if (next.length === 0) next = [tech];
    updateActive({
      supportedTechniques: next,
      defaultTechnique: next.includes(active.defaultTechnique) ? active.defaultTechnique : next[0],
    });
  };

  const updateTier = (idx: number, patch: Partial<PriceTier>) => {
    if (!active) return;
    const next = active.pricingTiers.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    updateActive({ pricingTiers: next });
  };

  const updateColor = (idx: number, patch: Partial<ProductColorOption>) => {
    if (!active) return;
    const next = active.colors.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    updateActive({ colors: next });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      {/* LEFT: Product List (4 cols) */}
      <div className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#666870]">
            PRODUCTOS EN SHOWROOM ({list.length})
          </span>
          <button
            type="button"
            onClick={handleAddProduct}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#FF4429] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Agregar Producto</span>
          </button>
        </div>

        <div className="space-y-2">
          {list.map((p) => {
            const selected = active?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveId(p.id)}
                className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-all cursor-pointer border ${
                  selected
                    ? 'bg-[#0B0C0E] text-white border-[#0B0C0E] shadow-md'
                    : 'bg-white text-[#0B0C0E] border-black/8 hover:border-black/25'
                }`}
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F4F3EF] p-1">
                  <img src={p.frontImage} alt={p.name} className="h-full w-full object-contain" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{p.name}</p>
                  <p
                    className={`truncate font-mono-tech text-[11px] ${
                      selected ? 'text-[#FF4429]' : 'text-[#666870]'
                    }`}
                  >
                    {p.rackPriceDisplay} · {p.pricingTiers.length} escalas
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={async () => {
            if (!confirm('¿Restaurar todos los productos y promos a sus valores iniciales?')) return;
            await onResetDefaults();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white px-4 py-2.5 text-xs font-semibold text-[#55575E] hover:bg-[#ECEAE4] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restaurar catálogo original</span>
        </button>
      </div>

      {/* RIGHT: Product Editor Form (8 cols) */}
      {active && (
        <div className="lg:col-span-8 rounded-[28px] bg-white p-6 sm:p-8 shadow-sm ring-1 ring-black/8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6F5F2] p-1.5 ring-1 ring-black/8">
                <img src={active.frontImage} alt="" className="h-full w-full object-contain" />
              </div>
              <div>
                <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF4429]">
                  EDITANDO PRODUCTO
                </span>
                <h2 className="font-display text-2xl font-bold text-[#0B0C0E]">{active.name}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDeleteProduct(active.id)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F6F5F2] text-[#666870] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                title="Eliminar producto"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handlePersist}
                className="inline-flex items-center gap-2 rounded-full bg-[#FF4429] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white shadow-lg shadow-[#FF4429]/25 hover:bg-[#E4371E] cursor-pointer"
              >
                {savedToast ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                <span>{saving ? 'Guardando...' : savedToast ? '¡Guardado!' : 'Guardar Cambios'}</span>
              </button>
            </div>
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Nombre completo
              </label>
              <input
                type="text"
                value={active.name}
                onChange={(e) => updateActive({ name: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Nombre corto (pestañas y botones)
              </label>
              <input
                type="text"
                value={active.shortName}
                onChange={(e) => updateActive({ shortName: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Título en el Riel Colgante
              </label>
              <input
                type="text"
                value={active.rackTitle}
                onChange={(e) => updateActive({ rackTitle: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm font-medium uppercase focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Precio visible en Riel (ej: ₡3 500)
              </label>
              <input
                type="text"
                value={active.rackPriceDisplay}
                onChange={(e) => updateActive({ rackPriceDisplay: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 font-mono-tech text-sm font-bold focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Etiqueta Promo (badge negro arriba)
              </label>
              <input
                type="text"
                value={active.promoBadge || ''}
                onChange={(e) => updateActive({ promoBadge: e.target.value })}
                placeholder="Ej: PROMO 100 × ₡100.000"
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Subtítulo del Riel
              </label>
              <input
                type="text"
                value={active.rackSubtitle}
                onChange={(e) => updateActive({ rackSubtitle: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Product Photo Upload + Techniques */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center rounded-2xl bg-[#FAF9F6] p-4 ring-1 ring-black/6">
            <div className="flex items-center gap-3.5">
              <img
                src={active.frontImage}
                alt={active.name}
                className="h-20 w-20 rounded-xl bg-white object-contain p-1.5 ring-1 ring-black/8"
              />
              <div>
                <p className="text-xs font-bold text-[#0B0C0E]">Imagen del Producto (PNG)</p>
                <p className="text-[11px] text-[#666870]">Usá PNG sin fondo para el riel y canvas.</p>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#0B0C0E] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#FF4429] cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  <span>Cambiar foto</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e.target.files?.[0])}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold text-[#0B0C0E] flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-[#FF4429]" />
                <span>Técnicas permitidas</span>
              </p>
              <div className="flex items-center gap-2">
                {(['sublimacion', 'dtf'] as TechniqueId[]).map((tech) => {
                  const enabled = active.supportedTechniques.includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      onClick={() => toggleTechnique(tech)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                        enabled
                          ? 'bg-[#0B0C0E] text-white'
                          : 'bg-white text-[#666870] ring-1 ring-black/10'
                      }`}
                    >
                      {tech === 'sublimacion' ? 'Sublimación' : 'DTF HD'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pricing Tiers Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B0C0E]">
                <DollarSign className="h-3.5 w-3.5 text-[#FF4429]" />
                <span>ESCALAS DE PRECIOS POR VOLUMEN (₡)</span>
              </p>
              <button
                type="button"
                onClick={() =>
                  updateActive({
                    pricingTiers: [
                      ...active.pricingTiers,
                      { minQty: 200, unitPrice: 1000, label: 'Especial' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F2EE] px-3 py-1 text-[11px] font-bold text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Añadir escala
              </button>
            </div>

            <div className="space-y-2">
              {active.pricingTiers.map((tier, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center rounded-xl bg-[#FAF9F7] p-2.5 ring-1 ring-black/6"
                >
                  <div className="col-span-3">
                    <label className="block text-[9px] font-bold uppercase text-[#787A82]">
                      Desde (uds)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={tier.minQty}
                      onChange={(e) =>
                        updateTier(idx, { minQty: Math.max(1, parseInt(e.target.value || '1', 10)) })
                      }
                      className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 font-mono-tech text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="block text-[9px] font-bold uppercase text-[#787A82]">
                      Precio unitario (₡)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={tier.unitPrice}
                      onChange={(e) =>
                        updateTier(idx, {
                          unitPrice: Math.max(0, parseInt(e.target.value || '0', 10)),
                        })
                      }
                      className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 font-mono-tech text-xs font-bold"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="block text-[9px] font-bold uppercase text-[#787A82]">
                      Etiqueta ({formatCRC(tier.minQty * tier.unitPrice)})
                    </label>
                    <input
                      type="text"
                      value={tier.label || ''}
                      placeholder="Ej: Promo D2"
                      onChange={(e) => updateTier(idx, { label: e.target.value })}
                      className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="col-span-1 flex justify-end pt-3">
                    <button
                      type="button"
                      disabled={active.pricingTiers.length <= 1}
                      onClick={() =>
                        updateActive({
                          pricingTiers: active.pricingTiers.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[#888] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Colors Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 font-mono-tech text-[11px] font-bold uppercase tracking-[0.16em] text-[#0B0C0E]">
                <Palette className="h-3.5 w-3.5 text-[#FF4429]" />
                <span>COLORES DISPONIBLES</span>
              </p>
              <button
                type="button"
                onClick={() =>
                  updateActive({
                    colors: [
                      ...active.colors,
                      {
                        id: `col-${Date.now().toString(36)}`,
                        name: 'Nuevo Color',
                        hex: '#2563EB',
                        isDark: true,
                        tintOpacity: 0.82,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#F3F2EE] px-3 py-1 text-[11px] font-bold text-[#0B0C0E] hover:bg-[#0B0C0E] hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Añadir color
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {active.colors.map((c, idx) => (
                <div
                  key={c.id}
                  className="flex items-center gap-2 rounded-xl bg-[#FAF9F7] p-2 ring-1 ring-black/6"
                >
                  <input
                    type="color"
                    value={c.hex}
                    onChange={(e) => updateColor(idx, { hex: e.target.value })}
                    className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent"
                  />
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => updateColor(idx, { name: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium"
                  />
                  <label className="flex items-center gap-1 text-[10px] font-semibold text-[#555]">
                    <input
                      type="checkbox"
                      checked={Boolean(c.isDark)}
                      onChange={(e) => updateColor(idx, { isDark: e.target.checked })}
                      className="accent-[#0B0C0E]"
                    />
                    Oscuro
                  </label>
                  <button
                    type="button"
                    disabled={active.colors.length <= 1}
                    onClick={() =>
                      updateActive({ colors: active.colors.filter((_, i) => i !== idx) })
                    }
                    className="p-1 text-[#888] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Specs / Description */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-black/8">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                Descripción del producto
              </label>
              <textarea
                rows={3}
                value={active.description}
                onChange={(e) => updateActive({ description: e.target.value })}
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2 text-xs focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3B3D44]">
                3 características clave (una por línea)
              </label>
              <textarea
                rows={3}
                value={active.specs.join('\n')}
                onChange={(e) =>
                  updateActive({
                    specs: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full rounded-xl border border-black/12 bg-[#FAF9F7] px-3.5 py-2 text-xs focus:border-[#0B0C0E] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
