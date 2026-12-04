import { create } from 'zustand';
import { DISCOVERY_MAP } from '../data/discoveries/discoveriesData';
import { ZONE_MAP } from '../data/environments/zones';
import { EXPEDITIONS_DATA } from '../data/expeditions/expeditionsData';
import { authProvider, type AuthSessionState } from '../services/auth/authProvider';
import { oceanAudioEngine } from '../services/audio/oceanAudioEngine';
import { localStorageProvider } from '../services/storage/storageProvider';
import { createDefaultProgress, createDefaultSettings, sanitizeNoteInput } from '../services/validation/schemas';
import type {
  DiscoveryItem,
  ExplorerProgress,
  UserSettings,
  ZoneId,
} from '../types/ocean';

export type ActiveModal = 'none' | 'map' | 'journal' | 'expeditions' | 'settings' | 'account' | 'species' | 'pause';

export interface TargetInspection {
  discoveryId: string;
  title: string;
  speciesId?: string;
  distanceMeters: number;
}

export interface DiscoveryToast {
  id: string;
  title: string;
  subtitle: string;
}

export interface ExplorerStoreState {
  started: boolean;
  isHydrated: boolean;
  storageNotice: string | null;
  currentZoneId: ZoneId;
  zoneLoadingProgress: number;
  isZoneLoading: boolean;
  liveDepthMeters: number;
  livePosition: [number, number, number];
  hudCollapsed: boolean;
  activeModal: ActiveModal;
  selectedSpeciesId: string | null;
  selectedDiscoveryId: string | null;
  activeExpeditionId: string | null;
  targetPrompt: TargetInspection | null;
  guidanceHint: { distanceMeters: number; directionLabel: string } | null;
  pointerLocked: boolean;
  toast: DiscoveryToast | null;
  webglError: string | null;
  resetAnchorNonce: number;

  settings: UserSettings;
  progress: ExplorerProgress;
  authSession: AuthSessionState;

  // Actions
  hydrate: () => Promise<void>;
  startExploration: (initialZone?: ZoneId) => void;
  navigateToZone: (zoneId: ZoneId) => void;
  setZoneLoading: (loading: boolean, progress?: number) => void;
  updateTelemetry: (
    depthMeters: number,
    position: [number, number, number],
    guidance?: { distanceMeters: number; directionLabel: string } | null,
  ) => void;
  setPointerLocked: (locked: boolean) => void;
  setTargetPrompt: (target: TargetInspection | null) => void;
  triggerDiscovery: (discoveryId: string) => void;
  saveObservationNote: (discoveryId: string, note: string) => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  setActiveModal: (modal: ActiveModal) => void;
  openSpeciesDetail: (speciesId: string, discoveryId?: string) => void;
  setActiveExpedition: (expeditionId: string | null) => void;
  toggleHudCollapsed: () => void;
  requestResetAnchor: () => void;
  setWebglError: (err: string | null) => void;
  dismissToast: () => void;
  exportProgressJson: () => string;
  importProgressJson: (rawJson: string) => { ok: boolean; message: string };
  resetAllProgress: () => Promise<void>;
}

function evaluateCompletedExpeditions(progress: ExplorerProgress): string[] {
  const discoveredSet = new Set(progress.discoveredIds);
  const visitedSet = new Set(progress.visitedZones);
  const completed: string[] = [];

  for (const exp of EXPEDITIONS_DATA) {
    const allDone = exp.objectives.every((obj) => {
      if (obj.type === 'visit-zone' && obj.targetZoneId) {
        return visitedSet.has(obj.targetZoneId);
      }
      if (obj.type === 'discover-id' && obj.targetDiscoveryId) {
        return discoveredSet.has(obj.targetDiscoveryId);
      }
      if (obj.type === 'discover-count-in-zone' && obj.targetZoneId) {
        const count = progress.discoveredIds.filter(
          (id) => DISCOVERY_MAP[id]?.zoneId === obj.targetZoneId,
        ).length;
        return count >= (obj.requiredCount ?? 1);
      }
      return false;
    });
    if (allDone) {
      completed.push(exp.id);
    }
  }
  return completed;
}

export const useExplorerStore = create<ExplorerStoreState>((set, get) => ({
  started: false,
  isHydrated: false,
  storageNotice: null,
  currentZoneId: 'coral-reef',
  zoneLoadingProgress: 100,
  isZoneLoading: false,
  liveDepthMeters: 12,
  livePosition: [0, 7.5, 22],
  hudCollapsed: false,
  activeModal: 'none',
  selectedSpeciesId: null,
  selectedDiscoveryId: null,
  activeExpeditionId: 'exp-coral-survey',
  targetPrompt: null,
  guidanceHint: null,
  pointerLocked: false,
  toast: null,
  webglError: null,
  resetAnchorNonce: 0,

  settings: createDefaultSettings(),
  progress: createDefaultProgress(),
  authSession: authProvider.getSession(),

  hydrate: async () => {
    const settings = localStorageProvider.loadSettings();
    const loaded = await localStorageProvider.loadProgress();
    const completed = evaluateCompletedExpeditions(loaded.data);
    const hydratedProgress: ExplorerProgress = {
      ...loaded.data,
      completedExpeditionIds: completed,
    };
    const zone = ZONE_MAP[hydratedProgress.lastZoneId] ?? ZONE_MAP['coral-reef'];

    set({
      isHydrated: true,
      settings,
      progress: hydratedProgress,
      currentZoneId: zone.id,
      liveDepthMeters: zone.nominalDepthMeters,
      livePosition: zone.spawnPosition,
      storageNotice: loaded.recoveredFromCorruption ? (loaded.error ?? null) : null,
      authSession: authProvider.getSession(),
    });
  },

  startExploration: (initialZone) => {
    const { settings, currentZoneId } = get();
    oceanAudioEngine.initOnUserGesture(settings);
    const targetZone = initialZone ?? currentZoneId;
    set({ started: true, activeModal: 'none' });
    if (initialZone && initialZone !== currentZoneId) {
      get().navigateToZone(targetZone);
    } else {
      get().navigateToZone(targetZone);
    }
  },

  navigateToZone: (zoneId) => {
    const zone = ZONE_MAP[zoneId];
    if (!zone) return;
    const prev = get().progress;
    const visitedZones = prev.visitedZones.includes(zoneId)
      ? prev.visitedZones
      : [...prev.visitedZones, zoneId];

    const updatedProgress: ExplorerProgress = {
      ...prev,
      visitedZones,
      lastZoneId: zoneId,
      maxDepthReachedMeters: Math.max(prev.maxDepthReachedMeters, zone.nominalDepthMeters),
      updatedAt: new Date().toISOString(),
    };
    updatedProgress.completedExpeditionIds = evaluateCompletedExpeditions(updatedProgress);

    oceanAudioEngine.updateZoneDepth(zoneId, zone.nominalDepthMeters);
    void localStorageProvider.saveProgress(updatedProgress);

    set({
      currentZoneId: zoneId,
      liveDepthMeters: zone.nominalDepthMeters,
      livePosition: zone.spawnPosition,
      progress: updatedProgress,
      activeModal: 'none',
      targetPrompt: null,
    });
  },

  setZoneLoading: (loading, progress = 100) => {
    set({ isZoneLoading: loading, zoneLoadingProgress: progress });
  },

  updateTelemetry: (depthMeters, position, guidance = null) => {
    const prevDepth = get().liveDepthMeters;
    const prevGuide = get().guidanceHint;
    const progress = get().progress;
    const roundedDepth = Math.round(depthMeters * 10) / 10;

    const guideUnchanged =
      (prevGuide === null && guidance === null) ||
      (prevGuide !== null &&
        guidance !== null &&
        prevGuide.directionLabel === guidance.directionLabel &&
        Math.abs(prevGuide.distanceMeters - guidance.distanceMeters) < 1);

    if (
      guideUnchanged &&
      Math.abs(prevDepth - roundedDepth) < 0.1 &&
      Math.abs(get().livePosition[0] - position[0]) < 0.25 &&
      Math.abs(get().livePosition[2] - position[2]) < 0.25
    ) {
      return;
    }

    if (roundedDepth > progress.maxDepthReachedMeters) {
      const updated = {
        ...progress,
        maxDepthReachedMeters: roundedDepth,
        updatedAt: new Date().toISOString(),
      };
      set({ liveDepthMeters: roundedDepth, livePosition: position, guidanceHint: guidance, progress: updated });
    } else {
      set({ liveDepthMeters: roundedDepth, livePosition: position, guidanceHint: guidance });
    }
  },

  setPointerLocked: (locked) => {
    set({ pointerLocked: locked });
  },

  setTargetPrompt: (target) => {
    const prev = get().targetPrompt;
    if (
      prev?.discoveryId === target?.discoveryId &&
      Math.abs((prev?.distanceMeters ?? 0) - (target?.distanceMeters ?? 0)) < 0.5
    ) {
      return;
    }
    set({ targetPrompt: target });
  },

  triggerDiscovery: (discoveryId) => {
    const discovery: DiscoveryItem | undefined = DISCOVERY_MAP[discoveryId];
    if (!discovery) return;

    const prev = get().progress;
    const isNew = !prev.discoveredIds.includes(discoveryId);

    if (isNew) {
      const now = new Date().toISOString();
      const updated: ExplorerProgress = {
        ...prev,
        discoveredIds: [...prev.discoveredIds, discoveryId],
        discoveredAt: { ...prev.discoveredAt, [discoveryId]: now },
        maxDepthReachedMeters: Math.max(prev.maxDepthReachedMeters, discovery.depthMeters),
        updatedAt: now,
      };
      updated.completedExpeditionIds = evaluateCompletedExpeditions(updated);

      void localStorageProvider.saveProgress(updated);
      oceanAudioEngine.playDiscoveryChime();
      if (discovery.speciesId) {
        oceanAudioEngine.playCetaceanCall(discovery.speciesId);
      }

      set({
        progress: updated,
        toast: {
          id: discoveryId,
          title: `Discovered: ${discovery.title}`,
          subtitle: discovery.summary,
        },
      });

      window.setTimeout(() => {
        if (get().toast?.id === discoveryId) {
          set({ toast: null });
        }
      }, 4500);
    } else {
      // Already discovered — open inspection details directly
      if (discovery.speciesId) {
        get().openSpeciesDetail(discovery.speciesId, discovery.id);
      } else {
        set({
          selectedDiscoveryId: discovery.id,
          selectedSpeciesId: null,
          activeModal: 'species',
        });
      }
    }
  },

  saveObservationNote: (discoveryId, note) => {
    const clean = sanitizeNoteInput(note);
    const prev = get().progress;
    const now = new Date().toISOString();
    const existing = prev.observations[discoveryId];

    const updated: ExplorerProgress = {
      ...prev,
      observations: {
        ...prev.observations,
        [discoveryId]: {
          id: existing?.id ?? `obs-${discoveryId}`,
          discoveryId,
          note: clean,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        },
      },
      updatedAt: now,
    };

    void localStorageProvider.saveProgress(updated);
    set({ progress: updated });
  },

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    localStorageProvider.saveSettings(next);
    oceanAudioEngine.applySettings(next);
    set({ settings: next });
  },

  setActiveModal: (modal) => {
    set({ activeModal: modal });
  },

  openSpeciesDetail: (speciesId, discoveryId) => {
    set({
      selectedSpeciesId: speciesId,
      selectedDiscoveryId: discoveryId ?? null,
      activeModal: 'species',
    });
  },

  setActiveExpedition: (expeditionId) => {
    set({ activeExpeditionId: expeditionId });
  },

  toggleHudCollapsed: () => {
    set((s) => ({ hudCollapsed: !s.hudCollapsed }));
  },

  requestResetAnchor: () => {
    set((s) => ({ resetAnchorNonce: s.resetAnchorNonce + 1 }));
  },

  setWebglError: (err) => {
    set({ webglError: err });
  },

  dismissToast: () => {
    set({ toast: null });
  },

  exportProgressJson: () => {
    const { progress, settings } = get();
    return localStorageProvider.exportAllData(progress, settings);
  },

  importProgressJson: (rawJson) => {
    try {
      const parsed = localStorageProvider.parseImportedData(rawJson);
      const completed = evaluateCompletedExpeditions(parsed.progress);
      const nextProgress: ExplorerProgress = {
        ...parsed.progress,
        completedExpeditionIds: completed,
        updatedAt: new Date().toISOString(),
      };
      void localStorageProvider.saveProgress(nextProgress);

      const nextSettings = parsed.settings ?? get().settings;
      if (parsed.settings) {
        localStorageProvider.saveSettings(nextSettings);
        oceanAudioEngine.applySettings(nextSettings);
      }

      set({ progress: nextProgress, settings: nextSettings });
      return { ok: true, message: `Imported ${nextProgress.discoveredIds.length} discoveries.` };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to import expedition archive.',
      };
    }
  },

  resetAllProgress: async () => {
    await localStorageProvider.clearProgress();
    const fresh = createDefaultProgress();
    await localStorageProvider.saveProgress(fresh);
    set({
      progress: fresh,
      currentZoneId: 'coral-reef',
      liveDepthMeters: ZONE_MAP['coral-reef'].nominalDepthMeters,
      livePosition: ZONE_MAP['coral-reef'].spawnPosition,
      toast: null,
    });
  },
}));
