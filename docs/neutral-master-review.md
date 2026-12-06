# Neutral master — founder review

This increment deliberately focuses on a single neutral male athletic base, not an assassin costume, weapon design, or the full cosmetic catalog.

- New starter appearance `neutral`: plain fitted charcoal/olive shirt and trousers, simple belt and boots, short dark hair, natural eyes with no emission. New profiles use amber eyes and straight eyebrows; existing profiles are retained.
- Authored indexed contour meshes in `art/character-parts.js`: distinct face planes and integrated nose, individually modeled hair locks, neck, torso, pelvis, limbs, fingers, sleeves and boots. Separate master, gameplay and compact geometry. No runtime tessellation. Existing shared material catalog and rigid rig retained.
- Creator and neutral hub preview show no weapon; avatar cosmetic cards are also unarmed. Weapons, armory and game simulation remain available and unchanged. Existing skin and body/face/hair customization options remain functional. The new detailed body is intentionally gated to A/Media/neutral while the founder reviews it; other body variants and skins have not been rebuilt.
- Portable unarmed master: [neutral-master.gltf](../art/assets/neutral-master.gltf), reproducible via `node tools/export-assassin.cjs`. Real 3D geometry with named parts and rigid node hierarchy, not a weighted skinning asset.

## Verification
Runtime commit `bcad469a102a95b1410fc8057f276b4e2467d62b`.
- [Art contract](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47633776052): 23 tests, 23 passed, 0 failed. Existing compact/LOD/socket/material and export checks retained; new neutral-model regression.
- [Browser evidence](https://github.com/Francescosommellaa/ProjectGame/actions/runs/47633776025#artifacts): success, actual Chromium WebGL/Canvas. Captures 37–42 show front, 3/4, side, back, close-up and forced Canvas. Creator, hub, armory, gameplay, phase grid and mobile emulation also exercised.
- New neutral default body geometry measured 1532 compact, 3306 gameplay and 4926 master triangles; max compact 1738 over 810 combinations of face/hair/eye/brow/beard/glow. These are geometry measurements, not physical-device FPS.
- Iteration 1 exposed shoulder skin caps and rigid hip gaps; iteration 2 closed the shoulder caps, widened the shirt and fitted the hips, eased cheek/nose planes and adjusted the neutral stance. Images were inspected from the real browser logs.

## Acceptance and limitations
This is a reviewable neutral model, not the final artistic standard. The shirt shoulders and pelvis/limbs remain visibly modular and stiff; face and hair still need refinement, hands are simplified, and Canvas has sorting artifacts. Current geometry is authored by numerical contours rather than sculpted by a professional DCC artist; rig uses rigid parts, not shared weighted deformation. Physical GPU performance has not been measured. Do not propagate this geometry to other skins and body variants until founder visual approval. No new weapons have been authored in this task.
