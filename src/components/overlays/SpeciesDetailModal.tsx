import React, { useEffect, useState } from 'react';
import { X, Compass, Save, ShieldCheck } from 'lucide-react';
import { DISCOVERY_MAP, DISCOVERIES_DATA } from '../../data/discoveries/discoveriesData';
import { ZONE_MAP } from '../../data/environments/zones';
import { SPECIES_MAP } from '../../data/species/speciesDatabase';
import { useExplorerStore } from '../../stores/useExplorerStore';
import { SpeciesVisual } from '../ui/SpeciesIllustrationSvg';

export const SpeciesDetailModal: React.FC = () => {
  const activeModal = useExplorerStore((s) => s.activeModal);
  const selectedSpeciesId = useExplorerStore((s) => s.selectedSpeciesId);
  const selectedDiscoveryId = useExplorerStore((s) => s.selectedDiscoveryId);
  const progress = useExplorerStore((s) => s.progress);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);
  const navigateToZone = useExplorerStore((s) => s.navigateToZone);
  const saveObservationNote = useExplorerStore((s) => s.saveObservationNote);

  const species = selectedSpeciesId ? SPECIES_MAP[selectedSpeciesId] : undefined;
  const discovery = selectedDiscoveryId ? DISCOVERY_MAP[selectedDiscoveryId] : undefined;
  const noteKey = discovery?.id ?? species?.id ?? '';

  const [noteDraft, setNoteDraft] = useState('');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    if (noteKey) {
      setNoteDraft(progress.observations[noteKey]?.note ?? '');
      setSavedFlag(false);
    }
  }, [noteKey, progress.observations]);

  if (activeModal !== 'species' || (!species && !discovery)) return null;

  const relatedDiscoveries = DISCOVERIES_DATA.filter(
    (d) =>
      d.id !== discovery?.id &&
      (d.zoneId === discovery?.zoneId || (species && d.speciesId === species.id)),
  ).slice(0, 3);

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteKey) return;
    saveObservationNote(noteKey, noteDraft);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="species-detail-title"
    >
      <div className="max-w-3xl w-full max-h-[90vh] bg-[#08111c] border border-sky-200/20 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular text-teal-300">
              {species ? species.scientificName : ZONE_MAP[discovery!.zoneId].name}
              {species && ` · IUCN Status: ${species.conservationStatus}`}
            </p>
            <h2 id="species-detail-title" className="text-xl font-bold text-white mt-0.5">
              {species ? species.commonName : discovery?.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close inspection sheet"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-200">
          {species && (
            <>
              <SpeciesVisual species={species} className="w-full h-56" />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0b1826] border border-slate-800 rounded-xl p-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Taxonomy</span>
                  <span className="text-slate-100">
                    {species.taxonomy.phylum} · {species.taxonomy.className} · {species.taxonomy.family}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Depth Range</span>
                  <span className="text-slate-100 font-mono-tabular">{species.typicalDepthRange}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Geographic Distribution</span>
                  <span className="text-slate-100">{species.geographicDistribution}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Diet</span>
                  <span className="text-slate-100">{species.diet}</span>
                </div>
              </div>

              <div className="space-y-3 leading-relaxed">
                <div>
                  <h3 className="text-xs font-semibold text-sky-300 uppercase tracking-wider mb-1">
                    Physical Characteristics & Behavior
                  </h3>
                  <p className="text-slate-300">{species.physicalCharacteristics}</p>
                  <p className="text-slate-300 mt-1.5">{species.behavior}</p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-teal-300 uppercase tracking-wider mb-1">
                    Conservation & Verification
                  </h3>
                  <p className="text-slate-300">{species.conservationNotes}</p>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                    Source: {species.scientificSource} · {species.verificationNote}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Scientific Facts
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-slate-300">
                    {species.interestingFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                    <li>Acoustic profile: {species.vocalizationNote}</li>
                  </ul>
                </div>
              </div>
            </>
          )}

          {discovery && (
            <div className="bg-[#0b1826] border border-slate-800 rounded-xl p-4 space-y-1.5">
              <p className="text-xs font-mono-tabular text-sky-300">
                Field Discovery · {ZONE_MAP[discovery.zoneId].name} · {discovery.depthMeters} m
              </p>
              <p className="text-sm font-semibold text-white">{discovery.title}</p>
              <p className="text-xs text-slate-300">{discovery.summary}</p>
              <p className="text-xs text-slate-400">{discovery.scientificContext}</p>
            </div>
          )}

          {/* Field Observation Notes (IndexedDB persisted) */}
          {noteKey && (
            <form onSubmit={handleSaveNote} className="space-y-2 pt-1">
              <label htmlFor="field-observation-note" className="block text-xs font-semibold text-slate-300">
                Personal Field Observation Log
              </label>
              <textarea
                id="field-observation-note"
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Record behavior notes, depth context, or ecological observations..."
                className="w-full rounded-lg bg-[#050b12] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              <div className="flex items-center justify-between">
                <span className="text-xs text-teal-400">
                  {savedFlag ? 'Observation saved locally.' : ''}
                </span>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Note
                </button>
              </div>
            </form>
          )}

          {/* Habitat Jump & Related Discoveries */}
          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            {species && (
              <div className="flex flex-wrap gap-2">
                {species.habitats.map((hid) => (
                  <button
                    key={hid}
                    type="button"
                    onClick={() => navigateToZone(hid)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 rounded-lg transition-colors"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    Explore {ZONE_MAP[hid].name}
                  </button>
                ))}
              </div>
            )}
            {relatedDiscoveries.length > 0 && (
              <p className="text-xs text-slate-400">
                Related: {relatedDiscoveries.map((r) => r.title).join(' · ')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
