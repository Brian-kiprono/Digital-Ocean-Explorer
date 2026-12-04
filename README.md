# Digital Ocean Explorer

An interactive 3D underwater exploration simulator and verified marine discovery platform built with **React**, **TypeScript**, **Three.js**, **Zustand**, and **Zod**.

Visitors descend through eight distinct marine biomes—from sunlit tropical coral reefs and towering kelp forests to the sunken *R/V Pelagia*, submerged karst caves, the bathypelagic midnight zone, 6,800m hydrothermal trenches, and an *Aquarius*-class underwater research station.

---

## Core Features

- **Eight Progressive 3D Ocean Zones**: Loads one destination at a time and cleanly disposes previous geometries/textures to keep memory usage low.
- **Composite Anatomical Marine Life & Instanced Schools**: Multi-part procedural 3D models (sea turtles, sharks, manta & bat rays, humpback whales, spinner dolphins, jellyfish, anglerfish, viperfish, dumbo octopus, giant isopod, hadal snailfish, reef fishes) plus GPU-instanced fish schools.
- **Dual Exploration Modes**: First-Person Diver (`W A S D`, `Space`/`Shift`, mouse drag look) and Third-Person Research Submersible, plus touch joystick & buttons on mobile/tablet, plus an **Accessible 2D Field Guide Mode** if WebGL is disabled or preferred.
- **Verified Marine Encyclopedia**: 20 real marine species with taxonomic classification, depth range, geographic distribution, diet, IUCN Red List status (explicitly marking *Not Evaluated* where unassessed rather than inventing statuses), and source citations.
- **Expedition Journal & Guided Missions**: 24 interactive discoveries, 6 optional guided scientific expeditions, personal field notes persisted in IndexedDB, and Zod-validated JSON export/import.
- **Procedural Underwater Hydrophone Audio**: Lazy-loaded Web Audio synthesizer for depth-filtered water ambience, bubbles, discovery chimes, and cetacean vocalizations (whales and dolphins only).
- **Three Rendering Quality Presets**: `High`, `Balanced`, and `Low` with automatic device heuristic and software-WebGL (`SwiftShader`/`llvmpipe`) frame pacing.

---

## Getting Started in VS Code (Windows / macOS / Linux)

### Prerequisites
- **Node.js** v20+ LTS (`node -v`)
- **npm** v10+ (`npm -v`)
- Modern browser with WebGL2 support (Chrome, Edge, Firefox, Safari)
- Visual Studio Code (recommended extensions: *ESLint*, *Tailwind CSS IntelliSense*, *TypeScript Vue/React*)

No Ubuntu/WSL, Docker, paid API keys, or external database is required to run locally.

### Installation & Local Development

1. Clone or open the repository folder in VS Code.
2. Open the integrated terminal (`Ctrl + \`` on Windows/Linux, `Cmd + \`` on macOS) and install dependencies:
   ```bash
   npm install
   ```
3. Start the development server on `http://localhost:3000`:
   ```bash
   npm run dev
   ```

### Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Build optimized production bundle into `dist/` |
| `npm run preview` | Preview the production `dist/` bundle locally on port 3000 |
| `npm run lint` | Run TypeScript static checks (`tsc --noEmit`) |
| `npm run typecheck` | Run TypeScript static checks (`tsc --noEmit`) |
| `npm run test` | Execute Vitest unit & component test suite |

---

## Architecture & Backend Readiness

The codebase separates UI, state, 3D rendering, data, and persistence behind clean interfaces:

- `src/scene/` — `OceanEngine`, `PlayerController`, `marineLifeBuilder`, `environmentBuilders`, `proceduralTextures`, `assetLoader`, and `disposeScene`.
- `src/data/` — Curated static datasets (`zones.ts`, `speciesDatabase.ts`, `discoveriesData.ts`, `expeditionsData.ts`).
- `src/services/storage/` — `LocalIndexedDBStorageProvider` (active default using IndexedDB + Zod validation + JSON export/import) and `SupabaseCloudSyncAdapter` (`cloudStorageStub.ts`) featuring deterministic `mergeExplorerProgress(local, remote)` conflict resolution.
- `src/services/auth/` — `GuestModeAuthProvider` (honest local guest mode; never stores fake passwords or simulates logins) ready to swap with Supabase Auth.
- `src/stores/useExplorerStore.ts` — Zustand reactive state connecting the 3D engine and React HUD.

### Upgrading to Supabase (Optional Future Cloud Sync)

1. Create a free Supabase project and copy `.env.example` to `.env.local`.
2. Populate `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-side if used).
3. Install `@supabase/supabase-js` and wire `SupabaseCloudSyncAdapter` and a Supabase `IAuthProvider` implementation with PostgreSQL Row-Level Security (RLS) policies scoping `explorer_progress` rows to `auth.uid() = user_id`.

---

## Deployment (Vercel & Netlify)

Both `vercel.json` and `netlify.toml` are preconfigured with:
- Build command: `npm run build`
- Output directory: `dist`
- SPA history fallback rewrites (`/* -> /index.html`)
- Security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`)

---

## Security & Known Limitations

- **Zero Secrets in Frontend**: No private API keys or credentials exist in client code.
- **Input & Import Validation**: Field observation notes are sanitized and length-bounded; imported JSON progress archives are strictly validated with Zod (`ExportPayloadSchema`) before saving.
- **Simulated Telemetry**: Depth, hydrostatic pressure (`atm`), and water temperature readouts are deterministic depth-based simulations derived from zone profiles—not live oceanographic buoy feeds.
- **Procedural 3D Models vs. Scanned GLBs**: Out of the box, marine fauna use multi-part procedural anatomical Three.js geometry so the app runs offline with zero 404 errors. `src/scene/assets/assetLoader.ts` provides a `GLTFLoader` pipeline for dropping in external `.glb` models later.
- **Production CSP Note**: `vercel.json` and `netlify.toml` include a baseline Content Security Policy; verify font and Supabase domains if customizing external hosts.
