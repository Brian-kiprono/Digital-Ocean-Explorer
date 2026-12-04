import React from 'react';
import { X, Compass, MapPin, CheckCircle2 } from 'lucide-react';
import { DISCOVERIES_DATA } from '../../data/discoveries/discoveriesData';
import { OCEAN_ZONES } from '../../data/environments/zones';
import { useExplorerStore } from '../../stores/useExplorerStore';

export const WorldMapModal: React.FC = () => {
  const activeModal = useExplorerStore((s) => s.activeModal);
  const currentZoneId = useExplorerStore((s) => s.currentZoneId);
  const progress = useExplorerStore((s) => s.progress);
  const navigateToZone = useExplorerStore((s) => s.navigateToZone);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);

  if (activeModal !== 'map') return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-map-title"
    >
      <div className="max-w-5xl w-full max-h-[90vh] bg-[#08111c] border border-sky-200/20 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="world-map-title" className="text-lg font-semibold text-white">
              Bathymetric World Navigation Map
            </h2>
            <p className="text-xs text-slate-400">
              All eight ocean zones are freely accessible. Select any destination to dive immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close map"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Bathymetric Depth Continuum */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {OCEAN_ZONES.map((zone) => {
              const isCurrent = zone.id === currentZoneId;
              const isVisited = progress.visitedZones.includes(zone.id);
              const zoneDiscoveries = DISCOVERIES_DATA.filter((d) => d.zoneId === zone.id);
              const foundCount = zoneDiscoveries.filter((d) =>
                progress.discoveredIds.includes(d.id),
              ).length;

              return (
                <div
                  key={zone.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                    isCurrent
                      ? 'bg-sky-950/40 border-sky-400/70'
                      : 'bg-[#0b1826] border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono-tabular text-sky-300">
                          0{zone.order}. {zone.minDepthMeters}–{zone.maxDepthMeters} m · {zone.biome}
                        </p>
                        <h3 className="text-base font-semibold text-white mt-0.5">{zone.name}</h3>
                      </div>
                      {isCurrent ? (
                        <span className="text-xs font-medium text-sky-300 inline-flex items-center gap-1 shrink-0">
                          <MapPin className="w-3.5 h-3.5" /> Current
                        </span>
                      ) : isVisited ? (
                        <span className="text-xs text-teal-400 inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Visited
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{zone.description}</p>

                    <div className="text-[11px] text-slate-400 space-y-1 pt-1">
                      <div>
                        <span className="text-slate-300 font-medium">Landmarks:</span>{' '}
                        {zone.landmarks.map((l) => l.name).join(' · ')}
                      </div>
                      <div className="font-mono-tabular">
                        Discoveries logged: {foundCount} / {zoneDiscoveries.length}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <span className="text-[11px] text-slate-400 truncate max-w-[60%]">
                      {zone.oceanRegion}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigateToZone(zone.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors shrink-0"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      {isCurrent ? 'Return to Anchor' : 'Dive to Zone'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
