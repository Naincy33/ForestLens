import type { PairSummary } from '../api/forestlensApi';

export type NavTab = 'overview' | 'forestmap' | 'risk' | 'live' | 'paper' | 'notebook';

export const isNortheast = (p: PairSummary) =>
  p.lat !== undefined &&
  p.lon !== undefined &&
  p.lat >= 20.6 &&
  p.lat <= 29.9 &&
  p.lon >= 87.4 &&
  p.lon <= 98.2;

/** "Garo Hills, Meghalaya" -> { short: "Garo Hills", state: "Meghalaya" } */
export function splitName(name: string): { short: string; state: string } {
  const i = name.lastIndexOf(',');
  if (i < 0) return { short: name, state: '' };
  return { short: name.slice(0, i).trim(), state: name.slice(i + 1).trim() };
}

export type Severity = 'critical' | 'high' | 'moderate';

export const SEVERITY: Record<Severity, { color: string; soft: string; label: string; rule: string }> = {
  critical: { color: '#D9412B', soft: '#FBEAE6', label: 'Critical', rule: '≥ 5% of forest lost' },
  high: { color: '#E08A2E', soft: '#FCF1E3', label: 'High', rule: '2–5% of forest lost' },
  moderate: { color: '#C9A227', soft: '#FAF5E1', label: 'Moderate', rule: '< 2% of forest lost' },
};

export const severityOf = (lossPct?: number): Severity =>
  lossPct === undefined ? 'moderate' : lossPct >= 5 ? 'critical' : lossPct >= 2 ? 'high' : 'moderate';

/** Human date windows, e.g. "Nov 2019–Feb 2020 vs Nov 2023–Feb 2024". */
export function periodLabel(season: string | null | undefined, ya?: number | null, yb?: number | null) {
  if (!ya || !yb) return '';
  if (season && season.toLowerCase().startsWith('nov')) {
    return `Nov ${ya - 1}–Feb ${ya} vs Nov ${yb - 1}–Feb ${yb}`;
  }
  return `Jun–Aug ${ya} vs Jun–Aug ${yb}`;
}

export const DRIVER_COLORS: Record<string, string> = {
  jhum: '#E08A2E',
  jhum_fire: '#D9412B',
  fire: '#9E2A1B',
  agriculture: '#C9A227',
  plantation: '#7E57C2',
  infrastructure: '#8D9A90',
  mining: '#8D6E63',
  river: '#2D86C4',
  clearing: '#E3B26A',
  logging: '#6D4C41',
  degradation: '#5C8D6A',
  uncertain: '#A0A8A2',
};

export const fmtHa = (v: number | undefined | null, digits = 1) =>
  v === undefined || v === null ? '–' : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(digits);
