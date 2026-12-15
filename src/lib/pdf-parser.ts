import crypto from 'node:crypto';
import { extractText } from 'unpdf';
import {
  ActionStatus,
  DomainScore,
  FacilityRecord,
  ImprovementAction,
  IndicatorEvaluation,
  IndicatorResult,
  MonitoringRecord,
  RiskAssessment,
  TeamMember,
  WASHFIT_DOMAINS,
} from './types';
import { computeRating } from '../components/ui/formatters';

const COUNTRY_MAP: Array<{ match: RegExp; country: string; code: string }> = [
  { match: /\b(arg|argentina)\b/i, country: 'Argentina', code: 'ARG' },
  { match: /\b(bol|bolivia)\b/i, country: 'Bolivia', code: 'BOL' },
  { match: /\b(gtm|guatemala)\b/i, country: 'Guatemala', code: 'GTM' },
  { match: /\b(hnd|honduras)\b/i, country: 'Honduras', code: 'HND' },
  { match: /\b(mex|m[eé]xico)\b/i, country: 'México', code: 'MEX' },
  { match: /\b(per|per[uú])\b/i, country: 'Perú', code: 'PER' },
  { match: /\b(slv|el salvador|salvador)\b/i, country: 'El Salvador', code: 'SLV' },
];

function detectCountry(text: string, filename: string): { country: string; countryCode: string } {
  // Prefer filename prefix like BOL-, MEX-, etc.
  const prefixMatch = filename.match(/^([A-Z]{3})[-_\s]/i);
  if (prefixMatch) {
    const code = prefixMatch[1].toUpperCase();
    const found = COUNTRY_MAP.find((c) => c.code === code);
    if (found) return { country: found.country, countryCode: found.code };
  }

  for (const item of COUNTRY_MAP) {
    if (item.match.test(text) || item.match.test(filename)) {
      return { country: item.country, countryCode: item.code };
    }
  }
  return { country: 'No especificado', countryCode: 'N/A' };
}

function slugifyId(countryCode: string, name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${countryCode.toLowerCase()}-${clean || crypto.randomUUID().slice(0, 8)}`;
}

function stripBrowserPrintNoise(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/https?:\/\/wash-fit[^\s\n]*/gi, ' ')
    .replace(/\babout:blank\b/gi, ' ')
    .replace(/P[aá]gina\s+\d+\s+de\s+\d+/gi, ' ')
    .replace(/\b\d{1,2}\/\d{1,2}\/\d{2},\s*\d{1,2}:\d{2}(?:\s*[ap]\.?\s*m\.?)?/gi, ' ');
}

function normalizeDateToIso(raw: string): string {
  const s = (raw || '').trim().replace(/(\d)\s+(\d)/g, '$1$2').replace(/\s*\/\s*/g, '/');
  if (!s) return '';
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  return s;
}

function normalizeResult(raw: string): IndicatorResult {
  const s = raw.toLowerCase();
  if (s.includes('parcial')) return 'Parcial';
  if (s.includes('no cumple')) return 'No cumple';
  if (s.includes('cumple')) return 'Cumple';
  return 'No aplica';
}

function normalizeActionStatus(raw: string): ActionStatus {
  const s = raw.toLowerCase();
  if (s.includes('complet')) return 'Completado';
  if (s.includes('retras') || s.includes('atras')) return 'Retrasado';
  if (s.includes('curso') || s.includes('progres')) return 'En curso';
  return 'No iniciado';
}

function extractFieldAfterLabel(section: string, label: string, nextLabels: string[]): string {
  const idx = section.indexOf(label);
  if (idx < 0) return '';
  const after = section.slice(idx + label.length).replace(/^\s*[:\n\r]+/, '');
  let end = after.length;
  for (const next of nextLabels) {
    const nIdx = after.indexOf(next);
    if (nIdx > 0 && nIdx < end) end = nIdx;
  }
  return after.slice(0, end).replace(/\s+/g, ' ').trim();
}

function matchDomainStart(line: string): string | null {
  const trimmed = line.trim();
  for (const d of WASHFIT_DOMAINS) {
    if (trimmed.toLowerCase().startsWith(d.toLowerCase())) {
      return d;
    }
  }
  return null;
}

function parseDomainsSummary(summarySection: string): DomainScore[] {
  const domains: DomainScore[] = [];
  for (const domainName of WASHFIT_DOMAINS) {
    const escaped = domainName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const re = new RegExp(`${escaped}\\s+(\\d+)\\s+(\\d+)\\s+(\\d+(?:[.,]\\d+)?)\\s+(\\d+(?:[.,]\\d+)?)%`, 'i');
    const m = summarySection.match(re);
    if (m) {
      domains.push({
        domain: domainName,
        totalIndicators: Number(m[1]),
        evaluatedIndicators: Number(m[2]),
        pointsAchieved: Number(m[3].replace(',', '.')),
        compliancePct: Number(m[4].replace(',', '.')),
      });
    } else {
      domains.push({
        domain: domainName,
        totalIndicators: 0,
        evaluatedIndicators: 0,
        pointsAchieved: 0,
        compliancePct: 0,
      });
    }
  }
  return domains;
}

function parseStep2Indicators(section: string): IndicatorEvaluation[] {
  const results: IndicatorEvaluation[] = [];
  const normalized = section.replace(/\r/g, '');
  const domainAlternation = WASHFIT_DOMAINS.map((d) =>
    d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  ).join('|');
  const rowRegex = new RegExp(
    `(${domainAlternation})\\s+([\\s\\S]*?)\\s+(Cumple\\s+Parcialmente|No\\s+Cumple|Cumple|Sin\\s+puntaje,\\s+con\\s+justificaci[oó]n|No\\s+aplica)\\s+([\\s\\S]*?)(?=(?:\\n(?:${domainAlternation})\\s)|$)`,
    'gi'
  );

  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = rowRegex.exec(normalized)) !== null && idx < 120) {
    const rawDomain = match[1].replace(/\s+/g, ' ').trim();
    const canonicalDomain =
      WASHFIT_DOMAINS.find((d) => d.toLowerCase() === rawDomain.toLowerCase()) || rawDomain;
    const indicator = match[2].replace(/\s+/g, ' ').trim();
    const result = normalizeResult(match[3]);
    const findings = match[4].replace(/\s+/g, ' ').trim().slice(0, 600);
    if (indicator.length > 8) {
      idx += 1;
      results.push({
        domain: canonicalDomain,
        indicator,
        result,
        findings,
      });
    }
  }
  return results;
}

function parseStep3Risks(section: string): RiskAssessment[] {
  const risks: RiskAssessment[] = [];
  const normalized = section.replace(/\r/g, '');
  const riskScoreRegex = /(\d{1,2})\s+(\d{1,2})\s+(\d{1,2})\s*·\s*(Alto|Medio|Bajo|Cr[ií]tico)/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = riskScoreRegex.exec(normalized)) !== null && idx < 120) {
    const chunk = normalized.slice(lastIndex, match.index).trim();
    lastIndex = match.index + match[0].length;
    const severity = Number(match[1]);
    const probability = Number(match[2]);
    const riskScore = Number(match[3]);

    // Find domain at start of chunk
    let domain = 'Agua';
    let rest = chunk;
    for (const d of WASHFIT_DOMAINS) {
      const escaped = d.replace(/\s+/g, '\\s+');
      const dRe = new RegExp(`(?:^|\\n)\\s*(${escaped})\\s+([\\s\\S]*)$`, 'i');
      const dm = chunk.match(dRe);
      if (dm) {
        domain = d;
        rest = dm[2].trim();
        break;
      }
    }

    // Split by situation result marker
    const resMatch = rest.match(/(No\s+Cumple|Cumple\s+Parcialmente|Cumple)/i);
    let indicator = rest;
    let situationResult = 'No cumple';
    let problemAndRisks = '';
    if (resMatch && resMatch.index !== undefined) {
      indicator = rest.slice(0, resMatch.index).replace(/\s+/g, ' ').trim();
      situationResult = resMatch[1].replace(/\s+/g, ' ').trim();
      problemAndRisks = rest.slice(resMatch.index + resMatch[0].length).trim();
    }

    const bulletIdx = problemAndRisks.indexOf('•');
    const problem =
      bulletIdx >= 0
        ? problemAndRisks.slice(0, bulletIdx).replace(/\s+/g, ' ').trim()
        : problemAndRisks.replace(/\s+/g, ' ').trim();
    const associatedRisks =
      bulletIdx >= 0 ? problemAndRisks.slice(bulletIdx).replace(/\s+/g, ' ').trim() : '';

    if (indicator.length > 5) {
      idx += 1;
      risks.push({
        domain,
        indicator: indicator.slice(0, 350),
        situationResult,
        problem: problem.slice(0, 500),
        associatedRisks: associatedRisks.slice(0, 500),
        severity,
        probability,
        riskScore,
      });
    }
  }
  return risks;
}

function parseStep4Actions(section: string, facilityId: string): ImprovementAction[] {
  const actions: ImprovementAction[] = [];
  const normalized = section.replace(/\r/g, '');
  // Match date range + cost + status pattern: DD/MM/YYYY DD/MM/YYYY <cost> <status>
  const rowEndRegex =
    /(\d{2}\/\d{2}\/\d{4}|—|-)\s+(\d{2}\/\d{2}\/\d{4}|—|-)\s+([0-9.,]+|—|-)?\s*(No\s+Iniciado|En\s+Curso|En\s+progreso|Completado|Retrasado|Atrasado)/gi;

  let lastIndex = 0;
  let currentDomain = 'Agua';
  let currentIndicator = '';
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = rowEndRegex.exec(normalized)) !== null && idx < 200) {
    const chunk = normalized.slice(lastIndex, match.index).trim();
    lastIndex = match.index + match[0].length;

    const startDate = match[1] === '—' || match[1] === '-' ? '' : normalizeDateToIso(match[1]);
    const endDate = match[2] === '—' || match[2] === '-' ? '' : normalizeDateToIso(match[2]);
    const rawCost = (match[3] || '').trim();
    const costNumeric =
      rawCost && rawCost !== '—' && rawCost !== '-'
        ? Number(rawCost.replace(/,/g, '')) || 0
        : 0;
    const status = normalizeActionStatus(match[4]);

    // Update currentDomain if chunk begins with a known domain
    for (const d of WASHFIT_DOMAINS) {
      const escaped = d.replace(/\s+/g, '\\s+');
      const re = new RegExp(`(?:^|\\n)\\s*(${escaped})\\s+`, 'i');
      if (re.test(chunk)) {
        currentDomain = d;
        const indMatch = chunk.match(new RegExp(`${escaped}\\s+([\\s\\S]{10,240}?)(?:No\\s+Cumple|Cumple\\s+Parcialmente|Riesgo:)`, 'i'));
        if (indMatch) {
          currentIndicator = indMatch[1].replace(/\s+/g, ' ').trim();
        }
        break;
      }
    }

    // Extract bulleted segments for action/resources/responsibles
    const bullets = chunk
      .split('•')
      .map((b) => b.replace(/\s+/g, ' ').trim())
      .filter((b) => b.length > 2);

    const actionText = bullets.length > 0 ? bullets[0] : chunk.replace(/\s+/g, ' ').trim().slice(-240);
    const resources = bullets.length > 1 ? bullets.slice(1, Math.min(3, bullets.length)).join('; ') : '';
    const responsibles = bullets.length > 2 ? bullets.slice(-1)[0] : '';

    if (actionText && actionText.length > 3) {
      idx += 1;
      actions.push({
        id: `${facilityId}-act-${idx}`,
        facilityId,
        domain: currentDomain,
        indicator: currentIndicator,
        problem: '',
        action: actionText.slice(0, 400),
        resources: resources.slice(0, 300),
        responsibles: responsibles.slice(0, 200),
        startDate,
        endDate,
        cost: costNumeric > 0 ? `USD ${costNumeric}` : '',
        costNumeric,
        status,
        progressPct: status === 'Completado' ? 100 : status === 'En curso' ? 50 : 0,
      });
    }
  }

  return actions;
}

function parseStep5Monitoring(section: string, facilityId: string, evalDate: string): MonitoringRecord[] {
  const records: MonitoringRecord[] = [];
  // Exclude the 8-column "Historial de revisiones" sub-table (duplicates Paso 5 in different column order)
  const histIdx = section.search(/Historial\s+de\s+revisiones/i);
  const mainSection = histIdx >= 0 ? section.slice(0, histIdx) : section;
  const normalized = stripBrowserPrintNoise(mainSection);
  const changeRegex =
    /(No\s+ha\s+cambiado|Ha\s+mejorado|Ha\s+empeorado|Mejor[oó]|Empeor[oó]|Parcialmente\s+implementado|Implementado|En\s+progreso)/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = changeRegex.exec(normalized)) !== null && idx < 100) {
    const before = normalized.slice(lastIndex, match.index).trim();
    const afterStart = match.index + match[0].length;
    // Look ahead up to 500 chars or next domain header
    const afterSlice = normalized.slice(afterStart, afterStart + 500);
    const nextDateMatch = afterSlice.match(/(\d{2}\/\d{2}\/\d{4})/);
    const nextReviewDate = nextDateMatch ? normalizeDateToIso(nextDateMatch[1]) : '';
    const correctiveMeasures = nextDateMatch
      ? afterSlice.slice(0, nextDateMatch.index).replace(/\s+/g, ' ').trim()
      : afterSlice.split('\n')[0].replace(/\s+/g, ' ').trim();

    let domain = 'Agua';
    for (const d of WASHFIT_DOMAINS) {
      if (before.toLowerCase().includes(d.toLowerCase())) {
        domain = d;
        break;
      }
    }

    lastIndex = afterStart + (nextDateMatch && nextDateMatch.index ? nextDateMatch.index + 10 : 80);

    const actionPart = before.replace(/\s+/g, ' ').trim().slice(-300);
    // Guard against residual "Historial de revisiones" rows if heading was missing
    if (/Pr[oó]xima:/i.test(actionPart) || /Del\s+Plan\s+de\s+mejora:/i.test(correctiveMeasures)) {
      continue;
    }

    if (actionPart.length > 5) {
      idx += 1;
      records.push({
        id: `${facilityId}-mon-${idx}`,
        facilityId,
        domain,
        indicator: '',
        actionInFollowUp: actionPart.replace(/^•\s*/, ''),
        change: match[1].replace(/\s+/g, ' ').trim(),
        correctiveMeasures: correctiveMeasures === '—' || correctiveMeasures === '-' ? '' : correctiveMeasures.slice(0, 400),
        nextReviewDate,
        comments: '',
        recordedAt: evalDate || new Date().toISOString().slice(0, 10),
      });
    }
  }
  return records;
}

export async function parseWashfitPdfBuffer(
  buffer: Buffer,
  fileName: string
): Promise<FacilityRecord> {
  const uint8 = new Uint8Array(buffer);
  const extracted = await extractText(uint8, { mergePages: true });
  const text = stripBrowserPrintNoise(extracted.text || '');

  if (text.trim().length < 50) {
    throw new Error(
      'No se pudo extraer texto legible del PDF. Verifique que sea un reporte WASH FIT generado digitalmente (no escaneado).'
    );
  }

  // Locate main sections
  const idxPaso1 = text.indexOf('Paso 1:');
  const idxPaso2 = text.indexOf('Paso 2:');
  const idxPaso3 = text.indexOf('Paso 3:');
  const idxPaso4 = text.indexOf('Paso 4:');
  const idxPaso5 = text.indexOf('Paso 5:');
  const idxResumen = text.lastIndexOf('\nResumen\n') >= 0
    ? text.lastIndexOf('\nResumen\n')
    : text.lastIndexOf('Cobertura:');

  const headerText = text.slice(0, idxPaso1 >= 0 ? idxPaso1 : 400);
  const paso1Text = text.slice(
    idxPaso1 >= 0 ? idxPaso1 : 0,
    idxPaso2 >= 0 ? idxPaso2 : Math.min(text.length, 3000)
  );
  const paso2Text =
    idxPaso2 >= 0
      ? text.slice(idxPaso2, idxPaso3 >= 0 ? idxPaso3 : idxResumen >= 0 ? idxResumen : text.length)
      : '';
  const paso3Text =
    idxPaso3 >= 0
      ? text.slice(idxPaso3, idxPaso4 >= 0 ? idxPaso4 : idxResumen >= 0 ? idxResumen : text.length)
      : '';
  const paso4Text =
    idxPaso4 >= 0
      ? text.slice(idxPaso4, idxPaso5 >= 0 ? idxPaso5 : idxResumen >= 0 ? idxResumen : text.length)
      : '';
  const paso5Text =
    idxPaso5 >= 0
      ? text.slice(idxPaso5, idxResumen >= 0 ? idxResumen : text.length)
      : '';
  const resumenText = idxResumen >= 0 ? text.slice(idxResumen) : text.slice(-2500);

  // Header dates
  const genMatch = headerText.match(/Generado:\s*([0-9/]+(?:,\s*[0-9:]+)?)/i);
  const evalMatch = headerText.match(/Evaluaci[oó]n:\s*([0-9/-]+)/i);
  const generatedDate = genMatch ? normalizeDateToIso(genMatch[1].split(',')[0]) : new Date().toISOString().slice(0, 10);
  const evaluationDate = evalMatch ? normalizeDateToIso(evalMatch[1]) : generatedDate;

  // Paso 1 fields
  const name =
    extractFieldAfterLabel(paso1Text, 'Nombre', ['Ciudad / país', 'Nivel', 'Tipo / ámbito']) ||
    fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
  const cityCountry = extractFieldAfterLabel(paso1Text, 'Ciudad / país', [
    'Nivel',
    'Tipo / ámbito',
    'Población',
  ]);
  const level = extractFieldAfterLabel(paso1Text, 'Nivel', ['Tipo / ámbito', 'Población', 'Coordenadas']);
  const typeScope = extractFieldAfterLabel(paso1Text, 'Tipo / ámbito', ['Población', 'Coordenadas']);
  const coordsRaw = extractFieldAfterLabel(paso1Text, 'Coordenadas', [
    'Grupos etarios',
    'Mapa de referencia',
    'Equipo implementador',
  ]);
  const coordsMatch = coordsRaw.match(/(-?\d{1,3}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  const latitude = coordsMatch ? Number(coordsMatch[1]) : null;
  const longitude = coordsMatch ? Number(coordsMatch[2]) : null;
  const gpsSource = latitude !== null && longitude !== null ? 'pdf' : 'none';
  const summaryNotes = extractFieldAfterLabel(paso1Text, 'Resumen y conclusiones registrados', [
    'Leaflet',
    'Evidencias fotográficas',
    'Paso 2:',
  ]);

  const region = cityCountry.includes('/') ? cityCountry.split('/')[0].trim() : cityCountry;
  const { country, countryCode } = detectCountry(cityCountry || paso1Text, fileName);
  const facilityType = level || typeScope || 'Establecimiento de salud';
  const facilityId = slugifyId(countryCode, name);

  // Team members (best effort)
  const team: TeamMember[] = [];
  const teamIdx = paso1Text.indexOf('Equipo implementador');
  if (teamIdx >= 0) {
    const teamBlock = paso1Text.slice(teamIdx, paso1Text.indexOf('Resumen y conclusiones') > teamIdx ? paso1Text.indexOf('Resumen y conclusiones') : undefined);
    const emailMatches = teamBlock.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    const lines = teamBlock
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('Equipo implementador') && !l.startsWith('Nombre Cargo'));
    if (lines.length > 0) {
      team.push({
        name: lines[0].slice(0, 120),
        role: lines[1]?.slice(0, 120) || 'Equipo WASH FIT',
        responsibility: 'Implementación WASH FIT',
        email: emailMatches[0] || '',
      });
    }
  }

  // Resumen metrics
  const covMatch = resumenText.match(
    /Cobertura:\s*(\d+)\s*\/\s*(\d+)\s*indicadores\s*evaluados\s*\((\d+(?:[.,]\d+)?)%\)/i
  );
  const compMatch = resumenText.match(/Cumplimiento\s*global:\s*(\d+(?:[.,]\d+)?)%/i);

  const evaluatedIndicators = covMatch ? Number(covMatch[1]) : 0;
  const totalIndicators = covMatch ? Number(covMatch[2]) : 88;
  const coveragePct = covMatch ? Number(covMatch[3].replace(',', '.')) : 0;
  const globalCompliancePct = compMatch ? Number(compMatch[1].replace(',', '.')) : 0;
  const rating = computeRating(globalCompliancePct, evaluatedIndicators);

  const domains = parseDomainsSummary(resumenText);
  const indicators = parseStep2Indicators(paso2Text);
  const risks = parseStep3Risks(paso3Text);
  const actions = parseStep4Actions(paso4Text, facilityId);
  const monitoring = parseStep5Monitoring(paso5Text, facilityId, evaluationDate);

  // Keep domainStart helper referenced to avoid unused lint warnings
  void matchDomainStart;

  return {
    id: facilityId,
    sourceFile: fileName,
    name,
    country,
    countryCode,
    region,
    facilityType,
    evaluationDate,
    generatedDate,
    latitude,
    longitude,
    gpsSource,
    gpsNote: '',
    team,
    summaryNotes,
    coveragePct,
    evaluatedIndicators,
    totalIndicators,
    globalCompliancePct,
    rating,
    domains,
    indicators,
    risks,
    actions,
    monitoring,
    complianceHistory: [
      {
        date: evaluationDate,
        globalCompliancePct,
        coveragePct,
        source: fileName,
        notes: rating,
      },
    ],
  };
}
