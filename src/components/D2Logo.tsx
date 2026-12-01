import React from 'react';

interface D2LogoProps {
  variant?: 'light' | 'dark' | 'badge';
  className?: string;
}

export const D2Logo: React.FC<D2LogoProps> = ({ variant = 'light', className = '' }) => {
  if (variant === 'badge') {
    return (
      <div
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white p-2 shadow-sm ring-1 ring-black/10 ${className}`}
      >
        <img
          src="/assets/brand/d2-mark-dark.png"
          alt="D2 Marketing Group"
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  const isLightOnDark = variant === 'light';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img
        src={isLightOnDark ? '/assets/brand/d2-mark-white.png' : '/assets/brand/d2-mark-dark.png'}
        alt="D2 Marketing Group"
        className="h-8 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
      />
      <div className="flex flex-col border-l border-current/15 pl-3">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-display text-sm sm:text-base font-bold uppercase tracking-[0.12em] leading-none ${
              isLightOnDark ? 'text-white' : 'text-[#0B0C0E]'
            }`}
          >
            MARKETING GROUP
          </span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF4429]" />
        </div>
        <span
          className={`mt-1 font-mono-tech text-[9px] uppercase tracking-[0.22em] leading-none ${
            isLightOnDark ? 'text-white/55' : 'text-[#666870]'
          }`}
        >
          ATELIER · SUBLIMACIÓN &amp; DTF
        </span>
      </div>
    </div>
  );
};
