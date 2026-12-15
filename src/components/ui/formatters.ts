import type {
  ActionStatus,
  AlertSeverity,
  GpsSource,
  IndicatorResult,
  MonitoringStatus,
} from '../../lib/types';

export const BRAND_TOKENS = {
  bg: '#F7F9FB',
  surface: '#FFFFFF',
  border: '#E6E6E6',
  text: '#333333',
  textMuted: '#4D4D4D',
  textSubtle: '#737373',
  dataContext: '#D9D9D6',
  brand: '#004C97',
  brandHover: '#003865',
  brandAccent: '#008DC9',
  brandSoft: '#EAF3FB',
  orange: '#FF671F',
} as const;

export const RATING_TOKENS = {
  avanzada: {
    color: '#059669',
    textColor: '#065F46',
    bgColor: '#ECFDF5',
    borderColor: '#6EE7B7',
    symbol: '●' as const,
  },
  proceso: {
    color: '#D97706',
    textColor: '#92400E',
    bgColor: '#FFFBEB',
    borderColor: '#FCD34D',
    symbol: '◐' as const,
  },
  prioritaria: {
    color: '#BE123C',
    textColor: '#9F1239',
    bgColor: '#FFF1F2',
    borderColor: '#FDA4AF',
    symbol: '○' as const,
  },
  sin_dato: {
    color: '#9CA3AF',
    textColor: '#4B5563',
    bgColor: '#F9FAFB',
    borderColor: '#D1D5DB',
    symbol: '–' as const,
  },
} as const;

export const MONITORING_TOKENS = {
  critico: {
    label: 'Crítico',
    symbol: '▲' as const,
    color: '#BE123C',
    textColor: '#9F1239',
    bgColor: '#FFF1F2',
    borderColor: '#FDA4AF',
  },
  alerta: {
    label: 'Alerta',
    symbol: '!' as const,
    color: '#D97706',
    textColor: '#92400E',
    bgColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  en_seguimiento: {
    label: 'En seguimiento',
    symbol: '◷' as const,
    color: '#008DC9',
    textColor: '#004C97',
    bgColor: '#EAF3FB',
    borderColor: '#C7D4E1',
  },
  al_dia: {
    label: 'Al día',
    symbol: '✓' as const,
    color: '#059669',
    textColor: '#065F46',
    bgColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
} as const;

export const ACTION_TOKENS = {
  Completado: {
    label: 'Completado',
    symbol: '✓' as const,
    color: '#059669',
    textColor: '#065F46',
    bgColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
  'En curso': {
    label: 'En curso',
    symbol: '◐' as const,
    color: '#008DC9',
    textColor: '#004C97',
    bgColor: '#EAF3FB',
    borderColor: '#C7D4E1',
  },
  Retrasado: {
    label: 'Retrasado',
    symbol: '▲' as const,
    color: '#BE123C',
    textColor: '#9F1239',
    bgColor: '#FFF1F2',
    borderColor: '#FDA4AF',
  },
  'No iniciado': {
    label: 'No iniciado',
    symbol: '○' as const,
    color: '#9CA3AF',
    textColor: '#4B5563',
    bgColor: '#F9FAFB',
    borderColor: '#D1D5DB',
  },
} as const;

export const RISK_TOKENS = {
  critico: {
    label: 'Crítico',
    symbol: '▲' as const,
    color: '#BE123C',
    textColor: '#9F1239',
    bgColor: '#FFF1F2',
    borderColor: '#FDA4AF',
  },
  alto: {
    label: 'Alto',
    symbol: '!' as const,
    color: '#D97706',
    textColor: '#92400E',
    bgColor: '#FFFBEB',
    borderColor: '#FCD34D',
  },
  moderado: {
    label: 'Moderado',
    symbol: '◷' as const,
    color: '#008DC9',
    textColor: '#004C97',
    bgColor: '#EAF3FB',
    borderColor: '#C7D4E1',
  },
  bajo: {
    label: 'Bajo',
    symbol: '✓' as const,
    color: '#059669',
    textColor: '#065F46',
    bgColor: '#ECFDF5',
    borderColor: '#6EE7B7',
  },
} as const;

export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return [15, 23, 42];
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

export type RatingKey = 'avanzada' | 'proceso' | 'prioritaria' | 'sin_dato';

export interface RatingMeta {
  key: RatingKey;
  label: string;
  shortLabel: string;
  symbol: '●' | '◐' | '○' | '–';
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  badgeClass: string;
}

const RATING_META_MAP: Record<RatingKey, RatingMeta> = {
  avanzada: {
    key: 'avanzada',
    label: 'Mejora Avanzada',
    shortLabel: 'Avanzada',
    symbol: RATING_TOKENS.avanzada.symbol,
    color: RATING_TOKENS.avanzada.color,
    textColor: RATING_TOKENS.avanzada.textColor,
    bgColor: RATING_TOKENS.avanzada.bgColor,
    borderColor: RATING_TOKENS.avanzada.borderColor,
    badgeClass:
      'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]',
  },
  proceso: {
    key: 'proceso',
    label: 'En Proceso de Mejora',
    shortLabel: 'En proceso',
    symbol: RATING_TOKENS.proceso.symbol,
    color: RATING_TOKENS.proceso.color,
    textColor: RATING_TOKENS.proceso.textColor,
    bgColor: RATING_TOKENS.proceso.bgColor,
    borderColor: RATING_TOKENS.proceso.borderColor,
    badgeClass:
      'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]',
  },
  prioritaria: {
    key: 'prioritaria',
    label: 'Requiere Mejoras Prioritarias',
    shortLabel: 'Prioritaria',
    symbol: RATING_TOKENS.prioritaria.symbol,
    color: RATING_TOKENS.prioritaria.color,
    textColor: RATING_TOKENS.prioritaria.textColor,
    bgColor: RATING_TOKENS.prioritaria.bgColor,
    borderColor: RATING_TOKENS.prioritaria.borderColor,
    badgeClass:
      'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
  },
  sin_dato: {
    key: 'sin_dato',
    label: 'Sin dato',
    shortLabel: 'Sin dato',
    symbol: RATING_TOKENS.sin_dato.symbol,
    color: RATING_TOKENS.sin_dato.color,
    textColor: RATING_TOKENS.sin_dato.textColor,
    bgColor: RATING_TOKENS.sin_dato.bgColor,
    borderColor: RATING_TOKENS.sin_dato.borderColor,
    badgeClass:
      'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]',
  },
};

// Única fuente de verdad (umbrales 75 / 55)
export function getRatingLevel(
  pct: number | null | undefined,
  evaluatedCount?: number | null
): RatingMeta {
  if (
    pct === null ||
    pct === undefined ||
    !Number.isFinite(pct) ||
    evaluatedCount === 0
  ) {
    return RATING_META_MAP.sin_dato;
  }
  if (pct >= 75) return RATING_META_MAP.avanzada;
  if (pct >= 55) return RATING_META_MAP.proceso;
  return RATING_META_MAP.prioritaria;
}

export function computeRating(
  pct: number | null | undefined,
  evaluatedCount?: number | null
): string {
  return getRatingLevel(pct, evaluatedCount).label;
}

export function getComplianceColor(
  pct: number | null | undefined,
  evaluatedCount?: number | null
): string {
  return getRatingLevel(pct, evaluatedCount).color;
}

export function getComplianceBgClass(
  pct: number | null | undefined,
  evaluatedCount?: number | null
): string {
  return getRatingLevel(pct, evaluatedCount).badgeClass;
}

export function getRatingMetaFromText(
  rating: string | null | undefined,
  pct?: number | null,
  evaluatedCount?: number | null
): RatingMeta {
  if (evaluatedCount === 0) return RATING_META_MAP.sin_dato;
  if (typeof pct === 'number' && Number.isFinite(pct)) {
    return getRatingLevel(pct, evaluatedCount);
  }
  const norm = (rating || '').trim().toLowerCase();
  if (!norm || norm.includes('sin dato') || norm.includes('sin valoraci')) {
    return RATING_META_MAP.sin_dato;
  }
  if (
    norm.includes('avanzad') ||
    norm.includes('adecuad') ||
    norm.includes('óptim') ||
    norm.includes('buen') ||
    norm.includes('alto')
  ) {
    return RATING_META_MAP.avanzada;
  }
  if (
    norm.includes('en proceso') ||
    norm.includes('proceso de mejora') ||
    norm.includes('básic') ||
    norm.includes('intermedi') ||
    norm.includes('aceptable') ||
    norm.includes('moderad') ||
    norm.includes('parcial')
  ) {
    return RATING_META_MAP.proceso;
  }
  return RATING_META_MAP.prioritaria;
}

export function getRatingBadgeClass(
  rating: string,
  pct?: number | null,
  evaluatedCount?: number | null
): string {
  return getRatingMetaFromText(rating, pct, evaluatedCount).badgeClass;
}

export function formatPercent(
  value: number | null | undefined,
  options?: { decimals?: 0 | 1; evaluatedCount?: number | null } | number
): string {
  const decimals =
    typeof options === 'number' ? options : (options?.decimals ?? 0);
  const evaluatedCount =
    typeof options === 'object' && options !== null
      ? options.evaluatedCount
      : undefined;

  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(value) ||
    evaluatedCount === 0
  ) {
    return 'Sin dato';
  }
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatCurrency(
  value: number | null | undefined,
  options?: { compact?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'Sin dato';
  }
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (options?.compact) {
    if (abs >= 1_000_000) {
      return `${sign}$${(abs / 1_000_000).toFixed(1).replace('.', ',')} M`;
    }
    if (abs >= 1_000) {
      return `${sign}$${(abs / 1_000).toFixed(1).replace('.', ',')} mil`;
    }
  }
  const intStr = Math.round(abs)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}$${intStr}`;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Sin fecha';
  const trimmed = dateStr.trim();
  if (!trimmed) return 'Sin fecha';
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];

  // Parse ISO YYYY-MM-DD safely without timezone shift
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const monthIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
    return `${parseInt(d, 10)} ${months[monthIdx]} ${y}`;
  }

  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(trimmed);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    const fullYear = y.length === 2 ? `20${y}` : y;
    const monthIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
    return `${parseInt(d, 10)} ${months[monthIdx]} ${fullYear}`;
  }

  return trimmed;
}

export function getShortDomainName(domain: string): string {
  const lower = domain.toLowerCase();
  if (lower.includes('agua')) return 'Agua';
  if (lower.includes('saneamiento')) return 'Saneamiento';
  if (lower.includes('residuo')) return 'Residuos';
  if (lower.includes('manos') || lower.includes('higiene')) return 'Higiene Manos';
  if (lower.includes('limpieza')) return 'Limpieza Amb.';
  if (lower.includes('energ')) return 'Energía y Amb.';
  if (lower.includes('gestión') || lower.includes('personal')) return 'Gestión y Pers.';
  return domain.length > 16 ? `${domain.slice(0, 15)}…` : domain;
}

export function getActionStatusMeta(status: ActionStatus | string): {
  label: string;
  symbol: '✓' | '◐' | '▲' | '○';
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  badgeClass: string;
  barColor: string;
  dotColor: string;
} {
  switch (status) {
    case 'Completado':
      return {
        ...ACTION_TOKENS.Completado,
        badgeClass:
          'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]',
        barColor: ACTION_TOKENS.Completado.color,
        dotColor: 'bg-[var(--rating-good)]',
      };
    case 'En curso':
      return {
        ...ACTION_TOKENS['En curso'],
        badgeClass:
          'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]',
        barColor: ACTION_TOKENS['En curso'].color,
        dotColor: 'bg-[var(--brand-accent)]',
      };
    case 'Retrasado':
      return {
        ...ACTION_TOKENS.Retrasado,
        badgeClass:
          'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
        barColor: ACTION_TOKENS.Retrasado.color,
        dotColor: 'bg-[var(--rating-low)]',
      };
    default:
      return {
        ...ACTION_TOKENS['No iniciado'],
        label: status || ACTION_TOKENS['No iniciado'].label,
        badgeClass:
          'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]',
        barColor: ACTION_TOKENS['No iniciado'].color,
        dotColor: 'bg-[var(--rating-nodata)]',
      };
  }
}

export function getIndicatorResultMeta(result: IndicatorResult | string): {
  label: string;
  symbol: '●' | '◐' | '○' | '–';
  badgeClass: string;
} {
  const norm = (result || '').toLowerCase();
  if (norm === 'cumple') {
    return {
      label: 'Cumple',
      symbol: RATING_TOKENS.avanzada.symbol,
      badgeClass:
        'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]',
    };
  }
  if (norm.includes('parcial')) {
    return {
      label: 'Parcial',
      symbol: RATING_TOKENS.proceso.symbol,
      badgeClass:
        'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]',
    };
  }
  if (norm.includes('no cumple')) {
    return {
      label: 'No cumple',
      symbol: RATING_TOKENS.prioritaria.symbol,
      badgeClass:
        'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
    };
  }
  return {
    label: result || 'No aplica',
    symbol: RATING_TOKENS.sin_dato.symbol,
    badgeClass:
      'bg-[var(--rating-nodata-bg)] text-[var(--rating-nodata-text)] border-[var(--rating-nodata-border)]',
  };
}

export function getRiskLevelMeta(score: number): {
  key: 'critico' | 'alto' | 'moderado' | 'bajo';
  label: string;
  symbol: '▲' | '!' | '◷' | '✓';
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  badgeClass: string;
  barColor: string;
} {
  if (score >= 15) {
    return {
      key: 'critico',
      ...RISK_TOKENS.critico,
      badgeClass:
        'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
      barColor: RISK_TOKENS.critico.color,
    };
  }
  if (score >= 10) {
    return {
      key: 'alto',
      ...RISK_TOKENS.alto,
      badgeClass:
        'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]',
      barColor: RISK_TOKENS.alto.color,
    };
  }
  if (score >= 5) {
    return {
      key: 'moderado',
      ...RISK_TOKENS.moderado,
      badgeClass:
        'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]',
      barColor: RISK_TOKENS.moderado.color,
    };
  }
  return {
    key: 'bajo',
    ...RISK_TOKENS.bajo,
    badgeClass:
      'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]',
    barColor: RISK_TOKENS.bajo.color,
  };
}

export function getMonitoringStatusMeta(
  status: MonitoringStatus | string | undefined
): {
  key: MonitoringStatus;
  label: string;
  symbol: '▲' | '!' | '◷' | '✓';
  color: string;
  textColor: string;
  bgColor: string;
  borderColor: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'critico':
      return {
        key: 'critico',
        ...MONITORING_TOKENS.critico,
        badgeClass:
          'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
        dotClass: 'bg-[var(--rating-low)]',
      };
    case 'alerta':
      return {
        key: 'alerta',
        ...MONITORING_TOKENS.alerta,
        badgeClass:
          'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]',
        dotClass: 'bg-[var(--rating-mid)]',
      };
    case 'en_seguimiento':
      return {
        key: 'en_seguimiento',
        ...MONITORING_TOKENS.en_seguimiento,
        badgeClass:
          'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]',
        dotClass: 'bg-[var(--brand-accent)]',
      };
    default:
      return {
        key: 'al_dia',
        ...MONITORING_TOKENS.al_dia,
        badgeClass:
          'bg-[var(--rating-good-bg)] text-[var(--rating-good-text)] border-[var(--rating-good-border)]',
        dotClass: 'bg-[var(--rating-good)]',
      };
  }
}

export function getAlertSeverityMeta(severity: AlertSeverity | string): {
  label: string;
  symbol: '▲' | '!' | '◷';
  badgeClass: string;
  borderClass: string;
} {
  switch (severity) {
    case 'critica':
      return {
        label: 'Crítica',
        symbol: '▲',
        badgeClass:
          'bg-[var(--rating-low-bg)] text-[var(--rating-low-text)] border-[var(--rating-low-border)]',
        borderClass: 'border-l-[var(--rating-low)]',
      };
    case 'alta':
      return {
        label: 'Alta',
        symbol: '!',
        badgeClass:
          'bg-[var(--rating-mid-bg)] text-[var(--rating-mid-text)] border-[var(--rating-mid-border)]',
        borderClass: 'border-l-[var(--rating-mid)]',
      };
    default:
      return {
        label: 'Media',
        symbol: '◷',
        badgeClass:
          'bg-[var(--brand-soft)] text-[var(--brand)] border-[var(--brand-border)]',
        borderClass: 'border-l-[var(--brand-accent)]',
      };
  }
}

export function getGpsSourceLabel(source: GpsSource | string | undefined): string {
  switch (source) {
    case 'pdf':
      return 'GPS directo del PDF';
    case 'corrected':
      return 'GPS verificado/corregido';
    case 'geocoded':
      return 'Geocodificado';
    default:
      return 'Sin coordenadas';
  }
}

export function formatCoords(
  lat: number | null | undefined,
  lng: number | null | undefined
): string {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    Number.isNaN(lat) ||
    Number.isNaN(lng)
  ) {
    return 'Sin GPS';
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function formatRelativeDateTime(
  dateStr: string | null | undefined
): string {
  if (!dateStr) return 'Reciente';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const FACILITY_ACRONYMS = new Set([
  'IMSS',
  'ISSSTE',
  'CIS',
  'UMAE',
  'HGO',
  'HNM',
  'HBC',
  'H.B.C.',
  'HRAEPY',
  'OPS',
  'OMS',
  'CDMX',
  'BCS',
  'II',
  'III',
  'IV',
]);

const FACILITY_LOWERCASE_WORDS = new Set([
  'de',
  'del',
  'la',
  'las',
  'el',
  'los',
  'y',
  'e',
  'con',
  'en',
  'a',
  'para',
  'por',
]);

const FACILITY_ABBREV_MAP: Record<string, string> = {
  dr: 'Dr.',
  'dr.': 'Dr.',
  dra: 'Dra.',
  'dra.': 'Dra.',
  cd: 'Cd.',
  'cd.': 'Cd.',
  son: 'Son.',
  'son.': 'Son.',
};

const FACILITY_ACCENT_FIXES: Record<string, string> = {
  basico: 'Básico',
  jesus: 'Jesús',
  nicolas: 'Nicolás',
  vazquez: 'Vázquez',
  alarcon: 'Alarcón',
  suarez: 'Suárez',
  maria: 'María',
  obregon: 'Obregón',
  pediatria: 'Pediatría',
  japones: 'Japonés',
  odilon: 'Odilón',
  casasus: 'Casasús',
  rodriguez: 'Rodríguez',
  martinez: 'Martínez',
  sanchez: 'Sánchez',
  cancun: 'Cancún',
  yucatan: 'Yucatán',
  peninsula: 'Península',
};

function formatSingleWord(word: string, isStart: boolean): string {
  if (!word) return word;

  // Preservar signos de apertura/cierre como comillas o paréntesis
  const match = /^([("«“'¿]*)(.*?)([)"»”'.,;:]*)$/.exec(word);
  if (!match) return word;
  const [, prefix, core, suffix] = match;
  if (!core) return word;

  const upperCore = core.toUpperCase();
  const fullUpper = `${core}${suffix}`.toUpperCase();

  // Siglas compuestas con puntos (ej. H.B.C.) o siglas simples (IMSS, CIS, UMAE)
  if (FACILITY_ACRONYMS.has(fullUpper)) {
    return `${prefix}${fullUpper}`;
  }
  if (FACILITY_ACRONYMS.has(upperCore)) {
    return `${prefix}${upperCore}${suffix}`;
  }

  // Palabras con guion interno (ej. HGO-HNM, Materno-Neonatal)
  if (core.includes('-')) {
    const parts = core
      .split('-')
      .map((part, idx) => formatSingleWord(part, isStart && idx === 0));
    return `${prefix}${parts.join('-')}${suffix}`;
  }

  const lowerCore = core.toLowerCase();
  const lowerWithDot = `${lowerCore}${suffix === '.' ? '.' : ''}`;

  // Abreviaturas conocidas (Dr., Dra., Cd., Son.)
  if (FACILITY_ABBREV_MAP[lowerWithDot]) {
    const restSuffix = suffix.startsWith('.') ? suffix.slice(1) : suffix;
    return `${prefix}${FACILITY_ABBREV_MAP[lowerWithDot]}${restSuffix}`;
  }

  // Conectores en minúscula (excepto al inicio o tras comilla/paréntesis)
  const startsClause = isStart || prefix.length > 0;
  if (!startsClause && FACILITY_LOWERCASE_WORDS.has(lowerCore)) {
    return `${prefix}${lowerCore}${suffix}`;
  }

  // Corrección de tildes frecuentes en nombres en mayúsculas
  if (FACILITY_ACCENT_FIXES[lowerCore]) {
    return `${prefix}${FACILITY_ACCENT_FIXES[lowerCore]}${suffix}`;
  }

  // Title Case estándar en español
  return `${prefix}${lowerCore.charAt(0).toUpperCase()}${lowerCore.slice(1)}${suffix}`;
}

/**
 * Normaliza la redacción de los nombres de establecimientos de salud
 * a Title Case estándar en español, preservando siglas médicas/institucionales.
 */
export function formatFacilityName(raw: string | null | undefined): string {
  if (!raw) return 'Sin nombre';
  let text = raw
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return 'Sin nombre';

  // Limpiar prefijos residuales de extracción (ej. "B. Hospital General...")
  text = text.replace(/^[A-Z]\.\s+(?=Hospital\b)/i, '');

  // Separar siglas/palabras pegadas por punto (ej. HGO-HNM.IMSS -> HGO-HNM IMSS, CD.OBREGON -> Cd. Obregón)
  text = text
    .replace(/\bHGO-HNM\.IMSS\b/gi, 'HGO-HNM IMSS')
    .replace(/\bCD\.OBREGON\.?/gi, 'Cd. Obregón,')
    .replace(/\bIMSS-\s*Bienestar\b/gi, 'IMSS-Bienestar');

  // Cerrar comillas sin cerrar
  const quoteCount = (text.match(/"/g) || []).length;
  if (quoteCount % 2 === 1) {
    text = `${text}"`;
  }

  const words = text.split(' ');
  const formatted = words.map((w, idx) => formatSingleWord(w, idx === 0));
  return formatted
    .join(' ')
    .replace(/\s+,/g, ',')
    .replace(/,\s*$/, '')
    .trim();
}

const TEXT_ACRONYMS = new Set([
  'IMSS',
  'ISSSTE',
  'OPS',
  'OMS',
  'WASH',
  'FIT',
  'EPP',
  'RPBI',
  'CIS',
  'UMAE',
  'MINSAL',
  'SEDES',
  'COFEPRIS',
  'CDMX',
  'BCS',
  'PDF',
  'GPS',
  'PVC',
  'LED',
  'UV',
]);

/**
 * Normaliza regiones/ciudades (ej. "TOLUCA" -> "Toluca", "CIUDAD VICTORIA" -> "Ciudad Victoria",
 * "Ciudad de Mexico" -> "Ciudad de México").
 */
export function formatRegionName(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .map((w, idx) => {
      const lower = w.toLowerCase();
      if (lower === 'mexico') return 'México';
      if (lower === 'yucatan') return 'Yucatán';
      if (lower === 'michoacan') return 'Michoacán';
      if (lower === 'nuevo' || lower === 'san' || lower === 'baja') {
        return lower.charAt(0).toUpperCase() + lower.slice(1);
      }
      if (lower === 'leon') return 'León';
      if (lower === 'potosi') return 'Potosí';
      if (lower === 'queretaro') return 'Querétaro';
      return formatSingleWord(w, idx === 0);
    })
    .join(' ');
}

/**
 * Normaliza textos escritos completamente en MAYÚSCULAS a formato oración en español,
 * preservando siglas técnicas/institucionales. Deja intactos los textos ya bien redactados.
 */
export function formatSentenceText(raw: string | null | undefined): string {
  if (!raw) return '';
  const text = raw.replace(/\s+/g, ' ').trim();
  if (text.length <= 5) return text;

  const letters = text.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) || [];
  if (letters.length < 5) return text;
  const upperCount = letters.filter((ch) => ch === ch.toUpperCase()).length;
  if (upperCount / letters.length < 0.65) {
    return text;
  }

  const lower = text.toLowerCase();
  // Capitalizar primera letra y letras tras punto seguido
  let sentence = lower.replace(/(^|[.!?]\s+)([a-záéíóúüñ])/g, (_, sep, ch) => {
    return `${sep}${ch.toUpperCase()}`;
  });

  // Restaurar siglas conocidas
  sentence = sentence.replace(/\b([a-z]{2,10})\b/gi, (word) => {
    const up = word.toUpperCase();
    return TEXT_ACRONYMS.has(up) ? up : word;
  });

  return sentence;
}
