# Contextual character detail — founder-approved quality policy

## Design
The original strict <1800 triangle rule remains the compact compatibility gate. The approved master and tactical ceilings are 50,000 and 12,000 body triangles respectively, with 4,000/2,000 triangles per weapon. These are authoring ceilings, not mandatory targets or proof of hardware capacity. `art/style.js` is canonical.

The renderer chooses master in WebGL portrait views, gameplay or compact in tactical WebGL, compact in Canvas. Tactical detail uses projected character height (32 CSS pixels initial threshold) and sustained frame timing: 24 samples above 20 ms downgrade, 120 below 15 ms recover; invalid/paused samples are ignored. Portrait does not alter combat controller state. No actor, camera, attack cue, socket, hitbox, input, game timing or simulation changes.

The existing character kit is shared. The athletic male Ranger adds 68 authored geometry modules (bracer plates, coat edging, boot/guard seams, shoulder trim, glove knuckle pads, stitches), with different inclusion by tier. The other presets currently retain their existing geometry at all levels; no fake subdivision. Default Ranger body (excluding weapons): 1,643 compact; 2,051 gameplay; 3,147 master. The posed Raccolti review preset with weapons is 3,971 triangles at master, 2,467 compact. The independently exported glow-enabled master scene has 3,953 triangles including both daggers. Regenerate both exports with `node tools/export-assassin.cjs`. The assets remain rigid node hierarchy, not weighted skinning.

## CPU work
The renderer caches bind-pose face normals and indices by mesh identity and calculates a rigid affine transform once per named part, rather than recalculating joints and normals for every triangle. Buffer submission remains CPU-side; GPU skinning/instancing is not implemented. Existing weapon transforms and sockets are preserved.

## Checks and evidence
- [Initial structural/visual run](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47622852996#artifacts): 28 actual candidate and 28 baseline screenshots; master portrait and compact Canvas confirmed by runtime triangle counts. Front, 3/4, hero and Canvas images inspected.
- [Final art contract](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47623072020): existing compact, geometry, sockets, glow, customization, fallback and reproducible export checks preserved; new LOD, hysteresis, budgets and master export checks added.
- [Final browser and performance evidence](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47623072035#artifacts): actual Chromium scenes and `detail-performance.json`, with geometry assembly p50/p95 for eight actors and deterministic real renderer recovery/degradation checks. The benchmark is CPU geometry assembly, not full game FPS. The first benchmark incorrectly assumed a fresh adaptive controller after slow software-WebGL scenes; the test was corrected to observe that state and exercise both transitions with explicit frame samples, without weakening the assertion.

## Remaining
No physical device or GPU frame-pacing certification. 60/120 FPS combat and 30–60 FPS portrait are targets. Master is not yet a production-quality sculpt; other bodies and skins still need authored higher-detail modules. The renderer still uses CPU-built draw buffers; profile before raising actual asset complexity toward the ceilings. No change to combat rules. 
