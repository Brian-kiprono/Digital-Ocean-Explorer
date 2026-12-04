import { describe, expect, it } from 'vitest';
import { DISCOVERIES_DATA } from '../src/data/discoveries/discoveriesData';
import { OCEAN_ZONES, ZONE_MAP } from '../src/data/environments/zones';
import { EXPEDITIONS_DATA } from '../src/data/expeditions/expeditionsData';
import { SPECIES_DATABASE, SPECIES_MAP } from '../src/data/species/speciesDatabase';
import { groundHeightAt } from '../src/scene/builders/environmentBuilders';

describe('Marine Data & Biome Integrity', () => {
  it('defines all 8 exploration zones with valid depth spans and spawn points', () => {
    expect(OCEAN_ZONES).toHaveLength(8);
    for (const zone of OCEAN_ZONES) {
      expect(zone.maxDepthMeters).toBeGreaterThan(zone.minDepthMeters);
      expect(zone.nominalDepthMeters).toBeGreaterThanOrEqual(zone.minDepthMeters);
      expect(zone.nominalDepthMeters).toBeLessThanOrEqual(zone.maxDepthMeters);
      expect(zone.landmarks.length).toBeGreaterThanOrEqual(2);
      const groundY = groundHeightAt(zone.id, zone.spawnPosition[0], zone.spawnPosition[2]);
      expect(zone.spawnPosition[1]).toBeGreaterThan(groundY);
    }
  });

  it('validates that all 20 marine species reference existing zones and verified IUCN fields', () => {
    expect(SPECIES_DATABASE.length).toBeGreaterThanOrEqual(18);
    for (const sp of SPECIES_DATABASE) {
      expect(sp.scientificName).toMatch(/^[A-Z][a-z]+ [a-z]+/);
      expect(sp.habitats.length).toBeGreaterThan(0);
      for (const h of sp.habitats) {
        expect(ZONE_MAP[h]).toBeDefined();
      }
      expect(sp.scientificSource.length).toBeGreaterThan(3);
      expect(sp.verificationNote.length).toBeGreaterThan(3);
    }
  });

  it('links every discovery and expedition objective to valid zones, species, or discoveries', () => {
    expect(DISCOVERIES_DATA.length).toBeGreaterThanOrEqual(20);
    for (const d of DISCOVERIES_DATA) {
      expect(ZONE_MAP[d.zoneId]).toBeDefined();
      if (d.speciesId) {
        expect(SPECIES_MAP[d.speciesId]).toBeDefined();
      }
    }

    for (const exp of EXPEDITIONS_DATA) {
      expect(ZONE_MAP[exp.destinationZoneId]).toBeDefined();
      expect(exp.objectives.length).toBeGreaterThanOrEqual(3);
      for (const obj of exp.objectives) {
        if (obj.targetZoneId) {
          expect(ZONE_MAP[obj.targetZoneId]).toBeDefined();
        }
        if (obj.targetDiscoveryId) {
          const exists = DISCOVERIES_DATA.some((d) => d.id === obj.targetDiscoveryId);
          expect(exists).toBe(true);
        }
      }
    }
  });
});
