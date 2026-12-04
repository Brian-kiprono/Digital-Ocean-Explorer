export type ZoneId =
  | 'coral-reef'
  | 'kelp-forest'
  | 'open-ocean'
  | 'shipwreck'
  | 'underwater-caves'
  | 'deep-sea'
  | 'ocean-trench'
  | 'research-station';

export type QualityPreset = 'high' | 'balanced' | 'low';
export type CameraMode = 'diver-fp' | 'sub-3p';

export type ConservationStatus =
  | 'Least Concern'
  | 'Near Threatened'
  | 'Vulnerable'
  | 'Endangered'
  | 'Critically Endangered'
  | 'Data Deficient'
  | 'Not Evaluated';

export type CreatureArchetype =
  | 'reef-fish'
  | 'angelfish'
  | 'parrotfish'
  | 'lionfish'
  | 'barracuda'
  | 'sea-turtle'
  | 'shark'
  | 'ray'
  | 'dolphin'
  | 'humpback-whale'
  | 'jellyfish'
  | 'anglerfish'
  | 'viperfish'
  | 'dumbo-octopus'
  | 'giant-isopod'
  | 'snailfish';

export interface ZoneWaterProfile {
  fogColor: string;
  fogDensity: number;
  backgroundColor: string;
  surfaceTint: string;
  ambientSkyColor: string;
  ambientGroundColor: string;
  sunColor: string;
  sunIntensity: number;
  causticStrength: number;
  particleColor: string;
  particleDensity: number;
  visibilityMeters: number;
  temperatureCelsius: number;
}

export interface ZoneLandmark {
  id: string;
  name: string;
  description: string;
  position: [number, number, number];
}

export interface OceanZone {
  id: ZoneId;
  order: number;
  name: string;
  subtitle: string;
  biome: string;
  oceanRegion: string;
  minDepthMeters: number;
  maxDepthMeters: number;
  nominalDepthMeters: number;
  description: string;
  educationalHighlight: string;
  spawnPosition: [number, number, number];
  spawnLookAt: [number, number, number];
  boundsRadius: number;
  minY: number;
  maxY: number;
  requiresDiveLight: boolean;
  water: ZoneWaterProfile;
  landmarks: ZoneLandmark[];
  heroImage?: string;
}

export interface SpeciesRecord {
  id: string;
  commonName: string;
  scientificName: string;
  taxonomy: {
    phylum: string;
    className: string;
    order: string;
    family: string;
  };
  archetype: CreatureArchetype;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  scaleMeters: number;
  habitats: ZoneId[];
  typicalDepthRange: string;
  geographicDistribution: string;
  diet: string;
  physicalCharacteristics: string;
  behavior: string;
  conservationStatus: ConservationStatus;
  conservationNotes: string;
  interestingFacts: string[];
  hasNaturalVocalization: boolean;
  vocalizationNote: string;
  scientificSource: string;
  verificationNote: string;
  imageUrl?: string;
}

export type DiscoveryCategory =
  | 'species'
  | 'geology'
  | 'historical'
  | 'bioluminescence'
  | 'research'
  | 'conservation';

export interface DiscoveryItem {
  id: string;
  title: string;
  category: DiscoveryCategory;
  zoneId: ZoneId;
  speciesId?: string;
  position: [number, number, number];
  summary: string;
  scientificContext: string;
  depthMeters: number;
}

export interface ExpeditionObjective {
  id: string;
  label: string;
  type: 'visit-zone' | 'discover-id' | 'discover-count-in-zone';
  targetZoneId?: ZoneId;
  targetDiscoveryId?: string;
  requiredCount?: number;
}

export interface ExpeditionMission {
  id: string;
  title: string;
  destinationZoneId: ZoneId;
  difficulty: 'Introductory' | 'Intermediate' | 'Deep Abyssal';
  description: string;
  scientificGoal: string;
  objectives: ExpeditionObjective[];
  guidancePosition: [number, number, number];
}

export interface SavedObservation {
  id: string;
  discoveryId: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExplorerProgress {
  schemaVersion: number;
  discoveredIds: string[];
  discoveredAt: Record<string, string>;
  visitedZones: ZoneId[];
  completedExpeditionIds: string[];
  observations: Record<string, SavedObservation>;
  maxDepthReachedMeters: number;
  totalExplorationSeconds: number;
  lastZoneId: ZoneId;
  updatedAt: string;
}

export interface UserSettings {
  quality: QualityPreset;
  mouseSensitivity: number;
  invertY: boolean;
  cameraMode: CameraMode;
  diveLightEnabled: boolean;
  reducedMotion: boolean;
  masterVolume: number;
  ambientVolume: number;
  sfxVolume: number;
  muted: boolean;
  guidedMarkersEnabled: boolean;
  showControlHints: boolean;
  prefer2DMode: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  mode: 'guest' | 'cloud';
  email?: string;
}

export interface AssetManifestEntry {
  id: string;
  category: 'image' | 'procedural-3d' | 'procedural-texture' | 'procedural-audio' | 'optional-glb';
  title: string;
  pathOrGenerator: string;
  license: string;
  authorOrOrigin: string;
  notes: string;
}
