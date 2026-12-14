import React from 'react';

interface ModuloPageHeaderProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children?: React.ReactNode;
}

/** Cabecera institucional: banner azul con detalle rojo. */
const ModuloPageHeader: React.FC<ModuloPageHeaderProps> = ({
  icon,
  title,
  description,
  children,
}) => (
  <header className="sepri-modulo-banner relative overflow-hidden rounded-2xl bg-[#203C73] px-4 py-4 sm:px-6 sm:py-5 shadow-soft-lg">
    <div className="pointer-events-none absolute left-5 right-5 bottom-0 h-1 rounded-full bg-[#EE2A24]" aria-hidden />
    <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white"
          aria-hidden
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-semibold text-white tracking-tight">{title}</h1>
          {description && (
            <p className="text-xs sm:text-sm text-white/80 mt-1 leading-relaxed max-w-2xl">{description}</p>
          )}
        </div>
      </div>
      {children && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>
      )}
    </div>
  </header>
);

export default ModuloPageHeader;
