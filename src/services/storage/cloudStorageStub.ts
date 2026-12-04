import type { ExplorerProgress, SavedObservation, ZoneId } from '../../types/ocean';

/**
 * Deterministic conflict-resolution merge for future cloud synchronization (e.g., Supabase PostgreSQL).
 * Guarantees local discoveries and field observations are never silently overwritten by an older cloud snapshot.
 */
export function mergeExplorerProgress(
  local: ExplorerProgress,
  remote: ExplorerProgress,
): ExplorerProgress {
  const discoveredSet = new Set<string>([...local.discoveredIds, ...remote.discoveredIds]);
  const discoveredAt: Record<string, string> = {};

  for (const id of discoveredSet) {
    const localTs = local.discoveredAt[id];
    const remoteTs = remote.discoveredAt[id];
    if (localTs && remoteTs) {
      discoveredAt[id] = localTs <= remoteTs ? localTs : remoteTs;
    } else {
      discoveredAt[id] = localTs || remoteTs || new Date().toISOString();
    }
  }

  const visitedZones = Array.from(
    new Set<ZoneId>([...local.visitedZones, ...remote.visitedZones]),
  );

  const completedExpeditionIds = Array.from(
    new Set<string>([...local.completedExpeditionIds, ...remote.completedExpeditionIds]),
  );

  const observations: Record<string, SavedObservation> = { ...remote.observations };
  for (const [key, localObs] of Object.entries(local.observations)) {
    const remoteObs = observations[key];
    if (!remoteObs || localObs.updatedAt >= remoteObs.updatedAt) {
      observations[key] = localObs;
    }
  }

  const newerIsLocal = local.updatedAt >= remote.updatedAt;

  return {
    schemaVersion: Math.max(local.schemaVersion, remote.schemaVersion),
    discoveredIds: Array.from(discoveredSet),
    discoveredAt,
    visitedZones,
    completedExpeditionIds,
    observations,
    maxDepthReachedMeters: Math.max(local.maxDepthReachedMeters, remote.maxDepthReachedMeters),
    totalExplorationSeconds: Math.max(local.totalExplorationSeconds, remote.totalExplorationSeconds),
    lastZoneId: newerIsLocal ? local.lastZoneId : remote.lastZoneId,
    updatedAt: new Date().toISOString(),
  };
}

export interface ICloudSyncAdapter {
  readonly isConfigured: boolean;
  pullProgress(userId: string): Promise<ExplorerProgress | null>;
  pushProgress(userId: string, progress: ExplorerProgress): Promise<void>;
}

/**
 * Future Supabase PostgreSQL adapter blueprint.
 * Remains inert until VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
 */
export class SupabaseCloudSyncAdapter implements ICloudSyncAdapter {
  get isConfigured(): boolean {
    return Boolean(
      import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
    );
  }

  async pullProgress(_userId: string): Promise<ExplorerProgress | null> {
    if (!this.isConfigured) {
      return null;
    }
    throw new Error(
      'Supabase client package is not installed in the offline-first bundle. Install @supabase/supabase-js and configure RLS policies to activate cloud sync.',
    );
  }

  async pushProgress(_userId: string, _progress: ExplorerProgress): Promise<void> {
    if (!this.isConfigured) {
      return;
    }
    throw new Error(
      'Supabase client package is not installed in the offline-first bundle. Install @supabase/supabase-js and configure RLS policies to activate cloud sync.',
    );
  }
}

export const cloudSyncAdapter = new SupabaseCloudSyncAdapter();
