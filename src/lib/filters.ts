'use client';

import { useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export type FilterParamKey =
  | 'pais'
  | 'tipo'
  | 'facility'
  | 'vista'
  | 'estado'
  | 'estadoAccion'
  | 'dominio'
  | 'valoracion'
  | 'q';

export function validateVista<T extends string>(
  raw: string | null | undefined,
  allowed: readonly T[],
  fallback: T
): T {
  if (raw && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}

export function useGlobalFilters() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const pais = searchParams.get('pais') || '';
  const tipo = searchParams.get('tipo') || '';
  const facility = searchParams.get('facility') || '';
  const vista = searchParams.get('vista') || '';
  const estado = searchParams.get('estado') || '';
  // Support legacy ?status= alias on /planes-mejora without breaking existing links
  const estadoAccion =
    searchParams.get('estadoAccion') || searchParams.get('status') || '';
  const dominio = searchParams.get('dominio') || '';
  const valoracion = searchParams.get('valoracion') || '';
  const q = searchParams.get('q') || '';

  const setFilter = useCallback(
    (
      updates:
        | FilterParamKey
        | Partial<Record<FilterParamKey, string | null | undefined>>,
      value?: string | null
    ) => {
      const next = new URLSearchParams(searchParams.toString());

      const entries: Array<[FilterParamKey, string | null | undefined]> =
        typeof updates === 'string'
          ? [[updates, value]]
          : (Object.entries(updates) as Array<
              [FilterParamKey, string | null | undefined]
            >);

      for (const [k, v] of entries) {
        if (k === 'estadoAccion') {
          next.delete('status');
        }
        const cleaned = (v ?? '').trim();
        if (!cleaned || cleaned === 'ALL') {
          next.delete(k);
        } else {
          next.set(k, cleaned);
        }
      }

      const qs = next.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      router.replace(target, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const clearFilters = useCallback(
    (keysToKeep: FilterParamKey[] = ['vista']) => {
      const next = new URLSearchParams();
      for (const key of keysToKeep) {
        const val = searchParams.get(key);
        if (val) next.set(key, val);
      }
      const qs = next.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      router.replace(target, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const activeCount = useMemo(() => {
    let count = 0;
    if (pais) count += 1;
    if (tipo) count += 1;
    if (estado) count += 1;
    if (estadoAccion) count += 1;
    if (dominio) count += 1;
    if (valoracion) count += 1;
    if (q) count += 1;
    return count;
  }, [pais, tipo, estado, estadoAccion, dominio, valoracion, q]);

  return {
    pais,
    tipo,
    facility,
    vista,
    estado,
    estadoAccion,
    dominio,
    valoracion,
    q,
    validateVista,
    setFilter,
    clearFilters,
    activeCount,
  };
}
