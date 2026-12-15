// Tipos compartidos para la Plataforma de Monitoreo WASH FIT (OPS/OMS)

export const WASHFIT_DOMAINS = [
  'Agua',
  'Saneamiento',
  'Gestión de Residuos',
  'Higiene de Manos',
  'Limpieza ambiental',
  'Energía y medio ambiente',
  'Gestión y personal',
] as const;

export type WashfitDomain = (typeof WASHFIT_DOMAINS)[number] | string;

export type IndicatorResult = 'Cumple' | 'Parcial' | 'No cumple' | 'No aplica';

export type ActionStatus =
  | 'No iniciado'
  | 'En curso'
  | 'Retrasado'
  | 'Completado';

export type GpsSource = 'pdf' | 'geocoded' | 'corrected' | 'none';

export type MonitoringStatus =
  | 'critico'
  | 'alerta'
  | 'en_seguimiento'
  | 'al_dia';

export type AlertSeverity = 'critica' | 'alta' | 'media';

export type AlertType =
  | 'accion_retrasada'
  | 'revision_vencida'
  | 'riesgo_critico'
  | 'sin_seguimiento';

export type ActivityEventType =
  | 'action_created'
  | 'action_updated'
  | 'action_deleted'
  | 'monitoring_recorded'
  | 'indicator_reevaluated'
  | 'facility_imported'
  | 'system_seeded';

export interface TeamMember {
  name: string;
  role: string;
  responsibility: string;
  email: string;
}

export interface DomainScore {
  domain: string;
  totalIndicators: number;
  evaluatedIndicators: number;
  pointsAchieved: number;
  compliancePct: number;
}

export interface IndicatorEvaluation {
  id?: string;
  domain: string;
  indicator: string;
  result: IndicatorResult;
  findings: string;
}

export interface RiskAssessment {
  id?: string;
  domain: string;
  indicator: string;
  situationResult: string;
  problem: string;
  associatedRisks: string;
  severity: number;
  probability: number;
  riskScore: number;
}

export interface ImprovementAction {
  id: string;
  facilityId?: string;
  facilityName?: string;
  country?: string;
  countryCode?: string;
  domain: string;
  indicator: string;
  problem: string;
  action: string;
  resources: string;
  responsibles: string;
  startDate: string;
  endDate: string;
  cost: string;
  costNumeric: number;
  status: ActionStatus;
  progressPct: number;
  isOverdue?: boolean;
}

export interface MonitoringRecord {
  id: string;
  facilityId?: string;
  facilityName?: string;
  country?: string;
  countryCode?: string;
  domain: string;
  indicator: string;
  actionInFollowUp: string;
  change: string;
  correctiveMeasures: string;
  nextReviewDate: string;
  comments: string;
  recordedAt: string;
  updatedCompliancePct?: number | null;
}

export interface ComplianceSnapshot {
  id?: string;
  date: string;
  globalCompliancePct: number;
  coveragePct: number;
  source: string;
  notes?: string;
}

export interface ActivityLogEntry {
  id: string;
  facilityId: string;
  facilityName: string;
  country?: string;
  eventType: ActivityEventType;
  title: string;
  detail: string;
  actor: string;
  createdAt: string;
}

export interface FacilityRecord {
  id: string;
  sourceFile: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  facilityType: string;
  evaluationDate: string;
  generatedDate: string;
  latitude?: number | null;
  longitude?: number | null;
  gpsSource?: GpsSource;
  gpsNote?: string;
  team: TeamMember[];
  summaryNotes: string;
  coveragePct: number;
  evaluatedIndicators: number;
  totalIndicators: number;
  globalCompliancePct: number;
  rating: string;
  domains: DomainScore[];
  indicators: IndicatorEvaluation[];
  risks: RiskAssessment[];
  actions: ImprovementAction[];
  monitoring: MonitoringRecord[];
  complianceHistory?: ComplianceSnapshot[];
  previousVersions?: string[];
}

export interface SeedPayload {
  generatedAt?: string;
  totalFilesProcessed?: number;
  facilities: FacilityRecord[];
}

// --- API Response Types ---

export interface FacilitySummary {
  id: string;
  sourceFile: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  facilityType: string;
  evaluationDate: string;
  generatedDate: string;
  latitude: number | null;
  longitude: number | null;
  gpsSource: GpsSource;
  gpsNote?: string;
  coveragePct: number;
  evaluatedIndicators: number;
  totalIndicators: number;
  globalCompliancePct: number;
  rating: string;
  domains: DomainScore[];
  actionsCount: number;
  completedActionsCount: number;
  delayedActionsCount: number;
  highRisksCount: number;
  monitoringCount: number;
  monitoringStatus?: MonitoringStatus;
}

export interface FacilityDetail extends FacilityRecord {
  latitude: number | null;
  longitude: number | null;
  gpsSource: GpsSource;
  gpsNote: string;
  complianceHistory: ComplianceSnapshot[];
  activityLog?: ActivityLogEntry[];
}

export interface CountryComparison {
  country: string;
  countryCode: string;
  facilitiesCount: number;
  avgCompliancePct: number;
  avgCoveragePct: number;
  actionsCount: number;
  completedActionsCount: number;
  delayedActionsCount: number;
}

export interface DomainAverage {
  domain: string;
  avgCompliancePct: number;
  facilitiesEvaluated: number;
  totalIndicators: number;
  evaluatedIndicators: number;
}

export interface CriticalGap {
  facilityId: string;
  facilityName: string;
  country: string;
  countryCode: string;
  domain: string;
  indicator: string;
  problem: string;
  riskScore: number;
  severity: number;
  probability: number;
  situationResult: string;
}

export interface DashboardKPIs {
  totalFacilities: number;
  avgGlobalCompliancePct: number;
  avgCoveragePct: number;
  totalActions: number;
  completedActions: number;
  completedActionsPct: number;
  delayedActions: number;
  criticalGapsCount: number;
  totalBudget: number;
  monitoringRecordsCount: number;
}

export interface DashboardFilterOptions {
  countries: Array<{ country: string; countryCode: string }>;
  facilityTypes: string[];
  ratings: string[];
}

export interface DashboardResponse {
  kpis: DashboardKPIs;
  domainAverages: DomainAverage[];
  countryComparison: CountryComparison[];
  facilityRanking: FacilitySummary[];
  criticalGaps: CriticalGap[];
  delayedActionAlerts: ImprovementAction[];
  filterOptions: DashboardFilterOptions;
}

export interface MonitoringMapPoint {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  facilityType: string;
  latitude: number | null;
  longitude: number | null;
  gpsSource: GpsSource;
  gpsNote: string;
  globalCompliancePct: number;
  coveragePct: number;
  rating: string;
  totalActions: number;
  completedActions: number;
  delayedActions: number;
  maxDaysOverdue: number;
  criticalRisksCount: number;
  lastMonitoringDate: string;
  nextReviewDate: string;
  monitoringStatus: MonitoringStatus;
}

export interface MonitoringAlert {
  id: string;
  severity: AlertSeverity;
  type: AlertType;
  facilityId: string;
  facilityName: string;
  country: string;
  countryCode: string;
  title: string;
  detail: string;
  daysOverdue: number;
  dueDate: string;
  actionId?: string;
  domain?: string;
}

export interface MonitoringCenterKPIs {
  totalFacilities: number;
  gpsMappedCount: number;
  criticalCount: number;
  alertCount: number;
  inFollowUpCount: number;
  upToDateCount: number;
  overdueActionsCount: number;
  gapClosureRatePct: number;
  upcomingReviewsCount: number;
  overdueReviewsCount: number;
  totalAlerts: number;
}

export interface MonitoringCenterResponse {
  points: MonitoringMapPoint[];
  alerts: MonitoringAlert[];
  kpis: MonitoringCenterKPIs;
  recentActivity: ActivityLogEntry[];
  filterOptions: {
    countries: Array<{ country: string; countryCode: string }>;
  };
}

export interface ActivityLogResponse {
  events: ActivityLogEntry[];
  total: number;
}

export interface ReevaluateIndicatorPayload {
  indicatorId: string;
  result: IndicatorResult;
  findings?: string;
  actor?: string;
}

export interface ReevaluateIndicatorResponse {
  indicator: IndicatorEvaluation;
  facility: {
    id: string;
    globalCompliancePct: number;
    coveragePct: number;
    evaluatedIndicators: number;
    totalIndicators: number;
    rating: string;
    domains: DomainScore[];
  };
  complianceHistory: ComplianceSnapshot[];
  activityEvent: ActivityLogEntry;
}

export interface UpdateActionPayload {
  status?: ActionStatus;
  progressPct?: number;
  followUpNote?: string;
  actor?: string;
}

export interface ActionsListResponse {
  actions: ImprovementAction[];
  summary: {
    total: number;
    notStarted: number;
    inProgress: number;
    delayed: number;
    completed: number;
    overdueCount: number;
    totalBudget: number;
    avgProgressPct: number;
  };
  filterOptions: {
    countries: string[];
    facilities: Array<{ id: string; name: string; country: string }>;
    domains: string[];
  };
}

export interface MonitoringListResponse {
  records: MonitoringRecord[];
  upcomingReviews: MonitoringRecord[];
  facilities: Array<{ id: string; name: string; country: string; globalCompliancePct: number }>;
}

export interface ImportResponse {
  mode: 'preview' | 'commit';
  success: boolean;
  facility: FacilityRecord;
  alreadyExists?: boolean;
  message: string;
}
