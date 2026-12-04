import { lazy, Suspense, useEffect, useRef } from 'react';
import { ExplorationHud } from './components/navigation/ExplorationHud';
import { WelcomeScreen } from './components/overlays/WelcomeScreen';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import type { OceanEngine } from './scene/OceanEngine';
import { useExplorerStore } from './stores/useExplorerStore';

const OceanViewport = lazy(() =>
  import('./scene/OceanViewport').then((m) => ({ default: m.OceanViewport })),
);
const WorldMapModal = lazy(() =>
  import('./components/overlays/WorldMapModal').then((m) => ({ default: m.WorldMapModal })),
);
const ExpeditionJournalModal = lazy(() =>
  import('./components/overlays/ExpeditionJournalModal').then((m) => ({
    default: m.ExpeditionJournalModal,
  })),
);
const ExpeditionsModal = lazy(() =>
  import('./components/overlays/ExpeditionsModal').then((m) => ({ default: m.ExpeditionsModal })),
);
const SpeciesDetailModal = lazy(() =>
  import('./components/overlays/SpeciesDetailModal').then((m) => ({
    default: m.SpeciesDetailModal,
  })),
);
const SettingsAndAuthModal = lazy(() =>
  import('./components/overlays/SettingsAndAuthModal').then((m) => ({
    default: m.SettingsAndAuthModal,
  })),
);

export default function App() {
  const engineRef = useRef<OceanEngine | null>(null);
  const hydrate = useExplorerStore((s) => s.hydrate);
  const started = useExplorerStore((s) => s.started);
  const activeModal = useExplorerStore((s) => s.activeModal);
  const storageNotice = useExplorerStore((s) => s.storageNotice);

  useEffect(() => {
    void hydrate();

    // Warm up the 3D engine chunk right after first paint so entering exploration is instant
    const timer = window.setTimeout(() => {
      void import('./scene/OceanViewport');
    }, 120);
    return () => window.clearTimeout(timer);
  }, [hydrate]);

  // Global exploration keyboard shortcuts (M, Tab, E, F, H, L, V, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isTyping) return;

      const state = useExplorerStore.getState();
      if (!state.started) return;

      if (e.key === 'Escape') {
        if (state.activeModal !== 'none') {
          state.setActiveModal('none');
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        state.setActiveModal(state.activeModal === 'map' ? 'none' : 'map');
      } else if (e.key === 'Tab') {
        e.preventDefault();
        state.setActiveModal(state.activeModal === 'journal' ? 'none' : 'journal');
      } else if (e.key === 'h' || e.key === 'H') {
        state.toggleHudCollapsed();
      } else if (e.key === 'f' || e.key === 'F') {
        state.updateSettings({ diveLightEnabled: !state.settings.diveLightEnabled });
      } else if (e.key === 'v' || e.key === 'V') {
        state.updateSettings({
          cameraMode: state.settings.cameraMode === 'diver-fp' ? 'sub-3p' : 'diver-fp',
        });
      } else if (e.key === 'l' || e.key === 'L') {
        if (state.activeModal === 'none') {
          engineRef.current?.togglePointerLock();
        }
      } else if (e.key === 'e' || e.key === 'E') {
        if (state.activeModal === 'none') {
          engineRef.current?.triggerActiveTarget();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <ErrorBoundary>
      <main className="relative w-screen h-screen overflow-hidden bg-[#050b12]">
        <Suspense fallback={<div className="fixed inset-0 bg-[#050b12]" />}>
          {started && <OceanViewport engineRef={engineRef} />}
        </Suspense>

        {!started && <WelcomeScreen />}

        <ExplorationHud engineRef={engineRef} />

        {storageNotice && (
          <div
            role="alert"
            className="fixed bottom-20 right-4 z-50 max-w-sm bg-amber-950/90 border border-amber-400/40 text-amber-100 text-xs px-4 py-2.5 rounded-lg"
          >
            {storageNotice}
          </div>
        )}

        <Suspense fallback={null}>
          {activeModal === 'map' && <WorldMapModal />}
          {activeModal === 'journal' && <ExpeditionJournalModal />}
          {activeModal === 'expeditions' && <ExpeditionsModal />}
          {activeModal === 'species' && <SpeciesDetailModal />}
          {(activeModal === 'settings' || activeModal === 'account') && <SettingsAndAuthModal />}
        </Suspense>
      </main>
    </ErrorBoundary>
  );
}
