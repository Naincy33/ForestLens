import { useEffect, useRef, useState } from 'react';
import {
  CloudOff,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Layers,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  SquareDashedMousePointer,
} from 'lucide-react';
import type { FlaggedPatch, ModelKey, RegionData } from '../types/forestlens';
import { NORTHEAST_STATES } from '../data/forestData';
import { RiskBadge } from '../components/RiskBadge';
import { LeafHeaderAccent } from '../components/BotanicalMotif';

interface ChangeMapPageProps {
  region: RegionData;
  selectedPatch: FlaggedPatch | null;
  onSelectPatch: (patch: FlaggedPatch | null) => void;
  onRegionChange: (regionId: string) => void;
}

type ImageryMode = 'true_color' | 'false_color' | 'ndvi';

interface InspectedPoint {
  nx: number;
  ny: number;
  lat: number;
  lon: number;
  ndviT1: number;
  ndviT2: number;
  probForestT2: number;
  label: string;
  elevationM: number;
  slopeDeg: number;
  isCloudMasked: boolean;
}

export function ChangeMapPage({
  region,
  selectedPatch,
  onSelectPatch,
  onRegionChange,
}: ChangeMapPageProps) {
  const [imageryMode, setImageryMode] = useState<ImageryMode>('true_color');
  const [activeModel, setActiveModel] = useState<ModelKey>('tinyforest_cd');
  const [splitPercent, setSplitPercent] = useState(52);
  const [compareSwipe, setCompareSwipe] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [drawBoxMode, setDrawBoxMode] = useState(false);
  const [drawnBox, setDrawnBox] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [isDrawingBox, setIsDrawingBox] = useState(false);
  const [clickedPoint, setClickedPoint] = useState<InspectedPoint | null>(null);

  const [layers, setLayers] = useState({
    forestMask: true,
    lossPolygons: true,
    gainPolygons: true,
    cloudMask: true,
    riskHeatmap: false,
    fireHotspots: true,
    roads: true,
    settlements: true,
  });

  const panOrigin = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  // Reset pan/zoom/inspected point when switching region unless a patch was requested
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDrawnBox(null);
    setClickedPoint(null);
  }, [region.id]);

  const activePatch = selectedPatch ?? region.flaggedPatches[0] ?? null;

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toNormalizedCoords = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return { nx: 50, ny: 50 };
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * 100;
    const relY = ((clientY - rect.top) / rect.height) * 100;
    // Account for transform around center (50, 50)
    const nx = Math.max(0, Math.min(100, (relX - 50 - pan.x) / zoom + 50));
    const ny = Math.max(0, Math.min(100, (relY - 50 - pan.y) / zoom + 50));
    return { nx, ny };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (drawBoxMode) {
      const { nx, ny } = toNormalizedCoords(e.clientX, e.clientY);
      setIsDrawingBox(true);
      setDrawnBox({ x1: nx, y1: ny, x2: nx, y2: ny });
      return;
    }
    setIsPanning(true);
    panOrigin.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (drawBoxMode && isDrawingBox && drawnBox) {
      const { nx, ny } = toNormalizedCoords(e.clientX, e.clientY);
      setDrawnBox((prev) => (prev ? { ...prev, x2: nx, y2: ny } : null));
      return;
    }
    if (!isPanning || !panOrigin.current) return;
    const dx = ((e.clientX - panOrigin.current.x) / 6) * (1 / Math.max(zoom, 1));
    const dy = ((e.clientY - panOrigin.current.y) / 4) * (1 / Math.max(zoom, 1));
    setPan({
      x: Math.max(-35, Math.min(35, panOrigin.current.px + dx)),
      y: Math.max(-35, Math.min(35, panOrigin.current.py + dy)),
    });
  };

  const handleCanvasMouseUp = (e: React.MouseEvent<SVGSVGElement>) => {
    if (drawBoxMode && isDrawingBox) {
      setIsDrawingBox(false);
      return;
    }
    const wasTap =
      panOrigin.current &&
      Math.hypot(e.clientX - panOrigin.current.x, e.clientY - panOrigin.current.y) < 4;
    setIsPanning(false);
    panOrigin.current = null;

    if (wasTap) {
      const { nx, ny } = toNormalizedCoords(e.clientX, e.clientY);
      const lat = +(region.centerLat + (50 - ny) * 0.0046).toFixed(4);
      const lon = +(region.centerLon + (nx - 50) * 0.0058).toFixed(4);
      const inCloud = region.mapFeatures.cloudZones.some(
        (c) => Math.hypot((nx - c.nx) / c.rx, (ny - c.ny) / c.ry) < 1,
      );
      const seed = Math.abs(Math.sin(nx * 0.37 + ny * 0.61));
      const ndviT1 = +(0.58 + seed * 0.19).toFixed(2);
      const ndviT2 = +(0.54 + seed * 0.18).toFixed(2);
      setClickedPoint({
        nx,
        ny,
        lat,
        lon,
        ndviT1,
        ndviT2,
        probForestT2: inCloud ? 0 : +(0.72 + seed * 0.24).toFixed(2),
        label: inCloud ? 'Cloud / Shadow Masked (Excluded)' : 'Stable Canopy / Background',
        elevationM: Math.round(140 + seed * 520),
        slopeDeg: +(4 + seed * 19).toFixed(1),
        isCloudMasked: inCloud,
      });
    }
  };

  const boxStats = drawnBox
    ? (() => {
        const w = Math.abs(drawnBox.x2 - drawnBox.x1);
        const h = Math.abs(drawnBox.y2 - drawnBox.y1);
        const areaHa = Math.max(12, Math.round(w * h * 4.8));
        const lossEst = Math.round(areaHa * (region.kpis.candidateLossHa / region.totalAreaHa) * 1.4);
        return {
          widthPx: Math.round(w * 24),
          heightPx: Math.round(h * 18),
          areaHa,
          lossEst,
          validPct: region.kpis.validCoveragePct,
        };
      })()
    : null;

  const palette =
    imageryMode === 'false_color'
      ? {
          bg: '#2A1D28',
          canopy: '#8A2E46',
          canopyLight: '#B04A61',
          nonForest: '#889C8E',
          river: '#213B52',
          label: 'False Color NIR (B8 · B4 · B3)',
        }
      : imageryMode === 'ndvi'
        ? {
            bg: '#C7BEA0',
            canopy: '#225937',
            canopyLight: '#5D9261',
            nonForest: '#DED5B9',
            river: '#4D7382',
            label: 'NDVI Index (B8 − B4) / (B8 + B4)',
          }
        : {
            bg: '#293D2D',
            canopy: '#1B432A',
            canopyLight: '#2E5B3E',
            nonForest: '#8C927A',
            river: '#3D6570',
            label: 'True Color Composite (B4 · B3 · B2)',
          };

  const activeDatePair = region.datePairs[0];

  return (
    <div className="space-y-4">
      {/* Compact Header Strip */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E2E6DC] bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <LeafHeaderAccent />
            <h1 className="font-serif-display text-[28px] leading-none text-[#153624]">
              Multitemporal Change Map
            </h1>
            <span className="rounded-full bg-[#E9F1EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E4D32]">
              {region.state}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#617165]">
            Compare <span className="font-semibold text-[#18291E]">{activeDatePair.t1Label}</span> vs{' '}
            <span className="font-semibold text-[#18291E]">{activeDatePair.t2Label}</span> ·{' '}
            <span className="font-mono-telemetry">{region.crs}</span>
          </p>
        </div>

        {/* Model Overlay Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6A7B6E]">
            Mask Model:
          </span>
          {(['tinyforest_cd', 'attention_unet', 'unet', 'ndvi'] as ModelKey[]).map((mKey) => (
            <button
              key={mKey}
              type="button"
              onClick={() => setActiveModel(mKey)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                activeModel === mKey
                  ? 'bg-[#173B27] text-white shadow-sm'
                  : 'border border-[#DDE3D6] bg-[#F7F9F4] text-[#46594B] hover:bg-[#ECF1E6]'
              }`}
            >
              {region.models[mKey].shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Main 12-Col Spatial Workspace */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Sidebar: Northeast India State Selector + Layer Controls */}
        <div className="space-y-4 xl:col-span-3">
          {/* Northeast India State-Wise Selector */}
          <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="h-4 w-4 text-[#173B27]" />
                <h2 className="text-[13.5px] font-semibold text-[#15281D]">
                  Northeast India AOIs
                </h2>
              </div>
              <span className="text-[10.5px] font-medium text-[#6B7A6E]">Click pilot</span>
            </div>

            <div className="mt-2.5 rounded-xl border border-[#E9EDE3] bg-[#F6F8F3] p-2">
              <svg viewBox="0 0 240 190" className="h-40 w-full">
                {NORTHEAST_STATES.map((st) => {
                  const isPilot = Boolean(st.pilotRegionId);
                  const isActive = st.pilotRegionId === region.id;
                  return (
                    <g
                      key={st.id}
                      onClick={() => {
                        if (st.pilotRegionId) onRegionChange(st.pilotRegionId);
                      }}
                      className={isPilot ? 'cursor-pointer' : 'cursor-default'}
                    >
                      <path
                        d={st.svgPath}
                        fill={
                          isActive
                            ? '#173B27'
                            : isPilot
                              ? '#8BA88E'
                              : '#DCE2D5'
                        }
                        stroke="#FCFDFB"
                        strokeWidth="1.5"
                        className="transition-colors hover:opacity-90"
                      />
                      <text
                        x={st.labelX}
                        y={st.labelY}
                        textAnchor="middle"
                        className={`text-[7px] font-semibold pointer-events-none ${
                          isActive ? 'fill-white' : 'fill-[#23382B]'
                        }`}
                      >
                        {st.name.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#5F7062]">
              <span>Active: <strong className="text-[#173B27]">{region.shortName}</strong></span>
              <span className="font-mono-telemetry">{(region.totalAreaHa / 1000).toFixed(1)}k ha</span>
            </div>
          </div>

          {/* Spectral Imagery & Layer Toggles */}
          <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4 space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-[#173B27]" />
                <h2 className="text-[13.5px] font-semibold text-[#15281D]">
                  Spectral Composite
                </h2>
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'true_color', label: 'True Color' },
                    { id: 'false_color', label: 'NIR False' },
                    { id: 'ndvi', label: 'NDVI' },
                  ] as Array<{ id: ImageryMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setImageryMode(mode.id)}
                    className={`rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition ${
                      imageryMode === mode.id
                        ? 'bg-[#DCE6DC] text-[#153624] font-semibold'
                        : 'bg-[#F5F7F1] text-[#5A6C5E] hover:bg-[#EAEFE4]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-[#ECEFE7] pt-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#173B27]" />
                <h2 className="text-[13.5px] font-semibold text-[#15281D]">
                  Map Overlays
                </h2>
              </div>

              <div className="mt-2.5 space-y-1.5 text-[12px]">
                {[
                  { key: 'forestMask' as const, label: 'Predicted Forest Mask', swatch: '#2D6A44' },
                  { key: 'lossPolygons' as const, label: 'Candidate Loss Polygons', swatch: '#C84B31' },
                  { key: 'gainPolygons' as const, label: 'Candidate Gain Patches', swatch: '#59A674' },
                  { key: 'cloudMask' as const, label: 'Cloud / Shadow Exclusion', swatch: '#9AA399' },
                  { key: 'riskHeatmap' as const, label: 'Vulnerability Heatmap', swatch: '#D1882C' },
                  { key: 'fireHotspots' as const, label: 'VIIRS Fire Hotspots', swatch: '#E05A2B' },
                  { key: 'roads' as const, label: 'Roads & Highways', swatch: '#E2C982' },
                  { key: 'settlements' as const, label: 'Settlements', swatch: '#FFFFFF' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#F6F8F3]"
                  >
                    <span className="flex items-center gap-2 text-[#324537]">
                      <span
                        className="h-2.5 w-2.5 rounded-sm border border-black/15"
                        style={{ backgroundColor: item.swatch }}
                      />
                      {item.label}
                    </span>
                    <input
                      type="checkbox"
                      checked={layers[item.key]}
                      onChange={() => toggleLayer(item.key)}
                      className="h-3.5 w-3.5 accent-[#173B27] rounded cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center Interactive Geospatial Viewport */}
        <div className="xl:col-span-6 flex flex-col rounded-2xl border border-[#E2E6DC] bg-white p-3.5 shadow-[0_1px_2px_rgba(23,59,39,0.03)]">
          {/* Map Toolbar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareSwipe((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  compareSwipe
                    ? 'border-[#173B27] bg-[#173B27] text-white'
                    : 'border-[#DCE2D5] bg-[#F8FAF5] text-[#45584A]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{compareSwipe ? 'Swipe Compare: ON' : 'Swipe Compare: OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDrawBoxMode((v) => !v);
                  if (drawBoxMode) setDrawnBox(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  drawBoxMode
                    ? 'border-[#B66424] bg-[#FDF1DE] text-[#8F4D12]'
                    : 'border-[#DCE2D5] bg-[#F8FAF5] text-[#45584A]'
                }`}
              >
                <SquareDashedMousePointer className="h-3.5 w-3.5" />
                <span>{drawBoxMode ? 'Drawing Box (Drag)' : 'Custom AOI Box'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.3).toFixed(2)))}
                className="rounded-lg border border-[#E0E5DA] bg-[#F8FAF5] p-1.5 text-[#304435] hover:bg-[#ECF1E6]"
                aria-label="Zoom in"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.3).toFixed(2)))}
                className="rounded-lg border border-[#E0E5DA] bg-[#F8FAF5] p-1.5 text-[#304435] hover:bg-[#ECF1E6]"
                aria-label="Zoom out"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                  setDrawnBox(null);
                }}
                className="rounded-lg border border-[#E0E5DA] bg-[#F8FAF5] p-1.5 text-[#304435] hover:bg-[#ECF1E6]"
                aria-label="Reset map view"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Interactive SVG Geospatial Canvas */}
          <div className="relative flex-1 min-h-[450px] overflow-hidden rounded-xl border border-[#D4DCCB] bg-[#1D2D21] select-none">
            {/* Swipe Date Labels */}
            {compareSwipe ? (
              <>
                <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  T1 · {activeDatePair.t1Label}
                </div>
                <div className="pointer-events-none absolute right-3 top-3 z-20 rounded-lg bg-[#173B27]/85 px-2.5 py-1 text-[11px] font-medium text-[#E5F2E8] backdrop-blur-sm">
                  T2 · {activeDatePair.t2Label}
                </div>
              </>
            ) : (
              <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-lg bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                {palette.label}
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              preserveAspectRatio="xMidYMid slice"
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              className={`h-full w-full ${
                drawBoxMode ? 'cursor-crosshair' : isPanning ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <defs>
                {/* Sentinel-2 False-Color NIR (B8 · B4 · B3) spectral transform */}
                <filter id="nir-false-color">
                  <feColorMatrix
                    type="matrix"
                    values="0.25 1.35 0.10 0 -0.04
                            0.70 0.12 0.25 0 -0.02
                            0.45 0.10 0.55 0 0
                            0    0    0    1 0"
                  />
                </filter>
                {/* NDVI vigor enhancement transform */}
                <filter id="ndvi-map-filter">
                  <feColorMatrix
                    type="matrix"
                    values="0.20 0.15 0.15 0 0.08
                            0.10 1.25 0.10 0 0.04
                            0.15 0.20 0.25 0 0
                            0    0    0    1 0"
                  />
                </filter>
                <pattern
                  id="cloud-hatch"
                  width="2"
                  height="2"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="0" x2="0" y2="2" stroke="#DCE2DA" strokeWidth="0.6" strokeOpacity="0.65" />
                </pattern>
                <radialGradient id="risk-grad-1" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#D94F30" stopOpacity="0.58" />
                  <stop offset="55%" stopColor="#E19B38" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#E19B38" stopOpacity="0" />
                </radialGradient>
                <clipPath id="t1-clip">
                  <rect x="0" y="0" width={compareSwipe ? splitPercent : 100} height="100" />
                </clipPath>
                <clipPath id="t2-clip">
                  <rect
                    x={compareSwipe ? splitPercent : 0}
                    y="0"
                    width={compareSwipe ? 100 - splitPercent : 100}
                    height="100"
                  />
                </clipPath>
              </defs>

              <g
                transform={`translate(${50 + pan.x}, ${50 + pan.y}) scale(${zoom}) translate(-50, -50)`}
              >
                {/* Real Sentinel-2 Nadir Satellite Imagery Backdrop */}
                <rect x="0" y="0" width="100" height="100" fill={palette.bg} />
                <image
                  href="/sat/s2_base_truecolor.jpg"
                  x="0"
                  y="0"
                  width="100"
                  height="100"
                  preserveAspectRatio="xMidYMid slice"
                  filter={
                    imageryMode === 'false_color'
                      ? 'url(#nir-false-color)'
                      : imageryMode === 'ndvi'
                        ? 'url(#ndvi-map-filter)'
                        : undefined
                  }
                  opacity={imageryMode === 'ndvi' ? 0.85 : 0.96}
                />

                {/* T2 Bare-Soil / Burn-Scar Clearing Visuals Inside Flagged Polygons */}
                <g clipPath="url(#t2-clip)">
                  {region.flaggedPatches.map((patch) => (
                    <polygon
                      key={`soil-${patch.id}`}
                      points={patch.vertices
                        .map(([vx, vy]) => `${patch.nx + vx},${patch.ny + vy}`)
                        .join(' ')}
                      fill={imageryMode === 'false_color' ? '#5A6D72' : '#A98E6C'}
                      fillOpacity="0.72"
                    />
                  ))}
                </g>

                {/* Lat/Lon Graticule Lines */}
                {[20, 40, 60, 80].map((pos) => (
                  <g key={pos} opacity="0.22">
                    <line x1={pos} y1="0" x2={pos} y2="100" stroke="#FFFFFF" strokeWidth="0.18" />
                    <line x1="0" y1={pos} x2="100" y2={pos} stroke="#FFFFFF" strokeWidth="0.18" />
                  </g>
                ))}

                {/* AOI Boundary Outline */}
                <path
                  d={region.mapFeatures.aoiBoundaryPath}
                  fill={layers.forestMask ? '#2D6A44' : 'none'}
                  fillOpacity={layers.forestMask ? 0.14 : 0}
                  stroke="#E7EFE6"
                  strokeWidth="0.55"
                  strokeDasharray="1.8 1.2"
                />

                {/* T1 vs T2 Forest Canopy Layer */}
                {layers.forestMask && (
                  <>
                    <g clipPath="url(#t1-clip)">
                      {/* T1 intact patches (before clearing) */}
                      {region.flaggedPatches.map((patch) => (
                        <polygon
                          key={`t1-${patch.id}`}
                          points={patch.vertices
                            .map(([vx, vy]) => `${patch.nx + vx},${patch.ny + vy}`)
                            .join(' ')}
                          fill="#2B7A4B"
                          fillOpacity="0.62"
                          stroke="#76C893"
                          strokeWidth="0.35"
                        />
                      ))}
                    </g>

                    <g clipPath="url(#t2-clip)">
                      {/* In T2, NDVI baseline adds a few false-alarm slivers along non-forest margins */}
                      {activeModel === 'ndvi' && (
                        <circle
                          cx={48}
                          cy={74}
                          r={4.2}
                          fill="#D97736"
                          fillOpacity="0.45"
                          stroke="#F6B26B"
                          strokeWidth="0.35"
                        />
                      )}
                    </g>
                  </>
                )}

                {/* Vulnerability Risk Heatmap */}
                {layers.riskHeatmap &&
                  region.flaggedPatches.map((patch) => (
                    <circle
                      key={`risk-${patch.id}`}
                      cx={patch.nx}
                      cy={patch.ny}
                      r={patch.radius * 2.2}
                      fill="url(#risk-grad-1)"
                    />
                  ))}

                {/* Roads & Infrastructure */}
                {layers.roads &&
                  region.mapFeatures.roads.map((road) => (
                    <path
                      key={road.id}
                      d={road.path}
                      fill="none"
                      stroke="#E5CF8B"
                      strokeWidth="0.7"
                      strokeDasharray="1.4 0.8"
                      opacity="0.9"
                    />
                  ))}

                {/* Cloud / Shadow Exclusion Zones */}
                {layers.cloudMask &&
                  region.mapFeatures.cloudZones.map((cloud) => (
                    <g key={cloud.id}>
                      <ellipse
                        cx={cloud.nx}
                        cy={cloud.ny}
                        rx={cloud.rx}
                        ry={cloud.ry}
                        fill="url(#cloud-hatch)"
                        stroke="#DCE2DA"
                        strokeWidth="0.4"
                        strokeDasharray="1 0.8"
                      />
                      <text
                        x={cloud.nx}
                        y={cloud.ny + 0.8}
                        textAnchor="middle"
                        className="fill-[#EDF2EC] text-[2.2px] font-medium pointer-events-none"
                      >
                        Cloud Mask
                      </text>
                    </g>
                  ))}

                {/* Candidate Gain Polygons */}
                {layers.gainPolygons &&
                  region.mapFeatures.gainZones.map((gain) => (
                    <g key={gain.id}>
                      <circle
                        cx={gain.nx}
                        cy={gain.ny}
                        r={gain.radius}
                        fill="#59A674"
                        fillOpacity="0.48"
                        stroke="#A8E6BE"
                        strokeWidth="0.45"
                      />
                    </g>
                  ))}

                {/* Candidate Loss Polygons (Interactive) */}
                {layers.lossPolygons &&
                  region.flaggedPatches.map((patch) => {
                    const isSelected = activePatch?.id === patch.id;
                    const showOnSide = !compareSwipe || patch.nx >= splitPercent - 6;
                    return (
                      <g
                        key={patch.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPatch(patch);
                        }}
                        className="cursor-pointer"
                        opacity={showOnSide ? 1 : 0.45}
                      >
                        <polygon
                          points={patch.vertices
                            .map(([vx, vy]) => `${patch.nx + vx},${patch.ny + vy}`)
                            .join(' ')}
                          fill="#C84B31"
                          fillOpacity={isSelected ? 0.72 : 0.5}
                          stroke={isSelected ? '#FFFFFF' : '#F6A593'}
                          strokeWidth={isSelected ? 0.85 : 0.45}
                        />
                        <text
                          x={patch.nx}
                          y={patch.ny - patch.radius - 1.2}
                          textAnchor="middle"
                          className="fill-white text-[2.4px] font-semibold pointer-events-none"
                          style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
                        >
                          {patch.id}
                        </text>
                      </g>
                    );
                  })}

                {/* Fire Hotspots */}
                {layers.fireHotspots &&
                  region.mapFeatures.fireHotspots.map((fire) => (
                    <g key={fire.id} className="pointer-events-none">
                      <circle cx={fire.nx} cy={fire.ny} r={1.4} fill="#FF6B35" opacity="0.88" />
                      <circle
                        cx={fire.nx}
                        cy={fire.ny}
                        r={2.6}
                        fill="none"
                        stroke="#FF9E64"
                        strokeWidth="0.35"
                        opacity="0.7"
                      />
                    </g>
                  ))}

                {/* Settlements */}
                {layers.settlements &&
                  region.mapFeatures.settlements.map((s) => (
                    <g key={s.id} className="pointer-events-none">
                      <rect
                        x={s.nx - 1.1}
                        y={s.ny - 1.1}
                        width="2.2"
                        height="2.2"
                        rx="0.4"
                        fill="#FFFFFF"
                        stroke="#18291E"
                        strokeWidth="0.35"
                      />
                      <text
                        x={s.nx + 2.2}
                        y={s.ny + 0.8}
                        className="fill-[#F3F6F0] text-[2.3px] font-medium"
                      >
                        {s.name}
                      </text>
                    </g>
                  ))}

                {/* Clicked Coordinate Pin */}
                {clickedPoint && (
                  <g className="pointer-events-none">
                    <circle
                      cx={clickedPoint.nx}
                      cy={clickedPoint.ny}
                      r={1.6}
                      fill="#FFFFFF"
                      stroke="#173B27"
                      strokeWidth="0.6"
                    />
                    <circle
                      cx={clickedPoint.nx}
                      cy={clickedPoint.ny}
                      r={3.5}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="0.35"
                      strokeDasharray="0.8 0.6"
                    />
                  </g>
                )}

                {/* Custom Drawn AOI Box */}
                {drawnBox && (
                  <rect
                    x={Math.min(drawnBox.x1, drawnBox.x2)}
                    y={Math.min(drawnBox.y1, drawnBox.y2)}
                    width={Math.abs(drawnBox.x2 - drawnBox.x1)}
                    height={Math.abs(drawnBox.y2 - drawnBox.y1)}
                    fill="#F5C451"
                    fillOpacity="0.18"
                    stroke="#F8D878"
                    strokeWidth="0.6"
                    strokeDasharray="1.5 1"
                  />
                )}
              </g>
            </svg>

            {/* Swipe Curtain Vertical Handle */}
            {compareSwipe && (
              <div
                className="pointer-events-none absolute inset-y-0 z-20 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.45)]"
                style={{ left: `${splitPercent}%` }}
              >
                <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70 bg-[#173B27] px-2 py-1 text-[10px] font-semibold text-white shadow-md">
                  T1 | T2
                </div>
              </div>
            )}

            {/* Bottom-Left Scale Bar */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-center gap-2 rounded-lg bg-black/55 px-2.5 py-1 text-[10.5px] font-mono-telemetry text-white backdrop-blur-sm">
              <div className="h-1.5 w-14 border-b-2 border-l-2 border-r-2 border-white" />
              <span>{(5 / zoom).toFixed(1)} km · 10 m grid</span>
            </div>

            {/* Bottom-Right Zoom Pill */}
            <div className="pointer-events-none absolute bottom-3 right-3 z-20 rounded-lg bg-black/55 px-2.5 py-1 text-[10.5px] font-mono-telemetry text-white backdrop-blur-sm">
              {zoom.toFixed(1)}× · Click any patch or coordinate
            </div>
          </div>

          {/* Swipe Slider Control */}
          {compareSwipe && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] px-3.5 py-2">
              <span className="text-[11px] font-semibold text-[#3C5041] shrink-0">
                Before (T1)
              </span>
              <input
                type="range"
                min={8}
                max={92}
                value={splitPercent}
                onChange={(e) => setSplitPercent(Number(e.target.value))}
                aria-label="Before After Swipe Position"
                className="w-full accent-[#173B27] cursor-pointer"
              />
              <span className="text-[11px] font-semibold text-[#173B27] shrink-0">
                After (T2)
              </span>
            </div>
          )}

          {/* Custom Box Summary Banner */}
          {boxStats && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#EBD6AC] bg-[#FDF6E7] px-3.5 py-2 text-xs text-[#6B4A12]">
              <div className="flex items-center gap-2 font-medium">
                <Maximize2 className="h-3.5 w-3.5" />
                <span>
                  Custom AOI Inspection: <strong>{boxStats.areaHa.toLocaleString()} ha</strong> ({boxStats.widthPx}×{boxStats.heightPx} px)
                </span>
              </div>
              <div className="font-mono-telemetry text-[11px]">
                Est. candidate loss: ~{boxStats.lossEst} ha · Valid obs: {boxStats.validPct}%
              </div>
            </div>
          )}
        </div>

        {/* Right Telemetry Inspector Panel */}
        <div className="space-y-4 xl:col-span-3">
          {/* Selected Patch Telemetry */}
          {activePatch && (
            <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-telemetry text-[11px] font-semibold text-[#5E7363]">
                    PATCH {activePatch.id}
                  </span>
                  <h2 className="mt-0.5 text-[15px] font-semibold leading-snug text-[#15281D]">
                    {activePatch.name}
                  </h2>
                  <p className="text-[11.5px] text-[#667669]">{activePatch.subRegion}</p>
                </div>
                <RiskBadge tier={activePatch.riskTier} size="xs" />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#ECEFE7] bg-[#F8FAF5] p-3">
                <div>
                  <div className="text-[10.5px] text-[#6A7B6E]">Estimated Area</div>
                  <div className="text-[15px] font-bold text-[#15281D] tabular-nums">
                    {activePatch.areaHa.toFixed(1)} ha
                  </div>
                  <div className="font-mono-telemetry text-[10px] text-[#6F7F72]">
                    {activePatch.pixelCount.toLocaleString()} px (10m)
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#6A7B6E]">Model Confidence</div>
                  <div className="text-[15px] font-bold text-[#173B27] tabular-nums">
                    {(activePatch.unetConfidence * 100).toFixed(0)}%
                  </div>
                  <div className="font-mono-telemetry text-[10px] text-[#6F7F72]">
                    Attention U-Net
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#6A7B6E]">NDVI Shift (T1 → T2)</div>
                  <div className="font-mono-telemetry text-[12.5px] font-semibold text-[#B53D24]">
                    {activePatch.ndviT1.toFixed(2)} → {activePatch.ndviT2.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#6A7B6E]">Terrain Context</div>
                  <div className="font-mono-telemetry text-[12.5px] font-semibold text-[#1E3326]">
                    {activePatch.elevationM} m · {activePatch.slopeDeg}°
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-2 text-[11.5px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#69796D]">Coordinates</span>
                  <span className="font-mono-telemetry font-medium text-[#173B27]">
                    {activePatch.lat.toFixed(4)}°N, {activePatch.lon.toFixed(4)}°E
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#69796D]">Dynamic World (T1)</span>
                  <span className="font-medium text-[#2A3F30]">{activePatch.dynamicWorldClassT1}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#69796D]">Clear Obs (T1 / T2)</span>
                  <span className="font-mono-telemetry font-medium text-[#2A3F30]">
                    {activePatch.validObsT1} / {activePatch.validObsT2} scenes
                  </span>
                </div>
                <div className="border-t border-[#ECEFE7] pt-2">
                  <div className="text-[11px] font-semibold text-[#3C5041]">
                    Associated Spatial Drivers
                  </div>
                  <div className="mt-1 text-[#516356]">{activePatch.primaryDriver}</div>
                  <div className="text-[11px] text-[#6D7D70]">{activePatch.secondaryDriver}</div>
                </div>
                <div className="rounded-lg bg-[#F5F7F1] p-2.5 text-[11px] leading-relaxed text-[#485A4D]">
                  {activePatch.statusNote}
                </div>
              </div>
            </div>
          )}

          {/* Clicked Coordinate Probe */}
          {clickedPoint && (
            <div className="rounded-2xl border border-[#D4DFCD] bg-[#F7FAF4] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#173B27]">
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Pixel Probe</span>
                </div>
                <span className="font-mono-telemetry text-[10.5px] text-[#5D7061]">
                  {clickedPoint.lat}°N, {clickedPoint.lon}°E
                </span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#24392B]">
                {clickedPoint.isCloudMasked ? (
                  <CloudOff className="h-3.5 w-3.5 text-[#758277]" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-[#2E6B46]" />
                )}
                <span>{clickedPoint.label}</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 font-mono-telemetry text-[11px] text-[#4C5F51]">
                <div>NDVI T1: {clickedPoint.ndviT1}</div>
                <div>NDVI T2: {clickedPoint.ndviT2}</div>
                <div>Elev: {clickedPoint.elevationM}m</div>
              </div>
            </div>
          )}

          {/* Quick Patch Switcher */}
          <div className="rounded-2xl border border-[#E2E6DC] bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#15281D]">
                Candidate Patches ({region.flaggedPatches.length} shown)
              </span>
              <span className="font-mono-telemetry text-[10.5px] text-[#6B7A6E]">
                F_T1 &amp; ~F_T2
              </span>
            </div>
            <div className="mt-2.5 space-y-1.5">
              {region.flaggedPatches.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPatch(p)}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                    activePatch?.id === p.id
                      ? 'bg-[#DCE6DC] font-semibold text-[#153624]'
                      : 'bg-[#F8FAF5] text-[#45584A] hover:bg-[#EDF2E7]'
                  }`}
                >
                  <span className="truncate pr-2">
                    <span className="font-mono-telemetry mr-1.5 text-[11px]">{p.id}</span>
                    {p.subRegion}
                  </span>
                  <span className="shrink-0 font-mono-telemetry text-[11px]">{p.areaHa} ha</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-[#69796D]">
              <Flame className="h-3.5 w-3.5 shrink-0 text-[#C84B31]" />
              <span>Area = N pixels × 100 m² / 10,000 (10 m UTM grid)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
