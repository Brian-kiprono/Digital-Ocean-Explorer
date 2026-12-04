import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  Flashlight,
  Map as MapIcon,
  BookOpen,
  Flag,
  Settings,
  User,
  Volume2,
  VolumeX,
  RotateCcw,
  Eye,
  ArrowUp,
  ArrowDown,
  Scan,
  Crosshair,
  HelpCircle,
} from 'lucide-react';
import { OCEAN_ZONES, ZONE_MAP } from '../../data/environments/zones';
import { EXPEDITIONS_DATA } from '../../data/expeditions/expeditionsData';
import type { OceanEngine } from '../../scene/OceanEngine';
import { useExplorerStore } from '../../stores/useExplorerStore';

export const ExplorationHud: React.FC<{
  engineRef: React.MutableRefObject<OceanEngine | null>;
}> = ({ engineRef }) => {
  const started = useExplorerStore((s) => s.started);
  const currentZoneId = useExplorerStore((s) => s.currentZoneId);
  const liveDepthMeters = useExplorerStore((s) => s.liveDepthMeters);
  const hudCollapsed = useExplorerStore((s) => s.hudCollapsed);
  const targetPrompt = useExplorerStore((s) => s.targetPrompt);
  const toast = useExplorerStore((s) => s.toast);
  const activeExpeditionId = useExplorerStore((s) => s.activeExpeditionId);
  const progress = useExplorerStore((s) => s.progress);
  const settings = useExplorerStore((s) => s.settings);
  const isZoneLoading = useExplorerStore((s) => s.isZoneLoading);
  const guidanceHint = useExplorerStore((s) => s.guidanceHint);
  const pointerLocked = useExplorerStore((s) => s.pointerLocked);

  const navigateToZone = useExplorerStore((s) => s.navigateToZone);
  const setActiveModal = useExplorerStore((s) => s.setActiveModal);
  const updateSettings = useExplorerStore((s) => s.updateSettings);
  const toggleHudCollapsed = useExplorerStore((s) => s.toggleHudCollapsed);
  const requestResetAnchor = useExplorerStore((s) => s.requestResetAnchor);
  const triggerDiscovery = useExplorerStore((s) => s.triggerDiscovery);
  const dismissToast = useExplorerStore((s) => s.dismissToast);

  const zone = ZONE_MAP[currentZoneId];
  const pressureAtm = (1 + liveDepthMeters / 10).toFixed(1);
  const activeExp = EXPEDITIONS_DATA.find((e) => e.id === activeExpeditionId);

  // Virtual touch joystick & quick controls card state
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showHelpCard, setShowHelpCard] = useState(false);

  if (!started) return null;

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 14;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const nx = (Math.cos(angle) * clamped) / maxR;
    const ny = (Math.sin(angle) * clamped) / maxR;
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
    engineRef.current?.setTouchMove(nx, -ny);
  };

  const handleJoyEnd = () => {
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setTouchMove(0, 0);
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between">
      {/* Top 3-Zone Header Bar */}
      <header className="pointer-events-auto w-full bg-[#08111c]/90 border-b border-sky-200/15 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-4 min-w-0">
          <span className="font-display text-sm sm:text-base font-bold text-white whitespace-nowrap shrink-0">
            Digital Ocean Explorer
          </span>
          <span className="hidden lg:inline text-xs font-mono-tabular text-slate-300 truncate">
            {zone.name} · {liveDepthMeters.toFixed(1)} m · {pressureAtm} atm · {zone.water.temperatureCelsius} °C (Simulated)
          </span>
        </div>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-300" aria-label="Explorer Tools">
          <button
            type="button"
            onClick={() => setActiveModal('map')}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <MapIcon className="w-3.5 h-3.5 text-sky-400" />
            Map (M)
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('journal')}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-teal-400" />
            Journal ({progress.discoveredIds.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('expeditions')}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Flag className="w-3.5 h-3.5 text-amber-400" />
            Expeditions
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('settings')}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5 text-slate-400" />
            Settings
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModal('account')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <User className="w-3.5 h-3.5 text-sky-400" />
            Guest Mode
          </button>
        </div>
      </header>

      {/* Compact Mobile Telemetry Strip + Active Expedition Hint */}
      <div className="px-4 pt-2 flex items-start justify-between gap-4">
        <div className="lg:hidden bg-[#08111c]/88 border border-sky-200/15 rounded-lg px-3 py-1.5 text-[11px] font-mono-tabular text-slate-200 pointer-events-auto">
          {zone.name} · {liveDepthMeters.toFixed(1)} m · {pressureAtm} atm
        </div>

        {activeExp && !hudCollapsed && (
          <button
            type="button"
            onClick={() => setActiveModal('expeditions')}
            className="hidden sm:block ml-auto pointer-events-auto text-left bg-[#08111c]/88 hover:bg-[#0d1c2e] border border-sky-200/15 rounded-lg px-3.5 py-2 max-w-xs transition-colors"
          >
            <p className="text-[11px] font-medium text-teal-300">Active Expedition</p>
            <p className="text-xs font-semibold text-white truncate">{activeExp.title}</p>
            {guidanceHint && !settings.prefer2DMode && (
              <p className="text-[11px] font-mono-tabular text-sky-300 mt-0.5">
                Target: {guidanceHint.directionLabel} · {guidanceHint.distanceMeters} m
              </p>
            )}
          </button>
        )}
      </div>

      {/* Center Reticle & Contextual Inspection Prompt */}
      <div className="flex-1 relative flex items-center justify-center">
        {!settings.prefer2DMode && (
          <div
            aria-hidden="true"
            className={`w-3 h-3 rounded-full border transition-transform duration-150 ${
              targetPrompt
                ? 'border-sky-300 scale-150 bg-sky-400/20'
                : 'border-white/35 scale-100'
            }`}
          />
        )}

        {targetPrompt && (
          <div className="absolute bottom-28 sm:bottom-32 pointer-events-auto">
            <button
              type="button"
              onClick={() => triggerDiscovery(targetPrompt.discoveryId)}
              className="px-4 py-2 bg-[#08111c]/95 hover:bg-[#0d1c2e] border border-sky-400/50 rounded-lg text-xs text-white shadow-lg flex items-center gap-2 transition-colors"
            >
              <Scan className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-semibold">{targetPrompt.title}</span>
              <span className="text-slate-400 font-mono-tabular">
                {targetPrompt.distanceMeters.toFixed(1)} m · Press E or Click
              </span>
            </button>
          </div>
        )}

        {/* Unobtrusive Discovery Notification Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-4 left-1/2 -translate-x-1/2 pointer-events-auto max-w-md w-[90vw] bg-[#08111c]/95 border border-teal-400/40 rounded-xl px-4 py-3 shadow-xl flex items-start justify-between gap-3"
          >
            <div>
              <p className="text-xs font-semibold text-teal-300">{toast.title}</p>
              <p className="text-xs text-slate-300 mt-0.5">{toast.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              className="text-xs text-slate-400 hover:text-white px-2 py-1"
              aria-label="Dismiss notification"
            >
              Close
            </button>
          </div>
        )}

        {/* Zone Loading Indicator */}
        {isZoneLoading && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-[#08111c]/95 border border-sky-200/20 rounded-lg px-4 py-2 text-xs text-sky-200">
            Loading environment...
          </div>
        )}
      </div>

      {/* Touch Controls (Mobile / Tablet) */}
      {!settings.prefer2DMode && !hudCollapsed && (
        <div className="md:hidden px-4 pb-2 flex items-end justify-between pointer-events-none">
          {/* Left Virtual Joystick */}
          <div
            ref={joyRef}
            className="pointer-events-auto relative w-24 h-24 rounded-full bg-[#08111c]/80 border border-sky-200/25 touch-none flex items-center justify-center"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) handleJoyMove(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (t) handleJoyMove(t.clientX, t.clientY);
            }}
            onTouchEnd={handleJoyEnd}
            onTouchCancel={handleJoyEnd}
            aria-label="Movement joystick"
          >
            <div
              className="w-9 h-9 rounded-full bg-sky-500/80 border border-sky-200"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Right Ascend / Descend / Scan */}
          <div className="pointer-events-auto flex flex-col gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setTouchVertical(1)}
                onTouchEnd={() => engineRef.current?.setTouchVertical(0)}
                onMouseDown={() => engineRef.current?.setTouchVertical(1)}
                onMouseUp={() => engineRef.current?.setTouchVertical(0)}
                className="w-11 h-11 rounded-lg bg-[#08111c]/90 border border-sky-200/25 flex items-center justify-center text-white"
                aria-label="Ascend"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <button
                type="button"
                onTouchStart={() => engineRef.current?.setTouchVertical(-1)}
                onTouchEnd={() => engineRef.current?.setTouchVertical(0)}
                onMouseDown={() => engineRef.current?.setTouchVertical(-1)}
                onMouseUp={() => engineRef.current?.setTouchVertical(0)}
                className="w-11 h-11 rounded-lg bg-[#08111c]/90 border border-sky-200/25 flex items-center justify-center text-white"
                aria-label="Descend"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.triggerActiveTarget()}
              disabled={!targetPrompt}
              className="h-11 px-3 rounded-lg bg-sky-600 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Scan className="w-4 h-4" />
              Inspect
            </button>
          </div>
        </div>
      )}

      {/* Quick Controls Reference Popover */}
      {showHelpCard && (
        <div className="pointer-events-auto mx-auto mb-2 max-w-md w-[92vw] bg-[#08111c]/95 border border-sky-200/20 rounded-xl p-4 text-xs text-slate-300 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-white">Navigation & Controls</span>
            <button
              type="button"
              onClick={() => setShowHelpCard(false)}
              className="text-slate-400 hover:text-white px-1.5 py-0.5"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono-tabular text-[11px]">
            <div><span className="text-sky-300">W A S D</span> · Swim</div>
            <div><span className="text-sky-300">Space / C</span> · Ascend / Dive</div>
            <div><span className="text-sky-300">Drag / L</span> · Look / Lock Mouse</div>
            <div><span className="text-sky-300">Wheel</span> · Adjust Swim Speed</div>
            <div><span className="text-sky-300">E / Click</span> · Inspect Target</div>
            <div><span className="text-sky-300">V / F</span> · Sub View / Light</div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (Three.js Skill §5) */}
      <div className="pb-3 px-3 flex flex-col items-center">
        <button
          type="button"
          onClick={toggleHudCollapsed}
          className="pointer-events-auto mb-1 px-3 py-1 bg-[#08111c]/90 hover:bg-[#0d1c2e] border border-sky-200/20 rounded-t-lg text-[11px] font-medium text-slate-300 flex items-center gap-1 transition-colors"
          aria-expanded={!hudCollapsed}
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> Show Controls (H)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> Hide Controls (H)
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="pointer-events-auto max-w-[96vw] w-fit bg-[#08111c]/92 border border-sky-200/20 rounded-xl px-3 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-2">
            {/* Zone Quick Switcher */}
            <div className="flex items-center gap-1 overflow-x-auto max-w-[85vw] sm:max-w-[500px] pb-0.5">
              {OCEAN_ZONES.map((z) => {
                const active = z.id === currentZoneId;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => navigateToZone(z.id)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                    }`}
                  >
                    {z.name}
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block h-5 w-px bg-slate-700/80" />

            {/* Simulation & Equipment Actions */}
            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    cameraMode: settings.cameraMode === 'diver-fp' ? 'sub-3p' : 'diver-fp',
                  })
                }
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title="Switch Diver First-Person or Submersible Third-Person (V)"
              >
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                {settings.cameraMode === 'diver-fp' ? 'Diver View' : 'Submersible'}
              </button>

              {!settings.prefer2DMode && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.togglePointerLock()}
                  className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                    pointerLocked
                      ? 'bg-sky-600/25 border-sky-400 text-sky-200'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                  title="Toggle Free Mouse Look (L)"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  {pointerLocked ? 'Mouse Locked' : 'Free Look'}
                </button>
              )}

              <button
                type="button"
                onClick={() => updateSettings({ diveLightEnabled: !settings.diveLightEnabled })}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  settings.diveLightEnabled || zone.requiresDiveLight
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
                title="Toggle Dive Lamp (F)"
              >
                <Flashlight className="w-3.5 h-3.5" />
                Light
              </button>

              <button
                type="button"
                onClick={requestResetAnchor}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                title="Return to safe zone anchor"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ muted: !settings.muted })}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {settings.muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-teal-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowHelpCard((v) => !v)}
                className="px-2 py-1.5 rounded-md text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 inline-flex items-center whitespace-nowrap shrink-0"
                aria-label="Controls help"
                title="Keyboard & mouse controls"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>

              {/* Mobile quick access to Map & Journal */}
              <button
                type="button"
                onClick={() => setActiveModal('map')}
                className="md:hidden px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 text-slate-200 border border-slate-700 inline-flex items-center gap-1"
              >
                <Compass className="w-3.5 h-3.5 text-sky-400" />
                Map
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('journal')}
                className="md:hidden px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-900 text-slate-200 border border-slate-700 inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-400" />
                Journal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
