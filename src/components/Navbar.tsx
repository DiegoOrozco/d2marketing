import React from 'react';
import { Sparkles, Layers, MessageCircle, Menu, X } from 'lucide-react';
import { D2Logo } from './D2Logo';
import { WHATSAPP_NUMBER } from '../data/products';

interface NavbarProps {
  currentView: 'home' | 'taller' | 'previa';
  onNavigateHome: () => void;
  onJumpToCustomizer: () => void;
  whatsappNumber?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigateHome,
  onJumpToCustomizer,
  whatsappNumber = WHATSAPP_NUMBER,
}) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-black/10 bg-[#0B0C0E] text-white">
      <div className="mx-auto flex h-16 max-w-[1440px] items-stretch justify-between">
        {/* Left signature jet-black logo block (editorial Valtico-inspired split header) */}
        <button
          type="button"
          onClick={() => {
            onNavigateHome();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="group flex items-center bg-[#0B0C0E] px-5 sm:px-8 text-left focus:outline-none cursor-pointer"
        >
          <D2Logo variant="light" />
        </button>

        {/* Center / Right light-contrast navigation band */}
        <div className="flex flex-1 items-center justify-end bg-[#17181C] px-4 sm:px-8 gap-2 sm:gap-5 border-l border-white/10">
          <nav className="hidden lg:flex items-center gap-7 text-xs font-medium uppercase tracking-[0.16em] text-white/75">
            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                setTimeout(() => {
                  document.getElementById('showroom-riel')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
              }}
              className={`hover:text-white transition-colors cursor-pointer ${
                currentView === 'home' ? 'text-white' : ''
              }`}
            >
              Showroom
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                setTimeout(onJumpToCustomizer, 40);
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Personalizador 3D
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                setTimeout(() => {
                  document.getElementById('promos-d2')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Packs &amp; Promos
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateHome();
                setTimeout(() => {
                  document.getElementById('tecnicas')?.scrollIntoView({ behavior: 'smooth' });
                }, 40);
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Sublimación vs DTF
            </button>
          </nav>

          {/* Direct WhatsApp Concierge Link */}
          <a
            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
              '¡Hola D2 Marketing Group! Quiero cotizar un proyecto de sublimación / DTF.'
            )}`}
            target="_blank"
            rel="noreferrer"
            className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#25D366] hover:text-[#0B0C0E] ring-1 ring-white/15 transition-all"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>

          {/* Primary Quick Action */}
          <button
            type="button"
            onClick={() => {
              onNavigateHome();
              setTimeout(onJumpToCustomizer, 40);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#0B0C0E] hover:bg-[#F3F2EE] transition-all cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FF4429]" />
            <span>Crear Previa</span>
          </button>

          {/* Mobile menu toggle */}
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#121317] px-5 py-4 space-y-2">
          {[
            { label: 'Showroom Colgante', id: 'showroom-riel' },
            { label: 'Estudio Personalizador', id: 'estudio-d2' },
            { label: 'Packs & Promos', id: 'promos-d2' },
            { label: 'Sublimación vs DTF', id: 'tecnicas' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigateHome();
                setTimeout(() => {
                  document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                }, 60);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-[0.16em] text-white/85 hover:bg-white/10"
            >
              <span>{item.label}</span>
              <Layers className="h-3.5 w-3.5 text-white/40" />
            </button>
          ))}
          <a
            href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
              '¡Hola D2 Marketing Group! Quiero cotizar un proyecto de sublimación / DTF.'
            )}`}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#0B0C0E]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>WhatsApp Directo · 7154-2038</span>
          </a>
        </div>
      )}
    </header>
  );
};
