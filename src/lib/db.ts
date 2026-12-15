import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  formatFacilityName,
  formatRegionName,
  formatSentenceText,
} from '../components/ui/formatters';
import {
  ActionStatus,
  ActionsListResponse,
  ActivityEventType,
  ActivityLogEntry,
  ActivityLogResponse,
  AlertSeverity,
  ComplianceSnapshot,
  CountryComparison,
  CriticalGap,
  DashboardResponse,
  DomainAverage,
  DomainScore,
  FacilityDetail,
  FacilityRecord,
  FacilitySummary,
  GpsSource,
  ImprovementAction,
  IndicatorEvaluation,
  IndicatorResult,
  MonitoringAlert,
  MonitoringCenterResponse,
  MonitoringListResponse,
  MonitoringMapPoint,
  MonitoringRecord,
  MonitoringStatus,
  ReevaluateIndicatorPayload,
  ReevaluateIndicatorResponse,
  SeedPayload,
  TeamMember,
  WASHFIT_DOMAINS,
} from './types';
import { computeRating, getRatingLevel } from '../components/ui/formatters';

let dbInstance: DatabaseSync | null = null;
let initializedSchema = false;

function resolveDbPath(): string {
  const localDir = path.join(process.cwd(), 'data');
  const localPath = path.join(localDir, 'washfit.db');
  const isVercel = Boolean(process.env.VERCEL);

  if (!isVercel) {
    try {
      fs.mkdirSync(localDir, { recursive: true });
      const probe = path.join(localDir, '.write-probe');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return localPath;
    } catch {
      // Fallback to tmp
    }
  }

  const tmpPath = path.join(os.tmpdir(), 'washfit.db');
  if (!fs.existsSync(tmpPath) && fs.existsSync(localPath)) {
    try {
      fs.copyFileSync(localPath, tmpPath);
    } catch {
      // Ignore copy errors and create fresh DB in tmp
    }
  }
  return tmpPath;
}

function initSchema(db: DatabaseSync): void {
  if (initializedSchema) return;

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      source_file TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      country_code TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT '',
      facility_type TEXT NOT NULL DEFAULT '',
      evaluation_date TEXT NOT NULL DEFAULT '',
      generated_date TEXT NOT NULL DEFAULT '',
      latitude REAL,
      longitude REAL,
      gps_source TEXT NOT NULL DEFAULT 'none',
      gps_note TEXT NOT NULL DEFAULT '',
      team_json TEXT NOT NULL DEFAULT '[]',
      summary_notes TEXT NOT NULL DEFAULT '',
      coverage_pct REAL NOT NULL DEFAULT 0,
      evaluated_indicators INTEGER NOT NULL DEFAULT 0,
      total_indicators INTEGER NOT NULL DEFAULT 0,
      global_compliance_pct REAL NOT NULL DEFAULT 0,
      rating TEXT NOT NULL DEFAULT '',
      domains_json TEXT NOT NULL DEFAULT '[]',
      previous_versions_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS indicators (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      indicator TEXT NOT NULL,
      result TEXT NOT NULL,
      findings TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS risks (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      indicator TEXT NOT NULL,
      situation_result TEXT NOT NULL DEFAULT '',
      problem TEXT NOT NULL DEFAULT '',
      associated_risks TEXT NOT NULL DEFAULT '',
      severity REAL NOT NULL DEFAULT 0,
      probability REAL NOT NULL DEFAULT 0,
      risk_score REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS actions (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      indicator TEXT NOT NULL DEFAULT '',
      problem TEXT NOT NULL DEFAULT '',
      action TEXT NOT NULL,
      resources TEXT NOT NULL DEFAULT '',
      responsibles TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      cost TEXT NOT NULL DEFAULT '',
      cost_numeric REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'No iniciado',
      progress_pct INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS monitoring (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      domain TEXT NOT NULL,
      indicator TEXT NOT NULL DEFAULT '',
      action_in_follow_up TEXT NOT NULL DEFAULT '',
      change_observed TEXT NOT NULL DEFAULT '',
      corrective_measures TEXT NOT NULL DEFAULT '',
      next_review_date TEXT NOT NULL DEFAULT '',
      comments TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL,
      updated_compliance_pct REAL,
      FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS compliance_history (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      recorded_date TEXT NOT NULL,
      global_compliance_pct REAL NOT NULL,
      coverage_pct REAL NOT NULL,
      source TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL DEFAULT '',
      facility_name TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      actor TEXT NOT NULL DEFAULT 'Equipo WASH FIT',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_indicators_facility ON indicators(facility_id);
    CREATE INDEX IF NOT EXISTS idx_risks_facility ON risks(facility_id);
    CREATE INDEX IF NOT EXISTS idx_actions_facility ON actions(facility_id);
    CREATE INDEX IF NOT EXISTS idx_actions_status ON actions(status);
    CREATE INDEX IF NOT EXISTS idx_monitoring_facility ON monitoring(facility_id);
    CREATE INDEX IF NOT EXISTS idx_history_facility ON compliance_history(facility_id);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_log(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_facility ON activity_log(facility_id);
  `);

  // Ensure GPS columns exist if migrating from an older DB file
  const cols = db.prepare('PRAGMA table_info(facilities)').all() as Array<{ name: string }>;
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has('latitude')) {
    db.exec('ALTER TABLE facilities ADD COLUMN latitude REAL');
  }
  if (!colNames.has('longitude')) {
    db.exec('ALTER TABLE facilities ADD COLUMN longitude REAL');
  }
  if (!colNames.has('gps_source')) {
    db.exec("ALTER TABLE facilities ADD COLUMN gps_source TEXT NOT NULL DEFAULT 'none'");
  }
  if (!colNames.has('gps_note')) {
    db.exec("ALTER TABLE facilities ADD COLUMN gps_note TEXT NOT NULL DEFAULT ''");
  }

  initializedSchema = true;
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    const dbPath = resolveDbPath();
    dbInstance = new DatabaseSync(dbPath);
    initSchema(dbInstance);
  }
  ensureSeeded(dbInstance);
  return dbInstance;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function parseFlexibleDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const s = dateStr.trim();
  if (!s) return null;

  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const d = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const dmyMatch = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmyMatch) {
    const year = Number(dmyMatch[3]) < 100 ? 2000 + Number(dmyMatch[3]) : Number(dmyMatch[3]);
    const d = new Date(year, Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getDaysOverdue(dateStr: string | null | undefined): number {
  const end = parseFlexibleDate(dateStr);
  if (!end) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = today.getTime() - end.getTime();
  return diffMs > 0 ? Math.floor(diffMs / 86_400_000) : 0;
}

export function isActionOverdue(action: Pick<ImprovementAction, 'status' | 'endDate'>): boolean {
  if (action.status === 'Completado') return false;
  if (action.status === 'Retrasado') return true;
  return getDaysOverdue(action.endDate) > 0;
}

function normalizeStatus(status: string | undefined): ActionStatus {
  const s = (status || '').trim().toLowerCase();
  if (s.includes('complet') || s.includes('finaliz') || s.includes('cerrad')) return 'Completado';
  if (s.includes('retras') || s.includes('atras') || s.includes('vencid')) return 'Retrasado';
  if (s.includes('curso') || s.includes('progres') || s.includes('ejecuc')) return 'En curso';
  return 'No iniciado';
}

function normalizeGpsSource(source: unknown, lat: number | null, lng: number | null): GpsSource {
  if (source === 'pdf' || source === 'geocoded' || source === 'corrected' || source === 'none') {
    return source;
  }
  return lat !== null && lng !== null ? 'pdf' : 'none';
}

function computeMonitoringStatus(params: {
  globalCompliancePct: number;
  evaluatedIndicators?: number;
  delayedActions: number;
  criticalRisksCount: number;
  maxDaysOverdue: number;
  totalActions: number;
  completedActions: number;
}): MonitoringStatus {
  const level = getRatingLevel(params.globalCompliancePct, params.evaluatedIndicators);
  if (
    level.key === 'prioritaria' ||
    params.delayedActions >= 8 ||
    params.criticalRisksCount >= 18 ||
    params.maxDaysOverdue >= 120
  ) {
    return 'critico';
  }
  if (
    level.key === 'proceso' ||
    params.delayedActions >= 1 ||
    params.criticalRisksCount >= 8
  ) {
    return 'alerta';
  }
  if (params.totalActions > params.completedActions || params.globalCompliancePct < 88) {
    return 'en_seguimiento';
  }
  return 'al_dia';
}

export function recordActivity(
  db: DatabaseSync,
  entry: {
    facilityId?: string;
    facilityName?: string;
    country?: string;
    eventType: ActivityEventType;
    title: string;
    detail?: string;
    actor?: string;
    createdAt?: string;
  }
): ActivityLogEntry {
  const id = `actlog-${crypto.randomUUID().slice(0, 10)}`;
  const createdAt = entry.createdAt || new Date().toISOString();
  const actor = entry.actor || 'Equipo WASH FIT';
  db.prepare(`
    INSERT INTO activity_log (
      id, facility_id, facility_name, country, event_type, title, detail, actor, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.facilityId || '',
    entry.facilityName || '',
    entry.country || '',
    entry.eventType,
    entry.title,
    entry.detail || '',
    actor,
    createdAt
  );

  return {
    id,
    facilityId: entry.facilityId || '',
    facilityName: entry.facilityName || '',
    country: entry.country || '',
    eventType: entry.eventType,
    title: entry.title,
    detail: entry.detail || '',
    actor,
    createdAt,
  };
}

export function upsertFacility(
  db: DatabaseSync,
  facility: FacilityRecord,
  options?: { logImport?: boolean; actor?: string }
): void {
  const now = new Date().toISOString();
  const facilityId = facility.id || crypto.randomUUID();
  const lat =
    typeof facility.latitude === 'number' && !Number.isNaN(facility.latitude)
      ? facility.latitude
      : null;
  const lng =
    typeof facility.longitude === 'number' && !Number.isNaN(facility.longitude)
      ? facility.longitude
      : null;
  const gpsSource = normalizeGpsSource(facility.gpsSource, lat, lng);
  const gpsNote = facility.gpsNote || '';

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO facilities (
        id, source_file, name, country, country_code, region, facility_type,
        evaluation_date, generated_date, latitude, longitude, gps_source, gps_note,
        team_json, summary_notes,
        coverage_pct, evaluated_indicators, total_indicators,
        global_compliance_pct, rating, domains_json, previous_versions_json,
        created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?
      )
      ON CONFLICT(id) DO UPDATE SET
        source_file = excluded.source_file,
        name = excluded.name,
        country = excluded.country,
        country_code = excluded.country_code,
        region = excluded.region,
        facility_type = excluded.facility_type,
        evaluation_date = excluded.evaluation_date,
        generated_date = excluded.generated_date,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        gps_source = excluded.gps_source,
        gps_note = excluded.gps_note,
        team_json = excluded.team_json,
        summary_notes = excluded.summary_notes,
        coverage_pct = excluded.coverage_pct,
        evaluated_indicators = excluded.evaluated_indicators,
        total_indicators = excluded.total_indicators,
        global_compliance_pct = excluded.global_compliance_pct,
        rating = excluded.rating,
        domains_json = excluded.domains_json,
        previous_versions_json = excluded.previous_versions_json,
        updated_at = excluded.updated_at
    `).run(
      facilityId,
      facility.sourceFile || '',
      facility.name || 'Sin nombre',
      facility.country || 'No especificado',
      facility.countryCode || 'N/A',
      facility.region || '',
      facility.facilityType || 'Establecimiento de salud',
      facility.evaluationDate || '',
      facility.generatedDate || '',
      lat,
      lng,
      gpsSource,
      gpsNote,
      JSON.stringify(facility.team || []),
      facility.summaryNotes || '',
      Number(facility.coveragePct) || 0,
      Number(facility.evaluatedIndicators) || 0,
      Number(facility.totalIndicators) || 0,
      Number(facility.globalCompliancePct) || 0,
      computeRating(
        Number(facility.globalCompliancePct) || 0,
        Number(facility.evaluatedIndicators) || 0
      ),
      JSON.stringify(facility.domains || []),
      JSON.stringify(facility.previousVersions || []),
      now,
      now
    );

    db.prepare('DELETE FROM indicators WHERE facility_id = ?').run(facilityId);
    db.prepare('DELETE FROM risks WHERE facility_id = ?').run(facilityId);
    db.prepare('DELETE FROM actions WHERE facility_id = ?').run(facilityId);
    db.prepare('DELETE FROM monitoring WHERE facility_id = ?').run(facilityId);

    const insertIndicator = db.prepare(`
      INSERT INTO indicators (id, facility_id, domain, indicator, result, findings)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    (facility.indicators || []).forEach((ind, idx) => {
      insertIndicator.run(
        ind.id || `${facilityId}-ind-${idx + 1}`,
        facilityId,
        ind.domain || '',
        ind.indicator || '',
        ind.result || 'No aplica',
        ind.findings || ''
      );
    });

    const insertRisk = db.prepare(`
      INSERT INTO risks (
        id, facility_id, domain, indicator, situation_result,
        problem, associated_risks, severity, probability, risk_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    (facility.risks || []).forEach((r, idx) => {
      insertRisk.run(
        r.id || `${facilityId}-risk-${idx + 1}`,
        facilityId,
        r.domain || '',
        r.indicator || '',
        r.situationResult || '',
        r.problem || '',
        r.associatedRisks || '',
        Number(r.severity) || 0,
        Number(r.probability) || 0,
        Number(r.riskScore) || 0
      );
    });

    const insertAction = db.prepare(`
      INSERT INTO actions (
        id, facility_id, domain, indicator, problem, action, resources,
        responsibles, start_date, end_date, cost, cost_numeric,
        status, progress_pct, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    (facility.actions || []).forEach((a, idx) => {
      const normalizedStatus = normalizeStatus(a.status);
      const progress =
        typeof a.progressPct === 'number'
          ? a.progressPct
          : normalizedStatus === 'Completado'
            ? 100
            : normalizedStatus === 'En curso'
              ? 50
              : 0;
      insertAction.run(
        a.id || `${facilityId}-act-${idx + 1}`,
        facilityId,
        a.domain || '',
        a.indicator || '',
        a.problem || '',
        a.action || '',
        a.resources || '',
        a.responsibles || '',
        a.startDate || '',
        a.endDate || '',
        a.cost || '',
        Number(a.costNumeric) || 0,
        normalizedStatus,
        Math.max(0, Math.min(100, Math.round(progress))),
        now,
        now
      );
    });

    const insertMonitoring = db.prepare(`
      INSERT INTO monitoring (
        id, facility_id, domain, indicator, action_in_follow_up,
        change_observed, corrective_measures, next_review_date,
        comments, recorded_at, updated_compliance_pct
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    (facility.monitoring || []).forEach((m, idx) => {
      insertMonitoring.run(
        m.id || `${facilityId}-mon-${idx + 1}`,
        facilityId,
        m.domain || '',
        m.indicator || '',
        m.actionInFollowUp || '',
        m.change || '',
        m.correctiveMeasures || '',
        m.nextReviewDate || '',
        m.comments || '',
        m.recordedAt || facility.evaluationDate || now.slice(0, 10),
        m.updatedCompliancePct ?? null
      );
    });

    const histCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM compliance_history WHERE facility_id = ?')
      .get(facilityId) as { cnt: number };

    if (histCountRow.cnt === 0) {
      const insertHist = db.prepare(`
        INSERT INTO compliance_history (id, facility_id, recorded_date, global_compliance_pct, coverage_pct, source, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      if (facility.complianceHistory && facility.complianceHistory.length > 0) {
        facility.complianceHistory.forEach((h, idx) => {
          insertHist.run(
            h.id || `${facilityId}-hist-${idx + 1}`,
            facilityId,
            h.date || facility.evaluationDate || now.slice(0, 10),
            Number(h.globalCompliancePct) || 0,
            Number(h.coveragePct) || 0,
            h.source || facility.sourceFile || 'Reporte WASH FIT',
            h.notes || ''
          );
        });
      } else {
        insertHist.run(
          `${facilityId}-hist-1`,
          facilityId,
          facility.evaluationDate || facility.generatedDate || now.slice(0, 10),
          Number(facility.globalCompliancePct) || 0,
          Number(facility.coveragePct) || 0,
          facility.sourceFile || 'Evaluación inicial WASH FIT',
          facility.rating || ''
        );
      }
    } else if (options?.logImport) {
      db.prepare(`
        INSERT INTO compliance_history (id, facility_id, recorded_date, global_compliance_pct, coverage_pct, source, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        `${facilityId}-hist-${Date.now()}`,
        facilityId,
        facility.evaluationDate || now.slice(0, 10),
        Number(facility.globalCompliancePct) || 0,
        Number(facility.coveragePct) || 0,
        facility.sourceFile || 'Importación PDF WASH FIT',
        'Actualización por importación de reporte'
      );
    }

    if (options?.logImport) {
      recordActivity(db, {
        facilityId,
        facilityName: facility.name,
        country: facility.country,
        eventType: 'facility_imported',
        title: `Reporte PDF importado: ${facility.name}`,
        detail: `Cumplimiento ${facility.globalCompliancePct}% · Cobertura ${facility.coveragePct}% · Archivo: ${facility.sourceFile}`,
        actor: options.actor || 'Equipo WASH FIT',
      });
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedBaselineActivity(db: DatabaseSync): void {
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM activity_log').get() as { cnt: number };
  if (countRow.cnt > 0) return;

  const facCount = (db.prepare('SELECT COUNT(*) as cnt FROM facilities').get() as { cnt: number }).cnt;
  if (facCount === 0) return;

  const gpsCount = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM facilities WHERE latitude IS NOT NULL AND longitude IS NOT NULL')
      .get() as { cnt: number }
  ).cnt;

  recordActivity(db, {
    eventType: 'system_seeded',
    title: `Línea base WASH FIT consolidada (${facCount} establecimientos)`,
    detail: `${gpsCount}/${facCount} establecimientos georreferenciados en 7 países listos para seguimiento operativo.`,
    actor: 'Sistema OPS/OMS',
    createdAt: new Date(Date.now() - 3600_000).toISOString(),
  });

  // Add latest 6 monitoring evaluations from seed so the activity timeline is immediately populated
  const recentFacs = db
    .prepare(
      `SELECT id, name, country, evaluation_date, global_compliance_pct, rating
       FROM facilities
       WHERE evaluation_date != ''
       ORDER BY evaluation_date DESC LIMIT 6`
    )
    .all() as Array<{
    id: string;
    name: string;
    country: string;
    evaluation_date: string;
    global_compliance_pct: number;
    rating: string;
  }>;

  recentFacs.forEach((f, idx) => {
    const parsedDate = parseFlexibleDate(f.evaluation_date);
    const iso = parsedDate
      ? new Date(parsedDate.getTime() - idx * 60_000).toISOString()
      : new Date(Date.now() - (idx + 2) * 3600_000).toISOString();
    recordActivity(db, {
      facilityId: f.id,
      facilityName: f.name,
      country: f.country,
      eventType: 'facility_imported',
      title: `Evaluación WASH FIT incorporada: ${f.name}`,
      detail: `Cumplimiento global ${f.global_compliance_pct}% (${f.rating}) · País: ${f.country}`,
      actor: 'Equipo Nacional WASH FIT',
      createdAt: iso,
    });
  });
}

function syncGpsFromSeedIfMissing(db: DatabaseSync): void {
  const gpsCount = (
    db
      .prepare('SELECT COUNT(*) as cnt FROM facilities WHERE latitude IS NOT NULL AND longitude IS NOT NULL')
      .get() as { cnt: number }
  ).cnt;
  const totalCount = (db.prepare('SELECT COUNT(*) as cnt FROM facilities').get() as { cnt: number }).cnt;
  if (totalCount === 0 || gpsCount >= totalCount) return;

  const seedPath = path.join(process.cwd(), 'data', 'washfit_seed.json');
  if (!fs.existsSync(seedPath)) return;

  try {
    const raw = fs.readFileSync(seedPath, 'utf-8');
    const parsed = JSON.parse(raw) as SeedPayload | FacilityRecord[];
    const facilities = Array.isArray(parsed) ? parsed : parsed.facilities || [];
    const hasSeedGps = facilities.some(
      (f) => typeof f.latitude === 'number' && typeof f.longitude === 'number'
    );
    if (!hasSeedGps) return;

    const updateStmt = db.prepare(`
      UPDATE facilities
      SET latitude = ?, longitude = ?, gps_source = ?, gps_note = ?
      WHERE id = ? AND (latitude IS NULL OR longitude IS NULL)
    `);

    db.exec('BEGIN');
    try {
      for (const f of facilities) {
        if (typeof f.latitude === 'number' && typeof f.longitude === 'number') {
          const src = normalizeGpsSource(f.gpsSource, f.latitude, f.longitude);
          updateStmt.run(f.latitude, f.longitude, src, f.gpsNote || '', f.id);
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  } catch (err) {
    console.error('[washfit-db] Error syncing GPS from washfit_seed.json:', err);
  }
}

function ensureSeeded(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM facilities').get() as { cnt: number };
  if (row.cnt > 0) {
    syncGpsFromSeedIfMissing(db);
    seedBaselineActivity(db);
    return;
  }

  const seedPath = path.join(process.cwd(), 'data', 'washfit_seed.json');
  if (!fs.existsSync(seedPath)) return;

  try {
    const raw = fs.readFileSync(seedPath, 'utf-8');
    const parsed = JSON.parse(raw) as SeedPayload | FacilityRecord[];
    const facilities = Array.isArray(parsed) ? parsed : parsed.facilities || [];
    for (const facility of facilities) {
      upsertFacility(db, facility);
    }
    seedBaselineActivity(db);
  } catch (err) {
    console.error('[washfit-db] Error seeding from data/washfit_seed.json:', err);
  }
}

export function facilityExists(id: string): boolean {
  const db = getDb();
  const row = db.prepare('SELECT id FROM facilities WHERE id = ?').get(id) as { id: string } | undefined;
  return Boolean(row);
}

// --- Query Helpers ---

interface RawFacilityRow {
  id: string;
  source_file: string;
  name: string;
  country: string;
  country_code: string;
  region: string;
  facility_type: string;
  evaluation_date: string;
  generated_date: string;
  latitude: number | null;
  longitude: number | null;
  gps_source: string;
  gps_note: string;
  team_json: string;
  summary_notes: string;
  coverage_pct: number;
  evaluated_indicators: number;
  total_indicators: number;
  global_compliance_pct: number;
  rating: string;
  domains_json: string;
  previous_versions_json: string;
}

export function listFacilities(filters?: {
  country?: string;
  facilityType?: string;
  rating?: string;
  search?: string;
}): FacilitySummary[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.country && filters.country !== 'ALL') {
    conditions.push('(f.country = ? OR f.country_code = ?)');
    params.push(filters.country, filters.country);
  }
  if (filters?.facilityType && filters.facilityType !== 'ALL') {
    conditions.push('f.facility_type = ?');
    params.push(filters.facilityType);
  }
  if (filters?.search && filters.search.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(f.name) LIKE ? OR LOWER(f.country) LIKE ? OR LOWER(f.region) LIKE ? OR LOWER(f.facility_type) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM facilities f ${whereClause} ORDER BY f.global_compliance_pct DESC, f.name ASC`)
    .all(...params) as unknown as RawFacilityRow[];

  const actionRows = db
    .prepare('SELECT facility_id, status, end_date FROM actions')
    .all() as Array<{ facility_id: string; status: string; end_date: string }>;

  const actionStats = new Map<
    string,
    { total: number; completed: number; delayed: number; maxDaysOverdue: number }
  >();
  for (const a of actionRows) {
    const stat = actionStats.get(a.facility_id) || {
      total: 0,
      completed: 0,
      delayed: 0,
      maxDaysOverdue: 0,
    };
    stat.total += 1;
    if (a.status === 'Completado') stat.completed += 1;
    if (isActionOverdue({ status: a.status as ActionStatus, endDate: a.end_date })) {
      stat.delayed += 1;
      const days = getDaysOverdue(a.end_date);
      if (days > stat.maxDaysOverdue) stat.maxDaysOverdue = days;
    }
    actionStats.set(a.facility_id, stat);
  }

  const riskRows = db
    .prepare('SELECT facility_id, COUNT(*) as cnt FROM risks WHERE risk_score >= 12 GROUP BY facility_id')
    .all() as Array<{ facility_id: string; cnt: number }>;
  const riskMap = new Map(riskRows.map((r) => [r.facility_id, Number(r.cnt)]));

  const monRows = db
    .prepare('SELECT facility_id, COUNT(*) as cnt FROM monitoring GROUP BY facility_id')
    .all() as Array<{ facility_id: string; cnt: number }>;
  const monMap = new Map(monRows.map((m) => [m.facility_id, Number(m.cnt)]));

  const mapped = rows.map((row) => {
    const aStat = actionStats.get(row.id) || {
      total: 0,
      completed: 0,
      delayed: 0,
      maxDaysOverdue: 0,
    };
    const highRisksCount = riskMap.get(row.id) || 0;
    const globalCompliancePct = Number(row.global_compliance_pct) || 0;
    const evaluatedIndicators = Number(row.evaluated_indicators) || 0;
    const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
    const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;

    return {
      id: row.id,
      sourceFile: row.source_file,
      name: formatFacilityName(row.name),
      country: row.country,
      countryCode: row.country_code,
      region: formatRegionName(row.region),
      facilityType: row.facility_type,
      evaluationDate: row.evaluation_date,
      generatedDate: row.generated_date,
      latitude: lat,
      longitude: lng,
      gpsSource: normalizeGpsSource(row.gps_source, lat, lng),
      gpsNote: row.gps_note || '',
      coveragePct: Number(row.coverage_pct) || 0,
      evaluatedIndicators,
      totalIndicators: Number(row.total_indicators) || 0,
      globalCompliancePct,
      rating: computeRating(globalCompliancePct, evaluatedIndicators),
      domains: safeJsonParse<DomainScore[]>(row.domains_json, []),
      actionsCount: aStat.total,
      completedActionsCount: aStat.completed,
      delayedActionsCount: aStat.delayed,
      highRisksCount,
      monitoringCount: monMap.get(row.id) || 0,
      monitoringStatus: computeMonitoringStatus({
        globalCompliancePct,
        evaluatedIndicators,
        delayedActions: aStat.delayed,
        criticalRisksCount: highRisksCount,
        maxDaysOverdue: aStat.maxDaysOverdue,
        totalActions: aStat.total,
        completedActions: aStat.completed,
      }),
    };
  });

  if (filters?.rating && filters.rating !== 'ALL') {
    return mapped.filter((f) => f.rating === filters.rating);
  }
  return mapped;
}

export function getFacilityById(id: string): FacilityDetail | null {
  const db = getDb();
  const row = db
    .prepare('SELECT * FROM facilities WHERE id = ?')
    .get(id) as unknown as RawFacilityRow | undefined;
  if (!row) return null;

  const indicators = (
    db
      .prepare('SELECT id, domain, indicator, result, findings FROM indicators WHERE facility_id = ?')
      .all(id) as Array<{
      id: string;
      domain: string;
      indicator: string;
      result: IndicatorEvaluation['result'];
      findings: string;
    }>
  ).map((r) => ({ ...r }));

  const risks = (
    db
      .prepare(
        `SELECT id, domain, indicator, situation_result, problem, associated_risks, severity, probability, risk_score
         FROM risks WHERE facility_id = ? ORDER BY risk_score DESC`
      )
      .all(id) as Array<{
      id: string;
      domain: string;
      indicator: string;
      situation_result: string;
      problem: string;
      associated_risks: string;
      severity: number;
      probability: number;
      risk_score: number;
    }>
  ).map((r) => ({
    id: r.id,
    domain: r.domain,
    indicator: r.indicator,
    situationResult: r.situation_result,
    problem: r.problem,
    associatedRisks: r.associated_risks,
    severity: Number(r.severity) || 0,
    probability: Number(r.probability) || 0,
    riskScore: Number(r.risk_score) || 0,
  }));

  const actions = (
    db
      .prepare(
        `SELECT id, facility_id, domain, indicator, problem, action, resources, responsibles,
                start_date, end_date, cost, cost_numeric, status, progress_pct
         FROM actions WHERE facility_id = ? ORDER BY end_date ASC, id ASC`
      )
      .all(id) as Array<{
      id: string;
      facility_id: string;
      domain: string;
      indicator: string;
      problem: string;
      action: string;
      resources: string;
      responsibles: string;
      start_date: string;
      end_date: string;
      cost: string;
      cost_numeric: number;
      status: ActionStatus;
      progress_pct: number;
    }>
  ).map((a) => ({
    id: a.id,
    facilityId: a.facility_id,
    facilityName: row.name,
    country: row.country,
    countryCode: row.country_code,
    domain: a.domain,
    indicator: a.indicator,
    problem: a.problem,
    action: a.action,
    resources: a.resources,
    responsibles: a.responsibles,
    startDate: a.start_date,
    endDate: a.end_date,
    cost: a.cost,
    costNumeric: Number(a.cost_numeric) || 0,
    status: a.status,
    progressPct: Number(a.progress_pct) || 0,
    isOverdue: isActionOverdue({ status: a.status, endDate: a.end_date }),
  }));

  const monitoring = (
    db
      .prepare(
        `SELECT id, facility_id, domain, indicator, action_in_follow_up, change_observed,
                corrective_measures, next_review_date, comments, recorded_at, updated_compliance_pct
         FROM monitoring WHERE facility_id = ? ORDER BY recorded_at DESC, id DESC`
      )
      .all(id) as Array<{
      id: string;
      facility_id: string;
      domain: string;
      indicator: string;
      action_in_follow_up: string;
      change_observed: string;
      corrective_measures: string;
      next_review_date: string;
      comments: string;
      recorded_at: string;
      updated_compliance_pct: number | null;
    }>
  ).map((m) => ({
    id: m.id,
    facilityId: m.facility_id,
    facilityName: row.name,
    country: row.country,
    countryCode: row.country_code,
    domain: m.domain,
    indicator: m.indicator,
    actionInFollowUp: m.action_in_follow_up,
    change: m.change_observed,
    correctiveMeasures: m.corrective_measures,
    nextReviewDate: m.next_review_date,
    comments: m.comments,
    recordedAt: m.recorded_at,
    updatedCompliancePct: m.updated_compliance_pct,
  }));

  const complianceHistory = (
    db
      .prepare(
        `SELECT id, recorded_date, global_compliance_pct, coverage_pct, source, notes
         FROM compliance_history WHERE facility_id = ? ORDER BY recorded_date ASC, id ASC`
      )
      .all(id) as Array<{
      id: string;
      recorded_date: string;
      global_compliance_pct: number;
      coverage_pct: number;
      source: string;
      notes: string;
    }>
  ).map<ComplianceSnapshot>((h) => ({
    id: h.id,
    date: h.recorded_date,
    globalCompliancePct: Number(h.global_compliance_pct) || 0,
    coveragePct: Number(h.coverage_pct) || 0,
    source: h.source,
    notes: h.notes,
  }));

  const activityLog = listActivityLog({ facilityId: id, limit: 30 }).events;
  const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
  const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
  const evaluatedIndicators = Number(row.evaluated_indicators) || 0;
  const globalCompliancePct = Number(row.global_compliance_pct) || 0;

  return {
    id: row.id,
    sourceFile: row.source_file,
    name: formatFacilityName(row.name),
    country: row.country,
    countryCode: row.country_code,
    region: formatRegionName(row.region),
    facilityType: row.facility_type,
    evaluationDate: row.evaluation_date,
    generatedDate: row.generated_date,
    latitude: lat,
    longitude: lng,
    gpsSource: normalizeGpsSource(row.gps_source, lat, lng),
    gpsNote: row.gps_note || '',
    team: safeJsonParse<TeamMember[]>(row.team_json, []),
    summaryNotes: row.summary_notes,
    coveragePct: Number(row.coverage_pct) || 0,
    evaluatedIndicators,
    totalIndicators: Number(row.total_indicators) || 0,
    globalCompliancePct,
    rating: computeRating(globalCompliancePct, evaluatedIndicators),
    domains: safeJsonParse<DomainScore[]>(row.domains_json, []),
    previousVersions: safeJsonParse<string[]>(row.previous_versions_json, []),
    indicators,
    risks,
    actions,
    monitoring,
    complianceHistory,
    activityLog,
  };
}

export function listActivityLog(filters?: {
  facilityId?: string;
  eventType?: string;
  limit?: number;
}): ActivityLogResponse {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.facilityId && filters.facilityId !== 'ALL') {
    conditions.push('facility_id = ?');
    params.push(filters.facilityId);
  }
  if (filters?.eventType && filters.eventType !== 'ALL') {
    conditions.push('event_type = ?');
    params.push(filters.eventType);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 50));

  const totalRow = db
    .prepare(`SELECT COUNT(*) as cnt FROM activity_log ${whereClause}`)
    .get(...params) as { cnt: number };

  const rows = db
    .prepare(
      `SELECT id, facility_id, facility_name, country, event_type, title, detail, actor, created_at
       FROM activity_log ${whereClause}
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(...params, limit) as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    event_type: ActivityEventType;
    title: string;
    detail: string;
    actor: string;
    created_at: string;
  }>;

  return {
    events: rows.map((r) => {
      const normalizedFacility = r.facility_name ? formatFacilityName(r.facility_name) : '';
      const normalizedTitle =
        r.facility_name && r.title.includes(r.facility_name)
          ? r.title.replace(r.facility_name, normalizedFacility)
          : r.title;
      return {
        id: r.id,
        facilityId: r.facility_id,
        facilityName: normalizedFacility,
        country: r.country,
        eventType: r.event_type,
        title: normalizedTitle,
        detail: formatSentenceText(r.detail),
        actor: r.actor,
        createdAt: r.created_at,
      };
    }),
    total: Number(totalRow.cnt) || 0,
  };
}

export function getMonitoringCenterData(filters?: {
  country?: string;
  monitoringStatus?: string;
  search?: string;
}): MonitoringCenterResponse {
  const db = getDb();

  // Filter options from full dataset
  const countryRows = db
    .prepare('SELECT DISTINCT country, country_code FROM facilities ORDER BY country ASC')
    .all() as Array<{ country: string; country_code: string }>;

  const allFacRows = db
    .prepare('SELECT * FROM facilities ORDER BY global_compliance_pct ASC, name ASC')
    .all() as unknown as RawFacilityRow[];

  const allActionRows = db
    .prepare(
      `SELECT a.id, a.facility_id, f.name as facility_name, f.country, f.country_code,
              a.domain, a.action, a.end_date, a.status
       FROM actions a JOIN facilities f ON f.id = a.facility_id`
    )
    .all() as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    action: string;
    end_date: string;
    status: ActionStatus;
  }>;

  const allRiskRows = db
    .prepare(
      `SELECT r.id, r.facility_id, f.name as facility_name, f.country, f.country_code,
              r.domain, r.indicator, r.problem, r.risk_score
       FROM risks r JOIN facilities f ON f.id = r.facility_id
       WHERE r.risk_score >= 12
       ORDER BY r.risk_score DESC`
    )
    .all() as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    indicator: string;
    problem: string;
    risk_score: number;
  }>;

  const allMonRows = db
    .prepare(
      `SELECT m.id, m.facility_id, f.name as facility_name, f.country, f.country_code,
              m.domain, m.action_in_follow_up, m.recorded_at, m.next_review_date
       FROM monitoring m JOIN facilities f ON f.id = m.facility_id`
    )
    .all() as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    action_in_follow_up: string;
    recorded_at: string;
    next_review_date: string;
  }>;

  // Build per-facility aggregates
  const actionAgg = new Map<
    string,
    { total: number; completed: number; delayed: number; maxDaysOverdue: number }
  >();
  for (const a of allActionRows) {
    const stat = actionAgg.get(a.facility_id) || {
      total: 0,
      completed: 0,
      delayed: 0,
      maxDaysOverdue: 0,
    };
    stat.total += 1;
    if (a.status === 'Completado') stat.completed += 1;
    if (isActionOverdue({ status: a.status, endDate: a.end_date })) {
      stat.delayed += 1;
      const days = getDaysOverdue(a.end_date);
      if (days > stat.maxDaysOverdue) stat.maxDaysOverdue = days;
    }
    actionAgg.set(a.facility_id, stat);
  }

  const riskCountMap = new Map<string, number>();
  for (const r of allRiskRows) {
    riskCountMap.set(r.facility_id, (riskCountMap.get(r.facility_id) || 0) + 1);
  }

  const monAgg = new Map<
    string,
    { count: number; lastDate: string; lastTs: number; nextReviewDate: string; nextReviewTs: number }
  >();
  for (const m of allMonRows) {
    const cur = monAgg.get(m.facility_id) || {
      count: 0,
      lastDate: '',
      lastTs: 0,
      nextReviewDate: '',
      nextReviewTs: Number.MAX_SAFE_INTEGER,
    };
    cur.count += 1;
    const recTs = parseFlexibleDate(m.recorded_at)?.getTime() || 0;
    if (recTs >= cur.lastTs) {
      cur.lastTs = recTs;
      cur.lastDate = m.recorded_at;
    }
    const nextTs = parseFlexibleDate(m.next_review_date)?.getTime();
    if (nextTs && nextTs < cur.nextReviewTs) {
      cur.nextReviewTs = nextTs;
      cur.nextReviewDate = m.next_review_date;
    }
    monAgg.set(m.facility_id, cur);
  }

  // Build all MonitoringMapPoints
  const evalCountMap = new Map<string, number>();
  const allPoints: MonitoringMapPoint[] = allFacRows.map((row) => {
    const aStat = actionAgg.get(row.id) || {
      total: 0,
      completed: 0,
      delayed: 0,
      maxDaysOverdue: 0,
    };
    const criticalRisksCount = riskCountMap.get(row.id) || 0;
    const mStat = monAgg.get(row.id);
    const lat = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
    const lng = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
    const globalCompliancePct = Number(row.global_compliance_pct) || 0;
    const evaluatedIndicators = Number(row.evaluated_indicators) || 0;
    evalCountMap.set(row.id, evaluatedIndicators);

    return {
      id: row.id,
      name: formatFacilityName(row.name),
      country: row.country,
      countryCode: row.country_code,
      region: formatRegionName(row.region),
      facilityType: row.facility_type,
      latitude: lat,
      longitude: lng,
      gpsSource: normalizeGpsSource(row.gps_source, lat, lng),
      gpsNote: row.gps_note || '',
      globalCompliancePct,
      coveragePct: Number(row.coverage_pct) || 0,
      rating: computeRating(globalCompliancePct, evaluatedIndicators),
      totalActions: aStat.total,
      completedActions: aStat.completed,
      delayedActions: aStat.delayed,
      maxDaysOverdue: aStat.maxDaysOverdue,
      criticalRisksCount,
      lastMonitoringDate: mStat?.lastDate || row.evaluation_date || '',
      nextReviewDate: mStat?.nextReviewDate || '',
      monitoringStatus: computeMonitoringStatus({
        globalCompliancePct,
        evaluatedIndicators,
        delayedActions: aStat.delayed,
        criticalRisksCount,
        maxDaysOverdue: aStat.maxDaysOverdue,
        totalActions: aStat.total,
        completedActions: aStat.completed,
      }),
    };
  });

  // Apply filters
  const filteredPoints = allPoints.filter((p) => {
    if (filters?.country && filters.country !== 'ALL') {
      if (p.country !== filters.country && p.countryCode !== filters.country) return false;
    }
    if (filters?.monitoringStatus && filters.monitoringStatus !== 'ALL') {
      if (p.monitoringStatus !== filters.monitoringStatus) return false;
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const hay = `${p.name} ${p.country} ${p.region} ${p.facilityType}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const allowedIds = new Set(filteredPoints.map((p) => p.id));

  // Build prioritized alerts for matching facilities
  const alerts: MonitoringAlert[] = [];

  for (const a of allActionRows) {
    if (!allowedIds.has(a.facility_id)) continue;
    if (!isActionOverdue({ status: a.status, endDate: a.end_date })) continue;
    const daysOverdue = getDaysOverdue(a.end_date);
    const severity: AlertSeverity =
      daysOverdue >= 60 ? 'critica' : daysOverdue >= 15 || a.status === 'Retrasado' ? 'alta' : 'media';
    alerts.push({
      id: `alert-act-${a.id}`,
      severity,
      type: 'accion_retrasada',
      facilityId: a.facility_id,
      facilityName: formatFacilityName(a.facility_name),
      country: a.country,
      countryCode: a.country_code,
      title: `Acción vencida en ${a.domain}`,
      detail: a.action,
      daysOverdue,
      dueDate: a.end_date,
      actionId: a.id,
      domain: a.domain,
    });
  }

  let overdueReviewsCount = 0;
  let upcomingReviewsCount = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const in30Days = new Date(today.getTime() + 30 * 86_400_000);

  for (const m of allMonRows) {
    if (!allowedIds.has(m.facility_id)) continue;
    const revDate = parseFlexibleDate(m.next_review_date);
    if (!revDate) continue;
    if (revDate.getTime() < today.getTime()) {
      overdueReviewsCount += 1;
      const daysOverdue = getDaysOverdue(m.next_review_date);
      alerts.push({
        id: `alert-rev-${m.id}`,
        severity: daysOverdue >= 30 ? 'critica' : 'alta',
        type: 'revision_vencida',
        facilityId: m.facility_id,
        facilityName: formatFacilityName(m.facility_name),
        country: m.country,
        countryCode: m.country_code,
        title: `Revisión vencida (${m.domain})`,
        detail: m.action_in_follow_up || 'Seguimiento programado sin cierre registrado',
        daysOverdue,
        dueDate: m.next_review_date,
        domain: m.domain,
      });
    } else if (revDate.getTime() <= in30Days.getTime()) {
      upcomingReviewsCount += 1;
    }
  }

  // Top critical risks (score >= 16)
  for (const r of allRiskRows.slice(0, 40)) {
    if (!allowedIds.has(r.facility_id)) continue;
    if (Number(r.risk_score) < 16) continue;
    alerts.push({
      id: `alert-risk-${r.id}`,
      severity: Number(r.risk_score) >= 18 ? 'critica' : 'alta',
      type: 'riesgo_critico',
      facilityId: r.facility_id,
      facilityName: formatFacilityName(r.facility_name),
      country: r.country,
      countryCode: r.country_code,
      title: `Riesgo crítico (${r.risk_score} pts) · ${r.domain}`,
      detail: r.problem || r.indicator,
      daysOverdue: 0,
      dueDate: '',
      domain: r.domain,
    });
  }

  // Facilities with <75% compliance and 0 monitoring records
  for (const p of filteredPoints) {
    const monCount = monAgg.get(p.id)?.count || 0;
    const evalCount = evalCountMap.get(p.id) ?? 0;
    if (evalCount > 0 && p.globalCompliancePct < 75 && monCount === 0) {
      alerts.push({
        id: `alert-noseg-${p.id}`,
        severity: 'media',
        type: 'sin_seguimiento',
        facilityId: p.id,
        facilityName: p.name,
        country: p.country,
        countryCode: p.countryCode,
        title: 'Establecimiento sin rondas de revisión',
        detail: `Cumplimiento actual ${p.globalCompliancePct}% sin seguimiento registrado.`,
        daysOverdue: 0,
        dueDate: '',
      });
    }
  }

  const severityOrder: Record<AlertSeverity, number> = { critica: 0, alta: 1, media: 2 };
  alerts.sort((a, b) => {
    if (severityOrder[a.severity] !== severityOrder[b.severity]) {
      return severityOrder[a.severity] - severityOrder[b.severity];
    }
    return b.daysOverdue - a.daysOverdue;
  });

  const totalActions = filteredPoints.reduce((acc, p) => acc + p.totalActions, 0);
  const completedActions = filteredPoints.reduce((acc, p) => acc + p.completedActions, 0);
  const overdueActionsCount = filteredPoints.reduce((acc, p) => acc + p.delayedActions, 0);
  const gpsMappedCount = filteredPoints.filter(
    (p) => p.latitude !== null && p.longitude !== null
  ).length;

  const recentActivity = listActivityLog({ limit: 20 }).events;

  return {
    points: filteredPoints,
    alerts: alerts.slice(0, 80),
    kpis: {
      totalFacilities: filteredPoints.length,
      gpsMappedCount,
      criticalCount: filteredPoints.filter((p) => p.monitoringStatus === 'critico').length,
      alertCount: filteredPoints.filter((p) => p.monitoringStatus === 'alerta').length,
      inFollowUpCount: filteredPoints.filter((p) => p.monitoringStatus === 'en_seguimiento').length,
      upToDateCount: filteredPoints.filter((p) => p.monitoringStatus === 'al_dia').length,
      overdueActionsCount,
      gapClosureRatePct:
        totalActions > 0 ? Math.round((completedActions / totalActions) * 1000) / 10 : 0,
      upcomingReviewsCount,
      overdueReviewsCount,
      totalAlerts: alerts.length,
    },
    recentActivity,
    filterOptions: {
      countries: countryRows.map((c) => ({ country: c.country, countryCode: c.country_code })),
    },
  };
}

export function reevaluateIndicator(
  facilityId: string,
  payload: ReevaluateIndicatorPayload
): ReevaluateIndicatorResponse | null {
  const db = getDb();
  const fac = db
    .prepare('SELECT * FROM facilities WHERE id = ?')
    .get(facilityId) as unknown as RawFacilityRow | undefined;
  if (!fac) return null;

  const existingInd = db
    .prepare('SELECT id, domain, indicator, result, findings FROM indicators WHERE id = ? AND facility_id = ?')
    .get(payload.indicatorId, facilityId) as
    | {
        id: string;
        domain: string;
        indicator: string;
        result: IndicatorResult;
        findings: string;
      }
    | undefined;
  if (!existingInd) return null;

  const validResults: IndicatorResult[] = ['Cumple', 'Parcial', 'No cumple', 'No aplica'];
  if (!validResults.includes(payload.result)) {
    throw new Error(`Resultado inválido: ${payload.result}`);
  }

  const nextFindings = payload.findings !== undefined ? payload.findings : existingInd.findings;
  const existingDomains = safeJsonParse<DomainScore[]>(fac.domains_json, []);

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE indicators SET result = ?, findings = ? WHERE id = ? AND facility_id = ?').run(
      payload.result,
      nextFindings,
      payload.indicatorId,
      facilityId
    );

    const allIndicators = db
      .prepare('SELECT id, domain, indicator, result, findings FROM indicators WHERE facility_id = ?')
      .all(facilityId) as Array<{
      id: string;
      domain: string;
      indicator: string;
      result: IndicatorResult;
      findings: string;
    }>;

    // Recompute domain scores from indicators table
    const updatedDomains: DomainScore[] = WASHFIT_DOMAINS.map((domainName) => {
      const domainInds = allIndicators.filter(
        (i) => i.domain.toLowerCase() === domainName.toLowerCase()
      );
      const prev = existingDomains.find((d) => d.domain.toLowerCase() === domainName.toLowerCase());
      if (domainInds.length === 0) {
        return (
          prev || {
            domain: domainName,
            totalIndicators: 0,
            evaluatedIndicators: 0,
            pointsAchieved: 0,
            compliancePct: 0,
          }
        );
      }

      const totalIndicators = domainInds.length;
      const evaluated = domainInds.filter((i) => i.result !== 'No aplica');
      const evaluatedIndicators = evaluated.length;
      const pointsAchieved = evaluated.reduce((acc, i) => {
        if (i.result === 'Cumple') return acc + 2;
        if (i.result === 'Parcial') return acc + 1;
        return acc;
      }, 0);
      const compliancePct =
        evaluatedIndicators > 0
          ? Math.round((pointsAchieved / (evaluatedIndicators * 2)) * 100)
          : 0;

      return {
        domain: domainName,
        totalIndicators,
        evaluatedIndicators,
        pointsAchieved,
        compliancePct,
      };
    });

    const totalIndicators = updatedDomains.reduce((acc, d) => acc + d.totalIndicators, 0);
    const evaluatedIndicators = updatedDomains.reduce((acc, d) => acc + d.evaluatedIndicators, 0);
    const totalPoints = updatedDomains.reduce((acc, d) => acc + d.pointsAchieved, 0);
    const coveragePct =
      totalIndicators > 0 ? Math.round((evaluatedIndicators / totalIndicators) * 100) : 0;
    const globalCompliancePct =
      evaluatedIndicators > 0
        ? Math.round((totalPoints / (evaluatedIndicators * 2)) * 100)
        : 0;
    const rating = computeRating(globalCompliancePct, evaluatedIndicators);
    const nowIso = new Date().toISOString();
    const todayIso = nowIso.slice(0, 10);

    db.prepare(`
      UPDATE facilities
      SET domains_json = ?, total_indicators = ?, evaluated_indicators = ?,
          coverage_pct = ?, global_compliance_pct = ?, rating = ?, updated_at = ?
      WHERE id = ?
    `).run(
      JSON.stringify(updatedDomains),
      totalIndicators,
      evaluatedIndicators,
      coveragePct,
      globalCompliancePct,
      rating,
      nowIso,
      facilityId
    );

    db.prepare(`
      INSERT INTO compliance_history (id, facility_id, recorded_date, global_compliance_pct, coverage_pct, source, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      `${facilityId}-hist-${Date.now()}`,
      facilityId,
      todayIso,
      globalCompliancePct,
      coveragePct,
      'Re-evaluación de indicador (Paso 2)',
      `${existingInd.domain}: ${existingInd.result} → ${payload.result}`
    );

    const activityEvent = recordActivity(db, {
      facilityId,
      facilityName: fac.name,
      country: fac.country,
      eventType: 'indicator_reevaluated',
      title: `Indicador re-evaluado en ${existingInd.domain}`,
      detail: `"${existingInd.indicator.slice(0, 100)}" cambió de ${existingInd.result} a ${payload.result}. Cumplimiento global: ${fac.global_compliance_pct}% → ${globalCompliancePct}%.`,
      actor: payload.actor || 'Equipo WASH FIT',
      createdAt: nowIso,
    });

    db.exec('COMMIT');

    const complianceHistory = (
      db
        .prepare(
          `SELECT id, recorded_date, global_compliance_pct, coverage_pct, source, notes
           FROM compliance_history WHERE facility_id = ? ORDER BY recorded_date ASC, id ASC`
        )
        .all(facilityId) as Array<{
        id: string;
        recorded_date: string;
        global_compliance_pct: number;
        coverage_pct: number;
        source: string;
        notes: string;
      }>
    ).map<ComplianceSnapshot>((h) => ({
      id: h.id,
      date: h.recorded_date,
      globalCompliancePct: Number(h.global_compliance_pct) || 0,
      coveragePct: Number(h.coverage_pct) || 0,
      source: h.source,
      notes: h.notes,
    }));

    return {
      indicator: {
        id: existingInd.id,
        domain: existingInd.domain,
        indicator: existingInd.indicator,
        result: payload.result,
        findings: nextFindings,
      },
      facility: {
        id: facilityId,
        globalCompliancePct,
        coveragePct,
        evaluatedIndicators,
        totalIndicators,
        rating,
        domains: updatedDomains,
      },
      complianceHistory,
      activityEvent,
    };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDashboardData(filters?: {
  country?: string;
  facilityType?: string;
  rating?: string;
}): DashboardResponse {
  const db = getDb();

  const allFacilitiesRows = db
    .prepare(
      'SELECT DISTINCT country, country_code, facility_type, global_compliance_pct, evaluated_indicators FROM facilities ORDER BY country ASC'
    )
    .all() as Array<{
    country: string;
    country_code: string;
    facility_type: string;
    global_compliance_pct: number;
    evaluated_indicators: number;
  }>;

  const countriesMap = new Map<string, string>();
  const facilityTypesSet = new Set<string>();
  const ratingsSet = new Set<string>();
  for (const r of allFacilitiesRows) {
    if (r.country) countriesMap.set(r.country, r.country_code || '');
    if (r.facility_type) facilityTypesSet.add(r.facility_type);
    ratingsSet.add(computeRating(Number(r.global_compliance_pct) || 0, Number(r.evaluated_indicators) || 0));
  }

  const facilities = listFacilities(filters);
  const facilityIds = facilities.map((f) => f.id);
  const facilityIdSet = new Set(facilityIds);

  const domainTotals = new Map<
    string,
    { sumPct: number; count: number; totalInd: number; evalInd: number }
  >();
  for (const d of WASHFIT_DOMAINS) {
    domainTotals.set(d, { sumPct: 0, count: 0, totalInd: 0, evalInd: 0 });
  }

  for (const fac of facilities) {
    for (const d of fac.domains) {
      const canonical =
        WASHFIT_DOMAINS.find((wd) => wd.toLowerCase() === (d.domain || '').toLowerCase()) ||
        d.domain;
      if (!canonical) continue;
      const entry = domainTotals.get(canonical) || { sumPct: 0, count: 0, totalInd: 0, evalInd: 0 };
      if (d.evaluatedIndicators > 0) {
        entry.sumPct += Number(d.compliancePct) || 0;
        entry.count += 1;
      }
      entry.totalInd += Number(d.totalIndicators) || 0;
      entry.evalInd += Number(d.evaluatedIndicators) || 0;
      domainTotals.set(canonical, entry);
    }
  }

  const domainAverages: DomainAverage[] = Array.from(domainTotals.entries()).map(([domain, v]) => ({
    domain,
    avgCompliancePct: v.count > 0 ? Math.round((v.sumPct / v.count) * 10) / 10 : 0,
    facilitiesEvaluated: v.count,
    totalIndicators: v.totalInd,
    evaluatedIndicators: v.evalInd,
  }));

  const countryMap = new Map<
    string,
    {
      country: string;
      countryCode: string;
      count: number;
      evaluatedCount: number;
      sumCompliance: number;
      sumCoverage: number;
      actionsCount: number;
      completedActionsCount: number;
      delayedActionsCount: number;
    }
  >();

  for (const fac of facilities) {
    const key = fac.country;
    const entry = countryMap.get(key) || {
      country: fac.country,
      countryCode: fac.countryCode,
      count: 0,
      evaluatedCount: 0,
      sumCompliance: 0,
      sumCoverage: 0,
      actionsCount: 0,
      completedActionsCount: 0,
      delayedActionsCount: 0,
    };
    entry.count += 1;
    if (fac.evaluatedIndicators > 0) {
      entry.evaluatedCount += 1;
      entry.sumCompliance += fac.globalCompliancePct;
    }
    entry.sumCoverage += fac.coveragePct;
    entry.actionsCount += fac.actionsCount;
    entry.completedActionsCount += fac.completedActionsCount;
    entry.delayedActionsCount += fac.delayedActionsCount;
    countryMap.set(key, entry);
  }

  const countryComparison: CountryComparison[] = Array.from(countryMap.values())
    .map((c) => ({
      country: c.country,
      countryCode: c.countryCode,
      facilitiesCount: c.count,
      avgCompliancePct:
        c.evaluatedCount > 0
          ? Math.round((c.sumCompliance / c.evaluatedCount) * 10) / 10
          : 0,
      avgCoveragePct: c.count > 0 ? Math.round((c.sumCoverage / c.count) * 10) / 10 : 0,
      actionsCount: c.actionsCount,
      completedActionsCount: c.completedActionsCount,
      delayedActionsCount: c.delayedActionsCount,
    }))
    .sort((a, b) => b.avgCompliancePct - a.avgCompliancePct);

  const allActionsRes = listActions({});
  const filteredActions = allActionsRes.actions.filter(
    (a) => a.facilityId && facilityIdSet.has(a.facilityId)
  );
  const completedActions = filteredActions.filter((a) => a.status === 'Completado').length;
  const delayedActionAlerts = filteredActions
    .filter((a) => a.isOverdue || a.status === 'Retrasado')
    .slice(0, 20);
  const totalBudget = filteredActions.reduce((acc, a) => acc + (a.costNumeric || 0), 0);

  const riskRows = db
    .prepare(`
      SELECT r.facility_id, f.name as facility_name, f.country, f.country_code,
             r.domain, r.indicator, r.problem, r.risk_score, r.severity, r.probability, r.situation_result
      FROM risks r
      JOIN facilities f ON f.id = r.facility_id
      ORDER BY r.risk_score DESC, r.severity DESC
    `)
    .all() as Array<{
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    indicator: string;
    problem: string;
    risk_score: number;
    severity: number;
    probability: number;
    situation_result: string;
  }>;

  const filteredRisks = riskRows.filter((r) => facilityIdSet.has(r.facility_id));
  const highRisksCount = filteredRisks.filter((r) => Number(r.risk_score) >= 12).length;
  const criticalGaps: CriticalGap[] = filteredRisks.slice(0, 15).map((r) => ({
    facilityId: r.facility_id,
    facilityName: formatFacilityName(r.facility_name),
    country: r.country,
    countryCode: r.country_code,
    domain: r.domain,
    indicator: r.indicator,
    problem: r.problem,
    riskScore: Number(r.risk_score) || 0,
    severity: Number(r.severity) || 0,
    probability: Number(r.probability) || 0,
    situationResult: r.situation_result,
  }));

  const monitoringCount = facilities.reduce((acc, f) => acc + f.monitoringCount, 0);
  const totalFacilities = facilities.length;
  const evaluatedFacilities = facilities.filter((f) => f.evaluatedIndicators > 0);
  const avgGlobalCompliancePct =
    evaluatedFacilities.length > 0
      ? Math.round(
          (evaluatedFacilities.reduce((acc, f) => acc + f.globalCompliancePct, 0) /
            evaluatedFacilities.length) *
            10
        ) / 10
      : 0;
  const avgCoveragePct =
    totalFacilities > 0
      ? Math.round(
          (facilities.reduce((acc, f) => acc + f.coveragePct, 0) / totalFacilities) * 10
        ) / 10
      : 0;

  return {
    kpis: {
      totalFacilities,
      avgGlobalCompliancePct,
      avgCoveragePct,
      totalActions: filteredActions.length,
      completedActions,
      completedActionsPct:
        filteredActions.length > 0
          ? Math.round((completedActions / filteredActions.length) * 1000) / 10
          : 0,
      delayedActions: filteredActions.filter((a) => a.isOverdue || a.status === 'Retrasado').length,
      criticalGapsCount: highRisksCount,
      totalBudget: Math.round(totalBudget * 100) / 100,
      monitoringRecordsCount: monitoringCount,
    },
    domainAverages,
    countryComparison,
    facilityRanking: facilities,
    criticalGaps,
    delayedActionAlerts,
    filterOptions: {
      countries: Array.from(countriesMap.entries()).map(([country, countryCode]) => ({
        country,
        countryCode,
      })),
      facilityTypes: Array.from(facilityTypesSet).sort(),
      ratings: Array.from(ratingsSet).sort(),
    },
  };
}

export function listActions(filters?: {
  country?: string;
  facilityId?: string;
  domain?: string;
  status?: string;
  search?: string;
}): ActionsListResponse {
  const db = getDb();

  const rows = db
    .prepare(`
      SELECT a.id, a.facility_id, f.name as facility_name, f.country, f.country_code,
             a.domain, a.indicator, a.problem, a.action, a.resources, a.responsibles,
             a.start_date, a.end_date, a.cost, a.cost_numeric, a.status, a.progress_pct
      FROM actions a
      JOIN facilities f ON f.id = a.facility_id
      ORDER BY a.end_date ASC, f.name ASC
    `)
    .all() as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    indicator: string;
    problem: string;
    action: string;
    resources: string;
    responsibles: string;
    start_date: string;
    end_date: string;
    cost: string;
    cost_numeric: number;
    status: ActionStatus;
    progress_pct: number;
  }>;

  const allMapped: ImprovementAction[] = rows.map((r) => ({
    id: r.id,
    facilityId: r.facility_id,
    facilityName: formatFacilityName(r.facility_name),
    country: r.country,
    countryCode: r.country_code,
      domain: r.domain,
      indicator: formatSentenceText(r.indicator),
      problem: formatSentenceText(r.problem),
      action: formatSentenceText(r.action),
      resources: formatSentenceText(r.resources),
      responsibles: formatSentenceText(r.responsibles),
    startDate: r.start_date,
    endDate: r.end_date,
    cost: r.cost,
    costNumeric: Number(r.cost_numeric) || 0,
    status: r.status,
    progressPct: Number(r.progress_pct) || 0,
    isOverdue: isActionOverdue({ status: r.status, endDate: r.end_date }),
  }));

  const filtered = allMapped.filter((a) => {
    if (filters?.country && filters.country !== 'ALL') {
      if (a.country !== filters.country && a.countryCode !== filters.country) return false;
    }
    if (filters?.facilityId && filters.facilityId !== 'ALL') {
      if (a.facilityId !== filters.facilityId) return false;
    }
    if (filters?.domain && filters.domain !== 'ALL') {
      if (a.domain.toLowerCase() !== filters.domain.toLowerCase()) return false;
    }
    if (filters?.status && filters.status !== 'ALL') {
      if (filters.status === 'Retrasado') {
        if (a.status === 'Completado' || (a.status !== 'Retrasado' && !a.isOverdue)) return false;
      } else if (filters.status === 'En curso') {
        if (a.status !== 'En curso' || a.isOverdue) return false;
      } else if (filters.status === 'No iniciado') {
        if (a.status !== 'No iniciado' || a.isOverdue) return false;
      } else if (a.status !== filters.status) {
        return false;
      }
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const hay = `${a.action} ${a.problem} ${a.indicator} ${a.responsibles} ${a.facilityName || ''} ${a.domain}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const countries = Array.from(new Set(allMapped.map((a) => a.country || '').filter(Boolean))).sort();
  const domains = Array.from(new Set(allMapped.map((a) => a.domain).filter(Boolean))).sort();
  const facRows = (
    db
      .prepare('SELECT id, name, country FROM facilities ORDER BY name ASC')
      .all() as Array<{ id: string; name: string; country: string }>
  )
    .map((f) => ({ ...f, name: formatFacilityName(f.name) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  // Buckets mutuamente excluyentes: completed + delayed + inProgress + notStarted === filtered.length
  const completed = filtered.filter((a) => a.status === 'Completado').length;
  const delayed = filtered.filter(
    (a) => a.status !== 'Completado' && (a.status === 'Retrasado' || a.isOverdue)
  ).length;
  const inProgress = filtered.filter(
    (a) => a.status === 'En curso' && !a.isOverdue
  ).length;
  const notStarted = filtered.length - completed - delayed - inProgress;
  const overdueCount = filtered.filter(
    (a) => a.status !== 'Completado' && a.isOverdue
  ).length;
  const totalBudget = filtered.reduce((acc, a) => acc + (a.costNumeric || 0), 0);
  const avgProgressPct =
    filtered.length > 0
      ? Math.round((filtered.reduce((acc, a) => acc + a.progressPct, 0) / filtered.length) * 10) /
        10
      : 0;

  return {
    actions: filtered,
    summary: {
      total: filtered.length,
      notStarted,
      inProgress,
      delayed,
      completed,
      overdueCount,
      totalBudget: Math.round(totalBudget * 100) / 100,
      avgProgressPct,
    },
    filterOptions: {
      countries,
      facilities: facRows,
      domains,
    },
  };
}

export function createAction(input: {
  facilityId: string;
  domain: string;
  indicator?: string;
  problem?: string;
  action: string;
  resources?: string;
  responsibles?: string;
  startDate?: string;
  endDate?: string;
  cost?: string;
  costNumeric?: number;
  status?: ActionStatus;
  progressPct?: number;
}): ImprovementAction {
  const db = getDb();
  const fac = db
    .prepare('SELECT id, name, country, country_code FROM facilities WHERE id = ?')
    .get(input.facilityId) as
    | { id: string; name: string; country: string; country_code: string }
    | undefined;

  if (!fac) {
    throw new Error(`Establecimiento no encontrado: ${input.facilityId}`);
  }

  const id = `act-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const status = normalizeStatus(input.status);
  const progressPct =
    typeof input.progressPct === 'number'
      ? Math.max(0, Math.min(100, Math.round(input.progressPct)))
      : status === 'Completado'
        ? 100
        : 0;
  const costNumeric = Number(input.costNumeric) || 0;
  const cost = input.cost || (costNumeric > 0 ? `$${costNumeric.toLocaleString('en-US')}` : '');

  db.prepare(`
    INSERT INTO actions (
      id, facility_id, domain, indicator, problem, action, resources,
      responsibles, start_date, end_date, cost, cost_numeric,
      status, progress_pct, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.facilityId,
    input.domain,
    input.indicator || '',
    input.problem || '',
    input.action,
    input.resources || '',
    input.responsibles || '',
    input.startDate || '',
    input.endDate || '',
    cost,
    costNumeric,
    status,
    progressPct,
    now,
    now
  );

  recordActivity(db, {
    facilityId: fac.id,
    facilityName: fac.name,
    country: fac.country,
    eventType: 'action_created',
    title: `Nueva acción en Plan de Mejora (${input.domain})`,
    detail: `${input.action.slice(0, 140)} · Estado: ${status}`,
    createdAt: now,
  });

  return {
    id,
    facilityId: fac.id,
    facilityName: fac.name,
    country: fac.country,
    countryCode: fac.country_code,
    domain: input.domain,
    indicator: input.indicator || '',
    problem: input.problem || '',
    action: input.action,
    resources: input.resources || '',
    responsibles: input.responsibles || '',
    startDate: input.startDate || '',
    endDate: input.endDate || '',
    cost,
    costNumeric,
    status,
    progressPct,
    isOverdue: isActionOverdue({ status, endDate: input.endDate || '' }),
  };
}

export function updateAction(
  id: string,
  patch: Partial<{
    status: ActionStatus;
    progressPct: number;
    followUpNote: string;
    actor: string;
  }>
): ImprovementAction | null {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT a.*, f.name as facility_name, f.country, f.country_code
       FROM actions a JOIN facilities f ON f.id = a.facility_id WHERE a.id = ?`
    )
    .get(id) as
    | {
        id: string;
        facility_id: string;
        facility_name: string;
        country: string;
        country_code: string;
        domain: string;
        indicator: string;
        problem: string;
        action: string;
        resources: string;
        responsibles: string;
        start_date: string;
        end_date: string;
        cost: string;
        cost_numeric: number;
        status: ActionStatus;
        progress_pct: number;
      }
    | undefined;

  if (!existing) return null;

  const nextStatus = patch.status !== undefined ? normalizeStatus(patch.status) : existing.status;
  let nextProgress =
    patch.progressPct !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(patch.progressPct))))
      : existing.progress_pct;

  if (patch.status !== undefined && patch.progressPct === undefined) {
    if (nextStatus === 'Completado') nextProgress = 100;
    else if (nextStatus === 'No iniciado') nextProgress = 0;
  }

  const now = new Date().toISOString();

  db.prepare(`
    UPDATE actions
    SET status = ?, progress_pct = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextProgress, now, id);

  const followUpNote = (patch.followUpNote || '').trim();
  const detailText = followUpNote
    ? `${existing.action.slice(0, 110)} · Nota: ${followUpNote.slice(0, 180)}`
    : existing.action.slice(0, 160);

  recordActivity(db, {
    facilityId: existing.facility_id,
    facilityName: existing.facility_name,
    country: existing.country,
    eventType: 'action_updated',
    title: `Seguimiento de implementación (${existing.domain}): ${nextStatus} (${nextProgress}%)`,
    detail: detailText,
    actor: patch.actor || 'Equipo WASH FIT',
    createdAt: now,
  });

  return {
    id: existing.id,
    facilityId: existing.facility_id,
    facilityName: existing.facility_name,
    country: existing.country,
    countryCode: existing.country_code,
    domain: existing.domain,
    indicator: existing.indicator,
    problem: existing.problem,
    action: existing.action,
    resources: existing.resources,
    responsibles: existing.responsibles,
    startDate: existing.start_date,
    endDate: existing.end_date,
    cost: existing.cost,
    costNumeric: Number(existing.cost_numeric) || 0,
    status: nextStatus,
    progressPct: nextProgress,
    isOverdue: isActionOverdue({ status: nextStatus, endDate: existing.end_date }),
  };
}

export function deleteAction(id: string): boolean {
  const db = getDb();
  const existing = db
    .prepare(
      `SELECT a.id, a.facility_id, a.domain, a.action, f.name as facility_name, f.country
       FROM actions a JOIN facilities f ON f.id = a.facility_id WHERE a.id = ?`
    )
    .get(id) as
    | {
        id: string;
        facility_id: string;
        domain: string;
        action: string;
        facility_name: string;
        country: string;
      }
    | undefined;

  const res = db.prepare('DELETE FROM actions WHERE id = ?').run(id);
  const deleted = Number(res.changes) > 0;

  if (deleted && existing) {
    recordActivity(db, {
      facilityId: existing.facility_id,
      facilityName: existing.facility_name,
      country: existing.country,
      eventType: 'action_deleted',
      title: `Acción eliminada (${existing.domain})`,
      detail: existing.action.slice(0, 140),
    });
  }

  return deleted;
}

export function listMonitoring(filters?: {
  facilityId?: string;
  country?: string;
  domain?: string;
}): MonitoringListResponse {
  const db = getDb();

  const rows = db
    .prepare(`
      SELECT m.id, m.facility_id, f.name as facility_name, f.country, f.country_code,
             m.domain, m.indicator, m.action_in_follow_up, m.change_observed,
             m.corrective_measures, m.next_review_date, m.comments,
             m.recorded_at, m.updated_compliance_pct
      FROM monitoring m
      JOIN facilities f ON f.id = m.facility_id
      ORDER BY m.recorded_at DESC, m.id DESC
    `)
    .all() as Array<{
    id: string;
    facility_id: string;
    facility_name: string;
    country: string;
    country_code: string;
    domain: string;
    indicator: string;
    action_in_follow_up: string;
    change_observed: string;
    corrective_measures: string;
    next_review_date: string;
    comments: string;
    recorded_at: string;
    updated_compliance_pct: number | null;
  }>;

  const mapped: MonitoringRecord[] = rows
    .map((m) => ({
      id: m.id,
      facilityId: m.facility_id,
      facilityName: formatFacilityName(m.facility_name),
      country: m.country,
      countryCode: m.country_code,
      domain: m.domain,
      indicator: formatSentenceText(m.indicator),
      actionInFollowUp: formatSentenceText(m.action_in_follow_up),
      change: formatSentenceText(m.change_observed),
      correctiveMeasures: formatSentenceText(m.corrective_measures),
      nextReviewDate: m.next_review_date,
      comments: formatSentenceText(m.comments),
      recordedAt: m.recorded_at,
      updatedCompliancePct: m.updated_compliance_pct,
    }))
    .filter((m) => {
      if (filters?.facilityId && filters.facilityId !== 'ALL' && m.facilityId !== filters.facilityId) {
        return false;
      }
      if (
        filters?.country &&
        filters.country !== 'ALL' &&
        m.country !== filters.country &&
        m.countryCode !== filters.country
      ) {
        return false;
      }
      if (
        filters?.domain &&
        filters.domain !== 'ALL' &&
        m.domain.toLowerCase() !== filters.domain.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

  const upcomingReviews = mapped
    .filter((m) => Boolean(m.nextReviewDate && m.nextReviewDate.trim()))
    .sort((a, b) => {
      const da = parseFlexibleDate(a.nextReviewDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const dbTime = parseFlexibleDate(b.nextReviewDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return da - dbTime;
    })
    .slice(0, 15);

  const facilities = (
    db
      .prepare(
        'SELECT id, name, country, global_compliance_pct as globalCompliancePct FROM facilities ORDER BY name ASC'
      )
      .all() as Array<{ id: string; name: string; country: string; globalCompliancePct: number }>
  )
    .map((f) => ({ ...f, name: formatFacilityName(f.name) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return {
    records: mapped,
    upcomingReviews,
    facilities,
  };
}

export function createMonitoringRecord(input: {
  facilityId: string;
  domain: string;
  indicator?: string;
  actionInFollowUp: string;
  change: string;
  correctiveMeasures: string;
  nextReviewDate: string;
  comments?: string;
  recordedAt?: string;
  updatedCompliancePct?: number | null;
}): MonitoringRecord {
  const db = getDb();
  const fac = db
    .prepare(
      'SELECT id, name, country, country_code, coverage_pct, global_compliance_pct, evaluated_indicators FROM facilities WHERE id = ?'
    )
    .get(input.facilityId) as
    | {
        id: string;
        name: string;
        country: string;
        country_code: string;
        coverage_pct: number;
        global_compliance_pct: number;
        evaluated_indicators: number;
      }
    | undefined;

  if (!fac) {
    throw new Error(`Establecimiento no encontrado: ${input.facilityId}`);
  }

  const id = `mon-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const recordedAt = input.recordedAt || now.slice(0, 10);
  const updatedCompliance =
    typeof input.updatedCompliancePct === 'number' && !Number.isNaN(input.updatedCompliancePct)
      ? Math.max(0, Math.min(100, input.updatedCompliancePct))
      : null;

  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO monitoring (
        id, facility_id, domain, indicator, action_in_follow_up,
        change_observed, corrective_measures, next_review_date,
        comments, recorded_at, updated_compliance_pct
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.facilityId,
      input.domain,
      input.indicator || '',
      input.actionInFollowUp,
      input.change,
      input.correctiveMeasures,
      input.nextReviewDate,
      input.comments || '',
      recordedAt,
      updatedCompliance
    );

    if (updatedCompliance !== null) {
      db.prepare('UPDATE facilities SET global_compliance_pct = ?, rating = ?, updated_at = ? WHERE id = ?').run(
        updatedCompliance,
        computeRating(updatedCompliance, fac.evaluated_indicators),
        now,
        input.facilityId
      );
      db.prepare(`
        INSERT INTO compliance_history (id, facility_id, recorded_date, global_compliance_pct, coverage_pct, source, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        `${input.facilityId}-hist-${Date.now()}`,
        input.facilityId,
        recordedAt,
        updatedCompliance,
        fac.coverage_pct,
        'Ronda de Revisión',
        input.comments || input.change || ''
      );
    }

    recordActivity(db, {
      facilityId: fac.id,
      facilityName: fac.name,
      country: fac.country,
      eventType: 'monitoring_recorded',
      title: `Ronda de revisión registrada (${input.domain})`,
      detail: `${input.actionInFollowUp.slice(0, 120)} · Cambio: ${input.change || 'Registrado'}${
        updatedCompliance !== null ? ` · Cumplimiento actualizado: ${updatedCompliance}%` : ''
      }`,
      createdAt: now,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    id,
    facilityId: fac.id,
    facilityName: fac.name,
    country: fac.country,
    countryCode: fac.country_code,
    domain: input.domain,
    indicator: input.indicator || '',
    actionInFollowUp: input.actionInFollowUp,
    change: input.change,
    correctiveMeasures: input.correctiveMeasures,
    nextReviewDate: input.nextReviewDate,
    comments: input.comments || '',
    recordedAt,
    updatedCompliancePct: updatedCompliance,
  };
}
