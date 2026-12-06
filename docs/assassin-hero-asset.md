# Assassin hero — founder review asset

## Scope and usage
The approved turnaround design is the artistic target, not a source mesh. This increment implements the male athletic Ranger (`body:A, build:Media, skin:ranger`). Select `face:A`, `hair:Raccolti`, black hair and optional `eyeGlow:Lieve` for the closest match to the sheet. The other body/build/skin options retain their existing shared modules; none are silently remapped. The mask is present on the reference outfit with no beard, so beard options remain visible when selected. Eye emission remains off by default.

## Portable model
[assassin-hero.gltf](../art/assets/assassin-hero.gltf) is a real self-contained glTF 2.0 scene with both daggers, 2,449 triangles, 121 geometry primitives/components and separate materials. It uses the Raccolti/glow-enabled review configuration and the same neutral bind geometry as the game. Open it in a glTF-capable DCC/viewer (e.g. Blender import glTF). Nodes are grouped around the existing rig pivots; this is a rigid articulated hierarchy, not weighted skinning or an animation clip. The model was authored as indexed mesh data and exported programmatically, not generated from the concept image by a 3D scanning service or hand-sculpted in Blender. Regenerate with `node tools/export-assassin.cjs`. The export is tested against the exact runtime modules.

## Implementation
- New torso/pelvis, exposed arms, gloves, boots, scarf folds, red split panels, chest strap and buckles, head mesh and two reference hairstyles. The shared creator and renderer remain the only presentation path.
- Revised dagger contour, bevel, guard and wrapping; same existing hand sockets and gameplay weapon. The new dagger appearance is shared across the catalog. Character lighting refinements apply to all character materials; environmental legacy material response is unchanged.
- Asymmetric cosmetic hero pose in the hub, including reverse grip on one dagger. Combat pose timing, hitbox, simulation and gameplay files are unchanged.
- No new dependencies, no new armor stats. The 1,800-triangle body budget remains intact.

## Verification
Runtime and export commit: `1156246c9e978ba265585b48191c77f5922940b8`.
- [Art contract](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47622101760): 15 tests, 0 failures, including reproducible glTF export.
- [Browser evidence](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47622101756#artifacts): candidate and baseline passed; 28 screenshots each (56 total), actual Chromium software WebGL and forced Canvas. New plates 25–28 show reference front, rear, emissive face and fallback; plate 24 hero pose, plate 09 duel, plate 10 phase matrix.
- 810 reference preset combinations independently evaluated for finite geometry and budget; final maximum 1,762 body triangles without weapons.
- Candidate screenshots inspected before and after the shoulder/weapon/pose refinement; improvements include more distinct scarf and outfit, stronger face framing, and more coherent boot/strap details.

## Remaining gaps
This is a reviewable first 3D asset, not final artistic parity with the concept sheet. Hair peaks, fingers, cloth thickness and deformation, natural joint bends, cinematic lighting and blade finish still need work. Canvas retains painter-order artifacts. No physical mobile/GPU performance benchmark or external DCC import was run; the standalone glTF structure and byte reproducibility were validated in Node. The entire catalog has not been upgraded to this model; female and alternative body/skin meshes still use the earlier kit. The export does not contain weighted skinning or baked animation clips. No claim of production release or visual equivalence to the approved sheet.
