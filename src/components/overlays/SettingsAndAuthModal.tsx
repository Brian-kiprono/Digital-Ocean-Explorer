import React from 'react';
import { X, Shield, Database, Volume2 } from 'lucide-react';
import { useExplorerStore } from '../../stores/useExplorerStore';
import type { QualityPreset } from '../../types/ocean';

export const SettingsAndAuthModal: React.FC = () => {
  const activeModal = useExplorerStore((s) => s.activeModal);
  const settings = useExplorerStore((s) => s.settings);
  const authSession = useExplorerStore((s) => s.authSession);
  const updateSettings = useExplorerStore((s) => s.updateSettings);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);

  if (activeModal !== 'settings' && activeModal !== 'account') return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-auth-title"
    >
      <div className="max-w-2xl w-full max-h-[90vh] bg-[#08111c] border border-sky-200/20 rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 id="settings-auth-title" className="text-lg font-semibold text-white">
              {activeModal === 'settings' ? 'Simulation & Audio Settings' : 'Explorer Account & Storage'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveModal(activeModal === 'settings' ? 'account' : 'settings')}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 rounded-lg"
            >
              {activeModal === 'settings' ? 'Account & Cloud' : 'Graphics & Audio'}
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-200">
          {activeModal === 'settings' ? (
            <>
              {/* Rendering Quality */}
              <section className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Rendering Quality
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'balanced', 'low'] as QualityPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateSettings({ quality: preset })}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium capitalize transition-colors ${
                        settings.quality === preset
                          ? 'bg-sky-600/25 border-sky-400 text-white'
                          : 'bg-[#0b1826] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {preset} Quality
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-400">
                  Adjusts pixel ratio, shadow maps, caustic shading, particle density, and fish school counts.
                </p>
              </section>

              {/* Controls & Accessibility */}
              <section className="space-y-3 border-t border-slate-800 pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Controls & Accessibility
                </h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="sens-slider">Look Sensitivity</label>
                    <span className="font-mono-tabular text-sky-300">
                      {settings.mouseSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    id="sens-slider"
                    type="range"
                    min={0.3}
                    max={2.4}
                    step={0.1}
                    value={settings.mouseSensitivity}
                    onChange={(e) => updateSettings({ mouseSensitivity: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </div>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Invert Vertical Look</span>
                  <input
                    type="checkbox"
                    checked={settings.invertY}
                    onChange={(e) => updateSettings({ invertY: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Show Guided Beacon Markers in 3D</span>
                  <input
                    type="checkbox"
                    checked={settings.guidedMarkersEnabled}
                    onChange={(e) => updateSettings({ guidedMarkersEnabled: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Reduced Motion (Calmer Sea Life & Transitions)</span>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Accessible 2D Field Guide Mode (Disable 3D Canvas)</span>
                  <input
                    type="checkbox"
                    checked={settings.prefer2DMode}
                    onChange={(e) => updateSettings({ prefer2DMode: e.target.checked })}
                    className="accent-sky-500 w-4 h-4"
                  />
                </label>
              </section>

              {/* Audio Mixer */}
              <section className="space-y-3 border-t border-slate-800 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5" /> Hydrophone & Sound Effects
                  </h3>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.muted}
                      onChange={(e) => updateSettings({ muted: e.target.checked })}
                      className="accent-sky-500"
                    />
                    Mute All
                  </label>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <label htmlFor="vol-master">Master Volume</label>
                    <span className="font-mono-tabular">{Math.round(settings.masterVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-master"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.masterVolume}
                    onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />

                  <div className="flex justify-between">
                    <label htmlFor="vol-amb">Underwater Ambience</label>
                    <span className="font-mono-tabular">{Math.round(settings.ambientVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-amb"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.ambientVolume}
                    onChange={(e) => updateSettings({ ambientVolume: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />

                  <div className="flex justify-between">
                    <label htmlFor="vol-sfx">Bubbles, Sonar & Cetaceans</label>
                    <span className="font-mono-tabular">{Math.round(settings.sfxVolume * 100)}%</span>
                  </div>
                  <input
                    id="vol-sfx"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                    className="w-full accent-sky-500"
                  />
                </div>
              </section>
            </>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#0b1826] border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-teal-300 text-xs font-semibold">
                  <Shield className="w-4 h-4" /> Active Session: {authSession.user.displayName}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{authSession.statusMessage}</p>
              </div>

              <div className="bg-[#0b1826] border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 text-sky-300 font-semibold">
                  <Database className="w-4 h-4" /> Future Cloud Architecture (Supabase Ready)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  This installation uses a replaceable storage and authentication abstraction:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-400">
                  <li>
                    <strong className="text-slate-200">Authentication:</strong> Guest Mode active locally; no passwords or tokens are stored in browser storage. Ready for Supabase Auth via <code className="text-sky-300">VITE_SUPABASE_URL</code> and <code className="text-sky-300">VITE_SUPABASE_ANON_KEY</code>.
                  </li>
                  <li>
                    <strong className="text-slate-200">Local Persistence:</strong> Discoveries, field observations, and visited zones persist in IndexedDB (<code className="text-sky-300">digital_ocean_explorer_v1</code>) with Zod schema validation and JSON export/import.
                  </li>
                  <li>
                    <strong className="text-slate-200">Conflict Resolution:</strong> Cloud sync adapter merges discoveries by union and resolves observation edits by latest ISO timestamp.
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
