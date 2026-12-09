import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Flame,
  Globe2,
  Layers,
  Loader2,
  MapPin,
  Satellite,
  ShieldAlert,
  Sprout,
  TrendingDown,
  Trees,
  Database,
} from 'lucide-react';
import { Bar, BarChart, Cell, Pie, PieChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyzePair, fileUrl, type AnalysisResult, type PairSummary } from '../api/forestlensApi';
import { ZONE_COLORS, ZONES, getInsights, type SiteInsights } from '../api/insightsApi';
import { KpiCard } from '../components/KpiCard';
import { BotanicalCornerSpray, LeafHeaderAccent } from '../components/BotanicalMotif';
import {
  DRIVER_COLORS,
  SEVERITY,
  fmtHa,
  periodLabel,
  severityOf,
  splitName,
  type NavTab,
} from '../lib/sites';

interface OverviewPageProps {
  site: PairSummary | null;
  sites: PairSummary[];
  onSelectSite: (id: string) => void;
  onNavigate: (tab: NavTab) => void;
}

const card = 'rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)]';
const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid #DFE5D8',
  backgroundColor: 'rgba(255,255,255,0.98)',
  boxShadow: '0 8px 24px rgba(20,39,28,0.14)',
  fontSize: '12px',
  padding: '6px 10px',
};

function CardTitle({ title, aside }: { title: string; aside?: React.ReactNode }) {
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

function patchTier(areaHa: number) {
  if (areaHa >= 10) return { label: 'Very High', color: '#B33D24', bg: '#FBEAE6' };
  if (areaHa >= 4) return { label: 'High', color: '#B0691B', bg: '#FCF1E3' };
  return { label: 'Medium', color: '#7A6A1E', bg: '#FAF5E1' };
}

function summarise(r: AnalysisResult, short: string) {
  const top = r.drivers?.summary?.[0];
  const parts = [
    `The model detected ${r.forest_loss_area_ha} ha of forest loss in this ${Math.round(r.total_area_ha / 100)} km² tile around ${short}, ${r.forest_loss_percent}% of the forest present at the start.`,
  ];
  if (top) parts.push(`Most of it looks like ${top.label.toLowerCase()} (${top.share_percent}% of the detected area).`);
  return parts.join(' ');
}

export function OverviewPage({ site, sites, onSelectSite, onNavigate }: OverviewPageProps) {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [split, setSplit] = useState(50);
  const [insights, setInsights] = useState<SiteInsights | null>(null);

  useEffect(() => {
    if (!site) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    getInsights(site.id)
      .then((i) => !cancelled && setInsights(i))
      .catch(() => !cancelled && setInsights(null));
    analyzePair(site.id)
      .then((r) => !cancelled && setResult(r))
      .catch((e) => !cancelled && setError((e as Error).message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [site]);

  if (!site) {
    return (
      <div className={`${card} flex min-h-[320px] flex-col items-center justify-center text-center`}>
        <Satellite className="h-8 w-8 text-[#6A7B6E]" />
        <p className="mt-3 text-sm font-semibold text-[#15281D]">Waiting for the ForestLens backend</p>
        <p className="mt-1 max-w-md text-xs text-[#6B7A6E]">
          Start it with <code className="font-mono-telemetry">uvicorn app.main:app --app-dir backend --port 8000</code>, then reload.
        </p>
      </div>
    );
  }

  const { short, state } = splitName(site.name);
  const r = result && result.pair_id === site.id ? result : null;
  const ins = insights && insights.pair_id === site.id ? insights : null;
  const zoneData = ins?.risk ? ZONES.map((z) => ({ zone: z, ha: ins.risk!.zone_ha[z] ?? 0 })) : [];
  const drivers = r?.drivers?.summary ?? [];
  const patches = r?.drivers?.patches ?? [];
  const m = r?.metrics_vs_hansen;
  const mVisible = r?.metrics_vs_hansen_ndvi_confirmed;
  const sev = SEVERITY[severityOf(site.forest_loss_percent)];
  const period = periodLabel(r?.season ?? site.season, site.year_a, site.year_b);
  const bbox = r?.bounds
    ? `${r.bounds[0][0].toFixed(2)}°N–${r.bounds[1][0].toFixed(2)}°N · ${r.bounds[0][1].toFixed(2)}°E–${r.bounds[1][1].toFixed(2)}°E`
    : site.lat !== undefined
      ? `${site.lat.toFixed(3)}°N · ${site.lon?.toFixed(3)}°E`
      : '';

  const comparison = [...sites]
    .filter((s) => s.forest_loss_percent !== undefined)
    .sort((a, b) => (b.forest_loss_percent ?? 0) - (a.forest_loss_percent ?? 0))
    .map((s) => ({ id: s.id, name: splitName(s.name).short, loss: s.forest_loss_percent ?? 0, ha: s.forest_loss_area_ha ?? 0 }));
  const totalHa = sites.reduce((a, s) => a + (s.forest_loss_area_ha ?? 0), 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#DCE2D5] bg-[#EAEFE6] shadow-[0_2px_10px_rgba(23,59,39,0.04)]">
        <div className="absolute inset-0 bg-cover bg-right bg-no-repeat" style={{ backgroundImage: "url('/hero-canopy.jpg')" }} aria-hidden="true" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(247,249,244,0.97) 0%, rgba(244,247,240,0.93) 40%, rgba(235,241,232,0.5) 62%, rgba(19,46,31,0.3) 100%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex min-h-[200px] flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C6452]">
              <span>{state}</span>
              {period && (
                <>
                  <span className="text-[#9AA89B]">•</span>
                  <span>{period}</span>
                </>
              )}
              <span className="rounded-full px-2 py-0.5 text-[10px] tracking-[0.08em]" style={{ background: sev.soft, color: sev.color }}>
                {sev.label} risk
              </span>
            </div>
            <h1 className="font-serif-display mt-1.5 text-[38px] leading-[1.02] tracking-tight text-[#143523] sm:text-[50px]">{short} Brief</h1>
            <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-[#425547]">
              {r ? summarise(r, short) : loading ? 'Loading the latest analysis…' : error ?? ''}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" onClick={() => onNavigate('forestmap')} className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#153A26] transition hover:gap-3">
                <span>View on risk map</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onNavigate('live')} className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#4E6753] transition hover:gap-3 hover:text-[#153A26]">
                <span>Full analysis</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {bbox && <span className="font-mono-telemetry text-[11.5px] text-[#66786A]">{bbox}</span>}
            </div>
          </div>
          <div className="hidden text-right sm:block">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#F1F6F2] drop-shadow-sm">Multitemporal Sentinel-2</div>
            <div className="mt-0.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#D7E6DA] drop-shadow-sm">10 m canopy intelligence</div>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label={`Forest ${site.year_a ?? 'start'}`}
          value={ins ? `${fmtHa(ins.forest.t1_ha, 0)} ha` : r ? `${fmtHa(r.forest_area_ha, 0)} ha` : '–'}
          deltaText={r ? `${((r.forest_area_ha / r.total_area_ha) * 100).toFixed(1)}%` : '–'}
          deltaSub="of the 5 km tile"
          tone="neutral"
          icon={<Trees className="h-4 w-4" />}
        />
        <KpiCard
          label={`Forest ${site.year_b ?? 'end'}`}
          value={ins ? `${fmtHa(ins.forest.t2_ha, 0)} ha` : '–'}
          deltaText={ins ? `${ins.forest.net_change_percent > 0 ? '+' : ''}${ins.forest.net_change_percent}%` : '–'}
          deltaSub={ins ? `${ins.forest.net_change_ha} ha net change` : 'net change'}
          tone={ins && ins.forest.net_change_percent >= 0 ? 'positive' : 'negative'}
          icon={<Layers className="h-4 w-4" />}
          sparkPath="M0 10 C22 12, 44 18, 66 22 C78 24, 88 26, 96 28 L96 34 L0 34 Z"
        />
        <KpiCard
          label="Candidate loss"
          value={r ? `${r.forest_loss_area_ha} ha` : '–'}
          deltaText={r ? `-${r.forest_loss_percent}%` : '–'}
          deltaSub={`${r?.drivers?.patch_count ?? patches.length} patches`}
          tone="negative"
          icon={<TrendingDown className="h-4 w-4" />}
          sparkPath="M0 8 C22 10, 44 16, 66 22 C78 24, 88 27, 96 29 L96 34 L0 34 Z"
        />
        <KpiCard
          label="Candidate gain"
          value={ins ? `${ins.forest.gain_ha} ha` : '–'}
          deltaText="+Regrowth"
          deltaSub="NDVI-based, unverified"
          tone="positive"
          icon={<Sprout className="h-4 w-4" />}
        />
        <KpiCard
          label="Very High vulnerability"
          value={ins?.risk ? `${ins.risk.zone_ha['Very High']} ha` : '–'}
          deltaText={ins?.risk ? `${ins.risk.zone_ha.High} ha` : '–'}
          deltaSub="High · 2024–27 ranking"
          tone="negative"
          icon={<ShieldAlert className="h-4 w-4" />}
        />
      </section>

      {/* Before / after · drivers · priority patches */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
<<<<<<< HEAD
        <div className={`${card} lg:col-span-5`}>
          <CardTitle
            title="Before & After"
            aside={<span className="text-[11.5px] font-medium text-[#6B7A6E]">drag to compare</span>}
          />
          <div className="relative mt-3 aspect-square w-full overflow-hidden rounded-xl bg-[#E7ECE3]">
            {r ? (
              <>
                <img src={fileUrl(r.overlay_url)} alt={`${short} after, with detected loss in red`} className="absolute inset-0 h-full w-full object-cover" />
                <img
                  src={fileUrl(r.before_url)}
                  alt={`${short} before`}
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                />
                <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-2 py-0.5 text-[10.5px] font-medium text-white">Before {site.year_a}</span>
                <span className="absolute right-2.5 top-2.5 rounded-md bg-[#B33D24]/85 px-2 py-0.5 text-[10.5px] font-medium text-white">After {site.year_b} + loss</span>
              </>
            ) : (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-[#6A7B6E]" />
              </div>
            )}
=======
        {/* Card A: Land Cover Composition Donut */}
        <div className="relative min-w-0 rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-4 flex flex-col justify-between">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <BotanicalCornerSpray className="absolute -bottom-2 -left-2 h-24 w-24 opacity-85" />
          </div>

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="truncate text-[15px] font-semibold text-[#15281D]">
                Land-Cover Composition
              </h2>
            </div>
            <span className="shrink-0 text-[11.5px] font-medium text-[#6B7A6E]">
              {activeDatePair.id}
            </span>
          </div>

          <div className="relative z-10 my-3 flex flex-col items-center gap-3.5 sm:flex-row lg:flex-col">
            <div className="relative h-36 w-36 shrink-0">
              <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
                <span className="text-[15px] font-bold tracking-tight text-[#14271C] tabular-nums">
                  {(region.totalAreaHa / 1000).toFixed(1)}k ha
                </span>
                <span className="text-[10px] font-medium text-[#6B7A6E]">AOI Total</span>
              </div>
              <div className="relative z-10 h-full w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={region.landCoverBreakdown}
                      dataKey="ha"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={66}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {region.landCoverBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number) => `${formatHa(val)} ha`}
                      allowEscapeViewBox={{ x: true, y: true }}
                      wrapperStyle={{ zIndex: 50, pointerEvents: 'none' }}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #DFE5D8',
                        backgroundColor: 'rgba(255, 255, 255, 0.98)',
                        boxShadow: '0 8px 24px rgba(20, 39, 28, 0.14)',
                        fontSize: '12px',
                        padding: '6px 10px',
                        whiteSpace: 'nowrap',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="w-full min-w-0 space-y-1.5">
              {region.landCoverBreakdown.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 text-[12px]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate text-[#485A4D]">{item.name}</span>
                  </div>
                  <span className="shrink-0 font-semibold text-[#18291E] tabular-nums">
                    {item.pct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#355640] hover:text-[#173B27]"
            >
              <span>Inspect Layers</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
>>>>>>> origin/feature/frontend-setup
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Before and after slider"
            className="mt-2 w-full accent-[#173B27]"
          />
        </div>

        <div className={`${card} relative flex flex-col lg:col-span-4`}>
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <BotanicalCornerSpray className="absolute -right-3 -top-3 h-20 w-20 rotate-90 opacity-50" />
          </div>
          <CardTitle title="Probable Drivers" aside={<span className="text-[11.5px] font-medium text-[#6B7A6E]">estimated</span>} />
          {drivers.length > 0 ? (
            <>
              <div className="relative mx-auto mt-3 h-40 w-40">
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[17px] font-bold tabular-nums text-[#14271C]">{r?.forest_loss_area_ha} ha</span>
                  <span className="text-[10px] font-medium text-[#6B7A6E]">detected loss</span>
                </div>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={drivers} dataKey="area_ha" nameKey="label" innerRadius={50} outerRadius={74} paddingAngle={2} stroke="none">
                      {drivers.map((d) => (
                        <Cell key={d.key} fill={DRIVER_COLORS[d.key] ?? '#999'} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `${v} ha`} contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="relative z-10 mt-3 space-y-2">
                {drivers.map((d) => (
                  <div key={d.key} className="flex items-start justify-between gap-2 text-[12px]">
                    <span className="flex min-w-0 items-start gap-2">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: DRIVER_COLORS[d.key] ?? '#999' }} />
                      <span className="text-[#3F5244]">{d.label}</span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#18291E]">{d.share_percent}%</span>
                  </div>
                ))}
              </div>
              <p className="relative z-10 mt-auto pt-3 text-[10.5px] leading-snug text-[#7A887D]">
                From land cover after the change, burn signal and patch shape. Not verified on the ground.
              </p>
            </>
          ) : (
            <p className="mt-4 text-xs text-[#6B7A6E]">{r?.drivers?.error ?? (loading ? 'Loading…' : 'No loss patches to classify.')}</p>
          )}
        </div>

        <div className={`${card} flex flex-col lg:col-span-3`}>
          <CardTitle
            title="Priority Patches"
            aside={
              <button type="button" onClick={() => onNavigate('forestmap')} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#355640] hover:text-[#173B27]">
                Map <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="mt-3 space-y-2">
            {patches.slice(0, 5).map((p, i) => {
              const tier = patchTier(p.area_ha);
              const Icon = p.driver.includes('fire') ? Flame : MapPin;
              return (
                <button
                  key={`${p.lat}-${p.lon}-${i}`}
                  type="button"
                  onClick={() => onNavigate('forestmap')}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#EEF1EA] bg-[#F8FAF6] p-2.5 text-left transition hover:border-[#D5DDCF] hover:bg-[#F1F5EE]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: tier.bg, color: tier.color }}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-[#173B27]">{p.driver_label}</span>
                    <span className="block truncate text-[11px] text-[#6B7A6E]">
                      {p.area_ha} ha · now {p.now_land_cover}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold" style={{ background: tier.bg, color: tier.color }}>
                    {tier.label}
                  </span>
                </button>
              );
            })}
            {r && patches.length === 0 && <p className="text-xs text-[#6B7A6E]">No loss patches detected.</p>}
          </div>
        </div>
      </section>

      {/* Northeast comparison · accuracy */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${card} lg:col-span-8`}>
          <CardTitle
            title="Forest Loss Across Northeast Sites"
            aside={<span className="text-[11.5px] font-medium text-[#6B7A6E]">{comparison.length} sites · {totalHa.toFixed(0)} ha detected</span>}
          />
          <p className="mt-0.5 text-[11.5px] text-[#69796D]">Share of forest lost, 2020 → 2024. Click a bar to open that site.</p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: '#5E6F62' }} interval={0} angle={-28} textAnchor="end" height={62} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#7A887D' }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip
                  cursor={{ fill: 'rgba(23,59,39,0.05)' }}
                  contentStyle={tooltipStyle}
                  formatter={(v: number, _n, item) => [`${v}% · ${(item.payload as { ha: number }).ha} ha`, 'Forest lost']}
                />
                <Bar dataKey="loss" radius={[6, 6, 0, 0]} onClick={(d: { id?: string }) => d.id && onSelectSite(d.id)} className="cursor-pointer">
                  {comparison.map((c) => (
                    <Cell key={c.id} fill={SEVERITY[severityOf(c.loss)].color} fillOpacity={c.id === site.id ? 1 : 0.45} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap gap-4 text-[11px] text-[#5E6F62]">
            {(['critical', 'high', 'moderate'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SEVERITY[k].color }} />
                {SEVERITY[k].label} ({SEVERITY[k].rule})
              </span>
            ))}
          </div>
        </div>

        <div className={`${card} flex flex-col lg:col-span-4`}>
          <CardTitle title="Model Check" aside={<span className="text-[11.5px] font-medium text-[#6B7A6E]">vs Hansen GFC</span>} />
          {m ? (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  ['Precision', m.precision, 'loss marked that is real'],
                  ['Recall', m.recall, 'real loss that was found'],
                  ['F1 score', m.f1, 'balance of both'],
                  ['IoU', m.iou, 'overlap of areas'],
                ].map(([label, v, hint]) => (
                  <div key={label as string} className="rounded-xl bg-[#F6F8F3] p-3">
                    <div className="text-[11px] text-[#6B7A6E]">{label}</div>
                    <div className="text-[20px] font-semibold tabular-nums text-[#14271C]">{Math.round((v as number) * 100)}%</div>
                    <div className="mt-1 h-1.5 rounded-full bg-[#E3E9DF]">
                      <div className="h-1.5 rounded-full bg-[#2D6A44]" style={{ width: `${Math.round((v as number) * 100)}%` }} />
                    </div>
                    <div className="mt-1 text-[10px] text-[#8A988D]">{hint}</div>
                  </div>
                ))}
              </div>
              {mVisible && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E3EADF] p-2.5 text-[11.5px] text-[#3F5244]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D6A44]" />
                  Against loss still visible in the images: F1 <b className="tabular-nums">{Math.round(mVisible.f1 * 100)}%</b>
                </div>
              )}
              <p className="mt-auto pt-3 text-[10.5px] leading-snug text-[#7A887D]">
                {r?.validated_region
                  ? 'Validated region for this model.'
                  : 'Untested region: the model was trained on European forests. Old jhum clearings that regrew are often missed.'}
              </p>
            </>
          ) : (
            <p className="mt-4 text-xs text-[#6B7A6E]">{loading ? 'Loading…' : 'No reference data for this site.'}</p>
          )}
        </div>
      </section>

      {/* Change over time · vulnerability · data quality */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`${card} lg:col-span-5`}>
          <CardTitle title="Forest Loss Over Time" aside={<span className="text-[11.5px] font-medium text-[#6B7A6E]">Hansen GFC, ha / year</span>} />
          <p className="mt-0.5 text-[11.5px] text-[#69796D]">Annual tree-cover loss inside this tile. Shaded: the period compared by the model.</p>
          <div className="mt-3 h-[210px]">
            {ins ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ins.loss_history} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
                  <ReferenceArea x1={site.year_a ?? 2020} x2={(site.year_b ?? 2024) - 1} fill="#D9412B" fillOpacity={0.07} />
                  <XAxis dataKey="year" tick={{ fontSize: 10.5, fill: '#5E6F62' }} axisLine={false} tickLine={false} interval={3} />
                  <YAxis tick={{ fontSize: 10.5, fill: '#7A887D' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'rgba(23,59,39,0.05)' }} contentStyle={tooltipStyle} formatter={(v: number) => [`${v} ha`, 'Loss']} />
                  <Bar dataKey="loss_ha" radius={[4, 4, 0, 0]}>
                    {ins.loss_history.map((h) => (
                      <Cell key={h.year} fill={h.year >= (site.year_a ?? 2020) && h.year < (site.year_b ?? 2024) ? '#D9412B' : '#8BA68E'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#6A7B6E]" />
              </div>
            )}
          </div>
        </div>

        <div className={`${card} flex flex-col lg:col-span-4`}>
          <CardTitle
            title="Vulnerability Zones"
            aside={
              <button type="button" onClick={() => onNavigate('risk')} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#355640] hover:text-[#173B27]">
                Risk & actions <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          {ins?.risk ? (
            <>
              <div className="mt-3 flex items-center gap-4">
                <div className="relative h-32 w-32 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={zoneData} dataKey="ha" nameKey="zone" innerRadius={38} outerRadius={60} paddingAngle={2} stroke="none">
                        {zoneData.map((z) => (
                          <Cell key={z.zone} fill={ZONE_COLORS[z.zone]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => `${v} ha`} contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {zoneData.map((z) => (
                    <div key={z.zone} className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-2 text-[#3F5244]">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: ZONE_COLORS[z.zone] }} />
                        {z.zone}
                      </span>
                      <span className="font-semibold tabular-nums">{z.ha} ha</span>
                    </div>
                  ))}
                </div>
              </div>
              {ins.recommendations[0] && (
                <div className="mt-3 rounded-xl border border-[#F3D9D2] bg-[#FDF5F2] p-2.5 text-[11.5px]">
                  <div className="font-semibold text-[#8A2F1C]">Top action: {ins.recommendations[0].title}</div>
                  <div className="mt-0.5 text-[#6B4A3F]">{ins.recommendations[0].evidence[0]}</div>
                </div>
              )}
              <p className="mt-auto pt-2 text-[10.5px] leading-snug text-[#7A887D]">Relative ranking for 2024–2027 from past loss patterns. Not a certainty.</p>
            </>
          ) : (
            <p className="mt-4 text-xs text-[#6B7A6E]">{ins ? 'No vulnerability estimate.' : 'Loading…'}</p>
          )}
        </div>

        <div className={`${card} flex flex-col lg:col-span-3`}>
          <CardTitle title="Data Quality" aside={<Database className="h-4 w-4 text-[#6B7A6E]" />} />
          {ins ? (
            <div className="mt-3 space-y-2 text-[12px]">
              {[
                ['Clear pixels', `${ins.quality.valid_percent}%`, ins.quality.valid_percent >= 95],
                ['Scenes per composite', `${ins.quality.scenes_before ?? '–'} / ${ins.quality.scenes_after ?? '–'}`, (ins.quality.scenes_before ?? 0) >= 5],
                ['Season', ins.quality.season ?? '–', true],
                ['Image resolution', `${ins.quality.pixel_size_m} m`, true],
                ['Reference (Hansen)', `${ins.quality.reference_resolution_m} m`, false],
                ['Model region', ins.quality.validated_region ? 'validated' : 'untested', ins.quality.validated_region],
              ].map(([k, v, ok]) => (
                <div key={k as string} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[#56685B]">
                    <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-[#2D6A44]' : 'bg-[#E08A2E]'}`} />
                    {k}
                  </span>
                  <span className="font-semibold text-[#18291E]">{v}</span>
                </div>
              ))}
              <div className="border-t border-[#EEF1EA] pt-2 text-[10.5px] leading-snug text-[#7A887D]">
                Elevation {ins.elevation_m.min}–{ins.elevation_m.max} m · mean slope {ins.mean_slope_deg}° · burn scars {ins.burn_scar_ha} ha
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs text-[#6B7A6E]">Loading…</p>
          )}
        </div>
      </section>

      {/* Pipeline */}
      <section className={`${card} p-0`}>
        <div className="grid grid-cols-1 divide-y divide-[#EEF1EA] md:grid-cols-4 md:divide-x md:divide-y-0">
          {[
            { icon: Satellite, title: 'Sentinel-2 composites', text: 'Cloud-free dry-season medians, 10 bands + indices at 10 m.' },
            { icon: Cpu, title: 'Attention Siamese U-Net', text: 'Pretrained change model compares the two dates pixel by pixel.' },
            { icon: Layers, title: 'Hansen check', text: 'Every result is scored against Global Forest Change v1.12.' },
            { icon: Globe2, title: 'Driver estimate', text: 'Land cover, burn signal and patch shape suggest the cause.' },
          ].map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="flex gap-3 p-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E7EBE0] bg-[#F6F8F3] text-[#284D37]">
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#8A988D]">Step {i + 1}</div>
                <div className="text-[13px] font-semibold text-[#15281D]">{title}</div>
                <div className="mt-0.5 text-[11.5px] leading-snug text-[#66786A]">{text}</div>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onNavigate('paper')}
          className="flex w-full items-center justify-between gap-2 border-t border-[#EEF1EA] px-4 py-3 text-left text-[12px] text-[#3F5244] transition hover:bg-[#F6F8F3]"
        >
          <span className="inline-flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-[#173B27]" />
            Reference research: <b className="font-semibold text-[#173B27]">TinyForestCD</b>, IEEE TGRS 2026
          </span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
