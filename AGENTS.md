# AGENTS.md — ProjectGame

Rules for humans and coding agents. Read `docs/BRIEF.md` first: it is the only source of truth.
Where this file and the brief disagree, the brief wins and this file is wrong and must be fixed.

## 1. What ProjectGame is

A browser-first, mobile-first, fully 3D competitive action RPG.
Tilted top-down camera, fantasy setting, 4v4 objective mode as the competitive core.
Everything is built as production foundations, not a demo.

Founder decisions that are binding and non-negotiable:

- **Manual aim only.** No auto-aim, no aim assist, no target acquisition. Input may smooth
  ergonomics; it may never choose a target or a direction.
- **Cosmetics never affect play.** One weapon class, one ability, no stat-bearing armour.
- **Character quality has its own space.** Real geometry, blend shapes, blended animation.
  Never satisfy a character requirement with a texture swap or a scaled copy of the other sex.
- **No fake systems.** No simulated multiplayer, no decorative buttons, no invented data.
  If something is not implemented, it is not shown.

## 2. Architecture invariants

1. `src/sim/` is pure TypeScript: no DOM, no Three.js, no timers, no randomness. The same code
   will run on the match server, so sim behaviour must be deterministic for identical inputs on
   the same engine version.
2. `src/render/` owns presentation. It may read simulation state, never write it. No visual change
   can alter timing, damage, movement, collision, stamina, ability state or camera fairness.
3. `src/render/materials.ts` is the only place materials are constructed. A contract test fails the
   build otherwise. New surfaces use an existing family; adding a family is an art-direction change
   and needs the founder.
4. Tunables live in `src/core/config.ts` or a content module, never inline. A magic number in a
   system file is a bug.
5. `src/character/` generates real geometry: lofted volumes, sculpted facial planes, hair masses.
   Parts declare a skinning chain; blend shapes are relative morph targets limited to the head.
6. Camera framing is fixed and identical for all players: fixed fov, fixed distance, fixed 16:9
   stage. Bigger devices show the same world larger, never more of it.
7. Visibility is a server-side concern (Phase 3). The camera must never contribute to what a player
   can know. Enemies not visible are not sent to the client, not merely hidden.
8. New gameplay content (weapon, ability, map, creature) is added as data plus a registered visual
   contract. Adding content must not require editing the engine loop.

## 3. Quality and verification

- Run before handing over: `npm run typecheck`, `npm test`, `npm run build`.
- Never weaken, skip, rewrite or delete a test to make it pass. Fix the cause or report the failure.
- Add a test when a new invariant appears (viewport fairness, skin weights, material policy,
  sprint economy). Tests assert contracts, not implementation details.
- Do not claim 60 FPS on mobile from a desktop run. Measure, report the environment, and say what
  remains unverified. Physical-device performance is still pending.
- Visual changes need visual evidence. If you could not look at the result, say so.
- Report warnings and known gaps in the handover message, including build warnings.

## 4. Where things live

```
docs/BRIEF.md                  founder brief, verbatim, binding
docs/DECISIONS.md              approved decisions and consequences
docs/SPEC_TRACEABILITY.md      brief section → phase → module → test
docs/ROADMAP.md                verified increments and acceptance criteria
docs/ART_DIRECTION.md          style, palette, lighting, forbidden looks
docs/STYLE_CONTRACT.md         material families, budgets, fairness rules
docs/TECHNICAL_ARCHITECTURE.md modules, authority model, hosting plan
docs/CHARACTER_SYSTEM.md       anatomy, blend shapes, rig, animation, sculpt plan
docs/GAME_DESIGN.md            pillars, modes, progression, economy
docs/COMBAT_SYSTEM.md          attack/stamina/knockback/ability rules
docs/MAP_DESIGN.md             competitive map grammar
docs/MULTIPLAYER_ARCHITECTURE.md authority, protocol, visibility, deployment
docs/COMPETITIVE_RULEBOOK.md   round structure and win conditions
docs/BALANCING.md              numbers, method, open calibration
src/core/                      math, config, viewport
src/sim/                       pure simulation
src/render/                    renderer, materials, world
src/character/                 procedural sculpting, rig, animation
src/input/                     stick layout, keyboard, mouse, touch
src/ui/                        HUD, controls settings and character bench
tests/                         contracts and simulation
```

## 5. Delivery

Work in increments that are playable or inspectable on their own, each with its acceptance
criteria from `docs/ROADMAP.md`. Update the documents that the change touched. Never report a phase
as complete while any of its stated acceptance checks are unrun or failing.
