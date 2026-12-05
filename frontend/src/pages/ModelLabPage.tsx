import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  FlaskConical,
  Grid2x2,
  Info,
  Layers3,
  Sliders,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ModelKey, RegionData } from '../types/forestlens';
import { PIPELINE_STAGES, SENTINEL_BANDS, TRAINING_CURVE } from '../data/forestData';
import {
  PAPER_BENCHMARK_TABLE_III,
  PAPER_GGCA_GROUPS_TABLE_V,
  TINYFORESTCD_META,
} from '../data/tinyForestCdData';
import { LeafHeaderAccent } from '../components/BotanicalMotif';
import { JournalReaderModal } from '../components/JournalReaderModal';

interface ModelLabPageProps {
  region: RegionData;
}

const TILE_COLORS: Record<number, { color: string; label: string }> = {
  0: { color: '#DCD5BC', label: 'Non-Forest' },
  1: { color: '#1C4D31', label: 'Stable Forest' },
  2: { color: '#C84B31', label: 'Candidate Loss' },
  3: { color: '#7D8B8D', label: 'Shadow / Cloud' },
  4: { color: '#B6A854', label: 'Plantation / Bamboo' },
};

export function ModelLabPage({ region }: ModelLabPageProps) {
  const [selectedModel, setSelectedModel] = useState<ModelKey>('tinyforest_cd');
  const [selectedTileIdx, setSelectedTileIdx] = useState(0);
  const [selectedG, setSelectedG] = useState(4);
  const [journalOpen, setJournalOpen] = useState(false);

  const modelsList = [
    region.models.ndvi,
    region.models.unet,
    region.models.attention_unet,
    region.models.tinyforest_cd,
  ];
  const currentModel = region.models[selectedModel];
  const currentTile = region.errorTiles[selectedTileIdx] ?? region.errorTiles[0];
  const activeGData =
    PAPER_GGCA_GROUPS_TABLE_V.find((g) => g.groups === selectedG) ??
    PAPER_GGCA_GROUPS_TABLE_V[1];

  const comparisonChartData = modelsList.map((m) => ({
    name: m.shortName,
    IoU: +(m.iou * 100).toFixed(1),
    Precision: +(m.precision * 100).toFixed(1),
    Recall: +(m.recall * 100).toFixed(1),
    F1: +(m.f1 * 100).toFixed(1),
  }));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6DC] bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h1 className="font-serif-display text-[28px] leading-none text-[#153624]">
              Model Evaluation &amp; Spectral Pipeline
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#617165]">
            Geographically held-out test evaluation for{' '}
            <strong className="text-[#18291E]">{region.name}</strong> · Dynamic World V1 proxy reference (trees ≥ 0.65)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE4D5] bg-[#F5F8F2] px-3 py-1.5 text-xs text-[#2D4B36]">
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Geographic block split · No test tuning</span>
          </div>
          <button
            type="button"
            onClick={() => setJournalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#173B27] bg-[#EEF4EE] px-3 py-1.5 text-xs font-semibold text-[#173B27] hover:bg-[#DCE7DD]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Read TinyForestCD Paper</span>
          </button>
        </div>
      </div>

      {/* Model Comparison Cards (E1) */}
      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {modelsList.map((m) => {
          const active = m.key === selectedModel;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setSelectedModel(m.key)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                active
                  ? 'border-[#173B27] bg-white shadow-[0_8px_24px_rgba(23,59,39,0.08)] ring-1 ring-[#173B27]/15'
                  : 'border-[#E2E6DC] bg-white hover:border-[#BFCFBA]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-telemetry text-[10px] font-semibold uppercase tracking-wider text-[#627666]">
                    {m.key === 'ndvi'
                      ? 'Baseline'
                      : m.key === 'unet'
                        ? 'Core Deep Learning'
                        : m.key === 'attention_unet'
                          ? 'Attention Gate'
                          : 'IEEE TGRS 2026'}
                  </span>
                  <h2 className="mt-0.5 text-[15px] font-semibold text-[#15281D]">
                    {m.name}
                  </h2>
                </div>
                {active && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE6DC] px-2 py-0.5 text-[10.5px] font-semibold text-[#173B27]">
                    <CheckCircle2 className="h-3 w-3" />
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 font-mono-telemetry text-[11px] text-[#5F7163]">
                {m.architecture}
              </p>

              <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-[#F7F9F4] p-3 text-center">
                <div>
                  <div className="text-[10px] text-[#6B7A6E]">IoU</div>
                  <div className="font-mono-telemetry text-[15px] font-bold text-[#173B27]">
                    {m.iou.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#6B7A6E]">Precision</div>
                  <div className="font-mono-telemetry text-[15px] font-bold text-[#18291E]">
                    {m.precision.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#6B7A6E]">Recall</div>
                  <div className="font-mono-telemetry text-[15px] font-bold text-[#18291E]">
                    {m.recall.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#6B7A6E]">F1 Score</div>
                  <div className="font-mono-telemetry text-[15px] font-bold text-[#173B27]">
                    {m.f1.toFixed(3)}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#5B6C5F]">
                <span>
                  Mapped Loss: <strong className="text-[#18291E]">{m.mappedLossHa.toLocaleString()} ha</strong>
                </span>
                <span className="font-mono-telemetry">{m.patchCount} patches</span>
              </div>

              <p className="mt-2 text-[11.5px] leading-relaxed text-[#647568]">
                {m.inferenceNote}
              </p>
            </button>
          );
        })}
      </section>

      {/* Charts + Confusion Matrix Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Metric Bar Comparison */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[#173B27]" />
              <h3 className="text-[15px] font-semibold text-[#15281D]">
                Baseline vs U-Net Benchmark (%)
              </h3>
            </div>
            <span className="text-[11px] text-[#6B7A6E]">Held-out test block</span>
          </div>

          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonChartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFE7" />
                <XAxis dataKey="name" tick={{ fill: '#4B5D4F', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[60, 100]} tick={{ fill: '#657568', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #DFE5D8', fontSize: '12px' }}
                  formatter={(v: number) => `${v}%`}
                />
                <Bar dataKey="IoU" fill="#173B27" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Precision" fill="#5D8468" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Recall" fill="#9BB59E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="F1" fill="#CFC49F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-[#5B6C5F]">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#173B27]" />IoU</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#5D8468]" />Precision</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#9BB59E]" />Recall</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#CFC49F]" />F1 Score</span>
          </div>
        </div>

        {/* Confusion Matrix for Selected Model */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Grid2x2 className="h-4 w-4 text-[#173B27]" />
              <h3 className="text-[15px] font-semibold text-[#15281D]">
                Confusion Matrix
              </h3>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#667669]">
              {currentModel.shortName} · {currentModel.threshold}
            </p>
          </div>

          <div className="my-4 grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-xl border border-[#C6DEC9] bg-[#E8F3EB] p-3.5">
              <div className="text-[10.5px] font-semibold uppercase text-[#2A5B3C]">
                True Forest (TP)
              </div>
              <div className="mt-1 font-mono-telemetry text-[20px] font-bold text-[#143523]">
                {currentModel.confusionMatrix.tp}%
              </div>
            </div>
            <div className="rounded-xl border border-[#F0C9BF] bg-[#FBECE8] p-3.5">
              <div className="text-[10.5px] font-semibold uppercase text-[#A43B22]">
                False Positive (FP)
              </div>
              <div className="mt-1 font-mono-telemetry text-[20px] font-bold text-[#943119]">
                {currentModel.confusionMatrix.fp}%
              </div>
            </div>
            <div className="rounded-xl border border-[#EED7B2] bg-[#FDF4E4] p-3.5">
              <div className="text-[10.5px] font-semibold uppercase text-[#9B6316]">
                False Negative (FN)
              </div>
              <div className="mt-1 font-mono-telemetry text-[20px] font-bold text-[#85530E]">
                {currentModel.confusionMatrix.fn}%
              </div>
            </div>
            <div className="rounded-xl border border-[#DCE2D5] bg-[#F4F6F0] p-3.5">
              <div className="text-[10.5px] font-semibold uppercase text-[#4B5E50]">
                True Non-Forest (TN)
              </div>
              <div className="mt-1 font-mono-telemetry text-[20px] font-bold text-[#223629]">
                {currentModel.confusionMatrix.tn}%
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6B7A6E]">
            Attention gates cut false positives by{' '}
            <strong className="text-[#173B27]">
              {(
                ((region.models.ndvi.confusionMatrix.fp -
                  region.models.attention_unet.confusionMatrix.fp) /
                  region.models.ndvi.confusionMatrix.fp) *
                100
              ).toFixed(0)}
              %
            </strong>{' '}
            compared to NDVI thresholding.
          </p>
        </div>

        {/* Validation Convergence Curve */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#15281D]">
              Training &amp; Validation IoU
            </h3>
            <span className="font-mono-telemetry text-[11px] text-[#667669]">
              AdamW · Early Stop Ep 24
            </span>
          </div>
          <div className="mt-4 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={TRAINING_CURVE}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFE7" />
                <XAxis dataKey="epoch" tick={{ fill: '#657568', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0.1, 0.95]} tick={{ fill: '#657568', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #DFE5D8', fontSize: '12px' }}
                />
                <Line type="monotone" dataKey="attnValIoU" name="Attention U-Net Val IoU" stroke="#173B27" strokeWidth={2.3} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="unetValIoU" name="U-Net Val IoU" stroke="#709777" strokeWidth={2} dot={{ r: 2.5 }} />
                <Line type="monotone" dataKey="unetTrainLoss" name="BCE+Dice Train Loss" stroke="#C87A53" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Experiment E3 (Error Analysis Tiles) + E4 (Patch Sensitivity) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* E3: Error Analysis Tiles */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[#15281D]">
                Experiment E3: Honest Error Analysis &amp; Hard Tiles
              </h3>
              <p className="text-[11.5px] text-[#667669]">
                Representative failure modes (terrain shadows, bamboo/tea phenology, sub-20 m strips)
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {region.errorTiles.map((tile, i) => (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => setSelectedTileIdx(i)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    selectedTileIdx === i
                      ? 'bg-[#173B27] text-white'
                      : 'bg-[#F4F6F0] text-[#4C5F51] hover:bg-[#E7ECE2]'
                  }`}
                >
                  {tile.id}
                </button>
              ))}
            </div>
          </div>

          {currentTile && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
              {/* Sentinel-2 Satellite Patch + 8x8 Pixel Matrix Preview */}
              <div className="sm:col-span-5 flex flex-col items-center gap-3 rounded-xl border border-[#E9EDE3] bg-[#F8FAF5] p-3.5">
                <div className="grid w-full grid-cols-2 gap-2">
                  <div className="overflow-hidden rounded-lg border border-[#DCE2D5]">
                    <div className="bg-[#173B27] px-2 py-0.5 text-[9.5px] font-semibold text-white">
                      Sentinel-2 True Color
                    </div>
                    <div
                      className="h-24 w-full bg-cover"
                      style={{
                        backgroundImage: "url('/sat/s2_base_truecolor.jpg')",
                        backgroundPosition: `${25 + selectedTileIdx * 24}% ${30 + selectedTileIdx * 18}%`,
                        backgroundSize: '210%',
                      }}
                    />
                  </div>
                  <div className="overflow-hidden rounded-lg border border-[#DCE2D5]">
                    <div className="bg-[#4B212D] px-2 py-0.5 text-[9.5px] font-semibold text-white">
                      NIR False Color (B8/B4/B3)
                    </div>
                    <div
                      className="h-24 w-full bg-cover"
                      style={{
                        backgroundImage: "url('/sat/s2_base_truecolor.jpg')",
                        backgroundPosition: `${25 + selectedTileIdx * 24}% ${30 + selectedTileIdx * 18}%`,
                        backgroundSize: '210%',
                        filter: 'hue-rotate(250deg) saturate(1.9) contrast(1.1)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-8 gap-1 w-full max-w-[168px] aspect-square">
                  {currentTile.grid.map((cell, idx) => (
                    <div
                      key={idx}
                      className="rounded-[3px]"
                      style={{ backgroundColor: TILE_COLORS[cell]?.color ?? '#CCC' }}
                      title={TILE_COLORS[cell]?.label}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap justify-center gap-2 text-[10px] text-[#5B6D5E]">
                  {Object.entries(TILE_COLORS).map(([k, v]) => (
                    <span key={k} className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: v.color }} />
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Diagnostics */}
              <div className="sm:col-span-7 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[14px] text-[#15281D]">
                    {currentTile.title}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                      currentTile.category === 'True Positive'
                        ? 'bg-[#E7F3EA] text-[#1D5A36]'
                        : currentTile.category === 'False Positive'
                          ? 'bg-[#FBEAE6] text-[#A93720]'
                          : 'bg-[#FDF1DE] text-[#9A6213]'
                    }`}
                  >
                    {currentTile.category}
                  </span>
                </div>
                <div className="font-mono-telemetry text-[11px] text-[#667669]">
                  {currentTile.location} · {currentTile.coordinates}
                </div>

                <div className="space-y-1.5 rounded-xl border border-[#ECEFE7] bg-[#F9FAF7] p-3 text-[11.5px]">
                  <div><strong className="text-[#4B5F50]">NDVI Baseline:</strong> {currentTile.ndviPred}</div>
                  <div><strong className="text-[#4B5F50]">U-Net ResNet34:</strong> {currentTile.unetPred}</div>
                  <div><strong className="text-[#173B27]">Attention U-Net:</strong> {currentTile.attentionPred}</div>
                </div>

                <p className="text-[11.5px] leading-relaxed text-[#485A4D]">
                  {currentTile.explanation}
                </p>
                <div className="flex items-start gap-1.5 text-[11px] text-[#627366]">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{currentTile.referenceNote}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* E4: Patch Filtering Sensitivity */}
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#173B27]" />
              <h3 className="text-[15px] font-semibold text-[#15281D]">
                Experiment E4: Minimum Patch Filtering
              </h3>
            </div>
            <p className="mt-0.5 text-[11.5px] text-[#667669]">
              Effect of minimum patch area threshold on total loss area &amp; patch count (10 m grid: 0.5 ha = 50 px)
            </p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEFE7] text-[11px] font-semibold text-[#6F8073]">
                  <th className="pb-2">Min Area</th>
                  <th className="pb-2">Min Pixels</th>
                  <th className="pb-2">Patches</th>
                  <th className="pb-2">Total Loss</th>
                  <th className="pb-2 text-right">Retained</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4EC]">
                {region.patchSensitivity.map((row) => {
                  const isDefault = row.minAreaHa === 0.5;
                  return (
                    <tr
                      key={row.minAreaHa}
                      className={isDefault ? 'bg-[#F0F5EE] font-semibold text-[#173B27]' : 'text-[#425447]'}
                    >
                      <td className="py-2.5 font-mono-telemetry">
                        {row.minAreaHa.toFixed(2)} ha {isDefault ? '★' : ''}
                      </td>
                      <td className="py-2.5 font-mono-telemetry">{row.minPixels} px</td>
                      <td className="py-2.5 tabular-nums">{row.patchCount.toLocaleString()}</td>
                      <td className="py-2.5 tabular-nums">{row.totalAreaHa.toLocaleString()} ha</td>
                      <td className="py-2.5 text-right tabular-nums">{row.retentionPct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-[#67776A]">
            The 0.5 ha (50 px) filter removes 87% of noisy 1–5 px edge specks while retaining{' '}
            {region.patchSensitivity.find((r) => r.minAreaHa === 0.5)?.retentionPct}% of mapped candidate loss area.
          </p>
        </div>
      </section>

      {/* Preprocessing Pipeline & 6-Band Sentinel-2 Reference */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Layers3 className="h-4 w-4 text-[#173B27]" />
            <h3 className="text-[15px] font-semibold text-[#15281D]">
              End-to-End Preprocessing Pipeline
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            {PIPELINE_STAGES.map((st) => (
              <div
                key={st.step}
                className="flex gap-3 rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3"
              >
                <span className="font-mono-telemetry text-xs font-bold text-[#173B27]">
                  {st.step}
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#18291E]">{st.title}</div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5F7062]">
                    {st.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E6DC] bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[#15281D]">
              Sentinel-2 Level-2A Input Band Configuration
            </h3>
            <span className="font-mono-telemetry text-[11px] text-[#667669]">
              Scale: 0.0001 · 256×256 tiles
            </span>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEFE7] text-[11px] font-semibold text-[#6F8073]">
                  <th className="pb-2 pr-3">Band</th>
                  <th className="pb-2 pr-3">Channel</th>
                  <th className="pb-2 pr-3">Center λ</th>
                  <th className="pb-2 pr-3">Grid</th>
                  <th className="pb-2">Spectral Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F4EC]">
                {SENTINEL_BANDS.map((b) => (
                  <tr key={b.band} className="text-[#3A4D3F]">
                    <td className="py-2.5 pr-3 font-mono-telemetry font-bold text-[#173B27]">
                      {b.band}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#18291E]">{b.name}</td>
                    <td className="py-2.5 pr-3 font-mono-telemetry text-[11px]">{b.wavelength}</td>
                    <td className="py-2.5 pr-3 font-mono-telemetry text-[11px]">{b.resolution}</td>
                    <td className="py-2.5 text-[11.5px] text-[#5D6E61]">{b.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-[#6B7A6E]">
            *Note: Resampling 20 m SWIR bands (B11/B12) to the 10 m grid is a spatial alignment choice for U-Net tensor stacking, not an increase in native sensor detail.
          </p>
        </div>
      </section>

      {/* TinyForestCD (IEEE TGRS 2026) Research Integration & GGCA Lab */}
      <section className="rounded-2xl border border-[#D4DFCD] bg-white p-5 shadow-[0_2px_10px_rgba(23,59,39,0.04)]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#ECEFE7] pb-4 sm:flex-row sm:items-center">
          <div>
            <div className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#4C6452]">
              <Zap className="h-3.5 w-3.5 text-[#173B27]" />
              <span>Journal Architecture Integration · {TINYFORESTCD_META.journal}</span>
            </div>
            <h3 className="mt-1 text-[17px] font-semibold text-[#15281D]">
              TinyForestCD: Lightweight Siamese EfficientNet-b4 + MAMB + GGCA + OHEM
            </h3>
            <p className="mt-0.5 text-xs text-[#617165]">
              {TINYFORESTCD_META.authors} · DOI: <span className="font-mono-telemetry">{TINYFORESTCD_META.doi}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setJournalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2D5] bg-[#F8FAF5] px-3 py-2 text-xs font-semibold text-[#173B27] hover:bg-[#ECF1E6]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Read Journal</span>
            </button>
            <a
              href={TINYFORESTCD_META.pdfPath}
              download={TINYFORESTCD_META.pdfFilename}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B27] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E4C32]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </a>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Table III Published Benchmark Chart */}
          <div className="lg:col-span-7">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[#18291E]">
                Published Benchmark IoU (%) — TinyForestCD (0.29M params) vs Heavy Transformers
              </h4>
              <span className="font-mono-telemetry text-[10.5px] text-[#5E7262]">
                Table III · Sentinel-2 10 m
              </span>
            </div>
            <div className="mt-3 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={PAPER_BENCHMARK_TABLE_III}
                  margin={{ top: 8, right: 8, left: -16, bottom: 18 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECEFE7" />
                  <XAxis
                    dataKey="model"
                    angle={-22}
                    textAnchor="end"
                    height={46}
                    tick={{ fill: '#4B5D4F', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis domain={[45, 72]} tick={{ fill: '#657568', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: '1px solid #DFE5D8', fontSize: '12px' }}
                    formatter={(val: number, _name: string, item: { payload?: { paramsM?: number; f1?: number } }) => [
                      `${val}% IoU (F1 ${item.payload?.f1}%, ${item.payload?.paramsM}M params)`,
                      'Performance',
                    ]}
                  />
                  <Bar dataKey="iou" radius={[4, 4, 0, 0]}>
                    {PAPER_BENCHMARK_TABLE_III.map((entry) => (
                      <Cell
                        key={entry.model}
                        fill={entry.highlight ? '#173B27' : '#96AF9A'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Interactive GGCA Group Selector (Table V) */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-4">
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#15281D]">
                  GGCA Group Count (G) Sensitivity (Table V)
                </h4>
                <span className="rounded-full bg-[#DCE6DC] px-2 py-0.5 text-[10px] font-semibold text-[#173B27]">
                  OHEM τ = 0.7
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#617165]">
                Explore how splitting feature channels into G groups balances recall vs false-positive suppression.
              </p>

              <div className="mt-3 grid grid-cols-4 gap-1.5">
                {PAPER_GGCA_GROUPS_TABLE_V.map((g) => (
                  <button
                    key={g.groups}
                    type="button"
                    onClick={() => setSelectedG(g.groups)}
                    className={`rounded-lg py-1.5 text-xs font-mono-telemetry font-semibold transition ${
                      selectedG === g.groups
                        ? 'bg-[#173B27] text-white'
                        : 'border border-[#DCE2D5] bg-white text-[#46594B] hover:bg-[#ECF1E6]'
                    }`}
                  >
                    G = {g.groups}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-white p-2.5 border border-[#E5EAE0]">
                  <div className="text-[10px] text-[#6A7B6E]">Precision / Recall</div>
                  <div className="mt-0.5 font-mono-telemetry text-xs font-bold text-[#173B27]">
                    {activeGData.studyPre}% / {activeGData.studyRc}%
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#E5EAE0]">
                  <div className="text-[10px] text-[#6A7B6E]">Study F1 / IoU</div>
                  <div className="mt-0.5 font-mono-telemetry text-xs font-bold text-[#173B27]">
                    {activeGData.studyF1}% / {activeGData.studyIoU}%
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#E5EAE0]">
                  <div className="text-[10px] text-[#6A7B6E]">Cross-Region F1</div>
                  <div className="mt-0.5 font-mono-telemetry text-xs font-bold text-[#2B593F]">
                    {activeGData.shaoguanF1}%
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5 border border-[#E5EAE0]">
                  <div className="text-[10px] text-[#6A7B6E]">Cross-Region IoU</div>
                  <div className="mt-0.5 font-mono-telemetry text-xs font-bold text-[#2B593F]">
                    {activeGData.shaoguanIoU}%
                  </div>
                </div>
              </div>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-[#57695B]">
              {selectedG === 4
                ? '★ G = 4 is optimal: balances directional global context with per-group channel richness across both climate zones.'
                : selectedG < 4
                  ? 'Fewer groups yield high precision (83.47%) but slightly higher missed detections on complex boundaries.'
                  : 'Higher G increases recall (80.46%–81.25%) but reduces channels per group, slightly raising false positives.'}
            </p>
          </div>
        </div>
      </section>

      <JournalReaderModal open={journalOpen} onClose={() => setJournalOpen(false)} />
    </div>
  );
}
