// Client for the ForestLens FastAPI backend (backend/app/main.py).
// Set VITE_API_URL in frontend/.env (or Vercel env vars) to point at the deployed backend.
export const API_BASE: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:8000';

export interface PairSummary {
  id: string;
  name: string;
  lat?: number;
  lon?: number;
  year_a?: number;
  year_b?: number;
  season?: string;
  has_result: boolean;
  thumbnail_url: string | null;
  validated_region?: boolean | null;
  bounds?: LatLngBounds;
  forest_loss_percent?: number;
  forest_loss_area_ha?: number;
  f1?: number;
  top_driver?: string | null;
  has_insights?: boolean;
  risk_mean_score?: number | null;
  risk_very_high_ha?: number | null;
  risk_high_ha?: number | null;
  gain_ha?: number;
  net_change_percent?: number;
}

export type LatLngBounds = [[number, number], [number, number]];

export interface DriverSummary {
  key: string;
  label: string;
  evidence: string;
  area_ha: number;
  share_percent: number;
  patches: number;
}

export interface DriverPatch {
  driver: string;
  driver_label: string;
  area_ha: number;
  lat: number;
  lon: number;
  dnbr: number;
  ndvi_drop: number;
  now_land_cover: string;
}

export interface DriverEstimate {
  summary?: DriverSummary[];
  patches?: DriverPatch[];
  patch_count?: number;
  lulc_year?: number;
  northeast_india?: boolean;
  method?: string;
  error?: string;
}

export interface ConfusionMetrics {
  precision: number;
  recall: number;
  f1: number;
  iou: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

export interface AnalysisResult {
  pair_id: string;
  location: string;
  lat?: number;
  lon?: number;
  years: [number | null, number | null];
  season?: string | null;
  validated_region?: boolean | null;
  threshold: number;
  image_size_px: [number, number];
  pixel_area_m2: number;
  valid_fraction: number;
  total_area_ha: number;
  forest_area_ha: number;
  loss_area_ha: number;
  forest_loss_area_ha: number;
  forest_loss_percent: number;
  changed_percent_of_image: number;
  forest_mask_source: string;
  model: string;
  hansen_loss_area_ha?: number;
  metrics_vs_hansen?: ConfusionMetrics;
  metrics_vs_hansen_ndvi_confirmed?: ConfusionMetrics;
  before_url: string;
  after_url: string;
  mask_url: string;
  overlay_url: string;
  comparison_url: string | null;
  probability_url: string;
  mask_geotiff_url: string;
  bounds?: LatLngBounds;
  drivers?: DriverEstimate;
}

export const fileUrl = (path: string | null | undefined) => (path ? `${API_BASE}${path}` : '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new Error(`Cannot reach the ForestLens API at ${API_BASE}. Is the backend running?`);
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      /* keep statusText */
    }
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const listPairs = () => request<{ pairs: PairSummary[] }>('/api/pairs').then((r) => r.pairs);

export const analyzePair = (pairId: string, threshold?: number) =>
  request<AnalysisResult>('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pair_id: pairId, threshold: threshold ?? null }),
  });

export const fetchLocation = (body: {
  name: string;
  lat: number;
  lon: number;
  year_a: number;
  year_b: number;
  season: 'summer' | 'dry';
}) =>
  request<AnalysisResult>('/api/fetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const uploadPair = (before: File, after: File, name: string) => {
  const form = new FormData();
  form.append('before', before);
  form.append('after', after);
  form.append('name', name || 'Uploaded pair');
  return request<AnalysisResult>('/api/upload', { method: 'POST', body: form });
};
