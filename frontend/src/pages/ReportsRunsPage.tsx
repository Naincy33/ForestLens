import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  GitCompare,
  Play,
  Printer,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { AnalysisRun, RegionData } from '../types/forestlens';
import { ANALYSIS_RUNS } from '../data/forestData';
import { TINYFORESTCD_META } from '../data/tinyForestCdData';
import { LeafHeaderAccent } from '../components/BotanicalMotif';
import { JournalReaderModal } from '../components/JournalReaderModal';

interface ReportsRunsPageProps {
  region: RegionData;
  onRegionChange: (regionId: string) => void;
}

const REFERENCE_SOURCES = [
  {
    name: 'Sentinel-2 MSI Level-2A SR Harmonized',
    role: 'Primary 10 m / 20 m surface-reflectance optical imagery',
    url: 'https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_S2_SR_HARMONIZED',
  },
  {
    name: 'Cloud Score+ for Sentinel-2',
    role: 'Per-pixel cloud and cloud-shadow observation quality masking',
    url: 'https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_CLOUD_SCORE_PLUS_V1_S2_HARMONIZED',
  },
  {
    name: 'Google Dynamic World V1',
    role: '10 m proxy trees probability reference masks (imperfect labels)',
    url: 'https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_DYNAMICWORLD_V1',
  },
  {
    name: 'Global Forest Watch',
    role: 'Contextual regional forest-change cross-reference',
    url: 'https://www.globalforestwatch.org/',
  },
];

export function ReportsRunsPage({ region, onRegionChange }: ReportsRunsPageProps) {
  const [runs, setRuns] = useState<AnalysisRun[]>(ANALYSIS_RUNS);
  const [selectedRunA, setSelectedRunA] = useState('RUN-2025-02-KAZ');
  const [selectedRunB, setSelectedRunB] = useState('RUN-2025-01-KAZ-BASE');
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [journalOpen, setJournalOpen] = useState(false);

  const activeDatePair = region.datePairs[0];
  const runA = runs.find((r) => r.runId === selectedRunA) ?? runs[0];
  const runB = runs.find((r) => r.runId === selectedRunB) ?? runs[4];

  const triggerToast = (msg: string) => {
    setExportToast(msg);
    setTimeout(() => setExportToast(null), 3200);
  };

  const handleQueueMockRun = () => {
    const id = `RUN-2025-03-${region.shortName.slice(0, 3).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
    const newRun: AnalysisRun = {
      runId: id,
      regionId: region.id,
      regionName: region.name,
      state: region.state,
      datePair: activeDatePair.label,
      modelVersion: 'Attention-UNet v2.4 (6-band, frozen)',
      status: 'completed',
      createdAt: 'Just now (Precomputed Snapshot)',
      validPct: region.kpis.validCoveragePct,
      lossHa: region.kpis.candidateLossHa,
      f1Score: region.models.attention_unet.f1,
      note: 'Reproduced from saved configuration & deterministic inference manifest.',
    };
    setRuns((prev) => [newRun, ...prev]);
    triggerToast(`Reproduced analysis snapshot ${id}`);
  };

  const handleDownloadCsv = () => {
    const headers = [
      'Patch_ID',
      'Name',
      'SubRegion',
      'Latitude',
      'Longitude',
      'Area_ha',
      'Pixels_10m',
      'Primary_Driver',
      'Risk_Tier',
      'AttentionUNet_Conf',
      'NDVI_T1',
      'NDVI_T2',
    ];
    const rows = region.flaggedPatches.map((p) => [
      p.id,
      `"${p.name}"`,
      `"${p.subRegion}"`,
      p.lat,
      p.lon,
      p.areaHa,
      p.pixelCount,
      `"${p.primaryDriver}"`,
      p.riskTier,
      p.unetConfidence,
      p.ndviT1,
      p.ndviT2,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forestlens-${region.id}-candidate-patches.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast(`Exported CSV summary for ${region.shortName}`);
  };

  const handleDownloadJson = () => {
    const manifest = {
      project: 'ForestLens Northeast India',
      exportedAt: new Date().toISOString(),
      studyRegion: {
        id: region.id,
        name: region.name,
        state: region.state,
        crs: region.crs,
        bbox: region.bboxLabel,
        totalAreaHa: region.totalAreaHa,
      },
      dateWindows: activeDatePair,
      summaryMetrics: region.kpis,
      modelEvaluation: region.models,
      driverAssociations: region.drivers,
      flaggedPatches: region.flaggedPatches,
      scientificCaveat:
        'Candidate forest-cover change and driver overlaps represent screening evidence requiring human verification, not confirmed illegal logging or causation.',
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forestlens-${region.id}-manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast(`Exported JSON manifest for ${region.shortName}`);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Header + Export Actions */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6DC] bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h1 className="font-serif-display text-[28px] leading-none text-[#153624]">
              Reports, Run History &amp; Export
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#617165]">
            Traceable analysis snapshots, multi-run comparison &amp; downloadable field-brief report
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2D5] bg-[#F8FAF5] px-3 py-2 text-xs font-semibold text-[#1E3B29] transition hover:bg-[#ECF1E6]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2D5] bg-[#F8FAF5] px-3 py-2 text-xs font-semibold text-[#1E3B29] transition hover:bg-[#ECF1E6]"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span>JSON Manifest</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B27] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1E4C32]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {exportToast && (
        <div className="no-print flex items-center justify-between rounded-xl border border-[#BBD3BF] bg-[#E8F3EB] px-4 py-2.5 text-xs font-medium text-[#173B27]">
          <span className="inline-flex items-center gap-2">
            <Download className="h-3.5 w-3.5" />
            {exportToast}
          </span>
        </div>
      )}

      {/* Printable / Executive Scientific Report Card */}
      <section className="print-full rounded-2xl border border-[#DCE2D5] bg-white p-6 sm:p-8 shadow-[0_2px_10px_rgba(23,59,39,0.04)]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E7ECE2] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5B7060]">
              ForestLens Northeast India · Official Screening Report
            </div>
            <h2 className="font-serif-display mt-1 text-[34px] leading-tight text-[#143523]">
              {region.name}
            </h2>
            <p className="mt-1 text-xs text-[#617165]">
              State: <strong className="text-[#18291E]">{region.state}</strong> · CRS:{' '}
              <span className="font-mono-telemetry">{region.crs}</span> · BBox:{' '}
              <span className="font-mono-telemetry">{region.bboxLabel}</span>
            </p>
          </div>
          <div className="rounded-xl border border-[#E5EAE0] bg-[#F7F9F4] px-3.5 py-2 text-right">
            <div className="text-[10.5px] font-medium text-[#6A7B6E]">Observation Pair</div>
            <div className="text-xs font-semibold text-[#173B27]">{activeDatePair.label}</div>
            <div className="font-mono-telemetry text-[10.5px] text-[#667669]">
              {activeDatePair.sceneCountT1} + {activeDatePair.sceneCountT2} Sentinel-2 scenes
            </div>
          </div>
        </div>

        {/* Summary Area Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl bg-[#F7F9F4] p-3">
            <div className="text-[10.5px] text-[#69796D]">Total AOI Area</div>
            <div className="mt-0.5 text-[16px] font-bold text-[#14271C] tabular-nums">
              {region.totalAreaHa.toLocaleString()} ha
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F9F4] p-3">
            <div className="text-[10.5px] text-[#69796D]">Forest T1 (Baseline)</div>
            <div className="mt-0.5 text-[16px] font-bold text-[#14271C] tabular-nums">
              {region.kpis.baselineForestHa.toLocaleString()} ha
            </div>
          </div>
          <div className="rounded-xl bg-[#F7F9F4] p-3">
            <div className="text-[10.5px] text-[#69796D]">Forest T2 (Current)</div>
            <div className="mt-0.5 text-[16px] font-bold text-[#14271C] tabular-nums">
              {region.kpis.currentForestHa.toLocaleString()} ha
            </div>
          </div>
          <div className="rounded-xl bg-[#FBECE8] p-3">
            <div className="text-[10.5px] text-[#9A3821]">Candidate Loss</div>
            <div className="mt-0.5 text-[16px] font-bold text-[#A93720] tabular-nums">
              {region.kpis.candidateLossHa.toLocaleString()} ha
            </div>
          </div>
          <div className="rounded-xl bg-[#E9F3EC] p-3">
            <div className="text-[10.5px] text-[#285B3C]">Valid Pixel Coverage</div>
            <div className="mt-0.5 text-[16px] font-bold text-[#173B27] tabular-nums">
              {region.kpis.validCoveragePct}%
            </div>
          </div>
        </div>

        {/* Methodology & Area Formula + Model Performance Table */}
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5 text-xs leading-relaxed text-[#45584A]">
            <h3 className="text-[13.5px] font-semibold text-[#15281D]">
              Methods &amp; Area Estimation
            </h3>
            <p>
              Sentinel-2 Level-2A surface-reflectance composites (6 aligned bands: B2, B3, B4, B8, B11, B12 on a 10 m UTM grid) were cloud-masked using Cloud Score+ (≥ 0.60). Pixels invalid in either period are explicitly excluded rather than inferred as loss.
            </p>
            <div className="rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3 font-mono-telemetry text-[11px] text-[#173B27]">
              Loss(x,y) = F_T1(x,y) AND NOT F_T2(x,y)
              <br />
              Area (ha) = N_pixels × (10 m × 10 m) / 10,000
            </div>
          </div>

          <div className="lg:col-span-7">
            <h3 className="text-[13.5px] font-semibold text-[#15281D]">
              Held-Out Test Benchmark Summary
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#ECEFE7] text-[11px] font-semibold text-[#6F8073]">
                    <th className="pb-2 pr-3">Model</th>
                    <th className="pb-2 pr-3">IoU</th>
                    <th className="pb-2 pr-3">Precision</th>
                    <th className="pb-2 pr-3">Recall</th>
                    <th className="pb-2 pr-3">F1</th>
                    <th className="pb-2 text-right">Mapped Loss</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F4EC]">
                  {[region.models.ndvi, region.models.unet, region.models.attention_unet, region.models.tinyforest_cd].map((m) => (
                    <tr key={m.key} className="text-[#35493A]">
                      <td className="py-2 pr-3 font-semibold text-[#172B1F]">{m.name}</td>
                      <td className="py-2 pr-3 font-mono-telemetry">{m.iou.toFixed(3)}</td>
                      <td className="py-2 pr-3 font-mono-telemetry">{m.precision.toFixed(3)}</td>
                      <td className="py-2 pr-3 font-mono-telemetry">{m.recall.toFixed(3)}</td>
                      <td className="py-2 pr-3 font-mono-telemetry font-semibold">{m.f1.toFixed(3)}</td>
                      <td className="py-2 text-right font-mono-telemetry">{m.mappedLossHa.toLocaleString()} ha</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Limitations & Responsible Presentation */}
        <div className="mt-6 rounded-xl border border-[#ECD8B5] bg-[#FDF8EC] p-4 text-xs text-[#6B4B16]">
          <div className="flex items-center gap-2 font-semibold text-[#5E3F0C]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Scientific Limitations &amp; Responsible Interpretation</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[11.5px] leading-relaxed">
            <li>
              <strong>Candidate change only:</strong> Detected transitions highlight canopy-cover drops requiring ground or high-resolution verification; they do not prove illegal logging or identify actors.
            </li>
            <li>
              <strong>Proxy reference labels:</strong> Dynamic World V1 is model-generated; evaluation scores reflect agreement with proxy tree masks alongside visual checks.
            </li>
            <li>
              <strong>Seasonal &amp; bamboo phenology:</strong> Dry-season deciduous leaf-off and rotational jhum fallows can mimic canopy loss without multi-year validation.
            </li>
          </ul>
        </div>

        {/* Active Reference Links */}
        <div className="mt-5 border-t border-[#ECEFE7] pt-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7B6E]">
            Data Sources &amp; Attribution
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {REFERENCE_SOURCES.map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-[#EAEFE4] bg-[#FAFBF8] px-3 py-2 text-xs transition hover:border-[#C2D0BA]"
              >
                <div className="min-w-0 pr-2">
                  <div className="truncate font-semibold text-[#173B27]">{src.name}</div>
                  <div className="truncate text-[11px] text-[#667669]">{src.role}</div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#5D7362]" />
              </a>
            ))}
          </div>

          {/* Reference Journal Card (Downloadable & In-App Reader) */}
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-[#D4DFCD] bg-[#F5F8F2] p-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#4C6452]">
                Reference Journal · {TINYFORESTCD_META.journal}
              </div>
              <div className="mt-0.5 text-[13px] font-semibold text-[#15281D]">
                {TINYFORESTCD_META.title}
              </div>
              <div className="mt-0.5 text-[11px] text-[#5D6E61]">
                {TINYFORESTCD_META.authors} · DOI:{' '}
                <span className="font-mono-telemetry">{TINYFORESTCD_META.doi}</span>
              </div>
            </div>
            <div className="no-print flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setJournalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CED9C6] bg-white px-3 py-1.5 text-xs font-semibold text-[#173B27] hover:bg-[#ECF1E6]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Read Online</span>
              </button>
              <a
                href={TINYFORESTCD_META.pdfPath}
                download={TINYFORESTCD_META.pdfFilename}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B27] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E4C32]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Run History & Repeated Run Comparison */}
      <section className="no-print grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Run History Table */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Analysis Job &amp; Snapshot History
              </h2>
              <p className="text-[11.5px] text-[#667669]">
                Mirrors FastAPI <span className="font-mono-telemetry">GET /analyses</span> &amp;{' '}
                <span className="font-mono-telemetry">POST /analyses</span> lifecycle
              </p>
            </div>
            <button
              type="button"
              onClick={handleQueueMockRun}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#173B27] bg-[#EEF4EE] px-3 py-1.5 text-xs font-semibold text-[#173B27] transition hover:bg-[#DCE7DD]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Reproduce {region.shortName} Run</span>
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEFE7] text-[11px] font-semibold text-[#6F8073]">
                  <th className="pb-2 pr-3">Run ID</th>
                  <th className="pb-2 pr-3">Region</th>
                  <th className="pb-2 pr-3">Model</th>
                  <th className="pb-2 pr-3">Loss</th>
                  <th className="pb-2 pr-3">F1</th>
                  <th className="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4EC]">
                {runs.map((run) => (
                  <tr
                    key={run.runId}
                    onClick={() => onRegionChange(run.regionId)}
                    className="cursor-pointer transition hover:bg-[#F7F9F4]"
                  >
                    <td className="py-2.5 pr-3 font-mono-telemetry text-[11px] font-semibold text-[#173B27]">
                      {run.runId}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[#18291E]">{run.regionName}</div>
                      <div className="text-[10.5px] text-[#6B7A6E]">{run.createdAt}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-[#4C5F51]">
                      {run.modelVersion}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-telemetry">
                      {run.lossHa !== null ? `${run.lossHa.toLocaleString()} ha` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-telemetry">
                      {run.f1Score !== null ? run.f1Score.toFixed(3) : '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          run.status === 'completed'
                            ? 'bg-[#E7F3EA] text-[#1D5A36]'
                            : run.status === 'queued'
                              ? 'bg-[#FDF1DE] text-[#9A6213]'
                              : 'bg-[#FBEAE6] text-[#A93720]'
                        }`}
                      >
                        {run.status === 'completed' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : run.status === 'queued' ? (
                          <Clock className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {run.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Repeated Run Diff Tool */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-[#173B27]" />
              <h2 className="text-[15px] font-semibold text-[#15281D]">
                Compare Two Runs
              </h2>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#667669]">
              Benchmark repeated runs or model versions side-by-side
            </p>

            <div className="mt-4 space-y-2.5">
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6A7B6E]">
                  Run A
                </label>
                <select
                  value={selectedRunA}
                  onChange={(e) => setSelectedRunA(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE2D5] bg-[#F8FAF5] px-3 py-2 text-xs font-medium text-[#18291E] outline-none"
                >
                  {runs
                    .filter((r) => r.status === 'completed')
                    .map((r) => (
                      <option key={r.runId} value={r.runId}>
                        {r.runId} · {r.modelVersion.split(' ')[0]}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#6A7B6E]">
                  Run B
                </label>
                <select
                  value={selectedRunB}
                  onChange={(e) => setSelectedRunB(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#DCE2D5] bg-[#F8FAF5] px-3 py-2 text-xs font-medium text-[#18291E] outline-none"
                >
                  {runs
                    .filter((r) => r.status === 'completed')
                    .map((r) => (
                      <option key={r.runId} value={r.runId}>
                        {r.runId} · {r.modelVersion.split(' ')[0]}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3.5 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-[#667669]">Mapped Loss Delta</span>
              <span className="font-mono-telemetry font-bold text-[#173B27]">
                {runA.lossHa !== null && runB.lossHa !== null
                  ? `${runA.lossHa - runB.lossHa > 0 ? '+' : ''}${(
                      runA.lossHa - runB.lossHa
                    ).toLocaleString()} ha`
                  : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667669]">F1 Score Delta</span>
              <span className="font-mono-telemetry font-bold text-[#173B27]">
                {runA.f1Score !== null && runB.f1Score !== null
                  ? `${runA.f1Score - runB.f1Score > 0 ? '+' : ''}${(
                      runA.f1Score - runB.f1Score
                    ).toFixed(3)}`
                  : 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#667669]">Valid Pixels</span>
              <span className="font-mono-telemetry text-[#2B3E31]">
                {runA.validPct}% vs {runB.validPct}%
              </span>
            </div>
          </div>
        </div>
      </section>

      <JournalReaderModal open={journalOpen} onClose={() => setJournalOpen(false)} />
    </div>
  );
}
