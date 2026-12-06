# ProjectGame — Art direction

## Reference hierarchy
Founder reference, 6 December 2026: stylized faceted fantasy assassin with black sculpted hair, luminous cyan eyes, dark red leather/textile clothing, metal accents and two curved daggers in a dynamic fighting pose. This is the primary reference for characters, weapons, skins and animation. The earlier sunlit low-poly forest is the environmental reference. These are visual targets, not source meshes or assets licensed for redistribution.

## Character design
- Stylized low-poly action fantasy, expressive faces, sculpted polygonal hair, athletic proportions and clear silhouettes. Avoid generic primitive knights and oversized cartoon heads.
- Faceted planes, intentional silhouette, controlled material palette: matte cloth/leather, selective metallic surfaces, restrained emissive accents. Preserve legibility at tactical camera scale; small details should enrich close views, not add combat noise.
- Shared customizable base body (face, hair, body shape and other approved creation options). Skin is cosmetic appearance, not an armor/stat system. No separate armor equipment or shield mechanic. One weapon selection and one ability; the paired daggers count as one weapon selection.
- A skin can contain independent visual parts: clothing, hair where appropriate, accessories, material accents. Keep cosmetic identity separate from allied/enemy indicators and gameplay state.

## Animation
Shared compatible skeleton with root, pelvis, spine, head, upper/lower limbs, hands and feet; attach weapon geometry to hand sockets. Prioritize readable idle, locomotion/strafe independent of aim, sprint, weapon-specific windup/strike/recovery, impact and defeat. Use the existing simulation as timing authority; animation cannot delay inputs, translate the authoritative root or modify hitboxes. Paired daggers need two hand sockets. Cloth and hair secondary motion must not obscure attacks.

## Environment and competitive constraints
Retain the forest reference's layered foliage, warm directional light, cool shadows, faceted rocks and natural paths. Arena silhouettes and VFX must not obscure players, attack indicators or objective zones. Fixed competitive camera coverage across screen sizes; do not grant wider field of play with larger devices.

## Revision plan
1. Replace primitive character art kit with one production-target character prototype matching this direction, with base/skin/weapon layers and a neutral rig pose.
2. Validate silhouette and scale in the existing tactical view before expanding skin roster.
3. Rig and animate that base; validate attachment points, attack timing, and input response.
4. Iterate environment lighting and characters together.
5. Verify on real WebGL/mobile hardware before merging.

The current prototype includes preliminary meshes, a WebGL adapter and rigid-part animation. These are technical prototypes, not final character art. Real GPU and mobile visual validation remains outstanding. Follow the mandatory [style contract](STYLE_CONTRACT.md) and repository [AGENTS.md](../AGENTS.md) for all extensions.

## Detail priorities by context
The founder approved quality-first master assets for hub, creator and armory, with simplified but recognizable geometry in the fixed tactical view. Lower frame rate in the hub is acceptable (target 30–60); gameplay responsiveness and stable frame pacing take precedence (target 60, optional 120 on suitable devices). Author deliberate mesh detail; avoid arbitrary triangle caps as an artistic ceiling. Keep the existing identity, color palette, rig and weapon silhouettes across LODs. See STYLE_CONTRACT.md for context budgets and required verification.

## Founder acceptance: non-combat presentation
The approved stylized low-poly assassin reference defines the final quality target for hub, creation, armory, cosmetic collection/shop and other non-combat character or weapon displays. Prioritize intentional anatomy and silhouette, layered materials, crisp selective metal highlights, warm matte skin, directional hair highlights and rich light/dark separation; retain restrained local emission. Master assets and a dedicated presentation response are preferred over uniform tactical shading. Material changes alone do not certify reference parity; geometry, rig/pose, lighting and final browser evidence must also meet the standard. Gameplay remains optimized and legible, with identical gameplay rules and cosmetic identity.
