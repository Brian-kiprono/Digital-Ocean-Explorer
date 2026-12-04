# Asset Attribution & Provenance Manifest

Digital Ocean Explorer maintains strict provenance transparency. Every asset used in the runtime bundle is listed below. No unlicensed copyrighted media or unhosted external asset URLs are referenced.

## 1. Documentary Visual Assets (`/src/assets/images/`)

| Asset | Purpose | Origin / License |
| --- | --- | --- |
| `hero_coral_reef_1796381151022.jpg` | Welcome screen backdrop, Tropical Coral Reef guide, WebGL fallback | Generated original project asset |
| `zone_kelp_forest_1796381151974.jpg` | Temperate Kelp Forest guide & fallback visual | Generated original project asset |
| `zone_deep_abyss_1796381152907.jpg` | Bathypelagic Deep Sea guide & fallback visual | Generated original project asset |
| `species_sea_turtle_1796381153746.jpg` | Green Sea Turtle (*Chelonia mydas*) field card | Generated original project asset |
| `species_humpback_whale_1796381154517.jpg` | Humpback Whale (*Megaptera novaeangliae*) field card & Open Ocean fallback | Generated original project asset |

## 2. Procedural 3D Models & Environments

- **Multi-Part Anatomical Marine Fauna (`src/scene/builders/marineLifeBuilder.ts`)**: Original procedural `THREE.Group` models built with `LatheGeometry`, `ExtrudeGeometry`, `TubeGeometry`, and articulated fin/fluke/bell kinematics.
- **Instanced Fish Schools (`src/scene/builders/marineLifeBuilder.ts`)**: GPU-instanced `InstancedMesh` schools with per-instance color variation.
- **Research Submersible (`src/scene/builders/marineLifeBuilder.ts`)**: 8-part composite submersible mesh for third-person exploration.
- **Eight Progressive Zone Environments (`src/scene/builders/environmentBuilders.ts`)**: Mathematical seabed heightfields, staghorn & brain corals, swaying kelp stipes, *R/V Pelagia* sunken vessel, karst limestone cave arches, hydrothermal black-smoker vents, and *Aquarius*-class underwater research habitat.
- **Optional External GLB Hook (`src/scene/assets/assetLoader.ts`)**: Ready to load properly licensed `.glb` / `.glTF` models placed in `public/assets/models/` with automatic procedural fallback.

## 3. Procedural PBR Textures & Audio

- **Procedural Canvas Textures (`src/scene/textures/proceduralTextures.ts`)**: Sand ripples (sRGB albedo + linear normal map), basalt/limestone rock (sRGB albedo + linear normal map), corroded steel hull patina, brain coral grooves, animated water caustics, and soft marine snow particle sprites.
- **Procedural Audio (`src/services/audio/oceanAudioEngine.ts`)**: Web Audio API synthesizer generating depth-filtered underwater hydrophone noise, bubble bursts, sonar discovery pings, and cetacean vocalizations (Humpback whale & Spinner dolphin only).

## 4. Scientific References

Species taxonomy, depth ranges, geographic distributions, diets, and IUCN Red List statuses are compiled from publicly documented scientific sources:
- IUCN Red List of Threatened Species (`https://www.iucnredlist.org/`)
- World Register of Marine Species — WoRMS (`https://www.marinespecies.org/`)
- FishBase (`https://www.fishbase.se/`)
- NOAA Ocean Exploration & MBARI Deep-Sea Guide
