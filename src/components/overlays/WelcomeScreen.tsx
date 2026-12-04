import React, { useState } from 'react';
import { Compass, BookOpen, Layers, ArrowRight } from 'lucide-react';
import { OCEAN_ZONES, ZONE_MAP } from '../../data/environments/zones';
import { useExplorerStore } from '../../stores/useExplorerStore';
import type { ZoneId } from '../../types/ocean';

function getPreviewImageForZone(zoneId: ZoneId): string {
  const z = ZONE_MAP[zoneId];
  if (z?.heroImage) return z.heroImage;
  if (zoneId === 'ocean-trench' || zoneId === 'underwater-caves') {
    return '/src/assets/images/zone_deep_abyss_1796381152907.jpg';
  }
  if (zoneId === 'open-ocean' || zoneId === 'shipwreck') {
    return '/src/assets/images/zone_kelp_forest_1796381151974.jpg';
  }
  return '/src/assets/images/hero_coral_reef_1796381151022.jpg';
}

export const WelcomeScreen: React.FC = () => {
  const startExploration = useExplorerStore((s) => s.startExploration);
  const updateSettings = useExplorerStore((s) => s.updateSettings);
  const currentZoneId = useExplorerStore((s) => s.currentZoneId);
  const [selectedZone, setSelectedZone] = useState<ZoneId>(currentZoneId);
  const activeZone = ZONE_MAP[selectedZone] ?? OCEAN_ZONES[0];

  const warmViewportChunk = () => {
    void import('../../scene/OceanViewport');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-[#050b12]/85 overflow-y-auto">
      <div className="max-w-4xl w-full bg-[#08111c]/95 border border-sky-200/20 rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12">
        {/* Left Live Destination Documentary Visual */}
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[480px] bg-[#061523]">
          <img
            src={getPreviewImageForZone(activeZone.id)}
            alt={`${activeZone.name} underwater marine habitat preview`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08111c] via-[#08111c]/35 to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 space-y-1.5">
            <p className="text-xs font-mono-tabular text-sky-300">
              {activeZone.oceanRegion} · {activeZone.minDepthMeters}–{activeZone.maxDepthMeters} m ·{' '}
              {activeZone.water.temperatureCelsius} °C
            </p>
            <p className="text-base font-semibold text-white">{activeZone.name}</p>
            <p className="text-xs text-slate-200 leading-relaxed line-clamp-3">
              {activeZone.description}
            </p>
          </div>
        </div>

        {/* Right Expedition Briefing */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-teal-300 tracking-wide">
                Interactive Underwater Simulation
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                Digital Ocean Explorer
              </h1>
            </div>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Navigate eight distinct ocean habitats in real-time 3D, observe lifelike marine fauna, inspect geological and historical discoveries, and build your personal scientific expedition journal.
            </p>

            {/* Zone Selector */}
            <div className="space-y-2 pt-1">
              <label htmlFor="launch-zone-select" className="block text-xs font-medium text-slate-300">
                Select Starting Destination
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" id="launch-zone-select">
                {OCEAN_ZONES.map((zone) => {
                  const active = selectedZone === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onMouseEnter={warmViewportChunk}
                      onClick={() => setSelectedZone(zone.id)}
                      className={`text-left px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'bg-sky-600/25 border-sky-400 text-white'
                          : 'bg-slate-900/70 border-slate-700/80 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="font-medium truncate">{zone.name}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-400">
                        {zone.nominalDepthMeters} m
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Controls Primer */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs text-slate-300 border-t border-slate-800/90">
              <div className="pt-3">
                <span className="font-semibold text-slate-100 block">Move & Swim</span>
                W A S D · Space / C · Scroll Speed
              </div>
              <div className="pt-3">
                <span className="font-semibold text-slate-100 block">Look & Inspect</span>
                Drag or L Lock · Press E or Click
              </div>
              <div className="pt-3">
                <span className="font-semibold text-slate-100 block">Navigation</span>
                M Map · Tab Journal · V Sub View
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onMouseEnter={warmViewportChunk}
              onFocus={warmViewportChunk}
              onClick={() => startExploration(selectedZone)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4" />
              Enter Ocean Explorer
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                updateSettings({ prefer2DMode: true });
                startExploration(selectedZone);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              2D Field Guide Mode
            </button>

            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400 ml-auto">
              <Layers className="w-3.5 h-3.5 text-teal-400" />
              Guest Mode · Saved Locally
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
