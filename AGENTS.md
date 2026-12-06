# AGENTS.md — ProjectGame

These rules apply to the entire repository, to human contributors and all coding agents. Read this file, `art/ART_DIRECTION.md` and `art/STYLE_CONTRACT.md` before modifying weapons, abilities, skins, characters, maps, VFX, animations, HUD or hub. The founder's reference direction is binding; do not introduce a new visual language without explicit approval.

## Reuse first
- `art/style.js` is the canonical presentation catalog for weapon IDs, mesh IDs, hand sockets, animation profiles, fallback shapes, ability effect IDs and shared combat colors. Add a complete entry before adding a gameplay weapon or ability. Reuse an existing profile or extend it centrally; never silently default a new item to dagger.
- `art/render3d.js` owns the shared model/rig/presentation pipeline. Hub and combat must use the same weapon and appearance representation. Preserve the Canvas 2D fallback in `index.html`. Use existing HUD, buttons, panels and hub patterns; extend reusable styles rather than making one-off lookalikes.
- Gameplay simulation owns timing, damage, movement, collision, hitboxes, stamina and ability states. Animation consumes those states; no visual change may alter them. Paired daggers count as one weapon. One equipped weapon and one ability; skins are cosmetic only. No independent armor/equipment stats.
- Maintain fixed competitive coverage, clear telegraphs and ally/enemy readability. Art must not hide attacks or give paid skins a visibility advantage. No new dependencies/engines or art direction without explicit approval.
- Do not use the current primitive models as a quality ceiling: they are prototypes. Match the founder's character and environment references as specified in ART_DIRECTION.md.

## Required delivery checks
Run `node --test tests/art-contract.test.cjs`. For visual changes, compare hub and combat, 3D and forced 2D, idle/move/sprint/windup/strike/recovery, both teams, and mobile landscape. Provide actual visual evidence or explicitly report what remains unverified. Do not weaken, skip, rewrite or delete an assertion merely to pass; resolve root cause or report failure. Do not mark GPU/mobile checks as passed based on mock tests. Add a regression test for new contracts and preserve existing behavior. Do not merge a failing change or bypass protections. Changes to the style contract or visual direction need explicit founder approval when they change the design rather than extend it consistently.
