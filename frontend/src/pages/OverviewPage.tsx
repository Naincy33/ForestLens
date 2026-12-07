import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CloudSun,
  Cpu,
  Flame,
  Layers,
  ShieldAlert,
  Sprout,
  Trees,
  TrendingDown,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FlaggedPatch, NavTab, RegionData } from '../types/forestlens';
import { BotanicalCornerSpray, LeafHeaderAccent } from '../components/BotanicalMotif';
import { KpiCard } from '../components/KpiCard';
import { RiskBadge } from '../components/RiskBadge';

interface OverviewPageProps {
  region: RegionData;
  onNavigate: (tab: NavTab) => void;
  onInspectPatch: (regionId: string, patch: FlaggedPatch) => void;
}

const formatHa = (n: number) => n.toLocaleString('en-IN');

export function OverviewPage({
  region,
  onNavigate,
  onInspectPatch,
}: OverviewPageProps) {
  const activeDatePair = region.datePairs[0];
  const attnModel = region.models.attention_unet;
  const tinyModel = region.models.tinyforest_cd;
  const ndviModel = region.models.ndvi;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero Banner — Editorial Misty Forest Canopy */}
      <section className="relative overflow-hidden rounded-2xl border border-[#DCE2D5] bg-[#EAEFE6] shadow-[0_2px_10px_rgba(23,59,39,0.04)]">
        <div
          className="absolute inset-0 bg-cover bg-right bg-no-repeat"
          style={{ backgroundImage: "url('/hero-canopy.jpg')" }}
          aria-hidden="true"
        />
        {/* Smooth editorial atmospheric gradient so left text is crisp and readable */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(96deg, rgba(247,249,244,0.97) 0%, rgba(244,247,240,0.92) 38%, rgba(235,241,232,0.52) 60%, rgba(19,46,31,0.28) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-7 min-h-[188px]">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4C6452]">
              <span>{region.state}</span>
              <span className="text-[#9AA89B]">•</span>
              <span>{activeDatePair.label}</span>
            </div>

            <h1 className="font-serif-display mt-1.5 text-[38px] leading-[1.02] tracking-tight text-[#143523] sm:text-[48px]">
              {region.shortName} Brief
            </h1>

            <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-[#425547]">
              {region.summary}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-[#153A26] transition hover:gap-3"
              >
                <span>Explore Change Map</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <span className="text-[11.5px] text-[#66786A] font-mono-telemetry">
                {region.bboxLabel}
              </span>
            </div>
          </div>

          <div className="hidden text-right sm:block">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#F1F6F2] drop-shadow-sm">
              Multitemporal Sentinel-2
            </div>
            <div className="mt-0.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-[#D7E6DA] drop-shadow-sm">
              10 m Canopy Intelligence
            </div>
          </div>
        </div>
      </section>

      {/* Row 1: 5 Concise KPI Cards */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Baseline Forest (T1)"
          value={`${formatHa(region.kpis.baselineForestHa)} ha`}
          deltaText={`${((region.kpis.baselineForestHa / region.totalAreaHa) * 100).toFixed(1)}%`}
          deltaSub={activeDatePair.t1Label}
          tone="neutral"
          icon={<Trees className="h-4 w-4" />}
        />
        <KpiCard
          label="Current Forest (T2)"
          value={`${formatHa(region.kpis.currentForestHa)} ha`}
          deltaText={`${region.kpis.netChangePct}%`}
          deltaSub={`${formatHa(region.kpis.netChangeHa)} ha net`}
          tone="negative"
          icon={<Layers className="h-4 w-4" />}
          sparkPath="M0 10 C22 12, 44 18, 66 22 C78 24, 88 26, 96 28 L96 34 L0 34 Z"
        />
        <KpiCard
          label="Candidate Loss"
          value={`${formatHa(region.kpis.candidateLossHa)} ha`}
          deltaText={`${region.kpis.patchCount} patches`}
          deltaSub="≥ 0.5 ha threshold"
          tone="negative"
          icon={<TrendingDown className="h-4 w-4" />}
          sparkPath="M0 28 C20 27, 42 20, 65 14 C80 10, 88 7, 96 5 L96 34 L0 34 Z"
        />
        <KpiCard
          label="Candidate Gain"
          value={`${formatHa(region.kpis.candidateGainHa)} ha`}
          deltaText="+Regrowth"
          deltaSub="Fallow & edge recovery"
          tone="positive"
          icon={<Sprout className="h-4 w-4" />}
        />
        <KpiCard
          label="Valid Clear Pixels"
          value={`${region.kpis.validCoveragePct}%`}
          deltaText={`${region.kpis.cloudShadowPct}% masked`}
          deltaSub="Cloud Score+ ≥ 0.60"
          tone="positive"
          icon={<CloudSun className="h-4 w-4" />}
        />
      </section>

      {/* Row 2: 3 Core Analytical Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card A: Land Cover Composition Donut */}
        <div className="relative rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-4 flex flex-col justify-between">
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
            <BotanicalCornerSpray className="absolute -bottom-2 -left-2 h-24 w-24 opacity-85" />
          </div>

          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Land-Cover Composition
              </h2>
            </div>
            <span className="text-[11.5px] font-medium text-[#6B7A6E]">
              {activeDatePair.id}
            </span>
          </div>

          <div className="relative z-10 my-3 flex flex-col items-center gap-3.5 sm:flex-row lg:flex-col xl:flex-row">
            <div className="relative h-36 w-36 shrink-0 xl:h-40 xl:w-40">
              <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
                <span className="text-[15px] xl:text-[16px] font-bold tracking-tight text-[#14271C] tabular-nums">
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
                      wrapperStyle={{ zIndex: 30, pointerEvents: 'none' }}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #DFE5D8',
                        backgroundColor: 'rgba(255, 255, 255, 0.97)',
                        boxShadow: '0 8px 24px rgba(20, 39, 28, 0.12)',
                        fontSize: '12px',
                        padding: '6px 10px',
                        whiteSpace: 'nowrap',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="w-full min-w-0 flex-1 space-y-2">
              {region.landCoverBreakdown.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 text-[11.5px]"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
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
          </div>
        </div>

        {/* Card B: Multi-Period Forest Trend (Bar + Line) */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <LeafHeaderAccent />
                <h2 className="text-[15px] font-semibold text-[#15281D]">
                  Canopy & NDVI Trajectory
                </h2>
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#69796D]">
                Dry-season forest area (ha) & mean canopy NDVI (2020–2025)
              </p>
            </div>
            <span className="rounded-lg border border-[#E3E7DD] bg-[#F8FAF6] px-2.5 py-1 text-[11px] font-medium text-[#46594B]">
              Nov–Feb Windows
            </span>
          </div>

          <div className="mt-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={region.trendHistory}
                margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFE7" />
                <XAxis
                  dataKey="period"
                  tick={{ fill: '#657568', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  domain={['dataMin - 4000', 'dataMax + 2000']}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fill: '#657568', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0.55, 0.8]}
                  hide
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #DFE5D8',
                    fontSize: '12px',
                  }}
                  formatter={(val: number, name: string) =>
                    name === 'forestHa'
                      ? [`${formatHa(val)} ha`, 'Mapped Forest']
                      : [val.toFixed(2), 'Mean NDVI']
                  }
                />
                <Bar
                  yAxisId="left"
                  dataKey="forestHa"
                  fill="#8BA88E"
                  radius={[5, 5, 0, 0]}
                  barSize={24}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="ndviMean"
                  stroke="#173B27"
                  strokeWidth={2}
                  dot={{ r: 3.5, fill: '#173B27', strokeWidth: 0 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#647568]">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#8BA88E]" />
                Forest Cover (ha)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-[#173B27]" />
                Mean NDVI
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="inline-flex items-center gap-1 font-medium text-[#355640] hover:text-[#173B27]"
            >
              <span>Metrics</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Card C: Priority Risk & Conservation Alerts */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-3 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Screening Alerts
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('drivers')}
              className="text-[11.5px] font-medium text-[#4D6853] hover:text-[#173B27]"
            >
              View all →
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {region.flaggedPatches.slice(0, 4).map((patch) => (
              <button
                key={patch.id}
                type="button"
                onClick={() => onInspectPatch(region.id, patch)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#ECEFE7] bg-[#F9FAF7] px-3 py-2.5 text-left transition hover:border-[#C8D3BE] hover:bg-[#F1F5ED]"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      patch.riskTier === 'Very High'
                        ? 'bg-[#FBEAE6] text-[#B83E25]'
                        : patch.riskTier === 'High'
                          ? 'bg-[#FDF1DE] text-[#A86A14]'
                          : 'bg-[#EDF2E9] text-[#3B6247]'
                    }`}
                  >
                    {patch.primaryDriver.toLowerCase().includes('fire') ||
                    patch.secondaryDriver.toLowerCase().includes('fire') ? (
                      <Flame className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] font-semibold text-[#172B1F]">
                      {patch.name}
                    </div>
                    <div className="truncate text-[11px] text-[#667669]">
                      {patch.areaHa} ha · {patch.primaryDriver}
                    </div>
                  </div>
                </div>
                <RiskBadge tier={patch.riskTier} size="xs" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Row 3: 3 Clean Bottom Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Bottom Left: Vulnerability Zone Breakdown */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Vulnerability Zones
              </h2>
            </div>
            <span className="text-[11px] text-[#6B7A6E]">XGBoost</span>
          </div>

          <div className="mt-4 space-y-3.5">
            {region.riskDistribution.map((item) => {
              const barColor =
                item.tier === 'Very High'
                  ? 'bg-[#C84B31]'
                  : item.tier === 'High'
                    ? 'bg-[#D19539]'
                    : item.tier === 'Medium'
                      ? 'bg-[#B4B99B]'
                      : 'bg-[#1D472F]';
              return (
                <div key={item.tier} className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#445649]">{item.tier}</span>
                    <span className="font-semibold text-[#172B1F] tabular-nums">
                      {formatHa(item.ha)} ha{' '}
                      <span className="font-normal text-[#6C7B6E]">({item.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFF2EA]">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.max(item.pct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate('drivers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#355640] hover:text-[#173B27]"
            >
              <span>Driver Analysis</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Center: Flagged Candidate Loss Patches Table */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Flagged Candidate Patches
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="text-[11.5px] font-medium text-[#4D6853] hover:text-[#173B27]"
            >
              Inspect map →
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-[#ECEFE7] text-[11px] font-semibold text-[#708073]">
                  <th className="pb-2 pr-2">Patch</th>
                  <th className="pb-2 pr-2">Sub-Region</th>
                  <th className="pb-2 pr-2">Area</th>
                  <th className="pb-2 pr-2">Driver Context</th>
                  <th className="pb-2 text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4EC]">
                {region.flaggedPatches.slice(0, 5).map((patch) => (
                  <tr
                    key={patch.id}
                    onClick={() => onInspectPatch(region.id, patch)}
                    className="cursor-pointer transition-colors hover:bg-[#F6F8F3]"
                  >
                    <td className="py-2.5 pr-2 font-mono-telemetry text-[11.5px] font-semibold text-[#173B27]">
                      {patch.id}
                    </td>
                    <td className="py-2.5 pr-2 font-medium text-[#23372A]">
                      {patch.subRegion}
                    </td>
                    <td className="py-2.5 pr-2 tabular-nums text-[#415346]">
                      {patch.areaHa.toFixed(1)} ha
                    </td>
                    <td className="max-w-[140px] truncate py-2.5 pr-2 text-[#647568]">
                      {patch.primaryDriver}
                    </td>
                    <td className="py-2.5 text-right">
                      <RiskBadge tier={patch.riskTier} size="xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Right: Model & Pipeline Desk (2x2 Grid like Agent Desk) */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 shadow-[0_1px_2px_rgba(23,59,39,0.03)] lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LeafHeaderAccent />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Model & Pipeline Desk
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="text-[11.5px] font-medium text-[#4D6853] hover:text-[#173B27]"
            >
              Model Lab →
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="rounded-xl border border-[#E9EDE3] bg-[#F8FAF5] p-3 text-left transition hover:border-[#C5D2BD]"
            >
              <div className="flex items-center justify-between">
                <Cpu className="h-4 w-4 text-[#173B27]" />
                <span className="h-2 w-2 rounded-full bg-[#2E7D4F]" />
              </div>
              <div className="mt-2 text-[12.5px] font-semibold text-[#15281D]">
                Attention U-Net
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B6E5F] font-mono-telemetry">
                IoU {attnModel.iou.toFixed(3)} · F1 {attnModel.f1.toFixed(3)}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="rounded-xl border border-[#E9EDE3] bg-[#F8FAF5] p-3 text-left transition hover:border-[#C5D2BD]"
            >
              <div className="flex items-center justify-between">
                <Activity className="h-4 w-4 text-[#2F5940]" />
                <span className="h-2 w-2 rounded-full bg-[#2E7D4F]" />
              </div>
              <div className="mt-2 text-[12.5px] font-semibold text-[#15281D]">
                TinyForestCD
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B6E5F] font-mono-telemetry">
                IoU {tinyModel.iou.toFixed(3)} · 0.29M GGCA
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('models')}
              className="rounded-xl border border-[#E9EDE3] bg-[#F8FAF5] p-3 text-left transition hover:border-[#C5D2BD]"
            >
              <div className="flex items-center justify-between">
                <CheckCircle2 className="h-4 w-4 text-[#5D7A64]" />
                <span className="h-2 w-2 rounded-full bg-[#6E9B77]" />
              </div>
              <div className="mt-2 text-[12.5px] font-semibold text-[#15281D]">
                NDVI Baseline
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B6E5F] font-mono-telemetry">
                IoU {ndviModel.iou.toFixed(3)} · {ndviModel.threshold}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('drivers')}
              className="rounded-xl border border-[#E9EDE3] bg-[#F8FAF5] p-3 text-left transition hover:border-[#C5D2BD]"
            >
              <div className="flex items-center justify-between">
                <ShieldAlert className="h-4 w-4 text-[#A96A18]" />
                <span className="h-2 w-2 rounded-full bg-[#D19539]" />
              </div>
              <div className="mt-2 text-[12.5px] font-semibold text-[#15281D]">
                XGBoost Risk
              </div>
              <div className="mt-0.5 text-[11px] text-[#5B6E5F] font-mono-telemetry">
                AUC 0.84 · 4 risk tiers
              </div>
            </button>
          </div>

          <p className="mt-3 text-[10.5px] leading-relaxed text-[#6E7D71]">
            <strong className="font-semibold text-[#3C5041]">Scientific note:</strong>{' '}
            Outputs represent candidate forest-cover change &amp; spatial associations for human verification, not confirmed illegal logging.
          </p>
        </div>
      </section>
    </div>
  );
}
