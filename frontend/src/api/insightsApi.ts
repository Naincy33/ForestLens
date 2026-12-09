// Analytics, vulnerability (risk) model, recommendations and click-inspect endpoints.
import { API_BASE } from './forestlensApi';

export type ZoneName = 'Non-forest' | 'Low' | 'Medium' | 'High' | 'Very High';

export interface RiskFactor {
  feature: string;
  label: string;
  unit: string;
  site_value: number;
  region_value: number;
  direction: 'higher' | 'lower';
  weight: number;
}

export interface Hotspot {
  lat: number;
  lon: number;
  score: number;
  zone: ZoneName;
  recent_loss_1km: number;
}

export interface SiteRisk {
  zone_ha: Record<ZoneName, number>;
  mean_score: number;
  very_high_share: number;
  factors: RiskFactor[];
  hotspots: Hotspot[];
  repeated_loss_ha: number;
  edge_pressure_ha: number;
  fragmented_ha: number;
  layer: string;
}

export interface Recommendation {
  type: string;
  priority: 'High' | 'Medium' | 'Low';
  title: string;
  action: string;
  evidence: string[];
  locations: Hotspot[];
}

export type LayerKey =
  | 'ndvi_before'
  | 'ndvi_after'
  | 'ndvi_change'
  | 'forest_t1'
  | 'forest_t2'
  | 'change'
  | 'landcover'
  | 'builtup'
  | 'burn'
  | 'risk';

export interface SiteInsights {
  pair_id: string;
  periods: { t1: number; t2: number; season: string };
  forest: {
    t1_ha: number;
    t2_ha: number;
    loss_ha: number;
    gain_ha: number;
    net_change_ha: number;
    net_change_percent: number;
    stable_forest_ha: number;
    stable_nonforest_ha: number;
    gain_method: string;
  };
  burn_scar_ha: number;
  builtup_ha: number;
  landcover_ha: Record<string, number>;
  landcover_year: number;
  elevation_m: { min: number; mean: number; max: number };
  mean_slope_deg: number;
  loss_history: Array<{ year: number; loss_ha: number }>;
  quality: {
    valid_percent: number;
    scenes_before?: number;
    scenes_after?: number;
    season?: string;
    pixel_size_m: number;
    reference_resolution_m: number;
    validated_region: boolean;
    model_threshold: number;
  };
  layers: Partial<Record<LayerKey, string>>;
  risk?: SiteRisk;
  recommendations: Recommendation[];
  action_summary: string;
}

export interface RiskSummary {
  model: string;
  cell_size_m: number;
  target: string;
  prediction_period: string;
  zones: string;
  temporal_validation: {
    auc: number;
    capture_top10: number;
    capture_top25: number;
    base_rate: number;
    train: string;
    test: string;
    loss_rate_by_zone: Record<string, number>;
  };
  spatial_validation: { mean_auc: number | null; per_site: Array<{ site: string; auc: number }> };
  importance: Array<{ feature: string; label: string; unit: string; importance: number; permutation_auc_drop: number }>;
  n_cells: number;
  caveat: string;
  sites: Record<string, { name: string; zone_ha: Record<ZoneName, number>; mean_score: number; very_high_share: number }>;
}

export interface InspectResult {
  pair_id: string;
  lat: number;
  lon: number;
  land_cover: string;
  change_status: string;
  change_probability: number;
  ndvi_before: number;
  ndvi_after: number;
  burn_index_drop: number;
  burn_scar: boolean;
  hansen_tree_cover_2000: number;
  hansen_loss_year: number | null;
  elevation_m: number;
  slope_deg: number;
  clear_pixel: boolean;
  risk?: { zone: ZoneName; score: number; factors: Array<{ feature: string; value: number; percentile: number }> };
}

async function get<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`);
  } catch {
    throw new Error(`Cannot reach the ForestLens API at ${API_BASE}.`);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

const insightsCache = new Map<string, Promise<SiteInsights>>();
export const getInsights = (pairId: string) => {
  if (!insightsCache.has(pairId)) {
    const p = get<SiteInsights>(`/api/insights/${encodeURIComponent(pairId)}`);
    p.catch(() => insightsCache.delete(pairId));
    insightsCache.set(pairId, p);
  }
  return insightsCache.get(pairId)!;
};

let riskCache: Promise<RiskSummary> | null = null;
export const getRiskSummary = () => {
  if (!riskCache) {
    riskCache = get<RiskSummary>('/api/risk/summary');
    riskCache.catch(() => (riskCache = null));
  }
  return riskCache;
};

export const inspectPoint = (pairId: string, lat: number, lon: number) =>
  get<InspectResult>(`/api/inspect/${encodeURIComponent(pairId)}?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`);

export const ZONE_COLORS: Record<ZoneName, string> = {
  'Non-forest': '#C9CFC4',
  Low: '#2EA043',
  Medium: '#E2B93B',
  High: '#E08A2E',
  'Very High': '#D9412B',
};
export const ZONES: ZoneName[] = ['Very High', 'High', 'Medium', 'Low'];
