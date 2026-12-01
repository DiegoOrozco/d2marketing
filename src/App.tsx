import React, { useState, useEffect, useCallback } from 'react';
import { MessageCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { StudioHangingRack } from './components/StudioHangingRack';
import { MockupStudio } from './components/MockupStudio';
import { EditorialSections } from './components/EditorialSections';
import { AdminAuthGate } from './components/AdminAuthGate';
import { ClientPreviewRoom } from './components/ClientPreviewRoom';
import { ProductId } from './data/products';
import {
  DEFAULT_SITE_CONFIG,
  SiteConfig,
  fetchSiteConfig,
  resetSiteConfig,
  saveSiteConfig,
} from './lib/api';

type RouteState =
  | { view: 'home' }
  | { view: 'taller' }
  | { view: 'previa'; proposalId: string };

function parseRouteFromLocation(): RouteState {
  const path = window.location.pathname;
  const match = path.match(/^\/previa\/([^/]+)/);
  if (match) {
    return { view: 'previa', proposalId: decodeURIComponent(match[1]) };
  }
  if (path.startsWith('/taller') || path.startsWith('/admin')) {
    return { view: 'taller' };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [selectedProductId, setSelectedProductId] = useState<ProductId>('camiseta');

  const loadConfig = useCallback(async () => {
    const cfg = await fetchSiteConfig();
    setSiteConfig(cfg);
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Browser back/forward button sync
  useEffect(() => {
    const onPop = () => setRoute(parseRouteFromLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (next: RouteState) => {
    let url = '/';
    if (next.view === 'taller') url = '/admin';
    if (next.view === 'previa') url = `/previa/${encodeURIComponent(next.proposalId)}`;
    if (window.location.pathname !== url) {
      window.history.pushState({}, '', url);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToCustomizer = () => {
    const el = document.getElementById('estudio-d2');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCustomizeProduct = (id: ProductId) => {
    setSelectedProductId(id);
    if (route.view !== 'home') {
      navigate({ view: 'home' });
      setTimeout(scrollToCustomizer, 120);
    } else {
      scrollToCustomizer();
    }
  };

  const handleSaveSiteConfig = async (next: SiteConfig) => {
    const saved = await saveSiteConfig(next);
    setSiteConfig(saved);
  };

  const handleResetSiteConfig = async () => {
    const reset = await resetSiteConfig();
    setSiteConfig(reset);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F2] text-[#0B0C0E]">
      <Navbar
        currentView={route.view}
        onNavigateHome={() => navigate({ view: 'home' })}
        onJumpToCustomizer={() => handleCustomizeProduct(selectedProductId)}
        whatsappNumber={siteConfig.business.whatsapp}
      />

      {route.view === 'home' && (
        <main>
          <StudioHangingRack
            products={siteConfig.products}
            selectedProductId={selectedProductId}
            onSelectProduct={setSelectedProductId}
            onCustomizeProduct={handleCustomizeProduct}
          />

          <MockupStudio
            products={siteConfig.products}
            whatsappNumber={siteConfig.business.whatsapp}
            selectedProductId={selectedProductId}
            onSelectProduct={setSelectedProductId}
            onArtworkUploaded={() => {
              // User uploads stay strictly inside the editor (never overwrite D2 showroom gallery!)
            }}
            onProposalCreated={() => {
              // Saved privately on server; admin views it after signing in at /admin
            }}
            onOpenPreview={(id) => navigate({ view: 'previa', proposalId: id })}
          />

          <EditorialSections
            siteConfig={siteConfig}
            onSelectAndCustomize={handleCustomizeProduct}
          />
        </main>
      )}

      {route.view === 'taller' && (
        <AdminAuthGate
          siteConfig={siteConfig}
          onSaveSiteConfig={handleSaveSiteConfig}
          onResetSiteConfig={handleResetSiteConfig}
          onOpenPreview={(id) => navigate({ view: 'previa', proposalId: id })}
          onBackHome={() => navigate({ view: 'home' })}
        />
      )}

      {route.view === 'previa' && (
        <ClientPreviewRoom
          proposalId={route.proposalId}
          onBackHome={() => navigate({ view: 'home' })}
        />
      )}

      {/* Sleek Monochrome Floating WhatsApp Action */}
      {route.view !== 'taller' && (
        <a
          href={`https://wa.me/${siteConfig.business.whatsapp}?text=${encodeURIComponent(
            `¡Hola ${siteConfig.business.brandName}! Vi su estudio interactivo y quiero cotizar un proyecto.`
          )}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`Chatear por WhatsApp con ${siteConfig.business.brandName}`}
          className="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#0B0C0E] text-white shadow-2xl shadow-black/30 ring-2 ring-white/15 hover:scale-105 hover:bg-[#25D366] hover:text-[#0B0C0E] transition-all"
        >
          <MessageCircle className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}
