import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe2,
  Loader2,
  MapPin,
  Play,
  Satellite,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import {
  API_BASE,
  analyzePair,
  fetchLocation,
  fileUrl,
  listPairs,
  uploadPair,
  type AnalysisResult,
  type ConfusionMetrics,
  type PairSummary,
} from '../api/forestlensApi';
import { LeafHeaderAccent } from '../components/BotanicalMotif';

type ViewMode = 'swipe' | 'overlay' | 'comparison' | 'probability';

const card = 'rounded-2xl border border-[#E2E6DC] bg-white p-4';
const input =
  'w-full rounded-lg border border-[#DCE2D5] bg-[#F8FAF5] px-2.5 py-1.5 text-xs text-[#1E3326] outline-none focus:border-[#173B27]';

function fmt(n: number | undefined, digits = 1) {
  return n === undefined || Number.isNaN(n) ? '–' : n.toLocaleString(undefined, { maximumFractionDigits: digits });
}

function MetricRow({ title, m, note }: { title: string; m?: ConfusionMetrics; note: string }) {
  if (!m) return null;
  if (m.tp + m.fn === 0) {
    return (
      <div className="rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3 text-[11px] text-[#4C5F51]">
        <div className="font-semibold text-[#24392B]">{title}</div>
        Hansen shows no forest loss here, so precision/recall are not meaningful. Model flagged{' '}
        {m.fp.toLocaleString()} pixels.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3">
      <div className="text-[11.5px] font-semibold text-[#24392B]">{title}</div>
      <div className="mt-1.5 grid grid-cols-4 gap-1 text-center">
        {(
          [
            ['Precision', m.precision],
            ['Recall', m.recall],
            ['F1', m.f1],
            ['IoU', m.iou],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <div className="text-[10px] text-[#6A7B6E]">{k}</div>
            <div className="font-mono-telemetry text-[13px] font-bold text-[#173B27]">{(v * 100).toFixed(1)}%</div>
          </div>
        ))}
      </div>
      <p className="mt-1.5 text-[10.5px] leading-snug text-[#6A7B6E]">{note}</p>
    </div>
  );
}

export function LiveAnalysisPage({ initialPairId }: { initialPairId?: string } = {}) {
  const [pairs, setPairs] = useState<PairSummary[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('swipe');
  const [split, setSplit] = useState(50);
  const [threshold, setThreshold] = useState(0.4);
  const [form, setForm] = useState({
    name: '',
    lat: '',
    lon: '',
    year_a: '2020',
    year_b: '2024',
    season: 'summer' as 'summer' | 'dry',
  });
  const [files, setFiles] = useState<{ before?: File; after?: File; name: string }>({ name: '' });

  const refreshPairs = useCallback(async () => {
    try {
      const p = await listPairs();
      setPairs(p);
      setApiError(null);
      return p;
    } catch (e) {
      setApiError((e as Error).message);
      return [];
    }
  }, []);

  const run = useCallback(async (pairId: string, thr?: number) => {
    setActiveId(pairId);
    setBusy('Running the change detection model…');
    setError(null);
    try {
      const r = await analyzePair(pairId, thr);
      setResult(r);
      setThreshold(r.threshold);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    refreshPairs().then((p) => {
      const first = p.find((x) => x.id === initialPairId) ?? p[0];
      if (first) run(first.id);
    });
  }, [refreshPairs, run, initialPairId]);

  const onFetch = async () => {
    const lat = Number(form.lat);
    const lon = Number(form.lon);
    if (!form.name || Number.isNaN(lat) || Number.isNaN(lon) || form.lat === '' || form.lon === '') {
      setError('Enter a name, latitude and longitude.');
      return;
    }
    setBusy('Downloading Sentinel-2 images (1–3 minutes)…');
    setError(null);
    try {
      const r = await fetchLocation({
        name: form.name,
        lat,
        lon,
        year_a: Number(form.year_a),
        year_b: Number(form.year_b),
        season: form.season,
      });
      setResult(r);
      setActiveId(r.pair_id);
      await refreshPairs();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const onUpload = async () => {
    if (!files.before || !files.after) {
      setError('Choose both a BEFORE and an AFTER GeoTIFF.');
      return;
    }
    setBusy('Uploading and analysing…');
    setError(null);
    try {
      const r = await uploadPair(files.before, files.after, files.name);
      setResult(r);
      setActiveId(r.pair_id);
      await refreshPairs();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const yearsLabel = result ? `${result.years[0] ?? 'T1'} → ${result.years[1] ?? 'T2'}` : '';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6DC] bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h1 className="font-serif-display text-[28px] leading-none text-[#153624]">Live Change Detection</h1>
            <span className="rounded-full bg-[#E9F1EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E4D32]">
              Real model
            </span>
          </div>
          <p className="mt-1 text-xs text-[#617165]">
            Pretrained Attention Siamese U-Net on Sentinel-2 (10 bands per date) · results checked against Hansen
            Global Forest Change
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          {apiError ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FBEAE6] px-2.5 py-1 font-semibold text-[#B33D24]">
              <AlertTriangle className="h-3.5 w-3.5" /> API offline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E7F3EA] px-2.5 py-1 font-semibold text-[#1B5E37]">
              <CheckCircle2 className="h-3.5 w-3.5" /> API connected
            </span>
          )}
          <span className="font-mono-telemetry text-[#6A7B6E]">{API_BASE}</span>
        </div>
      </div>

      {apiError && (
        <div className="rounded-xl border border-[#F0C8BE] bg-[#FDF3F0] px-4 py-3 text-xs text-[#8A2F1C]">
          {apiError} Start it with <code className="font-mono-telemetry">uvicorn app.main:app --port 8000</code> in
          the <code className="font-mono-telemetry">backend</code> folder.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: sites + new location + upload */}
        <div className="space-y-4 xl:col-span-3">
          <div className={card}>
            <div className="flex items-center gap-2">
              <Satellite className="h-4 w-4 text-[#173B27]" />
              <h2 className="text-[13.5px] font-semibold text-[#15281D]">Analysed sites</h2>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {pairs.length === 0 && <p className="text-xs text-[#6A7B6E]">No image pairs yet.</p>}
              {pairs.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!!busy}
                  onClick={() => run(p.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left text-xs transition disabled:opacity-60 ${
                    activeId === p.id ? 'bg-[#DCE6DC]' : 'bg-[#F8FAF5] hover:bg-[#EDF2E7]'
                  }`}
                >
                  {p.thumbnail_url ? (
                    <img src={fileUrl(p.thumbnail_url)} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-[#DCE2D5]" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-[#15281D]">{p.name}</span>
                    <span className="block text-[10.5px] text-[#6A7B6E]">
                      {p.year_a ?? '?'} → {p.year_b ?? '?'}
                      {p.season && ` · ${p.season}`}
                      {p.validated_region === true && ' · validated region'}
                      {p.validated_region === false && ' · untested region'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-[#173B27]" />
              <h2 className="text-[13.5px] font-semibold text-[#15281D]">Analyse any location</h2>
            </div>
            <p className="mt-1 text-[10.5px] text-[#6A7B6E]">
              Downloads Sentinel-2 composites for both years (about 5 × 5 km). Use Dry season for monsoon regions
              such as Northeast India.
            </p>
            <div className="mt-2 space-y-1.5">
              <input
                className={input}
                placeholder="Site name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  className={input}
                  placeholder="Latitude"
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: e.target.value })}
                />
                <input
                  className={input}
                  placeholder="Longitude"
                  value={form.lon}
                  onChange={(e) => setForm({ ...form, lon: e.target.value })}
                />
                <input
                  className={input}
                  placeholder="Year before"
                  value={form.year_a}
                  onChange={(e) => setForm({ ...form, year_a: e.target.value })}
                />
                <input
                  className={input}
                  placeholder="Year after"
                  value={form.year_b}
                  onChange={(e) => setForm({ ...form, year_b: e.target.value })}
                />
              </div>
              <select
                className={input}
                value={form.season}
                onChange={(e) => setForm({ ...form, season: e.target.value as 'summer' | 'dry' })}
                aria-label="Season"
              >
                <option value="summer">Summer (Jun–Aug) · temperate forests</option>
                <option value="dry">Dry season (Nov–Feb) · monsoon / Northeast India</option>
              </select>
              <button
                type="button"
                disabled={!!busy || !!apiError}
                onClick={onFetch}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#173B27] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <MapPin className="h-3.5 w-3.5" /> Fetch imagery &amp; analyse
              </button>
            </div>
          </div>

          <div className={card}>
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-[#173B27]" />
              <h2 className="text-[13.5px] font-semibold text-[#15281D]">Upload GeoTIFF pair</h2>
            </div>
            <p className="mt-1 text-[10.5px] text-[#6A7B6E]">
              Two co-registered Sentinel-2 L2A GeoTIFFs, 6 bands in order B2, B3, B4, B8, B11, B12.
            </p>
            <div className="mt-2 space-y-1.5 text-[11px] text-[#3C5041]">
              <input
                className={input}
                placeholder="Name"
                value={files.name}
                onChange={(e) => setFiles({ ...files, name: e.target.value })}
              />
              <label className="block">
                Before
                <input
                  type="file"
                  accept=".tif,.tiff"
                  className="mt-0.5 block w-full text-[11px]"
                  onChange={(e) => setFiles({ ...files, before: e.target.files?.[0] })}
                />
              </label>
              <label className="block">
                After
                <input
                  type="file"
                  accept=".tif,.tiff"
                  className="mt-0.5 block w-full text-[11px]"
                  onChange={(e) => setFiles({ ...files, after: e.target.files?.[0] })}
                />
              </label>
              <button
                type="button"
                disabled={!!busy || !!apiError}
                onClick={onUpload}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#173B27] px-3 py-2 text-xs font-semibold text-[#173B27] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" /> Upload &amp; analyse
              </button>
            </div>
          </div>
        </div>

        {/* Center: viewer */}
        <div className="flex flex-col rounded-2xl border border-[#E2E6DC] bg-white p-3.5 xl:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[14px] font-semibold text-[#15281D]">{result?.location ?? 'No site selected'}</div>
              <div className="font-mono-telemetry text-[11px] text-[#6A7B6E]">
                {result && (
                  <>
                    {yearsLabel}
                    {result.season && ` (${result.season})`} · {result.image_size_px[0]}×{result.image_size_px[1]} px
                    {result.lat !== undefined && result.lat !== null && ` · ${result.lat}, ${result.lon}`}
                  </>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ['swipe', 'Before | After'],
                  ['overlay', 'Detected loss'],
                  ['comparison', 'vs Hansen'],
                  ['probability', 'Probability'],
                ] as Array<[ViewMode, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  disabled={id === 'comparison' && !result?.comparison_url}
                  onClick={() => setView(id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                    view === id
                      ? 'bg-[#173B27] text-white'
                      : 'border border-[#DDE3D6] bg-[#F7F9F4] text-[#46594B] hover:bg-[#ECF1E6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#D4DCCB] bg-[#1D2D21]">
            {busy && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-black/55 text-sm text-white">
                <Loader2 className="h-6 w-6 animate-spin" />
                {busy}
              </div>
            )}
            {result && view === 'swipe' && (
              <>
                <img src={fileUrl(result.after_url)} alt="After" className="absolute inset-0 h-full w-full object-cover [image-rendering:pixelated]" />
                <img
                  src={fileUrl(result.before_url)}
                  alt="Before"
                  className="absolute inset-0 h-full w-full object-cover [image-rendering:pixelated]"
                  style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                />
                <div className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-white/90" style={{ left: `${split}%` }} />
                <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white">
                  Before · {result.years[0] ?? 'T1'}
                </div>
                <div className="pointer-events-none absolute right-3 top-3 z-20 rounded-lg bg-[#173B27]/85 px-2.5 py-1 text-[11px] font-medium text-white">
                  After · {result.years[1] ?? 'T2'}
                </div>
              </>
            )}
            {result && view !== 'swipe' && (
              <img
                src={fileUrl(
                  view === 'overlay'
                    ? result.overlay_url
                    : view === 'comparison'
                      ? result.comparison_url
                      : result.probability_url,
                )}
                alt={view}
                className="absolute inset-0 h-full w-full object-cover [image-rendering:pixelated]"
              />
            )}
          </div>

          {view === 'swipe' && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] px-3.5 py-2">
              <span className="shrink-0 text-[11px] font-semibold text-[#3C5041]">Before</span>
              <input
                type="range"
                min={0}
                max={100}
                value={split}
                onChange={(e) => setSplit(Number(e.target.value))}
                aria-label="Before after swipe position"
                className="w-full cursor-pointer accent-[#173B27]"
              />
              <span className="shrink-0 text-[11px] font-semibold text-[#173B27]">After</span>
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-[#4C5F51]">
            {view === 'overlay' && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E61E1E]" /> Forest loss detected by the model
              </span>
            )}
            {view === 'comparison' && (
              <>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#E61E1E]" /> Model and Hansen agree</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#FFA000]" /> Only model (possible false alarm)</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#00C8FF]" /> Only Hansen (missed)</span>
              </>
            )}
            {view === 'probability' && <span>Brighter = higher probability of forest loss</span>}
          </div>
          {error && (
            <div className="mt-3 rounded-xl border border-[#F0C8BE] bg-[#FDF3F0] px-3 py-2 text-xs text-[#8A2F1C]">{error}</div>
          )}
        </div>

        {/* Right: numbers */}
        <div className="space-y-4 xl:col-span-3">
          <div className={card}>
            <h2 className="text-[13.5px] font-semibold text-[#15281D]">Forest change summary</h2>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {[
                ['Forest loss', result ? `${fmt(result.forest_loss_percent, 2)}%` : '–', 'of forest at T1'],
                ['Loss area', result ? `${fmt(result.forest_loss_area_ha)} ha` : '–', 'inside forest'],
                ['Forest at T1', result ? `${fmt(result.forest_area_ha)} ha` : '–', 'baseline'],
                ['Area analysed', result ? `${fmt(result.total_area_ha)} ha` : '–', result ? `${(result.valid_fraction * 100).toFixed(0)}% clear pixels` : ''],
              ].map(([k, v, s]) => (
                <div key={k} className="rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-2.5">
                  <div className="text-[10.5px] text-[#6A7B6E]">{k}</div>
                  <div className="text-[16px] font-bold tabular-nums text-[#15281D]">{v}</div>
                  <div className="text-[10px] text-[#6F7F72]">{s}</div>
                </div>
              ))}
            </div>
            {result && (
              <p className="mt-2 text-[10.5px] leading-snug text-[#6A7B6E]">
                All detected change: {fmt(result.loss_area_ha)} ha ({fmt(result.changed_percent_of_image, 2)}% of image).
                Forest baseline: {result.forest_mask_source}. Pixel = {fmt(result.pixel_area_m2, 1)} m² on the ground.
              </p>
            )}
          </div>

          <div className={card}>
            <h2 className="text-[13.5px] font-semibold text-[#15281D]">Accuracy at this site</h2>
            {result?.metrics_vs_hansen ? (
              <div className="mt-2 space-y-2">
                <MetricRow
                  title="vs Hansen loss (all)"
                  m={result.metrics_vs_hansen}
                  note="Hansen is ~30 m Landsat data, so this is an approximate check, not ground truth."
                />
                <MetricRow
                  title="vs Hansen + visible NDVI drop"
                  m={result.metrics_vs_hansen_ndvi_confirmed}
                  note="Same label rule the model was trained with (loss that is visible between the two summers)."
                />
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#6A7B6E]">No reference labels for this pair (uploaded data).</p>
            )}
            {result?.validated_region === false && (
              <div className="mt-2 flex gap-1.5 rounded-lg bg-[#FDF6E7] p-2 text-[10.5px] text-[#6B4A12]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Untested region: the model was trained on summer imagery of Ukrainian forests and validated in
                Germany and Sweden. Treat these numbers as an experiment, not a validated result.
              </div>
            )}
          </div>

          <div className={card}>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#173B27]" />
              <h2 className="text-[13.5px] font-semibold text-[#15281D]">Decision threshold</h2>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-full accent-[#173B27]"
                aria-label="Decision threshold"
              />
              <span className="font-mono-telemetry text-xs font-semibold">{threshold.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                disabled={!activeId || !!busy}
                onClick={() => activeId && run(activeId, threshold)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#173B27] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" /> Re-run
              </button>
              {result && (
                <a
                  href={fileUrl(result.mask_geotiff_url)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#173B27] px-3 py-2 text-xs font-semibold text-[#173B27]"
                >
                  <Download className="h-3.5 w-3.5" /> Mask
                </a>
              )}
            </div>
            <p className="mt-2 text-[10.5px] text-[#6A7B6E]">
              0.40 is the threshold selected on the model's validation set. Lower = more detections.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
