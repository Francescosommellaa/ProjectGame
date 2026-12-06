# Shared style contract

Mandatory companion to [ART_DIRECTION.md](ART_DIRECTION.md). Visual target: stylized faceted low-poly action fantasy, matte cloth/leather, selectively lit metal, expressive faces, sculpted hair, restrained emissive accents; natural forest palette and directional light. No generic blocky knight as final art, no unrelated cartoon/photorealistic assets.

## Extension workflow
| Change | Reuse / extend |
| --- | --- |
| Weapon | Register ID in style.js; mesh in mesh-pack.js; pose profile in render3d.js; hand sockets and Canvas fallback; matching gameplay ID in index.html. Hub reads the shared catalog. |
| Ability | Register ID and effect in style.js; use shared effect colors and existing simulation state; add an appropriate cue for activation, active state and expiry. |
| Skin | Shared base body, rig, appearance object and mesh materials. No combat stats. |
| Map/creature | Existing world coordinate projection, art palette, mesh renderer and collision authority. Keep decorative and gameplay layers separate. |
| UI / feature | Existing hub buttons, panels, preview, HUD, layout and tokens. No parallel component style or redundant renderer. |

Weapon fields: name, desc, level (hub availability metadata, not combat stats), mesh (must exist), pose (dual/heavy/ranged), hands (L/R), fallback (blade/bow), length (2D blade length). Extend both the renderer and contract tests if a new profile is necessary. A new asset requires review at gameplay scale, not just a close-up. Ability effect IDs point to the shared color palette; new effects must have semantic color, activation/expiry behavior and readable telegraphs. Keep opposing team cues independent of skin colors.

## Quality gate
Run the automated contract test (Node 20+), which validates gameplay/visual IDs, mesh presence, profile/socket combinations and shared entry usage. This is a structural gate, not visual approval. Required manual evidence: representative hub preview, in-combat frames with both teams, all relevant animation phases, landscape mobile, forced Canvas fallback. Record failures and limitations; no test weakening.

Existing 2D hub placeholder, simple mesh geometry, rigid animation, legacy decorative shield and incomplete real GPU verification are known prototype debt, not precedents for new final artwork. Do not introduce independent armor or shield mechanics. The shared renderer is the integration point; refine it centrally.

## Contextual geometry budgets
The canonical ceilings are `ProjectGameArt.detail`: master (50k body / 4k per weapon), gameplay (12k / 2k), compact (1,799 / 2k). Portrait WebGL uses master, forced Canvas uses compact; tactical WebGL chooses gameplay or compact from projected character size and sustained frame timing. Hysteresis prevents rapid switching. The original compact gate remains mandatory; high-level models have their own budget, topology, finite-geometry, pose and socket regressions. Use the same asset identity and shared rig, with authored optional detail modules rather than separate unrelated models. A ceiling is permission to author more detail, not evidence that the hardware supports it. Record p50/p95 geometry timings and physical-device frame pacing separately.

## Shared material system and presentation acceptance
All renderable surfaces must use a stable material ID from `ProjectGameArt.materialSystem.materials`. This includes skin, cloth, leather, hair, metal, wood, stone, emissive, weaponGlow, eye, foliage, earth and water. Legacy packed parts have an explicit registration map; new parts must declare an ID, not rely on arbitrary default shading. Palette overrides may change base color but not material identity, response, geometry, sockets or gameplay signals. WebGL and Canvas use the same material definitions; Canvas approximates smooth normals per triangle. Portable glTF exports map the same definitions to PBR approximations. Emission is local, never a competitive signal; no scene-wide bloom is allowed in combat.

Every non-combat presentation (hub, creator, armory, collection/shop cards and future cosmetic previews) uses the highest authored detail and the shared presentation response by default. The founder's approved stylized assassin image is the minimum target for final visual acceptance of these views, not a promise that current prototypes meet it. Lower portrait FPS is acceptable; do not lower tactical readability or increase tactical cost to imitate a portrait. Compare actual rendered images, including neutral and colored-metal samples under multiple light directions, before claiming artistic completion. The material lab is a diagnostic tool, not a second renderer.
