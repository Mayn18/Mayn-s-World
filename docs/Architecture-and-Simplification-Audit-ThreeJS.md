# Architecture & Simplification Audit — Three.js Direction

**Scope:** audit only. Based on a read-only shallow clone of `Mayn18/Mayn-s-World` at `main` (HEAD `51170e5`, merge of PR #7). No application files were changed, no dependencies installed, no prototype built.
**Not done:** the test suite, typecheck, build and Go tests were **not run** (no `node_modules`; installing was forbidden). Test statements below come from reading the files.

**Legend:** **[V]** verified in code/data · **[D]** derived by calculation from verified values · **[A]** assumption, needs checking · **[R]** recommendation.

---

## 1. Executive assessment

1. **Moving the world to Three.js is the right call, and the existing data makes it cheap.** `layout.json` is a clean heightmap + footprints + roads + props file (80×60 tiles, 98 buildings, 128 props, 34 roads, 32 connections) **[V]**. None of it is Canvas-specific. The terrain classifier, road rasteriser, building recipes and theme schema are all renderer-independent already. The **layout does not need rebuilding.**
2. **The Canvas renderer is where the complexity is, and much of it exists to work around Canvas's limits.** ADR-023 documents ~185,000 Canvas calls per redraw and 136–366 ms per pan/zoom frame, fixed by caching the whole town into a bitmap of up to 64 MiB (held twice during upgrades) **[V]** (`docs/decisions.md` ADR-023, `render/cacheResolution.ts`). That cache is what makes dynamic lighting, weather, day/night and moving NPCs hard. A GPU scene removes the problem rather than managing it.
3. **Recommended architecture: hybrid, plain Three.js (not React Three Fiber).** React keeps the shell, UI and DOM navigation. One imperative `mountWorld()` module owns the Three.js scene. Reasons in §4.
4. **Procedural-first, with a small authored hero set.** The building system is already a recipe engine (`Appearance` → `Volume[]` with roof shapes, materials, extras) **[V]** (`buildings/style.ts`, `styles.ts`). That maps naturally onto 3D extrusion. Hand-model only the ~15 landmark pieces (castle keep, cathedral, windmill, six destination buildings) and a ~20-item prop/plant kit. Do **not** hand-model 98 buildings.
5. **Roughly 60% of the current frontend world code is painters, caches, 2D-screen-space animation and camera/pointer code that would be deleted.** ~25% (data, terrain model, roads, recipes, themes, placement rules) survives nearly intact. Details in §5.
6. **Several things the new vision needs do not exist today** and must not be assumed to be "migrated": touch pan/pinch, building picking, destination navigation on the home page, more than 2 walking NPCs, and rain/snow as real systems (§2, §3).
7. **The new direction contradicts written project invariants** (ADR-016 Canvas 2D, ADR-019/024 pixel art, `CLAUDE.md` "pixel-art world", "sprites are text grids", "no per-pixel texture"). Per `CLAUDE.md` these conflicts need an explicit owner decision and a new ADR **before** implementation (§11).
8. **Smallest meaningful prototype:** a ~34×28-tile vertical slice (castle approach → terraces → plaza) with real data, 3 destination buildings, procedural + one authored hero, instanced vegetation, 2 NPCs + animals, day/night/rain toggles, MapControls camera on desktop **and** touch, measured on a mid-range Android phone (§10).

**Honest risk summary:** the largest risk is **art quality, not engineering** — "3D that looks like an illustration" depends on materials, AO, palette and silhouette work that a generic Three.js setup will not give you. The prototype exists to test exactly that.

---

## 2. Verified current architecture

### 2.1 Stack and runtime **[V]**
- Frontend: React 19, Vite 7, Tailwind 4, TypeScript 5.9, Vitest 3 (`package.json`). **No Three.js, no animation library** in dependencies (CLAUDE.md mentions Motion; it is not in `package.json`).
- Backend: Go `net/http`, pgx, PostgreSQL 17; serves built SPA + `/api/health` (`cmd/`, `internal/`). ~1,100 lines Go incl. tests. Independent of the renderer — **no change needed**.
- CI: frontend typecheck/test/build, Go fmt/vet/test(-race)/build, Docker and Compose smoke tests (`.github/workflows/ci.yml`). No frontend linter yet (CLAUDE.md, roadmap).

### 2.2 Frontend size **[V]** (computed by import-graph walk from `main.tsx`)
| | Files | LOC |
|---|---|---|
| Reachable non-test source | 59 | 9,913 |
| Unreachable from `main.tsx` | 15 | 1,424 |
| Test files | 36 | 3,721 |

`App.tsx` renders only `TownCanvas`, `ThemeSelector`, `MotionToggle` **[V]**. The home page is one full-window canvas.

### 2.3 World data (`world/data/layout.json`, 40 KB) **[V]**
- `heights`: 60 row-strings × 80 chars, digits 0–6 (level counts: 0→1722, 1→1024, 2→821, 3→876, 4→21, 5→231, 6→105). `water`: 363 tiles. `field_types`: 60 rows (mostly 0).
- `buildings`: 98 entries (ids run to 102 — `CLAUDE.md`'s "102 buildings" is the id range, not the count). Each has `kind`, `tier`, `x,y,w,d` footprint, `door`, `destination` (6 destination buildings). 39 distinct kinds; `cottage` 26, `tower` 9, `family` 9.
- `roads` 34 polylines (`main`/`lane`/`path`/`track`/`pier`), `connections` 32 (ramp/stairs/bridge), `props` 128 (17 types), `walls` 10 curtain runs, `vegetation` (willows, reeds, orchards, hedgerows, windbreaks), `yards`, `fences`, `districts`.
- Coordinates: x east, y south, tile (i,j) spans [i,i+1]×[j,j+1]; elevation is an integer level, 10 px/level in the 2:1 projection (`render/projection.ts`).
- `layout.original.json` (40 KB) is a second copy kept as the "way back" from the castle-hill edit (ADR-021). It is not imported by code **[V]** (only referenced in `data/README.md` and `docs/decisions.md`), and differs from `layout.json` in heights, water, roads, buildings, connections, props, yards, walls, vegetation, level_edges.

### 2.4 Pipeline (all verified by reading)
1. **Load/validate:** `data/loader.ts` (`parseTerrain`, exports `townTerrain`, `townBuildings`, `townWalls`, `townDecor`) → typed arrays `[y][x]`. Good validation, clear errors. **Renderer-independent.**
2. **Terrain model:** `terrain/model.ts` (surface heights, water drop 0.4 level, 2-level "skirt"), `terrain/edges.ts` (classifies every height step: slope/wall/cliff/castle/bank/cascade — rule 4 "retaining wall" is an explicit approximation: 166/119 vs the file's 152/133), `terrain/shore.ts`. Only S and E faces are modelled because the camera is fixed SE. **Renderer-independent** except that visibility is hard-coded to the fixed camera.
3. **Roads:** `data/roads.ts` rasterises polylines to tiles; `roads/roadLayer.ts`, `crossings.ts`, `plaza.ts`. **Renderer-independent.**
4. **Buildings:** `buildings/style.ts` (the `Appearance`/`Volume` recipe), `styles.ts` (recipe chosen from kind + district + id-hash; district derived from position, not data), `palette.ts`, `random.ts` (`hash2`, deterministic). Then **painters**: `painter.ts` (822 lines; walls, roofs, doors, windows, awnings, extras), `castle.ts` (547), `specials.ts` (491), `solids.ts` (cylinder/cone silhouettes), `scene.ts` (310; placement + draw order + shadow rectangles). ~2,300 lines of 2D polygon drawing.
5. **Decor:** `decor/plan.ts` (rule-based tree/rock/figure placement — pure, hash-seeded, testable), `plants.ts` (294) and `props.ts` (432) are painters; `layer.ts` (125) composes. Plant kinds: oak, spruce, poplar, umbrella, … (`plants.ts:13`).
6. **Ambient:** `ambient/ambientScene.ts` (442; builds anchors for smoke, flags, clouds, walkers, fireflies, lights), `ambientPainter.ts` (372), `waterEffects.ts` (244), `animationScheduler.ts` (116, a class with injectable timers), `useAmbientMotion.ts`, `ambientLod.ts`, `animationPolicy.ts`. Drawn on a second overlay canvas.
7. **Themes:** `themes.ts` (484). Six `Theme` objects exist (`daytime-meadow`, `sunset-dream`, `cozy-night`, `rainy-evening`, `snowy-cabin`, `enchanted-forest`). The `Theme` interface already contains `keyLight{kind,color,intensity,elevationDeg}`, `shadow`, `surface{wetness,snowCover,puddleDensity}`, `water{frozen,reflection}`, `emissive{window,lamp,pool}`, `accent` (`themes.ts:78–118`). `activeTheme.ts` is a tiny external store; `themes.test.ts` enforces contrast; hex values live only in `themes.ts` by rule.
8. **Camera/input:** `render/viewTransform.ts` (188; fit/zoom/pan maths, cursor-focused zoom ADR-022), `interaction/pointerPan.ts` (73), `render/picking.ts` (50), `render/worldTransform.ts`, `bounds.ts`. Zoom 1×–4×; panning unbounded (ADR-022).
9. **React integration:** `TownCanvas.tsx` — **954 lines** doing: two canvases, resize/DPR/visibility handling, pointer gestures, pan/zoom, offscreen cache building in animation-frame batches with power-of-two tiers, theme-cache metrics, painting, ambient overlay, picking readout, and a dev API.

### 2.5 Verified facts that matter for the migration
- **Pan is mouse-only; there is no pinch zoom.** `pointerPan.ts:29` rejects any `pointerType !== 'mouse'`, and `.world-box` sets `touch-action: none` (`styles.css:322`). On a phone the world cannot be panned or zoomed today. The earlier "mobile controls" are not implemented.
- **Buildings are not clickable and the home page has no navigation.** `picking.ts` tests only flat tile tops (its own header says so). `App.tsx` does not render `DestinationIndex`/`DestinationPanel`. `docs/development-roadmap.md` admits the accessible-navigation invariant is currently unmet.
- **Only 2 animated walkers exist.** `ambientScene.ts:289` stops at `walkers.length >= 2`. Villagers placed by `decor/plan.ts` are static; sheep (6) and cows (4) are static props. So the "NPC system" is not an existing system to migrate; it is new work.
- **Weather and snow exist as 2D overlay painting** (`ambientPainter.ts: paintWeather`) and theme parameters, not as 3D systems.
- **Lighting is baked into 2D painting.** Shadows are plain rectangles east of each building (`buildings/scene.ts` header). Night windows/lamp pools are overlay painting.
- **Geometry knowledge is trapped in the painter.** `ambientScene.ts` imports `buildingWindowAnchors`, `chimneyAnchors`, `buildingFlagAnchors` from `buildings/painter.ts` and `castleBannerAnchors` from `castle.ts` — screen-space anchors computed inside 2D painting files. Where a chimney or window *is* should come from the recipe, not from a painter.

---

## 3. Problems and unnecessary complexity in the current architecture

Stated plainly, as requested.

1. **The static-bitmap cache is a workaround that now constrains the product.** ADR-023/`cacheResolution.ts`/~the cache-building half of `TownCanvas.tsx` exist because Canvas 2D cannot redraw 4,800 tiles + ~100 buildings per frame. The consequence: theme switches rebuild the whole cache; anything that changes lighting or the world must live in a separate overlay; memory is up to 64 MiB per bitmap, doubled during upgrades — heavy for mid-range phones **[V/A]**. The workaround was reasonable at the time; it is not a foundation for day/night, rain and moving life.
2. **`TownCanvas.tsx` is a 954-line god component.** About **363 lines (≈38%) are dev-only scaffolding**: `devTestTheme` (`:109`), `devPreviewThemes` (`:156–246`), `fnv1a` canvas hashing (`:97`), `ThemeCacheMetrics`, and a `window` dev API (`:717–905`) **[V]**. These are profiling/regression tools, not product. They should not move to a new renderer.
3. **~1,424 unreachable lines** from `main.tsx` **[V]**:
   - Obsolete meadow/SVG-sprite era (ADR-015): `scenes/MeadowScene.tsx` 138, `scenes/meadowLayout.ts` 87, `art/backdrop.ts` 173, `art/sprites.ts` 524, `sprite.ts` 85, `pixel-ui/PixelSprite.tsx` 37 = **1,044 lines** (+ `sprite.test.ts`, `backdrop.test.ts`).
   - Needed later, currently unwired: `navigation/DestinationIndex|Link|Panel`, `useSelectedDestination`, `useMediaQuery` (~200 lines), `ServerStatus.tsx`, `api/health.ts`.
   - Test-only helpers (legitimate): `terrain/fixtures.ts`, `render/recordingContext.ts`.
4. **Test effort is aimed at the wrong layer in places.** `recordingContext.ts` is a fake `CanvasRenderingContext2D`; `terrainPainter.test.ts`, `roadPainter.test.ts` (328 lines), `pixelArt.test.ts` assert the *sequence of draw calls*. These tests cannot survive a renderer change and mostly verify drawing order, not correctness. Pure-logic tests (loader, edges, model, shore, roads, crossings, decor, themes contrast, destinations, motion policy) are valuable and portable.
5. **Cross-module coupling:** `terrain/` and `decor/` and `ambient/` import `hash2` from `buildings/random.ts`; `mix()` lives in `render/terrainPalette.ts` but is used by buildings, decor, ambient and `TownCanvas`; ambient imports painter files (see 2.5). A tiny shared `util/` would remove this.
6. **Over-engineered for what it does (judgement):** `AmbientScheduler` class with injectable timers/environment (116 lines + 141 test lines) for what is one rAF loop with a policy check; power-of-two cache tiers; `faceGeometry.ts`, `worldTransform.ts`, `bounds.ts`; per-pixel-grid helpers in `pixelArt.ts`. Each was individually defensible; together they are machinery for pixel-exact Canvas output that Three.js makes irrelevant.
7. **Derived-by-guess data:** districts are inferred from x/y thresholds in `styles.ts:districtOf` (the data names districts but gives no outlines); wall-vs-slope is an approximation (`edges.ts` rule 4). Not wrong, but the new renderer should not harden these guesses — consider writing district and per-building height/style hints into a small authored file next to `layout.json`.
8. **Documentation drift risk:** two large art-direction docs (753 + 1,173 lines), ADR-019 superseded by ADR-024, and an invariants list that will be wrong after the pivot (§11).

What was **not** wrong: validation-at-the-door loader, deterministic hash-seeded variation, recipe-driven buildings, the theme schema, renderer-free terrain/road models, and the honest ADR trail. Keep those habits.

---

## 4. Three.js integration recommendation and alternatives

### 4.1 Options compared

| | Plain Three.js (imperative) | React Three Fiber (R3F) | Hybrid (React UI + imperative Three world) |
|---|---|---|---|
| Fit for this world | Large, mostly static, data-generated scene, merged/instanced | Strength is declarative component trees reacting to React state | Same as plain, with React where React is good |
| Extra dependencies | `three` only | `three`, `@react-three/fiber` (+ usually `drei`); version coupling with React 19 **[A: verify compatible versions]** | `three` only |
| React re-render risk | None | Real: thousands of objects must be kept out of React state anyway | None |
| StrictMode (already on in `main.tsx`) | One `useEffect` mount/dispose | Handled by R3F | One `useEffect` mount/dispose |
| Learnability/debuggability for a solo owner | Direct three.js docs/examples apply 1:1 | Extra abstraction layer to learn | Same as plain |
| DOM overlay (links over buildings) | `Vector3.project` → CSS position | Possible via drei `Html` (dependency) | Same as plain |

### 4.2 Recommendation **[R]**: hybrid with plain Three.js
- React owns: app shell, theme selector, motion toggle, destination index/panel, DOM links, accessibility.
- One module `mountWorld(canvas, options) → { dispose, setTheme, setMotion, focusDestination, onSelect }` owns the scene, loop, camera and input. React calls it from a single `useEffect` and tears it down on unmount (StrictMode-safe). `TownCanvas.tsx` shrinks from 954 lines to roughly 100.
- **Why not R3F:** the scene is *generated from data and then merged/instanced* — exactly the case where R3F's per-object declarative model gives nothing and fights you. It adds dependencies and an abstraction the owner would need to learn, while `CLAUDE.md` asks for "understandable code over unnecessary abstractions." Revisit only if a *UI-like* 3D feature (many independent interactive widgets) appears.
- **Camera [R]:** a fixed-azimuth `OrthographicCamera` (no rotation) with Three's `MapControls` (pan + zoom, built-in one-finger pan and two-finger pinch) **[A: confirm zoom-to-cursor and bounds clamping behave as required — ADR-022 asks for cursor-focused zoom and the old camera lacked bounds]**. Fixed camera keeps the "2D illustration" read, keeps hidden-face culling valid, and is far simpler than free orbit. This replaces `viewTransform.ts`, `pointerPan.ts`, `worldTransform.ts`, `bounds.ts` and their tests.
- **Matching the current look [D]:** the 2:1 diamond (32×16 px tile) corresponds to an orthographic camera at **elevation 30°, azimuth 45°** looking from the south-east (ground diamond ratio = 1/sin(elevation) = 2). One elevation level (10 px) ≈ **0.51 world units** at that camera (px per height unit = u·cos30° with u≈22.6 px/unit). Use `LEVEL_H = 0.5`. Reproducing `mapToScreen` with the new camera is a good first automated check.
- **Coordinate mapping [R]:** map (x east, y south, level up) → Three (X = x, Z = y, Y = level·0.5). Right-handed; no flips needed.

### 4.3 Procedural vs authored vs atlas — recommendation **[R]**
| Content | Approach | Why |
|---|---|---|
| Terrain, cliffs, retaining walls, ramps/stairs, water, roads | **Procedural** from `terrain/model.ts`, `edges.ts`, road layer | Data already classifies it; ~4,800 tiles merge to a handful of meshes |
| ~85 ordinary buildings (cottage, row, family, tavern, shops…) | **Procedural from existing `Appearance` recipes** (volumes → walls/roofs/chimneys/windows/doors) | Recipe engine exists; variety already comes from kind+district+hash |
| Castle (keep, 9 towers, gates, curtain walls), Terrace Cathedral, Windmill, 6 destination buildings | **Authored GLB hero assets** (or procedural-with-hand-tuning if a piece proves easy) | These are the silhouettes visitors look at; ~15–20 models |
| Props (17 types: lamp, barrel, bench, cart, boat, well…) | **One small authored "props kit" GLB**, instanced | Small, reusable; 128 placements |
| Trees/plants (oak, spruce, poplar, umbrella pine…) | **3–5 authored variants**, instanced with per-instance tint/scale/rotation | Largest instance count; needs a tight triangle budget |
| Materials | **Vertex colours + a small palette/trim texture**, no per-building textures | Cheap, mobile-friendly, theme-recolourable |
| NPCs/animals | Small hand-built articulated parts, animated by code (see §7) | No skeleton pipeline needed for ~40 characters |

Avoid both extremes: "everything procedural" produces generic boxes; "model every building" is ≥90 assets of unbounded workload.

### 4.4 Is the "illustration" look achievable?
Plausibly yes, with: warm flat-ish toon/stepped lighting, **baked vertex-colour ambient occlusion** (darker at ground contact, under eaves — computed in the generator, free at runtime), a hand-painted trim texture for stone/timber/shingle, a restrained per-theme palette, chunky silhouettes, and optional outline/edge accent **[A: outlines via inverted hull or post-process cost performance; evaluate in prototype]**. This is the part no document can promise; it is acceptance criterion #1 of the prototype.

---

## 5. KEEP / ADAPT / REPLACE / REMOVE / INVESTIGATE

| Subsystem (files) | Class | Rationale |
|---|---|---|
| `world/data/` loader, types, buildings, decor, roads, README, `layout.json` | **KEEP** | Source of truth; validated; renderer-agnostic. Add (not edit) a small authored companion file for per-building height/style/district hints if needed. Edits to `layout.json` still need owner approval (CLAUDE.md). |
| `layout.original.json` | **REMOVE from `src/`** (move to `docs/` or delete) after migration | Unused by code; a second 40 KB source of truth is confusing. Owner call. |
| `terrain/model.ts`, `shore.ts` | **KEEP** | Pure heights/shore logic. |
| `terrain/edges.ts` | **ADAPT** | Keep classification (feeds materials/geometry). Remove the hard-wired "only S/E faces" assumption only if camera rotation is ever added; with a fixed camera it can stay. Note rule 4 is an approximation. |
| `roads/` (`roadLayer`, `crossings`, `plaza`, `town`) + `data/roads.ts` | **KEEP** | Pure; drives road meshes, ramp/stair/bridge placement. |
| `render/projection.ts`, `depth.ts`, `picking.ts` | **KEEP temporarily → REMOVE** | Projection is the reference for the equivalence test and the old renderer until deletion. Depth sorting and tile picking are unnecessary with a depth buffer + raycasting. |
| `render/terrainPainter`, `roadPainter`, `waterPainter`, `pixelArt`, `shapes`, `faceGeometry`, `terrainPalette` (painting half) | **REPLACE** | → terrain/road/water mesh builders. |
| `render/cacheResolution`, cache logic in `TownCanvas`, `bounds`, `worldTransform` | **REMOVE** | Only exist to support the bitmap cache and 2D camera. |
| `render/viewTransform`, `interaction/pointerPan` | **REPLACE** | → `MapControls` (adds touch pan/pinch that does not exist today). |
| `TownCanvas.tsx` | **REPLACE** | → thin React host + `mountWorld()`. Drop all dev-only theme/metrics/hash code (~363 lines). |
| `buildings/style.ts`, `styles.ts`, `random.ts`, `palette.ts` | **ADAPT** | The recipe model is the most reusable asset. Remove "px" units (`floorPx`, `floorPx` overrides → world units), keep families/districts/hash variety. |
| `buildings/painter.ts`, `castle.ts`, `specials.ts`, `solids.ts`, `geometry.ts`, `scene.ts` | **REPLACE** | 2D polygon painting + depth/shadow rectangles (~2,300 lines). Logic worth lifting: roof-height maths (`roofHeightAt`, `roofRise`), window/chimney placement, door placement — as pure functions emitting 3D data. Castle/specials → hero GLBs or small generators. |
| `decor/plan.ts` | **KEEP** | Pure placement rules; outputs map to instance transforms. |
| `decor/plants.ts`, `props.ts`, `layer.ts` | **REPLACE** | Painters → instanced meshes from a kit. |
| `ambient/ambientScene.ts` | **ADAPT** | Keep the *decisions* (where smoke, flags, lights, routes go); change anchors from screen px to world positions sourced from recipes/GLB empties. |
| `ambient/ambientPainter.ts`, `waterEffects.ts` painting | **REPLACE** | → particles, water shader/animated normal, rain/snow systems. |
| `ambient/animationScheduler.ts` (+test) | **REMOVE** | → one `renderer.setAnimationLoop` honouring the policy. |
| `ambient/animationPolicy.ts`, `useAmbientMotion.ts`, `MotionToggle.tsx` | **KEEP** | Motion preference + reduced-motion are product requirements and renderer-free. |
| `ambient/ambientLod.ts` | **ADAPT** | Idea survives (distance/zoom-based effect culling); tiny. |
| `themes.ts`, `activeTheme.ts`, `ThemeSelector.tsx` | **KEEP (+ADAPT)** | Schema already contains light, shadow, wetness, snow, emissive. Theme switch becomes light/uniform/colour updates instead of a cache rebuild. Keep "hex only in `themes.ts`" rule. Add fields only when a real consumer exists (sky/fog, rain intensity). |
| `content/destinations.ts` (+test) | **KEEP** | Content separate from presentation. |
| `components/navigation/*`, `useMediaQuery`, `PixelPanel` | **ADAPT** | Currently unwired. They become the accessible fallback nav the invariants require, driven by the same destination list as the 3D links. |
| `scenes/MeadowScene`, `meadowLayout`, `art/backdrop`, `art/sprites`, `sprite.ts`, `PixelSprite` (+tests) | **REMOVE** | Dead since ADR-017 (1,044 lines + tests). Safe to remove now, independent of Three.js. |
| `ServerStatus`, `api/health` | **INVESTIGATE** | Dead in the UI but tied to a backend contract with Go-side tests; decide whether a status indicator returns. |
| `recordingContext.ts`, painter call-sequence tests | **REMOVE** with their subjects | Test the generators instead (§9). |
| Pure-logic tests (loader, edges, model, shore, roads, crossings, decor, themes, destinations, motion) | **KEEP** | These are the correctness safety net during migration. |
| Go backend, Dockerfile, Compose, CI | **KEEP** | No coupling to rendering. CI gains a bundle-size/asset check. |
| `styles.css` world rules (`image-rendering: pixelated`, `.world-box` touch rules) | **ADAPT** | Pixelated scaling no longer applies; touch-action stays but gestures move to controls. |
| `docs/` art-direction v3 / Living-Diorama v1, ADR-016/019/023/024, `visual-design.md` | **ADAPT/supersede** | New ADR; keep old docs as history. |
| Instance counts (plants), real triangle counts | **INVESTIGATE** | Not measurable without running `decor/plan.ts`; count before setting budgets. |

Net effect **[D/A]**: of ~9.9k reachable lines, roughly 5–6k (painters, cache, 2D ambient, camera/pointer, dead code) go away; ~2.5k (data, terrain, roads, recipes, placement, themes, policy) stay; new Three.js code is likely 3–5k lines **if** kept disciplined. The gain is not fewer lines on day one; it is that dynamic lighting/weather/life stop being special cases.

---

## 6. Proposed target architecture

Principle: **plain functions that turn data into Three.js objects, one scene object, one loop.** No managers, registries, factories or generic "systems" framework.

```
src/client/
  app/                    App.tsx, shell, layout           (React)
  components/             ThemeSelector, MotionToggle, navigation/*, DestinationPanel
  content/                destinations.ts, home.ts         (keep)
  world/
    data/                 layout.json, loader.ts, types.ts, buildings.ts, decor.ts, roads.ts   (keep)
    model/                terrain.ts, edges.ts, shore.ts, roads/ (renderer-free; was terrain/ + roads/)
    recipes/              style.ts, styles.ts, random.ts   (building Appearance recipes, hash variety)
    placement/            plan.ts                          (trees/rocks/figures/NPC routes — pure)
    themes/               themes.ts, activeTheme.ts        (keep schema)
    util/                 hash.ts, color.ts                (hash2, mix — shared, tiny)
  scene3d/
    mountWorld.ts         creates renderer/scene/camera/controls/loop; returns the small API
    camera.ts             ortho camera + MapControls setup, bounds, touch
    lighting.ts           applyTheme(theme): sun, hemisphere, shadow settings, fog/sky colour
    terrain.ts            model → merged terrain/water/road meshes
    buildings.ts          recipe → merged building geometry per chunk (+ places hero GLBs)
    props.ts              placement → InstancedMesh for props & plants
    npcs.ts               NPCs/animals: build, route-follow, animate
    effects.ts            smoke, rain, snow, water motion, night glows
    picking.ts            raycast against destination proxy meshes; project anchors → screen
    assets.ts             loads/caches GLBs once; returns meshes (no registry class)
  assets/                 hero.glb, props.glb, plants.glb, trim.png (small)
```

Responsibilities in one line each:
- **Application shell / website UI:** React, DOM, routing; knows nothing about meshes. Talks to the world only through `mountWorld`'s API.
- **World data & generation:** `data/` + `model/` + `recipes/` + `placement/`: pure TypeScript, no Three.js imports, fully unit-testable.
- **Three.js scene & rendering:** `scene3d/` only. Reads the pure outputs and builds geometry once at load.
- **Terrain & environment:** `scene3d/terrain.ts` — single merged mesh per material per chunk; water as one plane/shader.
- **Buildings:** `scene3d/buildings.ts` — chunked merge (e.g., a ~6×5 grid of chunks); hero GLBs placed at footprints.
- **Props & vegetation:** `scene3d/props.ts` — `InstancedMesh` per kit item.
- **NPCs & animation:** `scene3d/npcs.ts` — a plain array of walkers with a route, speed, phase; per-frame transform update.
- **Lighting, weather, themes:** `lighting.ts` + `effects.ts`; `applyTheme()` changes light colour/intensity/angle, hemisphere, background, emissive/wetness/snow uniforms. **No geometry rebuild on theme change** (colours via vertex-colour re-tint or a palette lookup — [A] choose in prototype).
- **Camera & interaction:** `camera.ts`, `picking.ts`; same code path for mouse and touch.
- **Asset loading:** `assets.ts` — `GLTFLoader` (+meshopt/Draco if needed), loaded once, shared geometries.
- **Town ↔ website navigation:** destination buildings carry an anchor (world point). Each frame (or on camera change) the anchor is projected to screen and a real `<a>`/`<button>` positioned there; the `DestinationIndex` list is the always-available fallback. The world emits `onSelect(destinationId)`; `content/destinations.ts` decides what that means (preserves ADR-016's boundary).

**Deliberately not recreated:** the scheduler class, offscreen cache tiers, depth-key sorting, anchor extraction from painters, canvas recording test doubles, a general "renderer abstraction" that could swap Three for something else, a service registry. If a second use of an abstraction does not exist yet, do not write it (CLAUDE.md already says this).

Rule that keeps it simple **[R]:** `world/` never imports `three`; `scene3d/` never reads `layout.json` directly. That one boundary preserves testability and prevents the old coupling from reappearing.

---

## 7. Asset and modeling strategy

- **Units & scale:** 1 tile = 1 unit; level = 0.5 units; buildings authored to footprint `w×d` tiles. Hero GLBs authored at 1 unit per tile with origin at footprint's NW-bottom corner so placement is `(x, level·0.5, y)`.
- **Buildings, procedural recipes:** per `Volume` extrude walls (plinth, optional jetty), gable/hip/flat roof with eaves overhang, chimneys, dormers, door and window *geometry* as small insets or as one instanced "window" mesh (cheaper than 98×N merged windows), awnings, signs, steps. Merge per chunk and material. Bake AO into vertex colours.
- **Roof shingle/stone/timber detail:** via a small tileable trim texture (UV by world position) rather than geometry. [A] one 512–1024 px atlas is enough.
- **Hero set (author in Blender, export GLB):** Highmere Keep, Great Hall, 3 tower variants (round/square/gate), gatehouse, curtain-wall segment kit, Terrace Cathedral, Windmill, Water Mill, and the six destination buildings (Town Hall, Library, Post Office, Workshop, Signal Lab, Mayn's Cottage). ~15–20 models; each ≤ ~3–8k tris **[A budget]**.
- **Kits:** props kit (≈17 types; ≤ 300 tris each), plants kit (oak, spruce, poplar, umbrella pine + willow/reeds; 80–250 tris each), boats, fences/gates, bridges.
- **GLB hygiene:** vertex colours + shared palette material, meshopt/Draco compression if >1 MB, one GLB per group (hero, props, plants) rather than many files; include named empty nodes for **anchors** (door, chimney tops, window glow, flag poles, NPC waypoints) so effects stop depending on painter maths.
- **NPCs/animals:** ~4–6 villager variants and sheep/cow/chicken/dog built from rigid parts; walk cycle via code (leg/arm swing + bob); route-following along road tiles from `placement`. Target ≤ ~40 animated characters on desktop, ≤ ~20 on mobile **[A]**. Skeletal animation only if quality demands it.
- **Workload honesty:** ~15–20 hero + ~25 kit items + 5 NPC types is a real but bounded Blender workload; the procedural generator covers the other ~85 buildings.
- **Licensing:** if any GLB/texture is sourced externally, check licenses (CLAUDE.md already requires this for reference material).

---

## 8. Performance and mobile strategy

### 8.1 Proposed targets **[R, to be validated]**
| | Desktop floor | Mid-range Android (Adreno 6xx / Mali-G5x class) |
|---|---|---|
| Frame rate | 60 fps @1080p, DPR ≤ 2 on integrated GPU | ≥ 30 fps sustained; 60 fps when idle |
| Draw calls (main pass) | ≤ ~150 | ≤ ~100 |
| Triangles on screen | ≤ ~500k | ≤ ~250k |
| Pixel ratio | min(devicePixelRatio, 2) | min(devicePixelRatio, 1.5), with adaptive step-down |
| Shadow map | 2048² | 1024² (or static-baked) |
| GPU texture memory | < ~64 MB | < ~32 MB |
| First load | < ~3 MB transfer incl. three + GLBs | same; loader with progress |

### 8.2 Likely bottlenecks
1. **Fill rate / DPR on phones** (full-screen shadowed, lit pixels at DPR 3 is the classic failure). Cap DPR and step down if frame time exceeds budget.
2. **Shadows.** Recommended: directional light with a shadow frustum fitted to the visible region; because the light direction is fixed per theme, render the shadow map **only when theme changes or the camera moves a lot** (`shadowMap.autoUpdate=false`), and give NPCs cheap blob shadows. [A: needs prototype validation.]
3. **Vegetation instance count × triangles** (unknown — see §5 INVESTIGATE). Set a hard per-tree triangle budget; add a cheaper far variant only if profiling needs it.
4. **Draw-call fragmentation** if buildings are not chunk-merged. Merge per chunk × material; use frustum culling per chunk.
5. **Overdraw from particles** (rain/snow). Use a fixed-size camera-anchored particle volume; lower density on mobile.
6. **Memory churn on theme switch** — avoid by recolouring/lighting rather than regenerating geometry.
7. **GLTF/geometry parse time** on first load — compress, load hero assets progressively, render terrain first.

### 8.3 Other measures
- **Render on demand where possible:** with ambient motion off or reduced-motion on, render only on camera/theme changes (matches the existing policy hooks). Pause when the tab is hidden (the old code already listens to `visibilitychange`).
- **LOD:** start with none. Add distance/zoom-based culling of small props/NPCs/effects only when measured necessary (zoom range 1×–4× limits the span).
- **Mobile controls:** `MapControls` one-finger pan, two-finger pinch, tap = select (distinguish from drag by the existing 4 px threshold idea); bound the pan so the town cannot be lost; respect `prefers-reduced-motion` for any camera easing.
- **Compatibility:** Three's WebGL2 renderer; show the existing fallback paragraph ("This browser could not draw the world") if context creation fails, **plus** the DOM destination index so the site stays usable. [A: confirm minimum browser/WebGL requirement with analytics later.]
- **Measure in CI-adjacent tooling:** record bundle size and asset sizes per build; manual device profiling is required (no CI GPU).

---

## 9. Incremental migration plan

Principle: **old renderer stays working and shippable until the new one passes explicit gates.**

**Stage 0 — Decisions and cheap cleanup (no Three.js).**
- Owner approves the direction and resolves the invariant conflicts (§11); write ADR-026 superseding ADR-016/019/023/024 *for the world renderer*.
- Safe independent cleanups: remove dead meadow/sprite code (1,044 lines + 2 test files) and the dev-only block in `TownCanvas.tsx`; unify `hash2`/`mix` into `util/`. These reduce what any migration must reason about.
- Add a pure `world/` vs renderer boundary check (a simple import rule/test).

**Stage 1 — Prototype (§10).** Side-by-side behind a flag (e.g. `?renderer=three`). Go/no-go on quality + mobile performance.

**Stage 2 — Full static world.** Whole terrain/water/roads, all 98 buildings (procedural + hero), props and plants instanced, camera with touch, DOM destination links, `DestinationIndex` fallback. Gate: matches layout 1:1 (automated checks: building footprints, door positions, level heights vs `layout.json`); meets §8 targets on the reference phone.

**Stage 3 — Themes and light.** Daytime → sunset → night (emissive windows, lamp pools) → rain/snow. Gate: theme switch has no geometry rebuild and no visible hitch; six themes pass a visual review.

**Stage 4 — Life.** NPC routes, animals, smoke, water motion, flags, clouds, weather particles; motion toggle and reduced-motion honoured.

**Stage 5 — Hardening.** Memory/battery pass, adaptive quality, loading UX, accessibility (keyboard focus on destination links, labels), error/WebGL-lost handling.

**Stage 6 — Remove old renderer.** Only after Stages 2–5 gates pass on desktop and the reference phone: delete painters, cache, 2D ambient, old camera, call-sequence tests, `layout.original.json` (or archive), update docs/CLAUDE.md/ADRs.

Each stage is a small, reviewable PR following the existing workflow (ADR-009). Stop conditions: if the Stage 1 prototype fails the art or mobile gate, stop — the old renderer is untouched.

**Keeping the two aligned:** keep `projection.ts` and write one equivalence test: for sample tiles, the Three camera's projected screen positions equal `mapToScreen` (up to a uniform scale/offset). That catches coordinate mistakes early.

---

## 10. Prototype scope and acceptance criteria

### 10.1 Scope (smallest slice that proves the claim)
**Region [V]:** tiles x 12–45, y 6–33 (34×28 = 952 tiles) of the real `layout.json`. It contains levels 1–6, **32 buildings**, 8 ramps + 5 stairs, ~33 props, three destination buildings (Town Hall, Library, Post Office), the Terrace Cathedral, gatehouse/barbican towers, castle-hill masonry and retaining walls. **It contains no water** **[V]** — add a small second patch with river/bank (water exists at x 14–77, y 15–59; pick a ~14×10 patch with a bank or the wharf) or relocate the window to include one.

**Contents:**
1. Terrain, cliffs, castle-base masonry, retaining walls, ramps/stairs, roads/plaza from the existing model — real data, not a mock-up.
2. ~28 buildings generated from existing recipes (≥3 families) + **3 authored hero models** (Town Hall + one castle tower + Cathedral) so procedural vs authored can be compared side by side.
3. ~150–300 instanced plants/props from a 3-plant, 4-prop starter kit.
4. 2 walking villagers + 3 sheep animated along real road tiles; smoke from chimneys.
5. Lighting: day and night (emissive windows, lamp glow), plus a rain toggle; theme switch live, no rebuild.
6. Camera: orthographic fixed azimuth; desktop wheel/drag **and touch pan/pinch**; click/tap on a destination building selects it and a DOM link is positioned over it.
7. A FPS/draw-call/triangle readout (dev only) and a screenshot at 4 reference views identical to those in `docs/screenshots/` for comparison.

**Out of scope:** the other ~65 buildings, castle completeness, full vegetation, all six themes, snow, audio, perfect UI.

### 10.2 Acceptance criteria
**Visual (owner judges, with references):**
- At fitted and 2–3× zoom, the slice reads as a "handcrafted miniature illustration," not generic low-poly; building silhouettes are as varied as the current art; materials read as stone/timber/plaster/tile.
- Day and night each look intentional (not a darkened day).
- Procedural buildings are not obviously inferior to hero models at normal zoom; if they are, hero count must grow (budget impact noted).

**Technical:**
- Positions match `layout.json` (footprints, door tiles, levels) via an automated check; camera equivalence test passes.
- Desktop: ≥ 60 fps on an integrated-GPU laptop at 1080p; draw calls ≤ ~100 for the slice; no frame > 50 ms during interaction.
- Reference mid-range Android (the owner should name one; [A] not known): ≥ 30 fps sustained during pan/pinch, ≤ ~thermal-throttling in 2 minutes, no tab crash; peak GPU/JS memory recorded.
- Theme switch < one frame of hitch (no geometry rebuild).
- Bundle: record `three` cost and total JS/asset transfer for the slice; project the full-world cost.

**Process:**
- No change to `layout.json`; old renderer untouched and still default.
- Findings write-up with measured numbers and a go/no-go.

---

## 11. Risks, trade-offs and unresolved decisions

### Decisions needing the owner **[blocking — per CLAUDE.md "stop and explain conflicts"]**
1. **Invariant conflicts the new direction creates:** `CLAUDE.md` mission ("cozy pixel-art world"), "world layer is drawn with Canvas 2D (ADR-016)", "Pixel art: sprites are text grids in `sprites.ts`", "Town art direction: clean flat-shaded … no per-pixel texture (ADR-019)", ADR-024 pixel-art treatment, `docs/visual-design.md`, and the six-theme list wording. Approve the pivot and supersede them explicitly. Note the earlier ADRs themselves record that the renderer decision was provisional ("Not yet decided: … how sprites are supplied").
2. **Is any pixel-art feel retained** (e.g., a stylised low-res post-process), or is this a clean break? It affects materials and the prototype.
3. **Who authors the hero/kit assets** (owner in Blender, commissioned, or licensed) and how much time that is worth. `CLAUDE.md` lists human-learning mode; Blender work is a big new skill area.
4. **Target devices:** name a reference Android phone and minimum WebGL support.
5. **`layout.original.json`:** archive or delete.
6. **Camera freedom:** fixed (recommended) vs limited rotation.

### Technical risks
- **Art risk (highest):** achieving the illustration look; mitigation = prototype gate.
- **Mobile performance** (shadows, DPR, instance counts) — unknown until measured; instance counts unverified.
- **Procedural-building quality ceiling** — recipes were designed for flat 2D faces; some detail (e.g., dormers, jetties, towers) may need extra work or authored replacement.
- **Scope creep into "an engine":** the stated goal is the opposite; the §6 rules and "no abstraction without a second use" are the guardrail.
- **Accessibility regression:** a 3D canvas is opaque to assistive tech; DOM links + `DestinationIndex` + labelled landmarks must ship with the first public use.
- **Two renderers during migration** temporarily raise maintenance; time-box it and gate removal.
- **Dependency/bundle weight:** `three` adds real JS weight **[A: measure; do not guess a number]**; GLB size must be budgeted.
- **WebGL context loss and low-end fallback** need handling.
- **Data guesses hardened:** district inference and wall/slope rule 4 are approximations (§3.7).

### Trade-offs accepted by the recommendation
- Lose exact pixel-art determinism and the "tests assert draw calls" safety net; gain dynamic light, weather, NPCs and a GPU-native camera.
- Plain Three.js means writing a little more scene glue than R3F would, in return for fewer dependencies and simpler mental model.
- Fixed camera sacrifices free orbit in exchange for the illustration look and simpler/cheaper rendering.

---

## 12. Prioritized next actions

1. **Owner decisions (§11 items 1–4)** — direction approval, pixel-art stance, asset authorship, reference device. *Blocks everything else.*
2. **Run the baseline, read-only:** `npm ci`, `npm run typecheck`, `npm test`, `npm run build` on current `main` and record results (this audit could not). Also count placed plants/props from `decor/plan.ts` to fix the vegetation budget.
3. **Write ADR-026** (supersede ADR-016/019/023/024 for the world renderer; update CLAUDE.md invariants) once (1) is settled.
4. **Independent cleanup PR(s), no Three.js:** remove dead meadow/sprite code and the dev-only block in `TownCanvas.tsx`; consolidate `hash2`/`mix` into `util/`; decide `ServerStatus`/`api/health`.
5. **Wire the accessible navigation now** (`DestinationIndex` back into `App`) — it is a currently-unmet invariant independent of the renderer, and it becomes the fallback for the 3D world.
6. **Build the Stage 1 prototype (§10)** behind a flag, with the camera-equivalence test and a documented phone benchmark.
7. **Go/no-go review** against §10.2 with screenshots and numbers; adjust hero-asset count and budgets from evidence.
8. Only then proceed to Stage 2 onward (§9); delay any deletion of the Canvas renderer until Stage 6 gates pass.

---

*Appendix — key evidence locations:* `src/client/world/TownCanvas.tsx` (dev-only code `:97`, `:109`, `:156–246`, `:717–905`; aria text `:934`) · `world/interaction/pointerPan.ts:29` (mouse-only) · `styles.css:322` (`touch-action: none`) · `world/render/picking.ts` header (tile tops only) · `world/ambient/ambientScene.ts:289` (2 walkers) and imports `:1–2` (painter coupling) · `world/render/cacheResolution.ts` (64 MiB cap) · `docs/decisions.md` ADR-016, -019, -022, -023, -024 · `world/themes.ts:78–118` (Theme schema) · `world/data/layout.json` (counts above) · `docs/development-roadmap.md` (navigation gap).
