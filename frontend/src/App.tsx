import { useCallback, useEffect, useMemo, useState } from 'react';
import { listPairs, type PairSummary } from './api/forestlensApi';
import { LayoutShell } from './components/LayoutShell';
import { OverviewPage } from './pages/OverviewPage';
import { NortheastMapPage } from './pages/NortheastMapPage';
import { LiveAnalysisPage } from './pages/LiveAnalysisPage';
import { ResearchPaperPage } from './pages/ResearchPaperPage';
import { RiskPage } from './pages/RiskPage';
import { ModelNotebookPage } from './pages/ModelNotebookPage';
import { isNortheast, type NavTab } from './lib/sites';

const DEFAULT_SITE = 'ne_garo_hills';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [pairs, setPairs] = useState<PairSummary[]>([]);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  // set only when the user jumps to the map/analysis from a specific site
  const [mapFocus, setMapFocus] = useState<string | undefined>(undefined);
  const [livePair, setLivePair] = useState<string | undefined>(undefined);

  const loadPairs = useCallback(async () => {
    try {
      const p = await listPairs();
      setPairs(p);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    loadPairs();
  }, [loadPairs]);

  // Northeast India sites with a finished analysis, highest forest loss first
  const sites = useMemo(
    () =>
      pairs
        .filter((p) => isNortheast(p) && p.has_result)
        .sort((a, b) => (b.forest_loss_percent ?? 0) - (a.forest_loss_percent ?? 0)),
    [pairs],
  );

  useEffect(() => {
    if (activeSiteId || !sites.length) return;
    setActiveSiteId((sites.find((s) => s.id === DEFAULT_SITE) ?? sites[0]).id);
  }, [sites, activeSiteId]);

  const activeSite = sites.find((s) => s.id === activeSiteId) ?? null;

  const handleSiteChange = (id: string) => {
    setActiveSiteId(id);
    if (activeTab === 'paper' || activeTab === 'notebook') setActiveTab('overview');
    if (activeTab === 'forestmap') setMapFocus(id);
    if (activeTab === 'live') setLivePair(id);
  };

  const handleTabChange = (tab: NavTab) => {
    if (tab === 'forestmap') setMapFocus(undefined); // plain click shows all of India
    if (tab === 'live') setLivePair(activeSiteId ?? undefined);
    setActiveTab(tab);
  };

  // From Overview buttons: open the map or analysis on the current site
  const navigateFromOverview = (tab: NavTab) => {
    if (tab === 'forestmap') setMapFocus(activeSiteId ?? undefined);
    if (tab === 'live') setLivePair(activeSiteId ?? undefined);
    setActiveTab(tab);
  };

  return (
    <LayoutShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      sites={sites}
      activeSiteId={activeSiteId}
      onSiteChange={handleSiteChange}
      apiOnline={apiOnline}
    >
      {activeTab === 'overview' && (
        <OverviewPage site={activeSite} sites={sites} onSelectSite={setActiveSiteId} onNavigate={navigateFromOverview} />
      )}
      {activeTab === 'forestmap' && (
        <NortheastMapPage
          key={mapFocus ?? 'india'}
          focusPairId={mapFocus}
          onOpenAnalysis={(id) => {
            setActiveSiteId(id);
            setLivePair(id);
            setActiveTab('live');
          }}
        />
      )}
      {activeTab === 'risk' && (
        <RiskPage sites={sites} activeSiteId={activeSiteId} onSelectSite={setActiveSiteId} onNavigate={navigateFromOverview} />
      )}
      {activeTab === 'live' && <LiveAnalysisPage key={livePair ?? 'default'} initialPairId={livePair} />}
      {activeTab === 'paper' && <ResearchPaperPage />}
      {activeTab === 'notebook' && <ModelNotebookPage />}
    </LayoutShell>
  );
}

export default App;
