import React from 'react';
import {
  ArrowUpRight,
  Sparkles,
  Flame,
  Check,
  Instagram,
  MessageCircle,
  MapPin,
} from 'lucide-react';
import { ProductId } from '../data/products';
import { SiteConfig } from '../lib/api';
import { D2Logo } from './D2Logo';

interface EditorialSectionsProps {
  siteConfig: SiteConfig;
  onSelectAndCustomize: (productId: ProductId) => void;
}

export const EditorialSections: React.FC<EditorialSectionsProps> = ({
  siteConfig,
  onSelectAndCustomize,
}) => {
  const { business, promos, products } = siteConfig;

  return (
    <>
      {/* 1. DYNAMIC D2 PROMO PACKS & EDITORIAL BENTO */}
      <section id="promos-d2" className="border-t border-black/8 bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8">
          <div className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.22em] text-[#FF4429]">
                PACKS CORPORATIVOS &amp; EMPRENDEDORES
              </span>
              <h2 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0B0C0E]">
                Promos insignia de D2.
              </h2>
            </div>
            <p className="max-w-md text-sm text-[#5E6068]">
              {business.shippingNote}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {promos.map((promo, idx) => {
              if (idx === 0) {
                return (
                  <div
                    key={promo.id}
                    onClick={() => onSelectAndCustomize(promo.linkedProductId)}
                    className="group relative md:col-span-7 overflow-hidden rounded-[28px] bg-[#0B0C0E] text-white min-h-[360px] flex flex-col justify-between p-7 sm:p-9 cursor-pointer shadow-xl"
                  >
                    <img
                      src={promo.imageUrl}
                      alt={promo.title}
                      className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E] via-[#0B0C0E]/55 to-transparent" />

                    <div className="relative z-10 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4429] px-3.5 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em]">
                        <Sparkles className="h-3 w-3" /> {promo.badge}
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 backdrop-blur-md transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </div>

                    <div className="relative z-10 mt-20">
                      <p className="font-mono-tech text-xs uppercase tracking-[0.2em] text-white/75">
                        {promo.eyebrow}
                      </p>
                      <div className="mt-2 flex flex-wrap items-baseline gap-4">
                        <h3 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
                          {promo.title}
                        </h3>
                        <span className="rounded-full bg-white/15 px-3 py-1 font-mono-tech text-xs backdrop-blur-sm">
                          {promo.priceHighlight}
                        </span>
                      </div>
                      <p className="mt-3 max-w-md text-xs sm:text-sm text-white/75">
                        {promo.description}
                      </p>
                    </div>
                  </div>
                );
              }

              if (idx === 1) {
                return (
                  <div
                    key={promo.id}
                    onClick={() => onSelectAndCustomize(promo.linkedProductId)}
                    className="group relative md:col-span-5 overflow-hidden rounded-[28px] bg-[#F5F3EE] p-7 sm:p-9 flex flex-col justify-between min-h-[360px] ring-1 ring-black/8 cursor-pointer hover:ring-black/25 transition-all"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#0B0C0E] px-3.5 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                        {promo.badge}
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0B0C0E] shadow-sm transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </div>

                    <div className="my-4 flex items-center justify-center">
                      <img
                        src={promo.imageUrl}
                        alt={promo.title}
                        className="h-44 w-auto object-contain drop-shadow-[0_18px_20px_rgba(0,0,0,0.16)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105"
                      />
                    </div>

                    <div>
                      <p className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#666870]">
                        {promo.eyebrow}
                      </p>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-3xl sm:text-4xl font-bold text-[#0B0C0E]">
                          {promo.title}
                        </h3>
                        <span className="font-mono-tech text-xs font-bold text-[#FF4429]">
                          {promo.priceHighlight}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }

              const isDark = idx % 2 === 0;
              return (
                <div
                  key={promo.id}
                  onClick={() => onSelectAndCustomize(promo.linkedProductId)}
                  className={`group relative md:col-span-6 overflow-hidden rounded-[28px] p-7 flex flex-col sm:flex-row items-center gap-6 cursor-pointer transition-all ${
                    isDark
                      ? 'bg-[#141519] text-white'
                      : 'bg-[#FAF9F6] text-[#0B0C0E] ring-1 ring-black/8 hover:ring-black/20'
                  }`}
                >
                  <img
                    src={promo.imageUrl}
                    alt={promo.title}
                    className="h-48 w-full sm:w-44 shrink-0 rounded-2xl object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="flex-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-white ${
                        isDark ? 'bg-[#6D28D9]' : 'bg-[#00A8E8]'
                      }`}
                    >
                      {promo.badge}
                    </span>
                    <h3 className="mt-3 font-display text-2xl font-bold">{promo.title}</h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isDark ? 'text-white/70' : 'text-[#5E6068]'
                      }`}
                    >
                      {promo.description}
                    </p>
                    <span
                      className={`mt-4 inline-flex items-center gap-1.5 text-xs font-bold ${
                        isDark ? 'text-[#FF4429]' : 'text-[#0B0C0E]'
                      }`}
                    >
                      <span>{promo.priceHighlight} · Personalizar</span>
                      <ArrowUpRight className="h-4 w-4 text-[#FF4429]" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. SUBLIMACIÓN VS DTF VISUAL COMPARISON */}
      <section id="tecnicas" className="border-t border-black/8 bg-[#FAF9F6] py-16 sm:py-24">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8">
          <div className="mb-10 max-w-2xl">
            <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.22em] text-[#666870]">
              PRECISION PRINT CRAFT
            </span>
            <h2 className="mt-2 font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-[#0B0C0E]">
              Dos técnicas maestras, un solo taller.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-[28px] bg-[#FAF9F6] p-7 sm:p-9 ring-1 ring-black/8">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#00A8E8] px-3.5 py-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-white">
                  <Flame className="h-3.5 w-3.5" /> SUBLIMACIÓN FULL COLOR
                </span>
                <span className="font-mono-tech text-xs text-[#666870]">195°C · Tinta en Fibra</span>
              </div>
              <h3 className="mt-5 font-display text-2xl sm:text-3xl font-bold text-[#0B0C0E]">
                Tacto cero y colores que nunca se borran.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#5E6068]">
                La tinta se gasifica a alta temperatura y se fusiona permanentemente dentro de la
                cerámica o el poliéster. Cero relieve, lavabilidad infinita y degradados fotográficos.
              </p>
              <ul className="mt-6 space-y-2.5 text-xs sm:text-sm font-medium text-[#2A2C32]">
                {[
                  'Ideal para: Tazas 11oz, Lanyards, Mini Lanyards, Gorras frente blanco y camisetas claras',
                  'Impresión de borde a borde con calidad fotográfica',
                  'No se agrieta, no se pela y resiste microondas / lavadas intensas',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8E8]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-[28px] bg-[#0B0C0E] p-7 sm:p-9 text-white">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 rounded-full bg-[#6D28D9] px-3.5 py-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-white">
                  <Sparkles className="h-3.5 w-3.5" /> DTF ALTA DEFINICIÓN
                </span>
                <span className="font-mono-tech text-xs text-white/55">CMYK + White Ink</span>
              </div>
              <h3 className="mt-5 font-display text-2xl sm:text-3xl font-bold">
                Colores explosivos sobre negro y algodón puro.
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-white/70">
                Direct-to-Film con base blanca ultra opaca y adhesivo elástico de grado textil.
                Lográ detalles finísimos sobre camisetas oscuras, suetas pesadas y gorras negras.
              </p>
              <ul className="mt-6 space-y-2.5 text-xs sm:text-sm font-medium text-white/90">
                {[
                  'Ideal para: Suetas / Hoodies negras, Camisetas 100% algodón y Gorras oscuras',
                  'Colores sólidos de alto impacto sin límites de tinta ni costos por plancha',
                  'Acabado semimate flexible, ultra resistente al estiramiento',
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4429]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 4. EDITORIAL FOOTER */}
      <footer className="border-t border-white/10 bg-[#0B0C0E] text-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5 space-y-4">
              <D2Logo variant="light" />
              <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-white/65">
                Transformamos marcas, eventos e ideas en piezas tangibles con sublimación de alta
                precisión y DTF profesional.
              </p>
              <div className="flex items-center gap-2 text-xs text-white/55">
                <MapPin className="h-3.5 w-3.5 text-[#FF4429]" />
                <span>{business.location}</span>
              </div>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                PRODUCTOS PERSONALIZABLES
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs text-white/80">
                {products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectAndCustomize(p.id)}
                    className="text-left hover:text-[#FF4429] transition-colors cursor-pointer"
                  >
                    {p.shortName}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                CONTACTO DIRECTO
              </p>
              <div className="space-y-2.5">
                <a
                  href={`https://wa.me/${business.whatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 text-xs font-semibold text-white/85 hover:text-[#25D366]"
                >
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  <span>WhatsApp · {business.whatsappDisplay}</span>
                </a>
                <a
                  href={`https://instagram.com/${business.instagram}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 text-xs font-semibold text-white/85 hover:text-[#FF4429]"
                >
                  <Instagram className="h-4 w-4 text-[#FF4429]" />
                  <span>@{business.instagram}</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10 pt-6 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-white/40">
            <span>
              © {new Date().getFullYear()} {business.brandName.toUpperCase()}
            </span>
            <span>{business.tagline}</span>
          </div>
        </div>
      </footer>
    </>
  );
};
