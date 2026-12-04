import React, { useMemo, useRef, useState } from 'react';
import { X, Search, Download, Upload, Compass, Trash2, CheckCircle2 } from 'lucide-react';
import { DISCOVERIES_DATA } from '../../data/discoveries/discoveriesData';
import { OCEAN_ZONES, ZONE_MAP } from '../../data/environments/zones';
import { SPECIES_DATABASE } from '../../data/species/speciesDatabase';
import { ASSET_MANIFEST } from '../../services/assets/assetManifest';
import { useExplorerStore } from '../../stores/useExplorerStore';
import type { ZoneId } from '../../types/ocean';
import { SpeciesVisual } from '../ui/SpeciesIllustrationSvg';

type JournalTab = 'species' | 'discoveries' | 'attribution';

export const ExpeditionJournalModal: React.FC = () => {
  const activeModal = useExplorerStore((s) => s.activeModal);
  const progress = useExplorerStore((s) => s.progress);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);
  const openSpeciesDetail = useExplorerStore((s) => s.openSpeciesDetail);
  const navigateToZone = useExplorerStore((s) => s.navigateToZone);
  const exportProgressJson = useExplorerStore((s) => s.exportProgressJson);
  const importProgressJson = useExplorerStore((s) => s.importProgressJson);
  const resetAllProgress = useExplorerStore((s) => s.resetAllProgress);

  const [tab, setTab] = useState<JournalTab>('species');
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<ZoneId | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'discovered' | 'undiscovered'>('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const discoveredSpeciesIds = useMemo(() => {
    const ids = new Set<string>();
    for (const d of DISCOVERIES_DATA) {
      if (progress.discoveredIds.includes(d.id) && d.speciesId) {
        ids.add(d.speciesId);
      }
    }
    return ids;
  }, [progress.discoveredIds]);

  const filteredSpecies = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SPECIES_DATABASE.filter((sp) => {
      if (zoneFilter !== 'all' && !sp.habitats.includes(zoneFilter)) return false;
      const isFound = discoveredSpeciesIds.has(sp.id);
      if (statusFilter === 'discovered' && !isFound) return false;
      if (statusFilter === 'undiscovered' && isFound) return false;
      if (!q) return true;
      return (
        sp.commonName.toLowerCase().includes(q) ||
        sp.scientificName.toLowerCase().includes(q) ||
        sp.conservationStatus.toLowerCase().includes(q)
      );
    });
  }, [search, zoneFilter, statusFilter, discoveredSpeciesIds]);

  const filteredDiscoveries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DISCOVERIES_DATA.filter((d) => {
      if (zoneFilter !== 'all' && d.zoneId !== zoneFilter) return false;
      const isFound = progress.discoveredIds.includes(d.id);
      if (statusFilter === 'discovered' && !isFound) return false;
      if (statusFilter === 'undiscovered' && isFound) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    });
  }, [search, zoneFilter, statusFilter, progress.discoveredIds]);

  if (activeModal !== 'journal') return null;

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `digital-ocean-explorer-log-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Expedition archive exported as JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importProgressJson(text);
    setStatusMessage(res.message);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="journal-title"
    >
      <div className="max-w-5xl w-full max-h-[90vh] bg-[#08111c] border border-sky-200/20 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="journal-title" className="text-lg font-semibold text-white">
              Expedition Journal & Marine Encyclopedia
            </h2>
            <p className="text-xs font-mono-tabular text-slate-400 mt-0.5">
              Discoveries {progress.discoveredIds.length}/{DISCOVERIES_DATA.length} · Zones Visited{' '}
              {progress.visitedZones.length}/{OCEAN_ZONES.length} · Max Depth{' '}
              {progress.maxDepthReachedMeters.toFixed(0)} m · Expeditions{' '}
              {progress.completedExpeditionIds.length}/6
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
            aria-label="Close journal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs & Filter Toolbar */}
        <div className="px-6 py-3 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3 bg-[#0a1624]">
          <div className="flex items-center gap-1 bg-[#050b12] p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setTab('species')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'species' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Species ({SPECIES_DATABASE.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('discoveries')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'discoveries' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Field Discoveries ({DISCOVERIES_DATA.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('attribution')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'attribution' ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Asset Manifest
            </button>
          </div>

          {tab !== 'attribution' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search species or site..."
                  aria-label="Search discoveries and species"
                  className="pl-8 pr-3 py-1.5 text-xs bg-[#050b12] border border-slate-700 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value as ZoneId | 'all')}
                aria-label="Filter by ocean zone"
                className="px-2.5 py-1.5 text-xs bg-[#050b12] border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-sky-400"
              >
                <option value="all">All Zones</option>
                {OCEAN_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'discovered' | 'undiscovered')
                }
                aria-label="Filter by discovery status"
                className="px-2.5 py-1.5 text-xs bg-[#050b12] border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:border-sky-400"
              >
                <option value="all">All Status</option>
                <option value="discovered">Discovered</option>
                <option value="undiscovered">Undiscovered</option>
              </select>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {tab === 'species' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSpecies.map((sp) => {
                const discovered = discoveredSpeciesIds.has(sp.id);
                const matchingDisc = DISCOVERIES_DATA.find((d) => d.speciesId === sp.id);
                return (
                  <article
                    key={sp.id}
                    className="bg-[#0b1826] border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between p-4 gap-3"
                  >
                    <div className="space-y-3">
                      <SpeciesVisual species={sp} className="w-full h-36" />
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white">{sp.commonName}</h3>
                          {discovered && (
                            <CheckCircle2
                              className="w-4 h-4 text-teal-400 shrink-0"
                              aria-label="Discovered"
                            />
                          )}
                        </div>
                        <p className="text-xs italic text-sky-300">{sp.scientificName}</p>
                        <p className="text-[11px] font-mono-tabular text-slate-400 mt-1">
                          {sp.typicalDepthRange} · IUCN: {sp.conservationStatus}
                        </p>
                      </div>
                      <p className="text-xs text-slate-300 line-clamp-2">{sp.behavior}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => openSpeciesDetail(sp.id, matchingDisc?.id)}
                        className="text-xs font-medium text-sky-400 hover:text-sky-300"
                      >
                        Inspect Record
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToZone(sp.habitats[0])}
                        className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                      >
                        <Compass className="w-3.5 h-3.5" /> Visit Habitat
                      </button>
                    </div>
                  </article>
                );
              })}
              {filteredSpecies.length === 0 && (
                <p className="text-sm text-slate-400 col-span-full">
                  No species match your current filter criteria.
                </p>
              )}
            </div>
          )}

          {tab === 'discoveries' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDiscoveries.map((disc) => {
                const isFound = progress.discoveredIds.includes(disc.id);
                const obs = progress.observations[disc.id];
                return (
                  <div
                    key={disc.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      isFound
                        ? 'bg-[#0b1826] border-teal-500/35'
                        : 'bg-[#0a1420] border-slate-800'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tabular text-sky-300">
                          {ZONE_MAP[disc.zoneId].name} · {disc.depthMeters} m · {disc.category}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {isFound ? 'Logged' : 'Unvisited'}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-white">{disc.title}</h3>
                      <p className="text-xs text-slate-300">{disc.summary}</p>
                      {obs?.note && (
                        <p className="text-xs text-teal-300 pt-1">Field Note: {obs.note}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() =>
                          disc.speciesId
                            ? openSpeciesDetail(disc.speciesId, disc.id)
                            : useExplorerStore.setState({
                                selectedDiscoveryId: disc.id,
                                selectedSpeciesId: null,
                                activeModal: 'species',
                              })
                        }
                        className="text-xs font-medium text-sky-400 hover:text-sky-300"
                      >
                        Open Record & Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToZone(disc.zoneId)}
                        className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white"
                      >
                        <Compass className="w-3.5 h-3.5" /> Navigate
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'attribution' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                Digital Ocean Explorer maintains strict provenance transparency. All 3D marine anatomy, PBR materials, caustics, and hydrophone audio are procedurally generated or explicitly licensed project assets with zero unverified external media.
              </p>
              <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl overflow-hidden">
                {ASSET_MANIFEST.map((entry) => (
                  <div key={entry.id} className="p-3.5 bg-[#0b1826] text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-white">{entry.title}</span>
                      <span className="font-mono-tabular text-teal-300">{entry.license}</span>
                    </div>
                    <p className="text-slate-400 font-mono-tabular">{entry.pathOrGenerator}</p>
                    <p className="text-slate-300">{entry.notes}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Export / Import / Reset */}
        <div className="px-6 py-3 border-t border-slate-800 bg-[#0a1624] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-teal-300">{statusMessage ?? 'Saved locally in IndexedDB'}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg"
            >
              <Upload className="w-3.5 h-3.5" /> Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                void resetAllProgress();
                setStatusMessage('Local expedition log reset.');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-rose-950/60 text-rose-300 border border-slate-700 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" /> Reset Log
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
