import type { ExpeditionMission } from '../../types/ocean';

export const EXPEDITIONS_DATA: ExpeditionMission[] = [
  {
    id: 'exp-coral-survey',
    title: 'Tropical Reef Biodiversity Survey',
    destinationZoneId: 'coral-reef',
    difficulty: 'Introductory',
    description:
      'Document key mutualistic relationships and endangered grazers across the sunlit carbonate reef shelf.',
    scientificGoal: 'Understand how symbiosis and herbivory maintain coral reef resilience.',
    guidancePosition: [11, 4.2, 5.5],
    objectives: [
      { id: 'obj-cr-visit', label: 'Dive into the Tropical Coral Reef', type: 'visit-zone', targetZoneId: 'coral-reef' },
      { id: 'obj-cr-clown', label: 'Inspect Anemone-Clownfish Symbiosis', type: 'discover-id', targetDiscoveryId: 'disc-reef-clownfish' },
      { id: 'obj-cr-turtle', label: 'Document the Green Sea Turtle', type: 'discover-id', targetDiscoveryId: 'disc-reef-turtle' },
      { id: 'obj-cr-count', label: 'Log 3 Coral Reef discoveries', type: 'discover-count-in-zone', targetZoneId: 'coral-reef', requiredCount: 3 },
    ],
  },
  {
    id: 'exp-kelp-canopy',
    title: 'Temperate Kelp Canopy Transect',
    destinationZoneId: 'kelp-forest',
    difficulty: 'Introductory',
    description:
      'Navigate towering Macrocystis fronds to observe coastal upwelling rays and sharks.',
    scientificGoal: 'Observe stratified vertical habitats inside cold-water kelp forests.',
    guidancePosition: [-8, 4.2, 5],
    objectives: [
      { id: 'obj-kf-visit', label: 'Enter the Temperate Kelp Forest', type: 'visit-zone', targetZoneId: 'kelp-forest' },
      { id: 'obj-kf-canopy', label: 'Survey Macrocystis Canopy Architecture', type: 'discover-id', targetDiscoveryId: 'disc-kelp-canopy' },
      { id: 'obj-kf-ray', label: 'Observe a Bat Ray gliding the floor', type: 'discover-id', targetDiscoveryId: 'disc-kelp-batray' },
    ],
  },
  {
    id: 'exp-pelagic-giants',
    title: 'Pelagic Migration & Megafauna',
    destinationZoneId: 'open-ocean',
    difficulty: 'Intermediate',
    description:
      'Follow the open-water blue corridor to encounter migrating humpback whales, spinner dolphins, and manta rays.',
    scientificGoal: 'Trace how oceanic fronts concentrate plankton and pelagic predators.',
    guidancePosition: [-6, 8, -14],
    objectives: [
      { id: 'obj-oo-visit', label: 'Descend into the Pelagic Open Ocean', type: 'visit-zone', targetZoneId: 'open-ocean' },
      { id: 'obj-oo-whale', label: 'Encounter the Humpback Whale', type: 'discover-id', targetDiscoveryId: 'disc-ocean-whale' },
      { id: 'obj-oo-manta', label: 'Inspect the Oceanic Manta Ray', type: 'discover-id', targetDiscoveryId: 'disc-ocean-manta' },
    ],
  },
  {
    id: 'exp-pelagia-wreck',
    title: 'R/V Pelagia Reef Colonization',
    destinationZoneId: 'shipwreck',
    difficulty: 'Intermediate',
    description:
      'Inspect the sunken research vessel R/V Pelagia to evaluate how artificial structures foster reef life.',
    scientificGoal: 'Catalog benthic colonization and pelagic shelter on artificial reefs.',
    guidancePosition: [0, 8.8, -5.5],
    objectives: [
      { id: 'obj-sw-visit', label: 'Arrive at the Shipwreck Expedition', type: 'visit-zone', targetZoneId: 'shipwreck' },
      { id: 'obj-sw-bridge', label: 'Inspect the R/V Pelagia Wheelhouse', type: 'discover-id', targetDiscoveryId: 'disc-wreck-wheelhouse' },
      { id: 'obj-sw-hold', label: 'Swim through the Coral-Encrusted Hold', type: 'discover-id', targetDiscoveryId: 'disc-wreck-hold' },
    ],
  },
  {
    id: 'exp-midnight-biolum',
    title: 'Midnight Zone Bioluminescence',
    destinationZoneId: 'deep-sea',
    difficulty: 'Deep Abyssal',
    description:
      'Activate your submersible dive light at 1,650m to study bacterial lures and deep-sea adaptations.',
    scientificGoal: 'Examine how bioluminescence replaces sunlight in the bathypelagic water column.',
    guidancePosition: [3, 6.2, -4],
    objectives: [
      { id: 'obj-ds-visit', label: 'Descend to The Deep Sea', type: 'visit-zone', targetZoneId: 'deep-sea' },
      { id: 'obj-ds-angler', label: 'Observe the Anglerfish Esca Lure', type: 'discover-id', targetDiscoveryId: 'disc-deep-angler' },
      { id: 'obj-ds-atolla', label: 'Document the Atolla Crown Jellyfish', type: 'discover-id', targetDiscoveryId: 'disc-deep-atolla' },
    ],
  },
  {
    id: 'exp-hadal-station',
    title: 'Trench Vents & Coral Restoration',
    destinationZoneId: 'ocean-trench',
    difficulty: 'Deep Abyssal',
    description:
      'Compare chemosynthetic hadal vents at 6,800m with active reef restoration at the Aquarius Research Station.',
    scientificGoal: 'Connect extreme deep-ocean biology with shallow-water marine conservation.',
    guidancePosition: [-5, 4.8, -7],
    objectives: [
      { id: 'obj-tr-vent', label: 'Inspect the Hydrothermal Black Smoker', type: 'discover-id', targetDiscoveryId: 'disc-trench-vent' },
      { id: 'obj-tr-fish', label: 'Locate the Mariana Hadal Snailfish', type: 'discover-id', targetDiscoveryId: 'disc-trench-snailfish' },
      { id: 'obj-rs-nursery', label: 'Survey the Research Station Coral Nursery', type: 'discover-id', targetDiscoveryId: 'disc-station-nursery' },
    ],
  },
];
