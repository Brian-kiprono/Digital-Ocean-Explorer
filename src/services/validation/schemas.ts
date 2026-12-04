import { z } from 'zod';
import type { ExplorerProgress, UserSettings, ZoneId } from '../../types/ocean';

export const ZONE_IDS: [ZoneId, ...ZoneId[]] = [
  'coral-reef',
  'kelp-forest',
  'open-ocean',
  'shipwreck',
  'underwater-caves',
  'deep-sea',
  'ocean-trench',
  'research-station',
];

export const ZoneIdSchema = z.enum(ZONE_IDS);

export const SavedObservationSchema = z.object({
  id: z.string().min(1).max(120),
  discoveryId: z.string().min(1).max(120),
  note: z.string().max(2000),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ExplorerProgressSchema = z.object({
  schemaVersion: z.number().int().min(1),
  discoveredIds: z.array(z.string().min(1).max(120)),
  discoveredAt: z.record(z.string(), z.string()),
  visitedZones: z.array(ZoneIdSchema),
  completedExpeditionIds: z.array(z.string().min(1).max(120)),
  observations: z.record(z.string(), SavedObservationSchema),
  maxDepthReachedMeters: z.number().min(0).max(12000),
  totalExplorationSeconds: z.number().min(0),
  lastZoneId: ZoneIdSchema,
  updatedAt: z.string(),
});

export const UserSettingsSchema = z.object({
  quality: z.enum(['high', 'balanced', 'low']),
  mouseSensitivity: z.number().min(0.2).max(2.5),
  invertY: z.boolean(),
  cameraMode: z.enum(['diver-fp', 'sub-3p']),
  diveLightEnabled: z.boolean(),
  reducedMotion: z.boolean(),
  masterVolume: z.number().min(0).max(1),
  ambientVolume: z.number().min(0).max(1),
  sfxVolume: z.number().min(0).max(1),
  muted: z.boolean(),
  guidedMarkersEnabled: z.boolean(),
  showControlHints: z.boolean(),
  prefer2DMode: z.boolean(),
});

export const ExportPayloadSchema = z.object({
  application: z.literal('Digital Ocean Explorer'),
  exportedAt: z.string(),
  schemaVersion: z.number().int().min(1),
  progress: ExplorerProgressSchema,
  settings: UserSettingsSchema.optional(),
});

export function createDefaultProgress(): ExplorerProgress {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    discoveredIds: [],
    discoveredAt: {},
    visitedZones: ['coral-reef'],
    completedExpeditionIds: [],
    observations: {},
    maxDepthReachedMeters: 12,
    totalExplorationSeconds: 0,
    lastZoneId: 'coral-reef',
    updatedAt: now,
  };
}

export function detectDefaultQuality(): 'high' | 'balanced' | 'low' {
  if (typeof window === 'undefined') return 'balanced';
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 4;
  if (isTouch && cores <= 4) return 'low';
  if (isTouch || cores <= 8) return 'balanced';
  return 'high';
}

export function createDefaultSettings(): UserSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  return {
    quality: detectDefaultQuality(),
    mouseSensitivity: 1.0,
    invertY: false,
    cameraMode: 'diver-fp',
    diveLightEnabled: false,
    reducedMotion: prefersReduced,
    masterVolume: 0.6,
    ambientVolume: 0.65,
    sfxVolume: 0.75,
    muted: false,
    guidedMarkersEnabled: true,
    showControlHints: true,
    prefer2DMode: false,
  };
}

export function sanitizeNoteInput(raw: string): string {
  return raw.replace(/[<>]/g, '').trim().slice(0, 2000);
}
