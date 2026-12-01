import React, { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, ArrowLeft, KeyRound, LogOut, X, CheckCircle2 } from 'lucide-react';
import {
  ProposalRecord,
  SiteConfig,
  changeAdminPassword,
  checkAdminSession,
  fetchProposals,
  loginAdmin,
  logoutAdmin,
} from '../lib/api';
import { TallerPortal } from './TallerPortal';

interface AdminAuthGateProps {
  siteConfig: SiteConfig;
  onSaveSiteConfig: (next: SiteConfig) => Promise<void>;
  onResetSiteConfig: () => Promise<void>;
  onOpenPreview: (id: string) => void;
  onBackHome: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  siteConfig,
  onSaveSiteConfig,
  onResetSiteConfig,
  onOpenPreview,
  onBackHome,
}) => {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [proposals, setProposals] = useState<ProposalRecord[]>([]);

  // Login form state
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Change password modal state
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const loadAdminProposals = async () => {
    try {
      const list = await fetchProposals();
      setProposals(list);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAuthenticated(false);
        setProposals([]);
      }
    }
  };

  useEffect(() => {
    let active = true;
    checkAdminSession().then(async (isAuth) => {
      if (!active) return;
      setAuthenticated(isAuth);
      if (isAuth) {
        await loadAdminProposals();
      }
      if (active) setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setLoginError('Ingresá tu contraseña de administrador.');
      return;
    }
    setSubmitting(true);
    setLoginError(null);
    const res = await loginAdmin(password);
    if (res.ok) {
      setPassword('');
      setAuthenticated(true);
      await loadAdminProposals();
    } else {
      setLoginError(res.error || 'Contraseña incorrecta.');
    }
    setSubmitting(false);
  };

  const handleLogout = async () => {
    await logoutAdmin();
    setAuthenticated(false);
    setProposals([]);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(false);
    if (newPwd.trim().length < 6) {
      setPwdError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Las contraseñas nuevas no coinciden.');
      return;
    }
    setSavingPwd(true);
    const res = await changeAdminPassword(curPwd, newPwd);
    setSavingPwd(false);
    if (!res.ok) {
      setPwdError(res.error || 'No se pudo cambiar la contraseña.');
      return;
    }
    setPwdSuccess(true);
    setCurPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setTimeout(() => {
      setShowPwdModal(false);
      setPwdSuccess(false);
    }, 1400);
  };

  if (checking) {
    return (
      <div className="min-h-[82vh] flex flex-col items-center justify-center gap-4 px-4 bg-[#F6F5F2]">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#0B0C0E] border-t-transparent" />
        <p className="font-mono-tech text-[11px] uppercase tracking-[0.2em] text-[#666870]">
          Verificando acceso privado...
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-[84vh] flex items-center justify-center px-4 py-12 bg-[#0B0C0E] text-white relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,68,41,0.14),transparent_55%)]" />
        <div className="relative w-full max-w-md rounded-[28px] bg-[#15161B] p-8 sm:p-10 ring-1 ring-white/10 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF4429]/15 text-[#FF4429] ring-1 ring-[#FF4429]/30">
              <Lock className="h-5 w-5" />
            </div>
            <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
              ACCESO RESTRINGIDO
            </span>
          </div>

          <h1 className="mt-6 font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Panel Privado D2
          </h1>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-white/60">
            Área exclusiva del equipo de D2 Marketing Group para gestionar montajes, clientes,
            proformas y catálogo.
          </p>

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <div>
              <label className="block font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-white/55 mb-2">
                Contraseña de Administrador
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (loginError) setLoginError(null);
                  }}
                  autoFocus
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-[#0B0C0E] border border-white/15 px-4 py-3.5 pr-11 text-sm text-white placeholder:text-white/25 focus:border-[#FF4429] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-white/45 hover:text-white cursor-pointer"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div className="rounded-xl bg-[#FF4429]/15 px-3.5 py-2.5 text-xs font-semibold text-[#FF7B66] ring-1 ring-[#FF4429]/30">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF4429] px-5 py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#FF4429]/25 hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? 'Verificando...' : 'Ingresar al Panel'}</span>
            </button>
          </form>

          <button
            type="button"
            onClick={onBackHome}
            className="mt-6 flex w-full items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Volver al Showroom</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Compact Private Session Security Bar */}
      <div className="border-b border-white/10 bg-[#121318] text-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="inline-flex items-center gap-2 text-emerald-400 font-mono-tech">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>SESIÓN ADMIN ACTIVA · RUTA PRIVADA</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPwdError(null);
                setPwdSuccess(false);
                setShowPwdModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <KeyRound className="h-3 w-3 text-[#FF4429]" />
              <span>Cambiar Contraseña</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4429]/15 px-3 py-1 font-semibold text-[#FF7B66] hover:bg-[#FF4429] hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </div>

      <TallerPortal
        proposals={proposals}
        siteConfig={siteConfig}
        onSaveSiteConfig={onSaveSiteConfig}
        onResetSiteConfig={onResetSiteConfig}
        onRefresh={loadAdminProposals}
        onOpenPreview={onOpenPreview}
        onBackHome={onBackHome}
      />

      {/* Change Password Modal */}
      {showPwdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 text-[#0B0C0E] shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#FF4429]" />
                <h3 className="font-display text-lg font-bold">Cambiar Contraseña Admin</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                className="rounded-full p-1.5 text-[#666870] hover:bg-black/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleChangePassword} className="mt-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#5E6068] mb-1">
                  Contraseña Actual
                </label>
                <input
                  type="password"
                  value={curPwd}
                  onChange={(e) => setCurPwd(e.target.value)}
                  required
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#5E6068] mb-1">
                  Nueva Contraseña (mín. 6 caracteres)
                </label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-[#5E6068] mb-1">
                  Confirmar Nueva Contraseña
                </label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  required
                  minLength={6}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#0B0C0E] focus:outline-none"
                />
              </div>

              {pwdError && (
                <div className="rounded-xl bg-[#FF4429]/10 px-3 py-2 text-xs font-semibold text-[#C92B14]">
                  {pwdError}
                </div>
              )}

              {pwdSuccess && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>¡Contraseña actualizada con éxito!</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPwdModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-bold text-[#5E6068] hover:bg-black/5 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="rounded-xl bg-[#0B0C0E] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-white hover:bg-[#FF4429] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {savingPwd ? 'Guardando...' : 'Guardar Contraseña'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
