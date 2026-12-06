# Material system — verification and founder presentation target

## Implementation
- Canonical registry: art/style.js, ProjectGameArt.materialSystem. Stable IDs for skin, cloth, leather, hair, metal, wood, stone, emissive, weaponGlow, eye, foliage, earth and water.
- Shared authored roughness, metalness, specular, directional response, highlights and emissive properties generate one WebGL shader and the Canvas evaluator. Existing vertex stride retained. Flat normals are default; eye geometry can use smooth normals. Canvas approximates smooth normals by triangle.
- The packed environment kit has explicit material assignments. Character and weapon cosmetics preserve registered families. Creature/boss Canvas surfaces use the shared color evaluator; no change to shapes or simulation. Exported glTF assets use the same material definitions as a portable PBR approximation.
- Non-combat portrait views default to presentation: warm key, cool fill, lower ambient and selective broad metal reflection. Tactical views use the neutral profile. No global bloom, shadow maps, real environmental reflections, or per-asset shaders added. Master detail preserved in WebGL previews; Canvas remains compact.
- Material Lab at art/material-lab.html compares identical sample geometry, native colors, actual hero, red/neutral sword and wood bow, and forest meshes. It uses the actual renderer, not an illustration.

## Evidence
- Runtime revision 46777932027bf0f377f5538342eb3b7738dd88ec: [browser evidence](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47624399233#artifacts). Candidate browser verification passed. Latest added regression assertions at a4ce443bb48bebdaa4c58af15ca96f8c242dcaae: [art contract](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47624403091), success.
- Initial WebGL compile failure corrected (reserved shader identifier); rerun ebbe25a1c09ec0513a830ec6db740ec502b8839b passed. Material Lab labels and metal reflection refined after visual inspection.
- Browser screenshots inspected: 29 studio same-color, 24 hero, 27 face, 09 duel; earlier run 47624178360 also inspected warm/cool/native colors/Canvas. Actual software WebGL/Canvas, not concept art.
- Software Chromium benchmark, 8 actors, compact selected: WebGL p50 39.2 ms / p95 53.5 ms; Canvas p50 80 ms / p95 107 ms. Includes draw/readback; not a physical GPU FPS test. Hardware validation and sustained 60/120 FPS remain pending. No claim of performance parity or full release acceptance.

## Remaining artistic gap
Material responses are differentiated, metal tint remains metal, and studio reflection improves bevels. At equal base color skin/cloth/wood/stone remain relatively close, and the character still lacks the founder reference's sculpted silhouette, organic pose, richer hair and cloth layers, strong contact/self-shadowing, and selectively luminous weapon edges. Full reference parity is NOT achieved. The approved image is the target for every non-gameplay preview. Next work should address the shared lighting pipeline and master geometry/rig/presentation, not inflate material emission or add unrelated game mechanics. No physical device visual verification or final artistic acceptance is claimed.
