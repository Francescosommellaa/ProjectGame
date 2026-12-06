# Character Customization V3

## Architecture
`style.js` validates persistent cosmetic IDs and retains the legacy appearance API. `character-parts.js` owns named facial, hair, eye, brow, beard and outfit builders. Renderer uses a single rig, pose and socket pipeline for all appearances, including the Canvas projection. Skin IDs select cloth/leather/metal/trim palettes, torso panel cuts and small accessories independently of body. No new economy, gameplay or stats.

## Creator
Two body models, three body profiles (legacy Media displayed as Atletica), three geometric faces, five hair meshes, five hair pigments, six skin tones, three eye shapes, five iris colors, two emission settings, three brows and three facial hair styles. Editor has five categories, head framing, full-body framing, horizontal drag and buttons for rotation, reset/randomize and local persistence. Reset/randomize do not grant, change or remove owned skins. Armory preview shows the same equipped avatar. Preview updates only when inputs/angle/viewport/renderer state change in editor; cache bounded and capped DPR.

## Verification and limits
Existing tests retained; their renderer VM setup loads the new module. New tests assert catalog coverage, migration, geometry differences, bounded triangle counts and invariant weapon geometry across every hair/skin combination and seven presentation states for all three weapons. Socket invariance does not prove no visible mesh intersection. Procedural rigid pieces are not artist-sculpted skinned assets; actual GPU/mobile screenshots, visual clipping review, and physical-device performance remain required before final acceptance. The reference is a target, not a copied asset.
