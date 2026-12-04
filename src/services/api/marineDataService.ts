import { DISCOVERIES_DATA } from '../../data/discoveries/discoveriesData';
import { OCEAN_ZONES } from '../../data/environments/zones';
import { EXPEDITIONS_DATA } from '../../data/expeditions/expeditionsData';
import { SPECIES_DATABASE } from '../../data/species/speciesDatabase';
import type { DiscoveryItem, ExpeditionMission, OceanZone, SpeciesRecord, ZoneId } from '../../types/ocean';

export interface IMarineDataService {
  getZones(): OceanZone[];
  getZoneById(id: ZoneId): OceanZone | undefined;
  getAllSpecies(): SpeciesRecord[];
  getSpeciesById(id: string): SpeciesRecord | undefined;
  getDiscoveriesByZone(zoneId: ZoneId): DiscoveryItem[];
  getAllDiscoveries(): DiscoveryItem[];
  getExpeditions(): ExpeditionMission[];
}

export class LocalMarineDataService implements IMarineDataService {
  getZones(): OceanZone[] {
    return OCEAN_ZONES;
  }

  getZoneById(id: ZoneId): OceanZone | undefined {
    return OCEAN_ZONES.find((z) => z.id === id);
  }

  getAllSpecies(): SpeciesRecord[] {
    return SPECIES_DATABASE;
  }

  getSpeciesById(id: string): SpeciesRecord | undefined {
    return SPECIES_DATABASE.find((s) => s.id === id);
  }

  getDiscoveriesByZone(zoneId: ZoneId): DiscoveryItem[] {
    return DISCOVERIES_DATA.filter((d) => d.zoneId === zoneId);
  }

  getAllDiscoveries(): DiscoveryItem[] {
    return DISCOVERIES_DATA;
  }

  getExpeditions(): ExpeditionMission[] {
    return EXPEDITIONS_DATA;
  }
}

export const marineDataService = new LocalMarineDataService();
