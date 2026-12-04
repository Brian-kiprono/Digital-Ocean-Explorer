import React from 'react';
import { X, Compass, CheckCircle2, Circle } from 'lucide-react';
import { DISCOVERY_MAP } from '../../data/discoveries/discoveriesData';
import { ZONE_MAP } from '../../data/environments/zones';
import { EXPEDITIONS_DATA } from '../../data/expeditions/expeditionsData';
import { useExplorerStore } from '../../stores/useExplorerStore';

export const ExpeditionsModal: React.FC = () => {
  const activeModal = useExplorerStore((s) => s.activeModal);
  const progress = useExplorerStore((s) => s.progress);
  const activeExpeditionId = useExplorerStore((s) => s.activeExpeditionId);
  const setActiveExpedition = useExplorerStore((s) => s.setActiveExpedition);
  const navigateToZone = useExplorerStore((s) => s.navigateToZone);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);

  if (activeModal !== 'expeditions') return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expeditions-title"
    >
      <div className="max-w-4xl w-full max-h-[90vh] bg-[#08111c] border border-sky-200/20 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="expeditions-title" className="text-lg font-semibold text-white">
              Guided Scientific Expeditions
            </h2>
            <p className="text-xs text-slate-400">
              Optional structured research transects. Free exploration remains available across all zones at any time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close expeditions"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXPEDITIONS_DATA.map((exp) => {
            const isCompleted = progress.completedExpeditionIds.includes(exp.id);
            const isActive = activeExpeditionId === exp.id;
            const zone = ZONE_MAP[exp.destinationZoneId];

            return (
              <div
                key={exp.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                  isActive
                    ? 'bg-sky-950/35 border-sky-400/70'
                    : 'bg-[#0b1826] border-slate-800'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono-tabular text-sky-300">
                        {exp.difficulty} · {zone.name}
                      </p>
                      <h3 className="text-base font-semibold text-white mt-0.5">{exp.title}</h3>
                    </div>
                    {isCompleted && (
                      <span className="text-xs font-medium text-teal-400 inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Completed
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{exp.description}</p>
                  <p className="text-xs text-slate-400">Goal: {exp.scientificGoal}</p>

                  <ul className="space-y-1.5 pt-1">
                    {exp.objectives.map((obj) => {
                      let done = false;
                      if (obj.type === 'visit-zone' && obj.targetZoneId) {
                        done = progress.visitedZones.includes(obj.targetZoneId);
                      } else if (obj.type === 'discover-id' && obj.targetDiscoveryId) {
                        done = progress.discoveredIds.includes(obj.targetDiscoveryId);
                      } else if (obj.type === 'discover-count-in-zone' && obj.targetZoneId) {
                        const cnt = progress.discoveredIds.filter(
                          (id) => DISCOVERY_MAP[id]?.zoneId === obj.targetZoneId,
                        ).length;
                        done = cnt >= (obj.requiredCount ?? 1);
                      }

                      return (
                        <li key={obj.id} className="flex items-center gap-2 text-xs">
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span className={done ? 'text-slate-200 line-through' : 'text-slate-300'}>
                            {obj.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setActiveExpedition(isActive ? null : exp.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg"
                  >
                    {isActive ? 'Untrack' : 'Track Mission'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveExpedition(exp.id);
                      navigateToZone(exp.destinationZoneId);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg"
                  >
                    <Compass className="w-3.5 h-3.5" /> Start Dive
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
