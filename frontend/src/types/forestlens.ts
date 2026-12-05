export type NavTab = 'overview' | 'map' | 'models' | 'drivers' | 'reports';

export type RiskTier = 'Low' | 'Medium' | 'High' | 'Very High';

export type ModelKey = 'ndvi' | 'unet' | 'attention_unet' | 'tinyforest_cd';

export type MapLayerId =
  | 'true_color'
  | 'false_color'
  | 'ndvi'
  | 'forest_t1'
  | 'forest_t2'
  | 'change_loss'
  | 'change_gain'
  | 'cloud_mask'
  | 'risk_heatmap'
  | 'fire_hotspots'
  | 'roads'
  | 'settlements';

export interface DateWindowPair {
  id: string;
  label: string;
  t1Label: string;
  t2Label: string;
  t1Range: string;
  t2Range: string;
  sceneCountT1: number;
  sceneCountT2: number;
  validPixelPct: number;
  cloudMaskedPct: number;
}

export interface TrendPoint {
  period: string;
  forestHa: number;
  ndviMean: number;
  validPct: number;
}

export interface FlaggedPatch {
  id: string;
  name: string;
  subRegion: string;
  lat: number;
  lon: number;
  /** Normalized map position 0..100 for interactive canvas */
  nx: number;
  ny: number;
  /** Normalized radius/size for polygon shape */
  radius: number;
  areaHa: number;
  pixelCount: number;
  primaryDriver: string;
  secondaryDriver: string;
  riskTier: RiskTier;
  unetConfidence: number;
  ndviT1: number;
  ndviT2: number;
  elevationM: number;
  slopeDeg: number;
  validObsT1: number;
  validObsT2: number;
  dynamicWorldClassT1: string;
  statusNote: string;
  /** Polygon offsets relative to nx, ny */
  vertices: Array<[number, number]>;
}

export interface DriverMetric {
  id: string;
  label: string;
  category: 'Anthropogenic' | 'Biophysical' | 'Climate & Terrain';
  overlapPct: number;
  affectedHa: number;
  proximityThreshold: string;
  correlationNote: string;
  severity: RiskTier;
}

export interface FeatureImportanceItem {
  feature: string;
  importancePct: number;
  direction: 'Increases Risk' | 'Mitigates Risk';
  detail: string;
}

export interface ConservationAction {
  id: string;
  priority: RiskTier;
  title: string;
  zone: string;
  cadence: string;
  evidence: string;
  recommendation: string;
}

export interface ErrorTileExample {
  id: string;
  title: string;
  category: 'False Positive' | 'False Negative' | 'True Positive' | 'Boundary Uncertainty';
  location: string;
  coordinates: string;
  ndviPred: string;
  unetPred: string;
  attentionPred: string;
  referenceNote: string;
  explanation: string;
  /** 8x8 simplified pixel grid for visual inspection: 0=non-forest, 1=forest, 2=loss, 3=cloud/shadow, 4=plantation/false-pos */
  grid: number[];
}

export interface ModelMetrics {
  key: ModelKey;
  name: string;
  shortName: string;
  architecture: string;
  threshold: string;
  iou: number;
  precision: number;
  recall: number;
  f1: number;
  mappedLossHa: number;
  patchCount: number;
  inferenceNote: string;
  confusionMatrix: {
    tp: number;
    fp: number;
    fn: number;
    tn: number;
  };
}

export interface EpochPoint {
  epoch: number;
  unetTrainLoss: number;
  unetValIoU: number;
  attnValIoU: number;
}

export interface PatchSensitivityRow {
  minAreaHa: number;
  minPixels: number;
  patchCount: number;
  totalAreaHa: number;
  retentionPct: number;
}

export interface RegionData {
  id: string;
  name: string;
  shortName: string;
  state: string;
  pilotTag: string;
  crs: string;
  centerLat: number;
  centerLon: number;
  bboxLabel: string;
  totalAreaHa: number;
  elevationRange: string;
  climateNote: string;
  summary: string;
  datePairs: DateWindowPair[];
  kpis: {
    baselineForestHa: number;
    currentForestHa: number;
    candidateLossHa: number;
    candidateGainHa: number;
    netChangeHa: number;
    netChangePct: number;
    validCoveragePct: number;
    cloudShadowPct: number;
    patchCount: number;
  };
  landCoverBreakdown: Array<{
    name: string;
    ha: number;
    pct: number;
    color: string;
  }>;
  trendHistory: TrendPoint[];
  riskDistribution: Array<{
    tier: RiskTier;
    ha: number;
    pct: number;
  }>;
  flaggedPatches: FlaggedPatch[];
  drivers: DriverMetric[];
  featureImportance: FeatureImportanceItem[];
  recommendations: ConservationAction[];
  models: Record<ModelKey, ModelMetrics>;
  errorTiles: ErrorTileExample[];
  patchSensitivity: PatchSensitivityRow[];
  /** Geographic features for custom map canvas */
  mapFeatures: {
    riverPath: string;
    aoiBoundaryPath: string;
    roads: Array<{ id: string; label: string; path: string }>;
    fireHotspots: Array<{ id: string; nx: number; ny: number; date: string; frpMw: number }>;
    settlements: Array<{ id: string; name: string; nx: number; ny: number; growthPct: number }>;
    cloudZones: Array<{ id: string; nx: number; ny: number; rx: number; ry: number }>;
    gainZones: Array<{ id: string; nx: number; ny: number; radius: number; ha: number }>;
  };
}

export interface AnalysisRun {
  runId: string;
  regionId: string;
  regionName: string;
  state: string;
  datePair: string;
  modelVersion: string;
  status: 'completed' | 'queued' | 'failed';
  createdAt: string;
  validPct: number;
  lossHa: number | null;
  f1Score: number | null;
  note: string;
}

export interface NortheastStateInfo {
  id: string;
  name: string;
  capital: string;
  forestCoverPct: number;
  pilotRegionId?: string;
  svgPath: string;
  labelX: number;
  labelY: number;
}
