import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  Globe2,
  LayoutDashboard,
  Menu,
  NotebookPen,
  Satellite,
  Search,
  ShieldAlert,
  Trees,
  X,
} from 'lucide-react';
import type { PairSummary } from '../api/forestlensApi';
import { SEVERITY, severityOf, splitName, type NavTab } from '../lib/sites';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'forestmap', label: 'Forest Risk Map', icon: Globe2 },
  { id: 'risk', label: 'Risk & Actions', icon: ShieldAlert },
  { id: 'live', label: 'Live Analysis', icon: Satellite },
  { id: 'paper', label: 'Research Paper', icon: BookOpen },
  { id: 'notebook', label: 'Model Notebook', icon: NotebookPen },
];

interface LayoutShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  sites: PairSummary[];
  activeSiteId: string | null;
  onSiteChange: (id: string) => void;
  apiOnline: boolean | null;
  children: ReactNode;
}

function SiteList({
  sites,
  activeSiteId,
  onPick,
}: {
  sites: PairSummary[];
  activeSiteId: string | null;
  onPick: (id: string) => void;
}) {
  if (!sites.length) {
    return <p className="px-2.5 py-2 text-[11.5px] text-[#7F8E82]">No sites yet. Start the backend to load them.</p>;
  }
  return (
    <div className="space-y-0.5">
      {sites.map((s) => {
        const { short, state } = splitName(s.name);
        const selected = s.id === activeSiteId;
        const sev = SEVERITY[severityOf(s.forest_loss_percent)];
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onPick(s.id)}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-[7px] text-left text-[12px] transition-colors ${
              selected ? 'bg-[#173B27] font-medium text-white' : 'text-[#526256] hover:bg-[#EDF1E8]'
            }`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: sev.color }} />
            <span className="min-w-0 flex-1 truncate">{short}</span>
            <span className={`shrink-0 text-[10px] ${selected ? 'text-[#B5D2BC]' : 'text-[#8A988D]'}`}>{state}</span>
          </button>
        );
      })}
    </div>
  );
}

export function LayoutShell({
  activeTab,
  onTabChange,
  sites,
  activeSiteId,
  onSiteChange,
  apiOnline,
  children,
}: LayoutShellProps) {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!searchOpen) return;
    const close = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [searchOpen]);

  const q = query.trim().toLowerCase();
  const matches = q
    ? sites.filter((s) => s.name.toLowerCase().includes(q) || (s.top_driver ?? '').toLowerCase().includes(q))
    : [];

  const pick = (id: string) => {
    onSiteChange(id);
    setQuery('');
    setSearchOpen(false);
    setMobileNavOpen(false);
  };

  const nav = (onAfter?: () => void) => (
    <nav className="space-y-1" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onTabChange(item.id);
              onAfter?.();
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-all ${
              active
                ? 'bg-[#DCE6DC] font-semibold text-[#153624] shadow-[inset_0_0_0_1px_rgba(23,59,39,0.08)]'
                : 'font-medium text-[#526357] hover:bg-[#EFF3EC] hover:text-[#173B27]'
            }`}
          >
            <Icon className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-[#173B27]' : 'text-[#6A7B6E]'}`} strokeWidth={1.75} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  const brand = (
    <button type="button" onClick={() => onTabChange('overview')} className="flex w-full items-center gap-2.5 px-2 text-left">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#173B27] text-[#E6F1E8] shadow-sm">
        <Trees className="h-5 w-5" strokeWidth={1.75} />
      </div>
      <div>
        <div className="text-[16px] font-bold leading-none tracking-tight text-[#14271C]">ForestLens</div>
        <div className="mt-1 text-[10.5px] font-medium tracking-wide text-[#66786A]">Northeast Canopy AI</div>
      </div>
    </button>
  );

  return (
    <div className="min-h-screen bg-[#E9ECE4] p-0 sm:p-3 lg:p-4">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1480px] overflow-hidden bg-[#FCFDFB] sm:rounded-[24px] sm:border sm:border-[#DDE2D6] sm:shadow-[0_18px_50px_rgba(18,41,28,0.08)]">
        {/* Sidebar */}
        <aside className="hidden w-[236px] shrink-0 flex-col border-r border-[#E6EAE0] bg-[#FAFBF8] px-3.5 py-5 lg:flex">
          {brand}
          <div className="mt-7">{nav()}</div>
          <div className="mt-6 flex min-h-0 flex-1 flex-col border-t border-[#E8ECE2] px-1 pt-5">
            <div className="flex items-center justify-between px-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#78877B]">Study sites</span>
              <span className="rounded-full bg-[#EDF1E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#4E6153]">{sites.length}</span>
            </div>
            <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-0.5">
              <SiteList sites={sites} activeSiteId={activeSiteId} onPick={pick} />
            </div>
          </div>
          <div className="mt-4 rounded-2xl border border-[#DCE3D4] bg-gradient-to-br from-[#EEF3EA] via-[#F7F9F4] to-[#E2EBDD] p-3.5">
            <p className="text-[12px] font-semibold leading-snug text-[#173B27]">Screening evidence, verified by humans.</p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-[#5C6E60]">Sentinel-2 L2A · 10 m · Hansen GFC v1.12</p>
          </div>
        </aside>

        {/* Mobile drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-[2000] flex lg:hidden">
            <div className="fixed inset-0 bg-black/35" onClick={() => setMobileNavOpen(false)} />
            <div className="relative z-10 flex w-72 flex-col overflow-y-auto bg-[#FAFBF8] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                {brand}
                <button type="button" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-1.5 text-[#5A6B5D] hover:bg-[#EAEFE5]" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-6">{nav(() => setMobileNavOpen(false))}</div>
              <div className="mt-6 border-t border-[#E6EAE0] pt-4">
                <div className="mb-2 px-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#78877B]">Study sites</div>
                <SiteList sites={sites} activeSiteId={activeSiteId} onPick={pick} />
              </div>
            </div>
          </div>
        )}

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#F4F6F0]">
          <header className="relative z-[1500] flex items-center justify-between gap-3 bg-[#132E1F] px-4 py-2.5 text-white sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={() => setMobileNavOpen(true)} className="rounded-lg p-1.5 text-[#CFE0D3] hover:bg-white/10 lg:hidden" aria-label="Open navigation">
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[#D7E6DA]">
                <span className="h-2 w-2 rounded-full bg-[#6BD095]" />
                <span className="truncate">ForestLens · Northeast India</span>
              </div>
              {sites.length > 0 && (
                <>
                  <span className="hidden h-3.5 w-px bg-white/15 md:inline-block" />
                  <div className="relative hidden md:block">
                    <select
                      aria-label="Select study site"
                      value={activeSiteId ?? ''}
                      onChange={(e) => pick(e.target.value)}
                      className="cursor-pointer appearance-none rounded-lg border border-white/15 bg-white/10 py-1 pl-2.5 pr-7 text-xs font-medium text-[#EEF5EF] outline-none transition hover:bg-white/15"
                    >
                      {sites.map((s) => (
                        <option key={s.id} value={s.id} className="bg-[#173B27] text-white">
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#C4D9C9]" />
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative hidden sm:block" ref={searchRef}>
                <div className="flex w-56 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[#18291E] lg:w-64">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#6F8072]" />
                  <input
                    type="search"
                    value={query}
                    onFocus={() => setSearchOpen(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setSearchOpen(true);
                    }}
                    placeholder="Search sites or drivers…"
                    className="w-full bg-transparent text-xs outline-none placeholder:text-[#7D8B80]"
                  />
                </div>
                {searchOpen && q && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#DCE2D5] bg-white p-2 text-[#18291E] shadow-xl">
                    {matches.length === 0 && <p className="px-2 py-1.5 text-xs text-[#6B7A6E]">No matching site.</p>}
                    {matches.map((s) => (
                      <button key={s.id} type="button" onClick={() => pick(s.id)} className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-[#F1F5EE]">
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-[#173B27]">{s.name}</span>
                          <span className="block truncate text-[11px] text-[#6B7A6E]">{s.top_driver ?? 'No driver estimate'}</span>
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold tabular-nums">{s.forest_loss_percent ?? '–'}%</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:inline-flex ${
                  apiOnline ? 'border-[#6BD095]/40 bg-[#6BD095]/10 text-[#BFE8CC]' : 'border-[#E9A08F]/40 bg-[#E9A08F]/10 text-[#F3C6BA]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${apiOnline ? 'bg-[#6BD095]' : 'bg-[#E9A08F]'}`} />
                {apiOnline === null ? 'Connecting…' : apiOnline ? 'Model online' : 'Backend offline'}
              </span>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
