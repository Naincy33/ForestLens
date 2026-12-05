import { useState } from 'react';
import { REGIONS } from './data/forestData';
import type { FlaggedPatch, NavTab } from './types/forestlens';
import { LayoutShell } from './components/LayoutShell';
import { OverviewPage } from './pages/OverviewPage';
import { ChangeMapPage } from './pages/ChangeMapPage';
import { ModelLabPage } from './pages/ModelLabPage';
import { DriversRiskPage } from './pages/DriversRiskPage';
import { ReportsRunsPage } from './pages/ReportsRunsPage';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [activeRegionId, setActiveRegionId] = useState<string>(REGIONS[0].id);
  const [selectedPatch, setSelectedPatch] = useState<FlaggedPatch | null>(
    REGIONS[0].flaggedPatches[0] ?? null,
  );

  const activeRegion =
    REGIONS.find((r) => r.id === activeRegionId) ?? REGIONS[0];

  const handleRegionChange = (regionId: string) => {
    const nextRegion = REGIONS.find((r) => r.id === regionId) ?? REGIONS[0];
    setActiveRegionId(nextRegion.id);
    setSelectedPatch(nextRegion.flaggedPatches[0] ?? null);
  };

  const handleInspectPatch = (regionId: string, patch?: FlaggedPatch) => {
    const targetRegion = REGIONS.find((r) => r.id === regionId) ?? REGIONS[0];
    setActiveRegionId(targetRegion.id);
    setSelectedPatch(patch ?? targetRegion.flaggedPatches[0] ?? null);
    setActiveTab('map');
  };

  return (
    <LayoutShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      regions={REGIONS}
      activeRegion={activeRegion}
      onRegionChange={handleRegionChange}
      onInspectPatch={handleInspectPatch}
    >
      {activeTab === 'overview' && (
        <OverviewPage
          region={activeRegion}
          onNavigate={setActiveTab}
          onInspectPatch={handleInspectPatch}
        />
      )}

      {activeTab === 'map' && (
        <ChangeMapPage
          region={activeRegion}
          selectedPatch={selectedPatch}
          onSelectPatch={setSelectedPatch}
          onRegionChange={handleRegionChange}
        />
      )}

      {activeTab === 'models' && <ModelLabPage region={activeRegion} />}

      {activeTab === 'drivers' && (
        <DriversRiskPage
          region={activeRegion}
          onInspectRegionMap={handleInspectPatch}
        />
      )}

      {activeTab === 'reports' && (
        <ReportsRunsPage
          region={activeRegion}
          onRegionChange={handleRegionChange}
        />
      )}
    </LayoutShell>
  );
}

export default App;
