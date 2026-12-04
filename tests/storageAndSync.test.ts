import { describe, expect, it, beforeEach } from 'vitest';
import { authProvider } from '../src/services/auth/authProvider';
import { mergeExplorerProgress } from '../src/services/storage/cloudStorageStub';
import { localStorageProvider } from '../src/services/storage/storageProvider';
import { createDefaultProgress, createDefaultSettings, sanitizeNoteInput } from '../src/services/validation/schemas';

describe('Storage, Validation, Cloud Conflict Resolution & Auth Readiness', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await localStorageProvider.clearProgress();
  });

  it('saves and loads validated progress and settings safely', async () => {
    const progress = createDefaultProgress();
    progress.discoveredIds.push('disc-reef-turtle');
    progress.discoveredAt['disc-reef-turtle'] = '2026-06-01T10:00:00.000Z';

    await localStorageProvider.saveProgress(progress);
    const loaded = await localStorageProvider.loadProgress();
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.data.discoveredIds).toContain('disc-reef-turtle');

    const settings = createDefaultSettings();
    settings.quality = 'low';
    localStorageProvider.saveSettings(settings);
    const loadedSettings = localStorageProvider.loadSettings();
    expect(loadedSettings.quality).toBe('low');
  });

  it('recovers gracefully from corrupted localStorage settings', () => {
    window.localStorage.setItem('doe_user_settings_v1', '{invalid-json');
    const settings = localStorageProvider.loadSettings();
    expect(settings.mouseSensitivity).toBe(1.0);
  });

  it('exports and validates imported JSON archives with Zod', () => {
    const progress = createDefaultProgress();
    progress.discoveredIds.push('disc-deep-angler');
    const settings = createDefaultSettings();
    const exported = localStorageProvider.exportAllData(progress, settings);

    const parsed = localStorageProvider.parseImportedData(exported);
    expect(parsed.progress.discoveredIds).toContain('disc-deep-angler');

    expect(() => localStorageProvider.parseImportedData('{"bad": true}')).toThrow();
  });

  it('merges local and remote progress without losing discoveries or newer notes', () => {
    const local = createDefaultProgress();
    local.discoveredIds = ['disc-reef-turtle'];
    local.discoveredAt = { 'disc-reef-turtle': '2026-06-01T09:00:00.000Z' };
    local.observations = {
      'disc-reef-turtle': {
        id: 'obs-1',
        discoveryId: 'disc-reef-turtle',
        note: 'Newer local field note',
        createdAt: '2026-06-01T09:00:00.000Z',
        updatedAt: '2026-06-02T12:00:00.000Z',
      },
    };
    local.maxDepthReachedMeters = 45;

    const remote = createDefaultProgress();
    remote.discoveredIds = ['disc-reef-turtle', 'disc-deep-angler'];
    remote.discoveredAt = {
      'disc-reef-turtle': '2026-06-01T10:00:00.000Z',
      'disc-deep-angler': '2026-06-01T11:00:00.000Z',
    };
    remote.observations = {
      'disc-reef-turtle': {
        id: 'obs-1',
        discoveryId: 'disc-reef-turtle',
        note: 'Older cloud note',
        createdAt: '2026-06-01T09:00:00.000Z',
        updatedAt: '2026-06-01T10:00:00.000Z',
      },
    };
    remote.maxDepthReachedMeters = 1620;

    const merged = mergeExplorerProgress(local, remote);
    expect(merged.discoveredIds).toEqual(['disc-reef-turtle', 'disc-deep-angler']);
    expect(merged.discoveredAt['disc-reef-turtle']).toBe('2026-06-01T09:00:00.000Z');
    expect(merged.observations['disc-reef-turtle'].note).toBe('Newer local field note');
    expect(merged.maxDepthReachedMeters).toBe(1620);
  });

  it('sanitizes HTML angle brackets from user observation input and keeps honest guest auth', async () => {
    expect(sanitizeNoteInput('<script>alert(1)</script>Coral observation')).toBe(
      'scriptalert(1)/scriptCoral observation',
    );
    const session = authProvider.getSession();
    expect(session.mode).toBe('guest');
    expect(session.isAuthenticated).toBe(false);
    await expect(authProvider.signInWithEmail('a@b.com', 'pw')).rejects.toThrow();
  });
});
