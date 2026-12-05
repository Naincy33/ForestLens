import {
  AlertCircle,
  ArrowRight,
  Compass,
  Flame,
  Info,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FlaggedPatch, RegionData } from '../types/forestlens';
import { LeafHeaderAccent } from '../components/BotanicalMotif';
import { RiskBadge } from '../components/RiskBadge';

interface DriversRiskPageProps {
  region: RegionData;
  onInspectRegionMap: (regionId: string, patch?: FlaggedPatch) => void;
}

export function DriversRiskPage({ region, onInspectRegionMap }: DriversRiskPageProps) {
  const driverChartData = region.drivers.map((d) => ({
    name: d.label.split(' & ')[0],
    overlapPct: d.overlapPct,
    affectedHa: d.affectedHa,
    severity: d.severity,
  }));

  return (
    <div className="space-y-5">
      {/* Header + Scientific Association Notice */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6DC] bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h1 className="font-serif-display text-[28px] leading-none text-[#153624]">
              Potential Drivers, Risk &amp; Conservation
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#617165]">
            Spatial overlay analysis &amp; XGBoost vulnerability scoring for{' '}
            <strong className="text-[#18291E]">{region.name}</strong>
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-[#EED7B2] bg-[#FDF6E8] px-3 py-1.5 text-[11.5px] font-medium text-[#7C5215]">
          <Info className="h-3.5 w-3.5 shrink-0" />
          <span>Spatial association only — does not establish legal causation</span>
        </div>
      </div>

      {/* Row 1: Driver Spatial Overlap + Risk Predictor Explainability */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Potential Driver Spatial Overlaps */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Candidate Loss Spatial Proximity Overlays
              </h2>
              <p className="mt-0.5 text-[11.5px] text-[#667669]">
                Share of mapped candidate loss overlapping or bordering auxiliary datasets
              </p>
            </div>
            <span className="font-mono-telemetry text-[11px] text-[#6B7A6E]">
              {region.kpis.candidateLossHa.toLocaleString()} ha total
            </span>
          </div>

          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={driverChartData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ECEFE7" />
                <XAxis
                  type="number"
                  domain={[0, 55]}
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fill: '#657568', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fill: '#2B3E31', fontSize: 11.5, fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #DFE5D8', fontSize: '12px' }}
                  formatter={(val: number) => [`${val}% of candidate loss`, 'Spatial Overlap']}
                />
                <Bar dataKey="overlapPct" radius={[0, 6, 6, 0]} barSize={20}>
                  {driverChartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.severity === 'Very High'
                          ? '#C84B31'
                          : entry.severity === 'High'
                            ? '#D19539'
                            : '#5D8468'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 space-y-2.5">
            {region.drivers.map((driver) => (
              <div
                key={driver.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[#ECEFE7] bg-[#F9FAF7] p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-[#172B1F]">
                      {driver.label}
                    </span>
                    <span className="rounded-md bg-[#EAEFE4] px-1.5 py-0.5 text-[10px] font-medium text-[#475D4D]">
                      {driver.category}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11.5px] text-[#617165]">
                    {driver.correlationNote}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <div className="font-mono-telemetry text-[13px] font-bold text-[#173B27]">
                      {driver.overlapPct}% ({driver.affectedHa.toLocaleString()} ha)
                    </div>
                    <div className="text-[10.5px] text-[#6B7A6E]">
                      {driver.proximityThreshold}
                    </div>
                  </div>
                  <RiskBadge tier={driver.severity} size="xs" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* XGBoost Vulnerability Predictor & Feature Explainability */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#173B27]" />
                  <h2 className="text-[15px] font-semibold text-[#15281D]">
                    XGBoost Risk Attribution (SHAP)
                  </h2>
                </div>
                <p className="mt-0.5 text-[11.5px] text-[#667669]">
                  Relative feature contribution to monitoring priority score
                </p>
              </div>
              <div className="rounded-lg bg-[#EEF3EB] px-2.5 py-1 font-mono-telemetry text-[11px] font-semibold text-[#173B27]">
                ROC-AUC 0.84
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {region.featureImportance.map((item) => (
                <div key={item.feature} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#22372A]">{item.feature}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-medium ${
                          item.direction === 'Increases Risk'
                            ? 'text-[#B33D24]'
                            : 'text-[#286642]'
                        }`}
                      >
                        {item.direction}
                      </span>
                      <span className="font-mono-telemetry font-bold text-[#173B27]">
                        {item.importancePct}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFF2EA]">
                    <div
                      className={`h-full rounded-full ${
                        item.direction === 'Increases Risk' ? 'bg-[#173B27]' : 'bg-[#7FA386]'
                      }`}
                      style={{ width: `${Math.min(100, item.importancePct * 2.6)}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#67776A]">{item.detail}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-[#E8ECE2] bg-[#F7F9F4] p-3 text-[11px] leading-relaxed text-[#526457]">
              <strong className="text-[#173B27]">Temporal Validation Note:</strong> Risk classifier is trained on 2020–2023 historical patterns and validated on 2024–2025 held-out transitions (PR-AUC 0.78). Scores rank monitoring priority, not deterministic future loss.
            </div>
          </div>

          {/* Terrain & Climate Context Card */}
          <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[#173B27]" />
              <h3 className="text-[14px] font-semibold text-[#15281D]">
                Terrain &amp; Phenological Context
              </h3>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#F7F9F4] p-3">
                <div className="text-[10.5px] text-[#6A7B6E]">Elevation Span</div>
                <div className="mt-0.5 font-mono-telemetry font-semibold text-[#18291E]">
                  {region.elevationRange}
                </div>
              </div>
              <div className="rounded-xl bg-[#F7F9F4] p-3">
                <div className="text-[10.5px] text-[#6A7B6E]">AOI Footprint</div>
                <div className="mt-0.5 font-mono-telemetry font-semibold text-[#18291E]">
                  {region.totalAreaHa.toLocaleString()} ha
                </div>
              </div>
            </div>
            <p className="mt-2.5 text-[11.5px] leading-relaxed text-[#5D6E61]">
              {region.climateNote}
            </p>
          </div>
        </div>
      </section>

      {/* Row 2: Conservation & Monitoring Recommendations */}
      <section className="rounded-2xl border border-[#E2E6DC] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#173B27]" />
            <h2 className="text-[15.5px] font-semibold text-[#15281D]">
              Conservation &amp; Monitoring Action Plan
            </h2>
          </div>
          <span className="text-xs text-[#617165]">
            Evidence-backed decision support for field teams &amp; regional NGOs
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {region.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E6EAE0] bg-[#FAFBF8] p-4 transition hover:border-[#C5D2BD]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-telemetry text-[11px] font-semibold text-[#5E7363]">
                      {rec.id}
                    </span>
                    <span className="text-[11px] text-[#708073]">· {rec.cadence}</span>
                  </div>
                  <RiskBadge tier={rec.priority} size="xs" />
                </div>

                <h3 className="mt-1.5 text-[14.5px] font-semibold text-[#15281D]">
                  {rec.title}
                </h3>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] font-medium text-[#4A614F]">
                  <Flame className="h-3.5 w-3.5 text-[#C84B31]" />
                  <span>{rec.zone}</span>
                </div>

                <div className="mt-3 rounded-xl border border-[#ECEFE7] bg-white p-3 text-[11.5px] text-[#45584A]">
                  <div className="font-semibold text-[#18291E]">Supporting Evidence</div>
                  <p className="mt-0.5 leading-relaxed">{rec.evidence}</p>
                </div>

                <p className="mt-2.5 text-[12px] leading-relaxed text-[#384A3D]">
                  <strong className="text-[#173B27]">Suggested Action:</strong> {rec.recommendation}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#ECEFE7] pt-3">
                <span className="inline-flex items-center gap-1 text-[11px] text-[#6B7A6E]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Requires ground verification
                </span>
                <button
                  type="button"
                  onClick={() => onInspectRegionMap(region.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#173B27] hover:underline"
                >
                  <span>Inspect Zone</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
