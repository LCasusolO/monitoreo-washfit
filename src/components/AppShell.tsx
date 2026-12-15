'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Menu, X } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Monitoreo' },
  { href: '/establecimientos', label: 'Establecimientos' },
  { href: '/planes-mejora', label: 'Seguimiento de Planes' },
  { href: '/monitoreo', label: 'Rondas de Revisión' },
  { href: '/importar', label: 'Reportes' },
];

export interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  actions,
  toolbar,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/' || pathname === '/mapa';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text)] flex flex-col">
      <a
        href="#contenido-principal"
        className="visually-hidden focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-[var(--brand-primary)] focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-white"
      >
        Saltar al contenido principal
      </a>

      {/* Header institucional OPS/OMS con banner y logo oficial */}
      <header className="no-print app-chrome shadow-md">
        <div
          className="relative bg-[var(--brand-deep)] bg-cover bg-right"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(0, 56, 101, 0.94) 0%, rgba(0, 76, 151, 0.78) 52%, rgba(0, 76, 151, 0.22) 100%), url('/images/paho-banner.jpg')",
          }}
        >
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-20 sm:h-24 flex items-center justify-between gap-4">
            <Link
              href="/"
              className="flex items-center gap-3 sm:gap-4 min-w-0 group"
            >
              <img
                src="/images/paho-logo-white.png"
                alt="Organización Panamericana de la Salud - Organización Mundial de la Salud"
                className="h-10 sm:h-14 w-auto object-contain shrink-0"
              />
              <span
                aria-hidden="true"
                className="hidden sm:block h-10 w-px bg-[var(--brand-light)]/40 shrink-0"
              />
              <div className="min-w-0">
                <span className="block text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-none">
                  WASH FIT
                </span>
                <span className="mt-1 hidden sm:block text-[11px] font-bold uppercase tracking-wider text-[var(--brand-light)]">
                  Monitoreo Regional de Establecimientos de Salud
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/reporte-ejecutivo"
                className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap border ${
                  pathname === '/reporte-ejecutivo'
                    ? 'bg-[var(--brand-orange)] text-white border-[var(--brand-orange)]'
                    : 'bg-white text-[var(--brand-deep)] border-white hover:bg-[var(--bg-info)]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reporte Ejecutivo</span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden border border-white/40 bg-[var(--brand-deep)]/60 p-2 text-white hover:bg-[var(--brand-deep)] min-h-[36px] min-w-[36px] inline-flex items-center justify-center"
                aria-label={
                  mobileMenuOpen
                    ? 'Cerrar menú de navegación'
                    : 'Abrir menú de navegación'
                }
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Navegación horizontal institucional OPS */}
        <div className="sticky top-0 z-40 bg-[var(--bg-card)] border-b border-[var(--border-grid)]">
          <nav
            aria-label="Navegación principal"
            className="hidden lg:flex max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 items-stretch"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap border-r border-[var(--border-grid)] first:border-l ${
                    active
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'text-[var(--text-main)] hover:bg-[var(--bg-info)] hover:text-[var(--brand-primary)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {mobileMenuOpen && (
            <nav
              aria-label="Navegación móvil"
              className="lg:hidden border-t border-[var(--border-grid)] bg-[var(--bg-card)] px-4 py-2 space-y-1"
            >
              {NAV_ITEMS.map((item) => {
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors duration-150 ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'text-[var(--text-main)] hover:bg-[var(--bg-info)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>
      </header>

      {/* Barra opcional de filtros globales pegajosa */}
      {toolbar}

      <main
        id="contenido-principal"
        tabIndex={-1}
        className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 print-full-width"
      >
        {(title || actions) && (
          <div className="no-print mb-6 pb-4 border-b border-[var(--border-grid)] flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--brand-deep)]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-sm font-normal text-[var(--text-muted)]">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {actions}
              </div>
            )}
          </div>
        )}

        {children}
      </main>
    </div>
  );
}


