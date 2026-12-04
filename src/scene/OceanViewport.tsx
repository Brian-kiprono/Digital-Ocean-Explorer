import React, { useEffect, useRef } from 'react';
import { DISCOVERY_MAP } from '../data/discoveries/discoveriesData';
import { ZONE_MAP } from '../data/environments/zones';
import { EXPEDITIONS_DATA } from '../data/expeditions/expeditionsData';
import { OceanEngine } from '../scene/OceanEngine';
import { useExplorerStore } from '../stores/useExplorerStore';

function isWebGLSupported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export const OceanViewport: React.FC<{
  engineRef: React.MutableRefObject<OceanEngine | null>;
}> = ({ engineRef }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const currentZoneId = useExplorerStore((s) => s.currentZoneId);
  const settings = useExplorerStore((s) => s.settings);
  const activeModal = useExplorerStore((s) => s.activeModal);
  const started = useExplorerStore((s) => s.started);
  const isZoneLoading = useExplorerStore((s) => s.isZoneLoading);
  const resetAnchorNonce = useExplorerStore((s) => s.resetAnchorNonce);
  const activeExpeditionId = useExplorerStore((s) => s.activeExpeditionId);
  const discoveredIds = useExplorerStore((s) => s.progress.discoveredIds);
  const webglError = useExplorerStore((s) => s.webglError);

  const prevZoneRef = useRef(currentZoneId);
  const prevResetNonceRef = useRef(resetAnchorNonce);

  // Mount WebGLRenderer once inside dedicated empty ref container
  useEffect(() => {
    if (settings.prefer2DMode) return;
    if (!isWebGLSupported()) {
      useExplorerStore
        .getState()
        .setWebglError('WebGL hardware/software context is unavailable in this browser.');
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    try {
      const store = useExplorerStore.getState();
      const engine = new OceanEngine(container, store.currentZoneId, store.settings, {
        onTelemetry: (depth, pos, guidance) =>
          useExplorerStore.getState().updateTelemetry(depth, pos, guidance),
        onTargetChange: (target) => useExplorerStore.getState().setTargetPrompt(target),
        onSelectDiscovery: (discId) => useExplorerStore.getState().triggerDiscovery(discId),
        onZoneLoadingChange: (loading, progress) =>
          useExplorerStore.getState().setZoneLoading(loading, progress),
        onPointerLockChange: (locked) => useExplorerStore.getState().setPointerLocked(locked),
        onContextLost: (msg) => useExplorerStore.getState().setWebglError(msg),
        onContextRestored: () => useExplorerStore.getState().setWebglError(null),
      });
      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      useExplorerStore
        .getState()
        .setWebglError(err instanceof Error ? err.message : 'Failed to initialize 3D WebGL viewport.');
      return undefined;
    }
  }, [settings.prefer2DMode, engineRef]);

  // Progressive zone switching without recreating the renderer
  useEffect(() => {
    if (prevZoneRef.current !== currentZoneId && engineRef.current) {
      prevZoneRef.current = currentZoneId;
      engineRef.current.loadZone(currentZoneId);
    }
  }, [currentZoneId, engineRef]);

  // Sync directional compass target for active expedition objective in current zone
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!activeExpeditionId) {
      engine.setGuidanceTarget(null);
      return;
    }
    const exp = EXPEDITIONS_DATA.find((e) => e.id === activeExpeditionId);
    if (!exp) {
      engine.setGuidanceTarget(null);
      return;
    }
    const nextDiscObj = exp.objectives.find(
      (o) =>
        o.type === 'discover-id' &&
        o.targetDiscoveryId &&
        !discoveredIds.includes(o.targetDiscoveryId) &&
        DISCOVERY_MAP[o.targetDiscoveryId]?.zoneId === currentZoneId,
    );
    if (nextDiscObj?.targetDiscoveryId) {
      engine.setGuidanceTarget(DISCOVERY_MAP[nextDiscObj.targetDiscoveryId].position);
    } else if (exp.destinationZoneId === currentZoneId) {
      engine.setGuidanceTarget(exp.guidancePosition);
    } else {
      engine.setGuidanceTarget(null);
    }
  }, [activeExpeditionId, currentZoneId, discoveredIds, engineRef]);

  // Live settings sync
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.applySettings(settings);
    }
  }, [settings, engineRef]);

  // Pause movement input while welcome screen or modals are open
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setInputEnabled(started && activeModal === 'none');
    }
  }, [started, activeModal, engineRef]);

  // Safe anchor reset trigger
  useEffect(() => {
    if (prevResetNonceRef.current !== resetAnchorNonce && engineRef.current) {
      prevResetNonceRef.current = resetAnchorNonce;
      engineRef.current.resetPlayerAnchor();
    }
  }, [resetAnchorNonce, engineRef]);

  const activeZone = ZONE_MAP[currentZoneId];

  if (settings.prefer2DMode || webglError) {
    return (
      <div className="fixed inset-0 bg-[#050b12] flex flex-col items-center justify-center p-6">
        {activeZone.heroImage && (
          <img
            src={activeZone.heroImage}
            alt={activeZone.name}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        )}
        <div className="relative z-10 max-w-xl w-full bg-[#08111c]/95 border border-sky-200/20 rounded-xl p-6 space-y-4">
          <p className="text-xs font-mono-tabular text-sky-300">
            {activeZone.oceanRegion} · {activeZone.minDepthMeters}–{activeZone.maxDepthMeters} m
          </p>
          <h2 className="text-2xl font-semibold text-white">{activeZone.name}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{activeZone.description}</p>
          <p className="text-xs text-slate-400">
            {webglError
              ? `3D Fallback Active: ${webglError}`
              : 'Accessible 2D Atlas Mode is active. Use Map, Journal, or Expeditions below to explore all zones and species.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => useExplorerStore.getState().setActiveModal('journal')}
              className="px-4 py-2 text-sm font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
            >
              Open Species Journal
            </button>
            <button
              type="button"
              onClick={() => useExplorerStore.getState().setActiveModal('map')}
              className="px-4 py-2 text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-lg transition-colors"
            >
              Switch Ocean Zone
            </button>
            {settings.prefer2DMode && (
              <button
                type="button"
                onClick={() => useExplorerStore.getState().updateSettings({ prefer2DMode: false })}
                className="px-4 py-2 text-sm font-medium bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/30 rounded-lg transition-colors"
              >
                Enable 3D Viewport
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing select-none"
        aria-label="Interactive 3D Underwater Exploration Viewport"
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 bg-[#050b12] transition-opacity duration-200 ${
          isZoneLoading ? 'opacity-70' : 'opacity-0'
        }`}
      />
    </div>
  );
};
