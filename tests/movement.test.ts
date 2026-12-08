import { describe, expect, it } from 'vitest';
import { ATTACK, DRILL, MOVEMENT, SIM_STEP, STAMINA, STEP } from '../src/core/config';
import {
  advance,
  canStep,
  createActor,
  speedOf,
  stepActor,
  type MoveIntent,
  type SimWorld,
} from '../src/sim/sim';
import {
  canStepNow,
  createCombatant,
  requestAttack,
  stepCombatant,
  type Combatant,
} from '../src/sim/combat';
import { DEFAULT_WEAPON_ID, weaponById } from '../src/sim/weapons';
import {
  createDrill,
  playerOf,
  queuePlayerAttack,
  queuePlayerStep,
  stepDrill,
  type Drill,
} from '../src/sim/drill';

const open: SimWorld = { halfWidth: 15, halfDepth: 10, obstacles: [] };

const intent = (x: number, z: number, patch: Partial<MoveIntent> = {}): MoveIntent => ({
  x,
  z,
  sprint: false,
  ...patch,
});

const idle: MoveIntent = { x: 0, z: 0, sprint: false };
/** The equipped weapon owns the swing clock. */
const W = weaponById(DEFAULT_WEAPON_ID).stats;

/** A long, thin wall across x at z = 0, for surface-flow contracts. */
const wallWorld: SimWorld = {
  halfWidth: 15,
  halfDepth: 10,
  obstacles: [{ x: 0, z: 0, hw: 8, hh: 0.35 }],
};

const boxWorld: SimWorld = {
  halfWidth: 15,
  halfDepth: 10,
  obstacles: [{ x: 0, z: 0, hw: 1, hh: 1 }],
};

describe('intent becomes motion', () => {
  it('reaches run speed within four fixed steps', () => {
    const actor = createActor(open, -4, 0);
    advance(actor, intent(1, 0), SIM_STEP * 4, open);
    expect(speedOf(actor)).toBeCloseTo(MOVEMENT.runSpeed, 2);
  });

  it('reverses direction inside three steps', () => {
    const actor = createActor(open, -4, 0);
    advance(actor, intent(1, 0), 0.3, open);
    expect(actor.vel.x).toBeGreaterThan(0);
    advance(actor, intent(-1, 0), SIM_STEP * 3, open);
    expect(actor.vel.x).toBeLessThan(0);
  });

  it('stops inside three steps after release', () => {
    const actor = createActor(open, -4, 0);
    advance(actor, intent(1, 0), 0.4, open);
    advance(actor, idle, SIM_STEP * 3, open);
    expect(speedOf(actor)).toBeLessThan(0.05);
  });

  it('keeps analog throttle: a half stick walks, it does not snap to a run', () => {
    const actor = createActor(open, -4, 0);
    advance(actor, intent(1, 0, { throttle: 0.5 }), 0.3, open);
    expect(speedOf(actor)).toBeCloseTo(MOVEMENT.runSpeed * 0.5, 1);
  });
});

describe('surface flow', () => {
  it('carves a wall at full tangential speed instead of stalling against it', () => {
    const actor = createActor(wallWorld, -4, 2.0);
    advance(actor, intent(0.6, -0.8), 1.4, wallWorld);

    // Never penetrates: the body stops exactly one radius above the wall.
    expect(actor.pos.z).toBeGreaterThanOrEqual(0.35 + actor.radius - 0.02);
    expect(actor.pos.z).toBeLessThan(0.35 + actor.radius + 0.02);

    // Full speed along the wall, not the 60% of the raw diagonal.
    expect(actor.vel.x).toBeGreaterThan(MOVEMENT.runSpeed * 0.9);
    expect(speedOf(actor)).toBeGreaterThan(MOVEMENT.runSpeed * 0.9);
    expect(speedOf(actor)).toBeLessThanOrEqual(MOVEMENT.runSpeed + 0.02);
  });

  it('holds full speed every step while pressed against the arena bound', () => {
    const actor = createActor(open, -13, 9.2);
    advance(actor, intent(1, 1), 1.2, open);
    expect(actor.pos.z).toBeCloseTo(10 - actor.radius, 5);

    // The contact must survive every step, not alternate: the old strict bound
    // test dropped it on the clamp and halved the slide on alternate frames.
    let slowest = Infinity;
    for (let i = 0; i < 30; i += 1) {
      stepActor(actor, intent(1, 1), SIM_STEP, open);
      slowest = Math.min(slowest, speedOf(actor));
    }
    expect(slowest).toBeGreaterThan(MOVEMENT.runSpeed * 0.98);
    expect(actor.vel.x).toBeCloseTo(MOVEMENT.runSpeed, 2);
    expect(Math.abs(actor.vel.z)).toBeLessThan(0.01);
  });

  it('does not add speed beyond the run speed', () => {
    const actor = createActor(wallWorld, -4, 2.0);
    advance(actor, intent(-1, -1), 1.2, wallWorld);
    expect(speedOf(actor)).toBeLessThanOrEqual(MOVEMENT.runSpeed + 0.02);
  });

  it('rounds a grazed corner without catching on it', () => {
    const actor = createActor(boxWorld, -2.4, 1.6);
    advance(actor, intent(1, -0.35), 1.2, boxWorld);
    // Passed the corner instead of being held by it.
    expect(actor.pos.x).toBeGreaterThan(1.6);
    // And it is outside the footprint, not sunk into the box.
    const gapX = Math.abs(actor.pos.x) - (1 + actor.radius);
    const gapZ = Math.abs(actor.pos.z) - (1 + actor.radius);
    expect(Math.max(gapX, gapZ)).toBeGreaterThan(-0.03);
  });

  it('slides around a corner hit head-on instead of freezing', () => {
    const actor = createActor(boxWorld, -3, 3);
    advance(actor, intent(1, -1), 1.0, boxWorld);
    expect(actor.pos.x).toBeGreaterThan(0.5);
  });

  it('stops against a flat wall when the input is straight into it', () => {
    const actor = createActor(wallWorld, 0, 2.0);
    advance(actor, intent(0, -1), 1.0, wallWorld);
    expect(speedOf(actor)).toBeLessThan(0.05);
    expect(actor.pos.z).toBeCloseTo(0.35 + actor.radius, 2);
  });
});

describe('step', () => {
  const stepIntent = (x: number, z: number): MoveIntent => intent(x, z, { step: true });

  it('surges further than a run over the same window and pays stamina', () => {
    const actor = createActor(open, -4, 0);
    const runner = createActor(open, -4, 0);
    advance(actor, intent(1, 0), 0.2, open);
    advance(runner, intent(1, 0), 0.2, open);

    const beforeX = actor.pos.x;
    const stamina = actor.stamina;
    // One step past the window: the surge ends exactly at `duration`, and the
    // fixed step may land a fraction before it.
    advance(actor, stepIntent(1, 0), STEP.duration + SIM_STEP, open);
    advance(runner, intent(1, 0), STEP.duration + SIM_STEP, open);

    expect(actor.pos.x - beforeX).toBeGreaterThan((runner.pos.x - beforeX) * 1.6);
    expect(actor.stamina).toBeLessThan(stamina);
    expect(actor.stamina).toBeCloseTo(stamina - STEP.cost, 0);
    expect(actor.stepTime).toBe(0);
    expect(canStep(actor)).toBe(false);
  });

  it('bends the heading with the stick during the step', () => {
    const actor = createActor(open, 0, 0);
    stepActor(actor, stepIntent(0, 1), SIM_STEP, open);
    // Step committed north, then the stick sweeps east: the body carves right.
    const startZ = actor.pos.z;
    advance(actor, intent(1, 0), STEP.duration, open);
    expect(actor.pos.x).toBeGreaterThan(0.25);
    expect(actor.pos.z).toBeGreaterThan(startZ);
  });

  it('steps from a standstill toward the facing', () => {
    const actor = createActor(open, 0, 0);
    actor.facing = Math.PI / 2;
    advance(actor, { x: 0, z: 0, sprint: false, step: true }, SIM_STEP * 2, open);
    expect(actor.pos.x).toBeGreaterThan(0);
    expect(actor.pos.z).toBeCloseTo(0, 1);
  });

  it('respects cooldown and the stamina gate', () => {
    const actor = createActor(open, 0, 0);
    stepActor(actor, stepIntent(1, 0), SIM_STEP, open);
    advance(actor, idle, STEP.duration, open);
    stepActor(actor, stepIntent(1, 0), SIM_STEP, open);
    expect(actor.stepTime).toBe(0);

    const tired = createActor(open, 0, 0);
    tired.stamina = STEP.minStamina - 1;
    stepActor(tired, stepIntent(1, 0), SIM_STEP, open);
    expect(tired.stepTime).toBe(0);
  });

  it('is refused inside the committed attack window but allowed in recovery', () => {
    const attacker = createCombatant('a', 'a', 'player', 0, 0, 100, open);
    requestAttack(attacker, 0);
    stepCombatant(attacker, intent(1, 0, { step: true }), SIM_STEP, open);
    expect(attacker.actor.stepTime).toBe(0);

    const steps = Math.round((W.windup + W.active + 0.01) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepCombatant(attacker, idle, SIM_STEP, open);
    expect(attacker.attack.phase).toBe('recovery');

    stepCombatant(attacker, intent(1, 0, { step: true }), SIM_STEP, open);
    expect(attacker.actor.stepTime).toBeGreaterThan(0);
  });

  it('stays deterministic with dashes and wall contact', () => {
    const simulate = (): number[] => {
      const actor = createActor(wallWorld, -3, 3);
      for (let i = 0; i < 180; i += 1) {
        const angle = i * 0.02;
        const patch: Partial<MoveIntent> = { step: i === 40 || i === 120 };
        stepActor(actor, intent(Math.cos(angle), Math.sin(angle), patch), SIM_STEP, wallWorld);
      }
      return [actor.pos.x, actor.pos.z, actor.vel.x, actor.vel.z, actor.stamina, actor.stepCooldown];
    };
    expect(simulate()).toEqual(simulate());
  });
});

describe('step readiness', () => {
  const run = (combatant: Combatant, seconds: number): void => {
    const steps = Math.max(1, Math.round(seconds / SIM_STEP));
    for (let i = 0; i < steps; i += 1) stepCombatant(combatant, idle, SIM_STEP, open);
  };

  it('is false in windup and active, true in recovery', () => {
    const combatant = createCombatant('a', 'a', 'player', 0, 0, 100, open);
    expect(canStepNow(combatant)).toBe(true);

    requestAttack(combatant, 0);
    expect(combatant.attack.phase).toBe('windup');
    expect(canStepNow(combatant)).toBe(false);

    run(combatant, W.windup + 0.01);
    expect(combatant.attack.phase).toBe('active');
    expect(canStepNow(combatant)).toBe(false);

    run(combatant, W.active + 0.01);
    expect(combatant.attack.phase).toBe('recovery');
    expect(canStepNow(combatant)).toBe(true);
  });

  it('is false while downed, cooling down or out of stamina', () => {
    const combatant = createCombatant('b', 'b', 'player', 0, 0, 100, open);
    combatant.downed = 1;
    expect(canStepNow(combatant)).toBe(false);

    combatant.downed = 0;
    combatant.actor.stepCooldown = 0.2;
    expect(canStepNow(combatant)).toBe(false);

    combatant.actor.stepCooldown = 0;
    combatant.actor.stamina = STEP.minStamina - 1;
    expect(canStepNow(combatant)).toBe(false);
  });

  it('drops a step queued in the same frame as an attack', () => {
    const drill = createDrill(open);
    const player = playerOf(drill);

    queuePlayerAttack(drill, 0);
    queuePlayerStep(drill);
    expect(drill.stepBuffer).toBeGreaterThan(0);

    stepDrill(drill, idle, SIM_STEP, open);
    expect(player.attack.phase).toBe('windup');
    expect(drill.stepBuffer).toBe(0);
    expect(player.actor.stepTime).toBe(0);
  });

  it('refuses the press in windup and accepts it in recovery', () => {
    const drill = createDrill(open);
    const player = playerOf(drill);

    requestAttack(player, 0);
    queuePlayerStep(drill);
    expect(drill.stepBuffer).toBe(0);

    const steps = Math.round((W.windup + W.active + 0.01) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepDrill(drill, idle, SIM_STEP, open);
    expect(player.attack.phase).toBe('recovery');

    queuePlayerStep(drill);
    expect(drill.stepBuffer).toBeGreaterThan(0);
  });
});

describe('drill bots use the step', () => {
  const gap = (a: Combatant, b: Combatant): number =>
    Math.hypot(a.actor.pos.x - b.actor.pos.x, a.actor.pos.z - b.actor.pos.z);

  /** Player and enemy-a in the open, with both bystanders parked out of the way. */
  const lineup = (): { drill: Drill; player: Combatant; enemy: Combatant } => {
    const drill = createDrill(open);
    const player = playerOf(drill);
    const enemy = drill.combatants.find((entry) => entry.id === 'enemy-a');
    if (!enemy) throw new Error('enemy-a missing from the drill roster');
    for (const other of drill.combatants) {
      if (other === player || other === enemy) continue;
      other.actor.pos.x = other.faction === 'enemy' ? 12 : -12;
      other.actor.pos.z = -9;
    }
    player.actor.pos.x = 0;
    player.actor.pos.z = 0;
    return { drill, player, enemy };
  };

  it('steps into engage range for the same cost and cooldown the player pays', () => {
    const { drill, player, enemy } = lineup();
    enemy.actor.pos.x = 0;
    // With ranged weapons reach exceeds the closing band, so the enemy is
    // already inside reach; the step still fires to close the gap.
    enemy.actor.pos.z = DRILL.stepEngage * 0.72;
    const before = gap(player, enemy);

    stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.actor.stepTime).toBeGreaterThan(0);
    expect(enemy.actor.stamina).toBeCloseTo(STAMINA.max - STEP.cost, 5);
    expect(enemy.actor.stepCooldown).toBeCloseTo(STEP.cooldown, 5);

    // The surge closes on the player instead of drifting past them.
    for (let i = 0; i < 10; i += 1) stepDrill(drill, idle, SIM_STEP, open);
    expect(gap(player, enemy)).toBeLessThan(before - 1);
  });

  it('steps out when the opponent is inside its retreat band', () => {
    const { drill, player, enemy } = lineup();
    enemy.actor.pos.x = 0;
    enemy.actor.pos.z = DRILL.retreat * 0.7;
    const before = gap(player, enemy);

    stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.actor.stepTime).toBeGreaterThan(0);
    expect(enemy.actor.stamina).toBeCloseTo(STAMINA.max - STEP.cost, 5);

    // Committed away from the opponent, not into them.
    const away = Math.atan2(
      enemy.actor.pos.x - player.actor.pos.x,
      enemy.actor.pos.z - player.actor.pos.z,
    );
    expect(Math.cos(enemy.actor.stepAngle - away)).toBeGreaterThan(0.7);

    for (let i = 0; i < 12; i += 1) stepDrill(drill, idle, SIM_STEP, open);
    expect(gap(player, enemy)).toBeGreaterThan(before + 1);
  });

  it('shares the phase gate with the player: no step in windup or active, free in recovery', () => {
    const { drill, enemy } = lineup();
    enemy.actor.pos.x = 0;
    enemy.actor.pos.z = DRILL.stepEngage * 0.72;
    requestAttack(enemy, 0);
    // The gate the bot reads before it ever requests a step.
    expect(canStepNow(enemy)).toBe(false);

    const committed = Math.round((W.windup + W.active - SIM_STEP) / SIM_STEP);
    for (let i = 0; i < committed; i += 1) stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.attack.phase).toBe('active');
    expect(canStepNow(enemy)).toBe(false);
    // The swing never roots the body: the refused verb is the step, not movement.
    expect(speedOf(enemy.actor)).toBeGreaterThan(1);
    expect(enemy.actor.stepTime).toBe(0);

    stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.attack.phase).toBe('recovery');
    expect(canStepNow(enemy)).toBe(true);
  });

  it('needs a reaction beat before it can swing at a target it just saw', () => {
    const { drill, enemy } = lineup();
    enemy.actor.pos.x = 0;
    enemy.actor.pos.z = 1.6;
    // The think cadence is already due: only the reaction beat can hold the swing.
    enemy.ai.think = 0;

    stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.attack.phase).toBe('idle');
    expect(enemy.ai.react).toBeGreaterThan(0);

    const beats = Math.round((DRILL.reaction + SIM_STEP * 2) / SIM_STEP);
    for (let i = 0; i < beats; i += 1) stepDrill(drill, idle, SIM_STEP, open);
    expect(enemy.attack.phase).not.toBe('idle');
  });

  it('does not chase, step or swing at a body behind cover', () => {
    const walled: SimWorld = {
      halfWidth: 15,
      halfDepth: 10,
      obstacles: [{ x: 0, z: -1.3, hw: 2.4, hh: 0.25, h: 2.1 }],
    };
    const drill = createDrill(walled);
    const player = playerOf(drill);
    const enemy = drill.combatants.find((entry) => entry.id === 'enemy-a');
    if (!enemy) throw new Error('enemy-a missing from the drill roster');
    player.actor.pos.x = 0;
    player.actor.pos.z = 0;
    // Inside sight range, but the wall sits between the two bodies.
    enemy.actor.pos.x = 0;
    enemy.actor.pos.z = -2.8;
    for (const other of drill.combatants) {
      if (other === player || other === enemy) continue;
      other.actor.pos.x = other.faction === 'enemy' ? 13.5 : -13.5;
      other.actor.pos.z = -9;
    }

    for (let i = 0; i < Math.round(1.6 / SIM_STEP); i += 1) stepDrill(drill, idle, SIM_STEP, walled);

    expect(player.actor.hp).toBe(player.actor.maxHp);
    expect(enemy.attack.phase).toBe('idle');
    // It never spends a step on something it cannot see.
    expect(enemy.actor.stamina).toBe(STAMINA.max);
  });
});
