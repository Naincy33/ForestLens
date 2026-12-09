import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  Flame,
  Loader2,
  MapPin,
  Microscope,
  Route,
  ShieldAlert,
  Sprout,
  Users,
} from 'lucide-react';
import { Bar, BarChart, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PairSummary } from '../api/forestlensApi';
import {
  ZONE_COLORS,
  ZONES,
  getInsights,
  getRiskSummary,
  type Recommendation,
  type RiskSummary,
  type SiteInsights,
} from '../api/insightsApi';
import { LeafHeaderAccent } from '../components/BotanicalMotif';
import { splitName, type NavTab } from '../lib/sites';

const card = 'rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)]';
const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid #DFE5D8',
  backgroundColor: 'rgba(255,255,255,0.98)',
  boxShadow: '0 8px 24px rgba(20,39,28,0.14)',
  fontSize: '12px',
  padding: '6px 10px',
};
const REC_ICONS: Record<string, typeof MapPin> = {
  field_verification: Microscope,
  frequent_review: CalendarClock,
  fire: Flame,
  restoration: Sprout,
  edge_monitoring: Route,
  community: Users,
};
const PRIORITY_STYLE: Record<Recommendation['priority'], string> = {
  High: 'bg-[#FBEAE6] text-[#B33D24]',
  Medium: 'bg-[#FCF1E3] text-[#B0691B]',
  Low: 'bg-[#EEF2EA] text-[#4E6153]',
};

function Title({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <LeafHeaderAccent />
        <h2 className="truncate text-[15px] font-semibold text-[#15281D]">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

export function RiskPage({
  sites,
  activeSiteId,
  onSelectSite,
  onNavigate,
}: {
  sites: PairSummary[];
  activeSiteId: string | null;
  onSelectSite: (id: string) => void;
  onNavigate: (tab: NavTab) => void;
}) {
  const [summary, setSummary] = useState<RiskSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ins, setIns] = useState<SiteInsights | null>(null);
  const [importanceMode, setImportanceMode] = useState<'importance' | 'permutation_auc_drop'>('importance');

  useEffect(() => {
    getRiskSummary()
      .then(setSummary)
      .catch((e) => setError((e as Error).message));
  }, []);

  useEffect(() => {
    if (!activeSiteId) return;
    let cancel = false;
    setIns(null);
    getInsights(activeSiteId)
      .then((i) => !cancel && setIns(i))
      .catch(() => !cancel && setIns(null));
    return () => {
      cancel = true;
    };
  }, [activeSiteId]);

  const zoneRows = useMemo(() => {
    if (!summary) return [];
    return Object.entries(summary.sites)
      .map(([id, v]) => ({ id, name: splitName(v.name).short, ...v.zone_ha, score: v.mean_score }))
      .sort((a, b) => (b['Very High'] ?? 0) - (a['Very High'] ?? 0));
  }, [summary]);

  if (error) {
    return (
      <div className={`${card} text-sm text-[#8A2F1C]`}>
        <AlertTriangle className="mr-1.5 inline h-4 w-4" /> {error}
      </div>
    );
  }
  if (!summary) {
    return (
      <div className={`${card} flex items-center gap-2 text-sm text-[#56685B]`}>
        <Loader2 className="h-4 w-4 animate-spin" /> Loading the vulnerability model…
      </div>
    );
  }

  const t = summary.temporal_validation;
  const activeName = sites.find((s) => s.id === activeSiteId)?.name ?? '';
  const imp = [...summary.importance]
    .sort((a, b) => b[importanceMode] - a[importanceMode])
    .map((d) => ({ label: d.label, value: Math.max(0, Number((d[importanceMode] * 100).toFixed(2))) }));
  const zoneRate = ZONES.map((z) => ({ zone: z, rate: Math.round((t.loss_rate_by_zone[z] ?? 0) * 1000) / 10 }));
  const lift = (t.loss_rate_by_zone['Very High'] ?? 0) / Math.max(t.loss_rate_by_zone.Low ?? 0, 0.001);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#DCE2D5] bg-gradient-to-br from-[#F7F9F4] via-[#F2F0E6] to-[#F6E3DA] p-5 sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A4A33]">
              <ShieldAlert className="h-3.5 w-3.5" /> Forest vulnerability · {summary.prediction_period}
            </div>
            <h1 className="font-serif-display mt-1.5 text-[36px] leading-[1.05] tracking-tight text-[#143523] sm:text-[46px]">Risk &amp; Actions</h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-[#425547]">
              A Random Forest learns where forest loss happened next from past loss, forest edges, terrain, settlements and farmland,
              then ranks every 160 m forest cell for the coming years. Each site gets practical actions with the evidence behind them.
            </p>
          </div>
          <div className="flex shrink-0 items-start gap-2 rounded-xl border border-[#EBCFC3] bg-white/70 p-3 text-[11.5px] leading-snug text-[#6B4A3F] lg:max-w-xs">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {summary.caveat}
          </div>
        </div>
      </section>

      {/* Validation */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { v: t.auc.toFixed(2), l: 'AUC on a later period', s: 'trained 2015 → tested on 2020–23 loss' },
          { v: summary.spatial_validation.mean_auc?.toFixed(2) ?? '–', l: 'AUC on unseen sites', s: 'leave-one-site-out' },
          { v: `${Math.round(t.capture_top25 * 100)}%`, l: 'Loss caught in top 25%', s: 'of later loss cells in High + Very High' },
          { v: `${lift.toFixed(1)}×`, l: 'Very High vs Low', s: 'how much more often Very High cells lost forest' },
        ].map((k) => (
          <div key={k.l} className="rounded-2xl border border-[#E2E6DC] bg-white px-4 py-3.5">
            <div className="text-[24px] font-semibold tracking-tight tabular-nums text-[#14271C]">{k.v}</div>
            <div className="text-[12px] font-medium text-[#3F5244]">{k.l}</div>
            <div className="mt-0.5 text-[10.5px] text-[#7A887D]">{k.s}</div>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${card} lg:col-span-5`}>
          <Title
            title="What drives the risk score"
            aside={
              <div className="flex rounded-lg bg-[#EEF2EA] p-0.5 text-[10.5px] font-semibold">
                {(
                  [
                    ['importance', 'Model'],
                    ['permutation_auc_drop', 'Permutation'],
                  ] as const
                ).map(([k, l]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setImportanceMode(k)}
                    className={`rounded-md px-2 py-0.5 ${importanceMode === k ? 'bg-white text-[#173B27] shadow-sm' : 'text-[#5E6F62]'}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            }
          />
          <p className="mt-0.5 text-[11.5px] text-[#69796D]">
            {importanceMode === 'importance' ? 'Random Forest feature importance (%).' : 'Drop in AUC (×100) when the input is shuffled on the later period.'}
          </p>
          <div className="mt-2 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={imp} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 8 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="label" width={210} tick={{ fontSize: 10.5, fill: '#4E6153' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgba(23,59,39,0.05)' }} contentStyle={tooltipStyle} formatter={(v: number) => [v, importanceMode === 'importance' ? 'importance %' : 'AUC drop ×100']} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} fill="#2D6A44" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`${card} lg:col-span-3`}>
          <Title title="Do the zones work?" />
          <p className="mt-0.5 text-[11.5px] text-[#69796D]">Share of cells that actually lost forest in 2020–23, by the zone the 2015 model gave them.</p>
          <div className="mt-2 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneRate} margin={{ top: 8, right: 4, bottom: 0, left: -22 }}>
                <XAxis dataKey="zone" tick={{ fontSize: 10.5, fill: '#4E6153' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10.5, fill: '#7A887D' }} unit="%" axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v}%`, 'cells with later loss']} />
                <Bar dataKey="rate" radius={[6, 6, 0, 0]}>
                  {zoneRate.map((z) => (
                    <Cell key={z.zone} fill={ZONE_COLORS[z.zone]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-[10.5px] text-[#7A887D]">Base rate {Math.round(t.base_rate * 100)}% of forest cells.</p>
        </div>

        <div className={`${card} lg:col-span-4`}>
          <Title title="Vulnerability by site" aside={<span className="text-[11px] text-[#6B7A6E]">ha · click to select</span>} />
          <div className="mt-2 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneRows} layout="vertical" margin={{ top: 4, right: 8, bottom: 0, left: 4 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={108} tick={{ fontSize: 10.5, fill: '#4E6153' }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgba(23,59,39,0.05)' }} contentStyle={tooltipStyle} formatter={(v: number, n) => [`${v} ha`, n]} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 10.5 }} />
                {ZONES.map((z) => (
                  <Bar
                    key={z}
                    dataKey={z}
                    stackId="a"
                    fill={ZONE_COLORS[z]}
                    className="cursor-pointer"
                    onClick={(d: { id?: string }) => d.id && onSelectSite(d.id)}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Site actions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${card} lg:col-span-8`}>
          <Title
            title={`Recommended actions · ${activeName}`}
            aside={
              <button type="button" onClick={() => onNavigate('forestmap')} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#355640] hover:text-[#173B27]">
                Show on map <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          {!ins ? (
            <p className="mt-4 flex items-center gap-2 text-xs text-[#6B7A6E]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
            </p>
          ) : (
            <>
              <p className="mt-3 rounded-xl bg-[#F1F5EE] p-3 text-[12.5px] leading-relaxed text-[#2F4535]">{ins.action_summary}</p>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {ins.recommendations.map((r) => {
                  const Icon = REC_ICONS[r.type] ?? ShieldAlert;
                  return (
                    <div key={r.type} className="rounded-xl border border-[#EEF1EA] p-3.5 transition hover:border-[#D5DDCF]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F1F5EE] text-[#173B27]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="text-[13px] font-semibold leading-tight text-[#173B27]">{r.title}</span>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${PRIORITY_STYLE[r.priority]}`}>{r.priority}</span>
                      </div>
                      <p className="mt-2 text-[12px] text-[#3F5244]">{r.action}</p>
                      <div className="mt-2 text-[10.5px] font-semibold uppercase tracking-wider text-[#8A988D]">Evidence</div>
                      <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[11.5px] text-[#56685B]">
                        {r.evidence.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                      {r.locations.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {r.locations.map((l, i) => (
                            <span key={i} className="inline-flex items-center gap-1 rounded-md bg-[#F6F8F3] px-1.5 py-0.5 font-mono-telemetry text-[10.5px] text-[#3F5244]">
                              <MapPin className="h-3 w-3" /> {l.lat}, {l.lon}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {ins.recommendations.length === 0 && <p className="text-xs text-[#6B7A6E]">No specific actions triggered for this site.</p>}
              </div>
            </>
          )}
        </div>

        <div className={`${card} lg:col-span-4`}>
          <Title title="Why this site is at risk" aside={<BrainCircuit className="h-4 w-4 text-[#6B7A6E]" />} />
          {ins?.risk ? (
            <>
              <p className="mt-1 text-[11.5px] text-[#69796D]">Inputs where this site's high-risk cells differ most from the region, weighted by importance.</p>
              <div className="mt-3 space-y-2.5">
                {ins.risk.factors.map((f) => {
                  const max = Math.max(f.site_value, f.region_value, 1e-6);
                  return (
                    <div key={f.feature}>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-[#24392B]">{f.label}</span>
                        <span className={`text-[10.5px] font-semibold ${f.direction === 'higher' ? 'text-[#B33D24]' : 'text-[#2D6A44]'}`}>{f.direction}</span>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        <div className="flex items-center gap-2 text-[10.5px] text-[#6A7B6E]">
                          <span className="w-10">site</span>
                          <span className="h-1.5 flex-1 rounded-full bg-[#ECEFE7]">
                            <span className="block h-1.5 rounded-full bg-[#D9412B]" style={{ width: `${(100 * f.site_value) / max}%` }} />
                          </span>
                          <span className="w-16 text-right tabular-nums">
                            {f.site_value} {f.unit === '%' || f.unit.startsWith('%') ? '%' : f.unit}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10.5px] text-[#6A7B6E]">
                          <span className="w-10">region</span>
                          <span className="h-1.5 flex-1 rounded-full bg-[#ECEFE7]">
                            <span className="block h-1.5 rounded-full bg-[#8BA68E]" style={{ width: `${(100 * f.region_value) / max}%` }} />
                          </span>
                          <span className="w-16 text-right tabular-nums">
                            {f.region_value} {f.unit === '%' || f.unit.startsWith('%') ? '%' : f.unit}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  ['Repeated loss', ins.risk.repeated_loss_ha],
                  ['Edge pressure', ins.risk.edge_pressure_ha],
                  ['Fragmented', ins.risk.fragmented_ha],
                ].map(([k, v]) => (
                  <div key={k as string} className="rounded-xl bg-[#F6F8F3] p-2">
                    <div className="text-[15px] font-semibold tabular-nums text-[#14271C]">{v}</div>
                    <div className="text-[10px] text-[#6B7A6E]">{k} (ha)</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-4 text-xs text-[#6B7A6E]">{ins ? 'No vulnerability estimate for this site.' : 'Loading…'}</p>
          )}
        </div>
      </section>

      <section className={`${card} text-[11.5px] leading-relaxed text-[#56685B]`}>
        <b className="text-[#173B27]">Method.</b> {summary.model}; {summary.n_cells.toLocaleString()} forest cells of {summary.cell_size_m} m. Target:{' '}
        {summary.target.toLowerCase()}. Zones: {summary.zones}. Validation: {t.train} → {t.test}; spatial check leaves each site out of training.
        Inputs come from Hansen GFC v1.12, Copernicus DEM (GLO-30) and Impact Observatory land cover. Roads are not a model input; built-up land is
        used as a proxy for settlements and roads.
      </section>
    </div>
  );
}
