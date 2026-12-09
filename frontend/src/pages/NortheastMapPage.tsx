import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import {
  CircleMarker,
  ImageOverlay,
  MapContainer,
  Popup,
  Rectangle,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
  ZoomControl,
} from 'react-leaflet';
import type { LatLngBoundsExpression, LatLngExpression } from 'leaflet';
import {
  AlertTriangle,
  ChevronDown,
  Crosshair,
  Info,
  Layers,
  Loader2,
  MapPin,
  MousePointerClick,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  analyzePair,
  fetchLocation,
  fileUrl,
  listPairs,
  type AnalysisResult,
  type PairSummary,
} from '../api/forestlensApi';
import {
  ZONE_COLORS,
  ZONES,
  getInsights,
  inspectPoint,
  type InspectResult,
  type SiteInsights,
} from '../api/insightsApi';
import { DRIVER_COLORS, SEVERITY, severityOf } from '../lib/sites';

// Whole of India (initial view) and the Northeast India focus area
const INDIA_BOUNDS: LatLngBoundsExpression = [
  [6.5, 68.0],
  [35.5, 97.5],
];
const PAN_LIMIT: LatLngBoundsExpression = [
  [-8, 50],
  [48, 115],
];
const NE_BOUNDS: LatLngBoundsExpression = [
  [20.6, 87.4],
  [29.9, 98.2],
];
const DETAIL_ZOOM = 12;

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ESRI_ROADS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}';
const ESRI_ATTRIBUTION =
  'Imagery &copy; Esri, Maxar, Earthstar Geographics &middot; Analysis: Sentinel-2 (ESA), Hansen GFC, Impact Observatory, Copernicus DEM';

type LayerId =
  | 'before'
  | 'after'
  | 'loss'
  | 'hansen'
  | 'change'
  | 'forest_t1'
  | 'forest_t2'
  | 'ndvi_before'
  | 'ndvi_after'
  | 'ndvi_change'
  | 'landcover'
  | 'builtup'
  | 'burn'
  | 'risk';

const LAYER_GROUPS: Array<{ group: string; items: Array<[LayerId, string]> }> = [
  { group: 'Imagery', items: [['before', 'Before'], ['after', 'After']] },
  { group: 'Change', items: [['loss', 'Detected loss'], ['change', 'Loss / gain / stable'], ['hansen', 'vs Hansen']] },
  { group: 'Forest cover', items: [['forest_t1', 'Forest (start)'], ['forest_t2', 'Forest (end)']] },
  { group: 'Vegetation', items: [['ndvi_before', 'NDVI before'], ['ndvi_after', 'NDVI after'], ['ndvi_change', 'NDVI change']] },
  { group: 'Context', items: [['landcover', 'Land use'], ['builtup', 'Settlements'], ['burn', 'Burn scars']] },
  { group: 'Risk', items: [['risk', 'Vulnerability heatmap']] },
];

type LegendItem = { color: string; label: string; shape?: 'dot' | 'square' | 'ramp'; ramp?: string };
const LEGENDS: Partial<Record<LayerId, LegendItem[]>> = {
  loss: [{ color: '#E61E1E', label: 'Detected forest loss' }],
  hansen: [
    { color: '#E61E1E', label: 'Detected & in Hansen' },
    { color: '#F28C28', label: 'Detected only' },
    { color: '#22C7E6', label: 'Hansen only (missed)' },
  ],
  change: [
    { color: '#228B4C', label: 'Stable forest' },
    { color: '#E61E1E', label: 'Forest loss' },
    { color: '#00C8E6', label: 'Candidate gain (regrowth)' },
  ],
  forest_t1: [{ color: '#228B4C', label: 'Forest (Hansen ≥ 30% cover)' }],
  forest_t2: [{ color: '#228B4C', label: 'Forest after loss & regrowth' }],
  ndvi_before: [{ color: '', label: 'NDVI −0.1 → 0.9', shape: 'ramp', ramp: 'linear-gradient(90deg,#8C510A,#D8B365,#F6E8C3,#7FBC41,#277839,#0A461E)' }],
  ndvi_after: [{ color: '', label: 'NDVI −0.1 → 0.9', shape: 'ramp', ramp: 'linear-gradient(90deg,#8C510A,#D8B365,#F6E8C3,#7FBC41,#277839,#0A461E)' }],
  ndvi_change: [{ color: '', label: 'Drop ← 0 → Rise', shape: 'ramp', ramp: 'linear-gradient(90deg,#A50026,#F46D43,#FFFFFF,#66BD63,#006837)' }],
  landcover: [
    { color: '#397D49', label: 'Trees' },
    { color: '#E3E2C3', label: 'Grass / shrub' },
    { color: '#E49635', label: 'Crops' },
    { color: '#C4281B', label: 'Built area' },
    { color: '#A59B8F', label: 'Bare ground' },
    { color: '#419BDF', label: 'Water' },
  ],
  builtup: [{ color: '#FF00A0', label: 'Built-up area (settlements, roads)' }],
  burn: [{ color: '#FF7800', label: 'Burn scar (dNBR > 0.27)' }],
  risk: ZONES.map((z) => ({ color: ZONE_COLORS[z], label: `${z} vulnerability` })),
};

const LAYER_LABEL: Record<LayerId, string> = Object.fromEntries(
  LAYER_GROUPS.flatMap((g) => g.items),
) as Record<LayerId, string>;

const inNortheast = (p: PairSummary) =>
  p.lat !== undefined && p.lon !== undefined && p.lat >= 20.6 && p.lat <= 29.9 && p.lon >= 87.4 && p.lon <= 98.2;

type FlyTarget = { bounds?: LatLngBoundsExpression; center?: LatLngExpression; zoom?: number; plain?: boolean };

function FlyTo({ target }: { target: FlyTarget | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    if (target.bounds && target.plain) map.flyToBounds(target.bounds, { duration: 1.2 });
    else if (target.bounds)
      map.flyToBounds(target.bounds, { paddingTopLeft: [420, 40], paddingBottomRight: [320, 40], duration: 1.2 });
    else if (target.center) map.flyTo(target.center, target.zoom ?? DETAIL_ZOOM + 2, { duration: 1 });
  }, [map, target]);
  return null;
}

function MapEvents({ onZoom, onClick }: { onZoom: (z: number) => void; onClick: (lat: number, lon: number) => void }) {
  useMapEvents({
    zoomend: (e) => onZoom(e.target.getZoom()),
    click: (e) => onClick(e.latlng.lat, e.latlng.lng),
  });
  return null;
}

function inBounds(b: [[number, number], [number, number]] | undefined, lat: number, lon: number) {
  return !!b && lat >= b[0][0] && lat <= b[1][0] && lon >= b[0][1] && lon <= b[1][1];
}

function riskColorFor(p: PairSummary, ranked: string[]) {
  const i = ranked.indexOf(p.id);
  if (i < 0) return ZONE_COLORS.Medium;
  const q = i / Math.max(ranked.length - 1, 1);
  return q < 0.3 ? ZONE_COLORS['Very High'] : q < 0.6 ? ZONE_COLORS.High : ZONE_COLORS.Medium;
}

export function NortheastMapPage({
  onOpenAnalysis,
  focusPairId,
}: {
  onOpenAnalysis?: (pairId: string) => void;
  /** When set, the map starts on all of India and then flies to this site. */
  focusPairId?: string;
}) {
  const [pairs, setPairs] = useState<PairSummary[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AnalysisResult | null>(null);
  const [insights, setInsights] = useState<SiteInsights | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(5);
  const [layer, setLayer] = useState<LayerId>('loss');
  const [opacity, setOpacity] = useState(0.85);
  const [split, setSplit] = useState(50);
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [picked, setPicked] = useState<{ lat: number; lon: number } | null>(null);
  const [colorBy, setColorBy] = useState<'loss' | 'risk'>('loss');
  const [showRoads, setShowRoads] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [layerMenuOpen, setLayerMenuOpen] = useState(true);
  const [tab, setTab] = useState<'summary' | 'risk' | 'actions'>('summary');
  const [inspect, setInspect] = useState<{ lat: number; lon: number; data?: InspectResult; error?: string } | null>(null);

  const nePairs = useMemo(() => pairs.filter(inNortheast), [pairs]);
  const riskRanked = useMemo(
    () =>
      [...nePairs]
        .filter((p) => p.risk_mean_score != null)
        .sort((a, b) => (b.risk_mean_score ?? 0) - (a.risk_mean_score ?? 0))
        .map((p) => p.id),
    [nePairs],
  );

  const refresh = useCallback(async () => {
    try {
      setPairs(await listPairs());
      setApiError(null);
    } catch (e) {
      setApiError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const openSite = useCallback(async (p: PairSummary) => {
    setBusy(`Loading ${p.name}…`);
    setError(null);
    setInspect(null);
    try {
      const r = await analyzePair(p.id);
      setSelected(r);
      setInsights(null);
      if (r.bounds) setFlyTarget({ bounds: r.bounds });
      getInsights(p.id)
        .then((ins) => setInsights(ins))
        .catch(() => setInsights(null));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }, []);

  const focusedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusPairId || focusedRef.current === focusPairId) return;
    const target = pairs.find((p) => p.id === focusPairId);
    if (!target) return;
    focusedRef.current = focusPairId;
    const t = setTimeout(() => openSite(target), 700);
    return () => clearTimeout(t);
  }, [focusPairId, pairs, openSite]);

  const analysePicked = async () => {
    if (!picked) return;
    setBusy('Downloading dry-season Sentinel-2 images, running the model and building layers (2–4 min)…');
    setError(null);
    try {
      const r = await fetchLocation({
        name: `Spot ${picked.lat.toFixed(3)}, ${picked.lon.toFixed(3)}`,
        lat: picked.lat,
        lon: picked.lon,
        year_a: 2020,
        year_b: 2024,
        season: 'dry',
      });
      setSelected(r);
      setPicked(null);
      setPickMode(false);
      if (r.bounds) setFlyTarget({ bounds: r.bounds });
      getInsights(r.pair_id).then(setInsights).catch(() => setInsights(null));
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const handleMapClick = (lat: number, lon: number) => {
    if (pickMode) {
      setPicked({ lat, lon });
      return;
    }
    if (selected && inBounds(selected.bounds, lat, lon)) {
      setInspect({ lat, lon });
      inspectPoint(selected.pair_id, lat, lon)
        .then((data) => setInspect({ lat, lon, data }))
        .catch((e) => setInspect({ lat, lon, error: (e as Error).message }));
    }
  };

  const overlayUrl = (() => {
    if (!selected) return null;
    switch (layer) {
      case 'before':
        return selected.before_url;
      case 'after':
        return selected.after_url;
      case 'loss':
        return selected.overlay_url;
      case 'hansen':
        return selected.comparison_url ?? selected.overlay_url;
      default:
        return insights?.layers[layer] ?? null;
    }
  })();
  // context/analysis layers are transparent PNGs: show satellite (after image) underneath for reference
  const needsBase = !['before', 'after', 'loss', 'hansen'].includes(layer);

  const drivers = selected?.drivers;
  const totalLoss = nePairs.reduce((a, p) => a + (p.forest_loss_area_ha ?? 0), 0);
  const legend = LEGENDS[layer];

  return (
    <div className="relative h-[calc(100vh-120px)] min-h-[600px] w-full overflow-hidden rounded-2xl border border-[#DCE2D5] bg-[#0F1A13]">
      <MapContainer
        bounds={INDIA_BOUNDS}
        minZoom={4}
        maxZoom={17}
        maxBounds={PAN_LIMIT}
        maxBoundsViscosity={0.8}
        zoomControl={false}
        className={`h-full w-full ${pickMode || selected ? 'cursor-crosshair' : ''}`}
      >
        <TileLayer url={ESRI_IMAGERY} attribution={ESRI_ATTRIBUTION} maxNativeZoom={18} />
        {showRoads && <TileLayer url={ESRI_ROADS} opacity={0.9} />}
        {showLabels && <TileLayer url={ESRI_LABELS} opacity={0.85} />}
        <ZoomControl position="bottomright" />
        <FlyTo target={flyTarget} />
        <MapEvents onZoom={setZoom} onClick={handleMapClick} />

        {/* Site heat glow + markers */}
        {nePairs.map((p) => {
          if (p.lat === undefined || p.lon === undefined) return null;
          const color = colorBy === 'risk' ? riskColorFor(p, riskRanked) : SEVERITY[severityOf(p.forest_loss_percent)].color;
          const c: LatLngExpression = [p.lat, p.lon];
          const isSel = selected?.pair_id === p.id;
          return (
            <span key={p.id}>
              {zoom < DETAIL_ZOOM - 1 && (
                <>
                  <CircleMarker center={c} radius={34} pathOptions={{ stroke: false, fillColor: color, fillOpacity: 0.1 }} interactive={false} />
                  <CircleMarker center={c} radius={24} pathOptions={{ stroke: false, fillColor: '#F2C94C', fillOpacity: 0.16 }} interactive={false} />
                  <CircleMarker center={c} radius={15} pathOptions={{ stroke: false, fillColor: color, fillOpacity: 0.38 }} interactive={false} />
                </>
              )}
              <CircleMarker
                center={c}
                radius={isSel ? 11 : 9}
                pathOptions={{ color: '#FFFFFF', weight: 3, fillColor: color, fillOpacity: 1 }}
                eventHandlers={{ click: () => openSite(p) }}
              >
                <Tooltip direction="top" offset={[0, -8]}>
                  <div className="text-xs">
                    <div className="font-semibold">{p.name}</div>
                    <div>
                      Forest loss {p.forest_loss_percent ?? '–'}% · {p.forest_loss_area_ha ?? '–'} ha
                    </div>
                    {p.risk_very_high_ha != null && <div>Very High vulnerability: {p.risk_very_high_ha} ha</div>}
                    {p.top_driver && <div>Probable driver: {p.top_driver}</div>}
                    <div className="text-[10px] opacity-70">Click to zoom in</div>
                  </div>
                </Tooltip>
              </CircleMarker>
            </span>
          );
        })}

        {selected?.bounds && needsBase && <ImageOverlay url={fileUrl(selected.after_url)} bounds={selected.bounds} opacity={0.9} />}
        {selected?.bounds && overlayUrl && (
          <ImageOverlay key={overlayUrl} url={fileUrl(overlayUrl)} bounds={selected.bounds} opacity={opacity} />
        )}
        {selected?.bounds && (
          <Rectangle bounds={selected.bounds} pathOptions={{ color: '#FFFFFF', weight: 2, dashArray: '6 4', fill: false }} interactive={false} />
        )}

        {/* driver patches (loss layers) and risk hotspots (risk layer) */}
        {selected?.bounds &&
          zoom >= DETAIL_ZOOM - 1 &&
          (layer === 'loss' || layer === 'change') &&
          (drivers?.patches ?? []).map((pt, i) => (
            <CircleMarker
              key={`${pt.lat}-${pt.lon}-${i}`}
              center={[pt.lat, pt.lon]}
              radius={Math.max(5, Math.min(14, Math.sqrt(pt.area_ha) * 2.5))}
              pathOptions={{ color: '#FFFFFF', weight: 1.5, fillColor: DRIVER_COLORS[pt.driver] ?? '#999', fillOpacity: 0.95 }}
            >
              <Tooltip direction="top">
                <div className="text-xs">
                  <div className="font-semibold">{pt.driver_label}</div>
                  <div>
                    {pt.area_ha} ha · now: {pt.now_land_cover}
                  </div>
                </div>
              </Tooltip>
            </CircleMarker>
          ))}
        {layer === 'risk' &&
          (insights?.risk?.hotspots ?? []).map((h, i) => (
            <CircleMarker key={`hs-${i}`} center={[h.lat, h.lon]} radius={8} pathOptions={{ color: '#fff', weight: 2.5, fillColor: ZONE_COLORS[h.zone], fillOpacity: 1 }}>
              <Tooltip direction="top">
                <div className="text-xs">
                  <div className="font-semibold">
                    Hotspot #{i + 1} · {h.zone}
                  </div>
                  <div>Risk score {h.score}</div>
                  <div>Recent loss within 1 km: {h.recent_loss_1km}%</div>
                </div>
              </Tooltip>
            </CircleMarker>
          ))}

        {inspect && (
          <Popup position={[inspect.lat, inspect.lon]} eventHandlers={{ remove: () => setInspect(null) }} maxWidth={280}>
            <InspectCard inspect={inspect} />
          </Popup>
        )}
        {picked && (
          <CircleMarker center={[picked.lat, picked.lon]} radius={9} pathOptions={{ color: '#fff', weight: 3, fillColor: '#2D9CDB', fillOpacity: 1 }} />
        )}
      </MapContainer>

      {/* Legend (hidden while an inspect popup is open, so it never covers the popup) */}
      <div
        className={`pointer-events-auto absolute top-4 z-[1000] w-60 ${selected ? 'left-[412px] hidden xl:block' : 'left-4'} ${inspect ? '!hidden' : ''}`}
      >
        <div className="rounded-2xl bg-white/92 p-4 text-[13px] shadow-lg backdrop-blur">
          {!selected ? (
            <>
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#15281D]">{colorBy === 'loss' ? 'Forest loss 2020→2024' : 'Vulnerability 2024–27'}</span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-[#EEF2EA] p-0.5 text-[11px] font-semibold">
                {(['loss', 'risk'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setColorBy(k)}
                    className={`rounded-md px-2 py-1 ${colorBy === k ? 'bg-white text-[#173B27] shadow-sm' : 'text-[#5E6F62]'}`}
                  >
                    {k === 'loss' ? 'Past loss' : 'Future risk'}
                  </button>
                ))}
              </div>
              {colorBy === 'loss'
                ? (['critical', 'high', 'moderate'] as const).map((k) => (
                    <div key={k} className="mt-1.5 flex items-center gap-2 text-[#3C5041]">
                      <span className="h-3 w-3 rounded-full" style={{ background: SEVERITY[k].color }} />
                      <span>
                        {SEVERITY[k].label}
                        <span className="block text-[10.5px] text-[#6A7B6E]">{SEVERITY[k].rule}</span>
                      </span>
                    </div>
                  ))
                : (['Very High', 'High', 'Medium'] as const).map((z) => (
                    <div key={z} className="mt-1.5 flex items-center gap-2 text-[#3C5041]">
                      <span className="h-3 w-3 rounded-full" style={{ background: ZONE_COLORS[z] }} />
                      <span>
                        {z}
                        <span className="block text-[10.5px] text-[#6A7B6E]">relative rank of mean risk score</span>
                      </span>
                    </div>
                  ))}
              <p className="mt-2 flex gap-1.5 border-t border-[#E2E6DC] pt-2 text-[10.5px] leading-snug text-[#6A7B6E]">
                <MousePointerClick className="h-3.5 w-3.5 shrink-0" /> Click a site to zoom in and open its layers.
              </p>
            </>
          ) : (
            <>
              <div className="font-semibold text-[#15281D]">{LAYER_LABEL[layer]}</div>
              {legend ? (
                legend.map((l) => (
                  <div key={l.label} className="mt-1.5 flex items-center gap-2 text-[12px] text-[#3C5041]">
                    {l.shape === 'ramp' ? (
                      <span className="h-2.5 w-16 rounded-sm" style={{ background: l.ramp }} />
                    ) : (
                      <span className="h-3 w-3 rounded-sm" style={{ background: l.color }} />
                    )}
                    {l.label}
                  </div>
                ))
              ) : (
                <div className="mt-1 text-[11.5px] text-[#6A7B6E]">True-colour Sentinel-2 composite</div>
              )}
              {!insights && !['before', 'after', 'loss', 'hansen'].includes(layer) && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#6A7B6E]">
                  <Loader2 className="h-3 w-3 animate-spin" /> Building layers…
                </div>
              )}
              <p className="mt-2 flex gap-1.5 border-t border-[#E2E6DC] pt-2 text-[10.5px] leading-snug text-[#6A7B6E]">
                <MousePointerClick className="h-3.5 w-3.5 shrink-0" /> Click inside the dashed tile to inspect any point.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Right controls */}
      <div className="absolute right-4 top-4 z-[1000] max-h-[calc(100%-140px)] w-72 space-y-3 overflow-y-auto">
        <div className="rounded-2xl bg-white/92 p-4 shadow-lg backdrop-blur">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7B6E]">Northeast India forest watch</div>
          <div className="mt-1 text-[13px] text-[#15281D]">
            {nePairs.length} sites · {totalLoss.toFixed(0)} ha loss detected
          </div>
          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto pr-1">
            {nePairs.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => openSite(p)}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition ${
                  selected?.pair_id === p.id ? 'bg-[#DCE6DC] font-semibold' : 'hover:bg-[#EEF2EA]'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: colorBy === 'risk' ? riskColorFor(p, riskRanked) : SEVERITY[severityOf(p.forest_loss_percent)].color }}
                  />
                  <span className="truncate">{p.name}</span>
                </span>
                <span className="shrink-0 font-mono-telemetry text-[11px]">{p.forest_loss_percent ?? '–'}%</span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-[11px] text-[#4C5F51]">
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={showRoads} onChange={(e) => setShowRoads(e.target.checked)} className="accent-[#173B27]" />
              Roads
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-[#173B27]" />
              Place names
            </label>
          </div>
          <button
            type="button"
            onClick={() => {
              setPickMode((v) => !v);
              setPicked(null);
            }}
            disabled={!!apiError}
            className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              pickMode ? 'bg-[#2D9CDB] text-white' : 'border border-[#173B27] text-[#173B27]'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" /> {pickMode ? 'Click a forest on the map…' : 'Analyse a new spot'}
          </button>
          {picked && (
            <div className="mt-2 rounded-lg bg-[#EEF6FB] p-2 text-[11px] text-[#1F4E6B]">
              {picked.lat.toFixed(4)}, {picked.lon.toFixed(4)} · dry season 2020 → 2024
              <button
                type="button"
                onClick={analysePicked}
                disabled={!!busy}
                className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded-md bg-[#173B27] px-2 py-1.5 font-semibold text-white disabled:opacity-50"
              >
                <MapPin className="h-3 w-3" /> Run change detection here
              </button>
            </div>
          )}
        </div>

        {selected && (
          <div className="rounded-2xl bg-white/92 p-4 shadow-lg backdrop-blur">
            <button type="button" onClick={() => setLayerMenuOpen((v) => !v)} className="flex w-full items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6A7B6E]">
                <Layers className="h-3.5 w-3.5" /> Map layers
              </span>
              <ChevronDown className={`h-4 w-4 text-[#6A7B6E] transition ${layerMenuOpen ? 'rotate-180' : ''}`} />
            </button>
            {layerMenuOpen && (
              <div className="mt-2 space-y-2">
                {LAYER_GROUPS.map((g) => (
                  <div key={g.group}>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A988D]">{g.group}</div>
                    <div className="flex flex-wrap gap-1">
                      {g.items.map(([id, label]) => {
                        const available = ['before', 'after', 'loss', 'hansen'].includes(id) || !!insights?.layers[id as keyof SiteInsights['layers']];
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={!available}
                            onClick={() => setLayer(id)}
                            className={`rounded-lg px-2 py-1 text-[11.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                              layer === id ? 'bg-[#173B27] text-white' : 'bg-[#F1F4EE] text-[#46594B] hover:bg-[#E5EBE0]'
                            }`}
                          >
                            {id === 'before' ? `Before ${selected.years[0] ?? ''}` : id === 'after' ? `After ${selected.years[1] ?? ''}` : label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <label className="flex items-center gap-2 pt-1 text-[11px] text-[#4C5F51]">
                  Opacity
                  <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-[#173B27]" />
                </label>
              </div>
            )}
            {zoom < DETAIL_ZOOM - 1 && selected.bounds && (
              <button
                type="button"
                onClick={() => setFlyTarget({ bounds: selected.bounds })}
                className="mt-2 w-full rounded-lg border border-[#173B27] px-2 py-1.5 text-xs font-semibold text-[#173B27]"
              >
                Zoom to {selected.location}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Quick views */}
      <div className="absolute bottom-[104px] right-[10px] z-[1000] flex flex-col overflow-hidden rounded-md border-2 border-black/20 bg-white text-[11px] font-bold text-[#15281D]">
        <button type="button" onClick={() => setFlyTarget({ bounds: INDIA_BOUNDS, plain: true })} className="px-1.5 py-1 hover:bg-[#F4F4F4]" aria-label="Show all of India">
          India
        </button>
        <button type="button" onClick={() => setFlyTarget({ bounds: NE_BOUNDS, plain: true })} className="border-t px-1.5 py-1 hover:bg-[#F4F4F4]" aria-label="Show Northeast India">
          NE
        </button>
      </div>

      {/* Site drawer */}
      {selected && (
        <div className="absolute bottom-4 left-4 top-4 z-[1000] flex w-[380px] flex-col overflow-hidden rounded-2xl bg-white/96 shadow-xl backdrop-blur">
          <div className="border-b border-[#EEF1EA] p-4 pb-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[15px] font-semibold text-[#15281D]">{selected.location}</div>
                <div className="font-mono-telemetry text-[11px] text-[#6A7B6E]">
                  {selected.years[0]} → {selected.years[1]} {selected.season ? `(${selected.season})` : ''} · {selected.lat}, {selected.lon}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setInsights(null);
                  setInspect(null);
                }}
                aria-label="Close"
                className="rounded-md p-1 hover:bg-[#EEF2EA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex gap-1">
              {(
                [
                  ['summary', 'Summary'],
                  ['risk', 'Vulnerability'],
                  ['actions', `Actions${insights ? ` (${insights.recommendations.length})` : ''}`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTab(id);
                    if (id === 'risk' && insights?.layers.risk) setLayer('risk');
                  }}
                  className={`-mb-px border-b-2 px-2.5 pb-2 text-[12.5px] font-semibold transition ${
                    tab === id ? 'border-[#173B27] text-[#173B27]' : 'border-transparent text-[#7A887D] hover:text-[#173B27]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            {tab === 'summary' && (
              <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    ['Forest lost', `${selected.forest_loss_area_ha} ha`, `${selected.forest_loss_percent}%`],
                    ['Candidate gain', insights ? `${insights.forest.gain_ha} ha` : '…', 'regrowth'],
                    ['Net change', insights ? `${insights.forest.net_change_percent}%` : '…', insights ? `${insights.forest.net_change_ha} ha` : ''],
                  ].map(([k, v, s]) => (
                    <div key={k} className="rounded-xl bg-[#F4F7F1] p-2">
                      <div className="text-[10px] text-[#6A7B6E]">{k}</div>
                      <div className="text-[14px] font-bold text-[#15281D]">{v}</div>
                      <div className="text-[10px] text-[#8A988D]">{s}</div>
                    </div>
                  ))}
                </div>
                <div className="relative mt-3 aspect-square w-full overflow-hidden rounded-xl">
                  <img src={fileUrl(selected.overlay_url)} alt="After with detected loss" className="absolute inset-0 h-full w-full object-cover" />
                  <img
                    src={fileUrl(selected.before_url)}
                    alt="Before"
                    className="absolute inset-0 h-full w-full object-cover"
                    style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
                  />
                  <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${split}%` }} />
                  <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">Before {selected.years[0]}</span>
                  <span className="absolute right-2 top-2 rounded bg-[#B71C1C]/85 px-1.5 py-0.5 text-[10px] text-white">After {selected.years[1]} + loss</span>
                </div>
                <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="Before after swipe" className="mt-1 w-full accent-[#173B27]" />

                <div className="mt-2 text-[13px] font-semibold text-[#15281D]">Probable reasons for the loss</div>
                {drivers?.error && <p className="mt-1 text-[11px] text-[#8A2F1C]">{drivers.error}</p>}
                <div className="mt-1.5 space-y-2">
                  {drivers?.summary?.map((d) => (
                    <div key={d.key}>
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="flex items-center gap-1.5 font-medium text-[#24392B]">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: DRIVER_COLORS[d.key] ?? '#999' }} />
                          {d.label}
                        </span>
                        <span className="font-mono-telemetry text-[11px]">
                          {d.share_percent}% · {d.area_ha} ha
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full rounded-full bg-[#ECEFE7]">
                        <div className="h-1.5 rounded-full" style={{ width: `${d.share_percent}%`, background: DRIVER_COLORS[d.key] ?? '#999' }} />
                      </div>
                    </div>
                  ))}
                </div>
                {drivers?.method && (
                  <p className="mt-2 rounded-lg bg-[#FDF6E7] p-2 text-[10.5px] leading-snug text-[#6B4A12]">
                    <AlertTriangle className="mr-1 inline h-3 w-3" />
                    Probable drivers from land cover, burn signal and patch shape; not verified on the ground.
                  </p>
                )}
              </>
            )}

            {tab === 'risk' && (
              <>
                {!insights?.risk ? (
                  <p className="text-xs text-[#6B7A6E]">{insights ? 'No vulnerability estimate for this site.' : 'Loading…'}</p>
                ) : (
                  <>
                    <div className="text-[12px] text-[#56685B]">Relative vulnerability of forest cells (160 m) for 2024–2027.</div>
                    <div className="mt-2 flex h-3 w-full overflow-hidden rounded-full">
                      {ZONES.map((z) => {
                        const total = ZONES.reduce((a, k) => a + (insights.risk!.zone_ha[k] ?? 0), 0) || 1;
                        return <div key={z} style={{ width: `${(100 * (insights.risk!.zone_ha[z] ?? 0)) / total}%`, background: ZONE_COLORS[z] }} />;
                      })}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {ZONES.map((z) => (
                        <div key={z} className="flex items-center justify-between rounded-lg bg-[#F6F8F3] px-2 py-1.5 text-[11.5px]">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: ZONE_COLORS[z] }} />
                            {z}
                          </span>
                          <b className="tabular-nums">{insights.risk!.zone_ha[z]} ha</b>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[#15281D]">Main factors here</div>
                    <div className="mt-1.5 space-y-1.5">
                      {insights.risk.factors.map((f) => (
                        <div key={f.feature} className="rounded-lg border border-[#EEF1EA] p-2 text-[11.5px]">
                          <div className="font-semibold text-[#24392B]">{f.label}</div>
                          <div className="text-[#6A7B6E]">
                            {f.direction} than region: {f.site_value} vs {f.region_value} {f.unit}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 text-[13px] font-semibold text-[#15281D]">Hotspots to check first</div>
                    <div className="mt-1.5 space-y-1">
                      {insights.risk.hotspots.map((h, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setLayer('risk');
                            setFlyTarget({ center: [h.lat, h.lon], zoom: 15 });
                          }}
                          className="flex w-full items-center justify-between rounded-lg bg-[#F6F8F3] px-2.5 py-1.5 text-left text-[11.5px] hover:bg-[#EDF2E9]"
                        >
                          <span>
                            #{i + 1} · {h.lat}, {h.lon}
                          </span>
                          <span className="font-semibold" style={{ color: ZONE_COLORS[h.zone] }}>
                            {h.zone} · {h.score}
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 rounded-lg bg-[#FDF6E7] p-2 text-[10.5px] leading-snug text-[#6B4A12]">
                      <Info className="mr-1 inline h-3 w-3" />
                      Ranking from a Random Forest trained on past Hansen loss patterns. Not a certainty; see the Risk & Actions page
                      for validation.
                    </p>
                  </>
                )}
              </>
            )}

            {tab === 'actions' && (
              <>
                {!insights ? (
                  <p className="text-xs text-[#6B7A6E]">Loading…</p>
                ) : (
                  <>
                    <p className="rounded-xl bg-[#F1F5EE] p-2.5 text-[11.5px] leading-relaxed text-[#2F4535]">{insights.action_summary}</p>
                    <div className="mt-2 space-y-2">
                      {insights.recommendations.map((r) => (
                        <div key={r.type} className="rounded-xl border border-[#EEF1EA] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#173B27]">
                              <ShieldAlert className="h-3.5 w-3.5" /> {r.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                r.priority === 'High' ? 'bg-[#FBEAE6] text-[#B33D24]' : r.priority === 'Medium' ? 'bg-[#FCF1E3] text-[#B0691B]' : 'bg-[#EEF2EA] text-[#4E6153]'
                              }`}
                            >
                              {r.priority}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] text-[#3F5244]">{r.action}</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[10.5px] text-[#6A7B6E]">
                            {r.evidence.map((e) => (
                              <li key={e}>{e}</li>
                            ))}
                          </ul>
                          {r.locations.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {r.locations.map((l, i) => (
                                <button
                                  key={i}
                                  type="button"
                                  onClick={() => {
                                    setLayer('risk');
                                    setFlyTarget({ center: [l.lat, l.lon], zoom: 15 });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#F1F5EE] px-1.5 py-0.5 text-[10.5px] font-medium text-[#173B27] hover:bg-[#E2EBDD]"
                                >
                                  <MapPin className="h-3 w-3" /> Go to #{i + 1}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </div>

          {onOpenAnalysis && (
            <div className="border-t border-[#EEF1EA] p-3">
              <button type="button" onClick={() => onOpenAnalysis(selected.pair_id)} className="w-full rounded-lg bg-[#173B27] px-3 py-2 text-xs font-semibold text-white">
                Open full analysis
              </button>
            </div>
          )}
        </div>
      )}

      {(busy || error || apiError) && (
        <div className="absolute bottom-4 left-1/2 z-[1001] -translate-x-1/2 rounded-xl bg-white/95 px-4 py-2.5 text-xs shadow-lg">
          {busy && (
            <span className="flex items-center gap-2 text-[#15281D]">
              <Loader2 className="h-4 w-4 animate-spin" /> {busy}
            </span>
          )}
          {!busy && (error || apiError) && <span className="text-[#8A2F1C]">{error || apiError}</span>}
        </div>
      )}
    </div>
  );
}

function InspectCard({ inspect }: { inspect: { lat: number; lon: number; data?: InspectResult; error?: string } }) {
  if (inspect.error) return <div className="text-xs text-[#8A2F1C]">{inspect.error}</div>;
  if (!inspect.data)
    return (
      <div className="flex items-center gap-1.5 text-xs">
        <Loader2 className="h-3 w-3 animate-spin" /> Reading pixel…
      </div>
    );
  const d = inspect.data;
  const rows: Array<[string, string]> = [
    ['Change status', d.change_status],
    ['Land cover (2023)', d.land_cover],
    ['Change probability', `${Math.round(d.change_probability * 100)}%`],
    ['NDVI before → after', `${d.ndvi_before} → ${d.ndvi_after}`],
    ['Burn index drop', `${d.burn_index_drop}${d.burn_scar ? ' (burn scar)' : ''}`],
    ['Tree cover 2000', `${d.hansen_tree_cover_2000}%`],
    ['Hansen loss year', d.hansen_loss_year ? String(d.hansen_loss_year) : 'none'],
    ['Elevation · slope', `${d.elevation_m} m · ${d.slope_deg}°`],
  ];
  return (
    <div className="min-w-[230px] text-[11.5px]">
      <div className="mb-1 font-mono-telemetry text-[10.5px] text-[#6A7B6E]">
        {d.lat.toFixed(5)}, {d.lon.toFixed(5)}
      </div>
      {d.risk && (
        <div className="mb-1.5 flex items-center justify-between rounded-md px-2 py-1 text-white" style={{ background: ZONE_COLORS[d.risk.zone] }}>
          <span className="font-semibold">{d.risk.zone} vulnerability</span>
          <span>score {d.risk.score}</span>
        </div>
      )}
      <table className="w-full">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className="py-0.5 pr-2 text-[#6A7B6E]">{k}</td>
              <td className="py-0.5 text-right font-medium text-[#15281D]">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {d.risk && (
        <div className="mt-1.5 border-t pt-1.5">
          <div className="mb-0.5 text-[10.5px] font-semibold text-[#3F5244]">Risk inputs (percentile in region)</div>
          {[...d.risk.factors]
            .sort((a, b) => Math.abs(b.percentile - 50) - Math.abs(a.percentile - 50))
            .slice(0, 4)
            .map((f) => (
              <div key={f.feature} className="flex items-center gap-1.5 text-[10.5px]">
                <span className="w-28 truncate text-[#6A7B6E]">{f.feature}</span>
                <span className="h-1.5 flex-1 rounded-full bg-[#ECEFE7]">
                  <span className="block h-1.5 rounded-full bg-[#173B27]" style={{ width: `${f.percentile}%` }} />
                </span>
                <span className="w-7 text-right tabular-nums">{f.percentile}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
