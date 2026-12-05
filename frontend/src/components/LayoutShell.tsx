import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  Cpu,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Search,
  ShieldAlert,
  Trees,
  X,
} from 'lucide-react';
import type { FlaggedPatch, NavTab, RegionData } from '../types/forestlens';
import { RiskBadge } from './RiskBadge';

interface LayoutShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  regions: RegionData[];
  activeRegion: RegionData;
  onRegionChange: (regionId: string) => void;
  onInspectPatch: (regionId: string, patch: FlaggedPatch) => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'map', label: 'Change Map', icon: MapIcon },
  { id: 'models', label: 'Model Lab', icon: Cpu },
  { id: 'drivers', label: 'Drivers & Risk', icon: ShieldAlert },
  { id: 'reports', label: 'Reports & Runs', icon: FileText },
];

export function LayoutShell({
  activeTab,
  onTabChange,
  regions,
  activeRegion,
  onRegionChange,
  onInspectPatch,
  children,
}: LayoutShellProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!alertsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [alertsOpen]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingRegions = normalizedQuery
    ? regions.filter(
        (r) =>
          r.name.toLowerCase().includes(normalizedQuery) ||
          r.state.toLowerCase().includes(normalizedQuery),
      )
    : [];

  const matchingPatches = normalizedQuery
    ? regions.flatMap((r) =>
        r.flaggedPatches
          .filter(
            (p) =>
              p.name.toLowerCase().includes(normalizedQuery) ||
              p.id.toLowerCase().includes(normalizedQuery) ||
              p.primaryDriver.toLowerCase().includes(normalizedQuery),
          )
          .map((patch) => ({ region: r, patch })),
      )
    : [];

  return (
    <div className="min-h-screen bg-[#E9ECE4] p-0 sm:p-3 lg:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1480px] overflow-hidden bg-[#FCFDFB] sm:rounded-[24px] sm:border sm:border-[#DDE2D6] sm:shadow-[0_18px_50px_rgba(18,41,28,0.08)]">
        {/* Left Sidebar (Desktop) */}
        <aside className="no-print hidden w-[232px] shrink-0 flex-col justify-between border-r border-[#E6EAE0] bg-[#FAFBF8] px-3.5 py-5 lg:flex">
          <div>
            {/* Brand Lockup */}
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className="flex w-full items-center gap-2.5 px-2 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#173B27] text-[#E6F1E8] shadow-sm">
                <Trees className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-[16px] font-bold tracking-tight text-[#14271C] leading-none">
                  ForestLens
                </div>
                <div className="mt-1 text-[10.5px] font-medium tracking-wide text-[#66786A]">
                  Northeast Canopy AI
                </div>
              </div>
            </button>

            {/* Primary Navigation */}
            <nav className="mt-7 space-y-1" aria-label="Primary Navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-all ${
                      isActive
                        ? 'bg-[#DCE6DC] font-semibold text-[#153624] shadow-[inset_0_0_0_1px_rgba(23,59,39,0.08)]'
                        : 'font-medium text-[#526357] hover:bg-[#EFF3EC] hover:text-[#173B27]'
                    }`}
                  >
                    <Icon
                      className={`h-[17px] w-[17px] shrink-0 ${
                        isActive ? 'text-[#173B27]' : 'text-[#6A7B6E]'
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Study Region Selector */}
            <div className="mt-7 border-t border-[#E8ECE2] pt-5 px-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#78877B]">
                Active Study AOI
              </div>
              <div className="mt-2 space-y-1">
                {regions.map((reg) => {
                  const selected = reg.id === activeRegion.id;
                  return (
                    <button
                      key={reg.id}
                      type="button"
                      onClick={() => onRegionChange(reg.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[12px] transition-colors ${
                        selected
                          ? 'bg-[#173B27] font-medium text-white'
                          : 'text-[#526256] hover:bg-[#EDF1E8]'
                      }`}
                    >
                      <span className="truncate pr-2">{reg.shortName}</span>
                      <span
                        className={`shrink-0 text-[10px] tabular-nums ${
                          selected ? 'text-[#B5D2BC]' : 'text-[#7F8E82]'
                        }`}
                      >
                        {reg.state.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Editorial Card (matching reference image) */}
          <div
            className="relative mt-6 overflow-hidden rounded-2xl border border-[#DCE3D4] bg-gradient-to-br from-[#EEF3EA] via-[#F7F9F4] to-[#E2EBDD] p-4 cursor-pointer transition-all hover:border-[#BDCCB8]"
            onClick={() => onTabChange('reports')}
          >
            <svg
              viewBox="0 0 120 120"
              className="pointer-events-none absolute -bottom-4 -right-4 h-24 w-24 text-[#1E462F] opacity-[0.12]"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M100 10C55 15 25 45 20 95c48-8 78-38 80-85z" />
            </svg>
            <p className="relative z-10 text-[12.5px] font-semibold leading-snug text-[#173B27]">
              Screening Evidence,
              <br />
              Verified by Humans.
            </p>
            <p className="relative z-10 mt-1.5 text-[11px] leading-relaxed text-[#5C6E60]">
              Sentinel-2 L2A · 10 m grid · Dynamic World proxy
            </p>
            <div className="relative z-10 mt-3 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#173B27]">
              <span>View Report</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="relative z-10 flex w-72 flex-col justify-between bg-[#FAFBF8] p-5 shadow-2xl">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#173B27] text-white">
                      <Trees className="h-4 w-4" />
                    </div>
                    <span className="font-bold text-[#14271C]">ForestLens</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    className="rounded-lg p-1.5 text-[#5A6B5D] hover:bg-[#EAEFE5]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <nav className="mt-6 space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onTabChange(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                          isActive
                            ? 'bg-[#DCE6DC] font-semibold text-[#153624]'
                            : 'font-medium text-[#526357]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
                <div className="mt-6 border-t border-[#E6EAE0] pt-4">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#78877B]">
                    Study Region
                  </div>
                  <div className="mt-2 space-y-1">
                    {regions.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onRegionChange(r.id);
                          setMobileNavOpen(false);
                        }}
                        className={`block w-full rounded-lg px-2.5 py-2 text-left text-xs ${
                          r.id === activeRegion.id
                            ? 'bg-[#173B27] font-semibold text-white'
                            : 'text-[#526256]'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Area */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#F4F6F0]">
          {/* Top Bar */}
          <header className="no-print relative z-30 flex items-center justify-between gap-3 bg-[#132E1F] px-4 py-2.5 text-white sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="rounded-lg p-1.5 text-[#CFE0D3] hover:bg-white/10 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] text-[#D7E6DA] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#6BD095]" />
                <span className="truncate">FORESTLENS · NORTHEAST INDIA</span>
              </div>
              <span className="hidden h-3.5 w-px bg-white/15 md:inline-block" />
              <div className="relative hidden md:block">
                <select
                  aria-label="Select Study Region"
                  value={activeRegion.id}
                  onChange={(e) => onRegionChange(e.target.value)}
                  className="appearance-none rounded-lg border border-white/15 bg-white/10 py-1 pl-2.5 pr-7 text-xs font-medium text-[#EEF5EF] outline-none transition hover:bg-white/15 cursor-pointer"
                >
                  {regions.map((r) => (
                    <option key={r.id} value={r.id} className="bg-[#173B27] text-white">
                      {r.shortName} ({r.state})
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#C4D9C9]" />
              </div>
            </div>

            {/* Right Controls: Search + Alerts + Identity */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* Search Box */}
              <div className="relative hidden sm:block">
                <div className="flex items-center rounded-full border border-white/15 bg-[#FCFDFB] px-3 py-1.5 text-[#173B27] shadow-sm w-56 md:w-68">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#6F8072]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search patches, regions, drivers..."
                    className="ml-2 w-full bg-transparent text-xs text-[#173B27] placeholder-[#7B8B7E] outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-[#7B8B7E] hover:text-[#173B27]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {searchFocused && normalizedQuery.length > 0 && (
                  <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-[#DCE2D5] bg-white p-2 text-[#18291E] shadow-xl">
                    {matchingRegions.length === 0 && matchingPatches.length === 0 ? (
                      <div className="px-3 py-4 text-center text-xs text-[#6B7A6E]">
                        No matching study areas or candidate patches.
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-1">
                        {matchingRegions.map((reg) => (
                          <button
                            key={reg.id}
                            type="button"
                            onMouseDown={() => {
                              onRegionChange(reg.id);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[#F3F6EF]"
                          >
                            <div>
                              <div className="text-xs font-semibold text-[#173B27]">{reg.name}</div>
                              <div className="text-[11px] text-[#667769]">{reg.state} · {reg.pilotTag}</div>
                            </div>
                            <span className="text-[10px] font-medium text-[#4D6853]">Region</span>
                          </button>
                        ))}
                        {matchingPatches.map(({ region, patch }) => (
                          <button
                            key={patch.id}
                            type="button"
                            onMouseDown={() => {
                              onInspectPatch(region.id, patch);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[#F3F6EF]"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate text-xs font-semibold text-[#173B27]">
                                {patch.id} · {patch.name}
                              </div>
                              <div className="truncate text-[11px] text-[#667769]">
                                {patch.areaHa} ha · {patch.primaryDriver}
                              </div>
                            </div>
                            <RiskBadge tier={patch.riskTier} size="xs" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Alerts Bell */}
              <div className="relative" ref={alertsRef}>
                <button
                  type="button"
                  onClick={() => setAlertsOpen((v) => !v)}
                  className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 text-[#E5EFE7] transition hover:bg-white/20"
                  aria-label="Screening alerts"
                >
                  <Bell className="h-4 w-4" />
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#E06D53]" />
                </button>

                {alertsOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#DCE2D5] bg-white p-3 text-[#18291E] shadow-xl">
                    <div className="flex items-center justify-between pb-2 border-b border-[#EDF0E7]">
                      <span className="text-xs font-semibold text-[#173B27]">
                        Priority Screening Queue
                      </span>
                      <button
                        type="button"
                        onClick={() => setAlertsOpen(false)}
                        className="text-[11px] text-[#667769] hover:text-[#173B27]"
                      >
                        Close
                      </button>
                    </div>
                    <div className="mt-2 space-y-2">
                      {activeRegion.flaggedPatches.slice(0, 3).map((patch) => (
                        <button
                          key={patch.id}
                          type="button"
                          onClick={() => {
                            onInspectPatch(activeRegion.id, patch);
                            setAlertsOpen(false);
                          }}
                          className="flex w-full items-start justify-between gap-2 rounded-xl bg-[#F7F9F4] p-2.5 text-left transition hover:bg-[#ECF1E7]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-[#173B27]">
                              {patch.name}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#617165]">
                              {patch.areaHa} ha · {patch.primaryDriver}
                            </div>
                          </div>
                          <RiskBadge tier={patch.riskTier} size="xs" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Pilot Team Badge */}
              <div className="hidden items-center gap-2 rounded-full border border-white/15 bg-white/10 py-1 pl-1.5 pr-3 sm:flex">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DCE6DC] text-[11px] font-bold text-[#173B27]">
                  FL
                </div>
                <span className="text-xs font-medium text-[#EEF5EF]">Pilot v2.4</span>
              </div>
            </div>
          </header>

          {/* Page Content */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
