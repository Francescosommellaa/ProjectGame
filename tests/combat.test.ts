import { describe, expect, it } from 'vitest';
import { ATTACK, DRILL, MOVEMENT, SIM_STEP, STAMINA } from '../src/core/config';
import {
  attackMobility,
  canSwing,
  createCombatant,
  isAlive,
  requestAttack,
  resolveSwings,
  stepCombatant,
  type Combatant,
  type Faction,
} from '../src/sim/combat';
import { createDrill, playerOf, queuePlayerAttack, stepDrill } from '../src/sim/drill';
import { weaponById } from '../src/sim/weapons';
import { speedOf, type MoveIntent, type SimWorld } from '../src/sim/sim';

const world: SimWorld = { halfWidth: 15, halfDepth: 10, obstacles: [] };
const idle: MoveIntent = { x: 0, z: 0, sprint: false };

const make = (id: string, faction: Faction, x: number, z: number, hp = 100): Combatant =>
  createCombatant(id, id, faction, x, z, hp, world);

function run(combatant: Combatant, seconds: number): void {
  const steps = Math.max(1, Math.round(seconds / SIM_STEP));
  for (let i = 0; i < steps; i += 1) stepCombatant(combatant, idle, SIM_STEP, world);
}

describe('attack state machine', () => {
  it('runs windup, active and recovery in declared order and duration', () => {
    const attacker = make('a', 'player', 0, 0);
    expect(requestAttack(attacker)).toBe(true);
    expect(attacker.attack.phase).toBe('windup');

    run(attacker, ATTACK.windup - 0.05);
    expect(attacker.attack.phase).toBe('windup');

    run(attacker, 0.06);
    expect(attacker.attack.phase).toBe('active');
    expect(attackMobility('active')).toBeLessThan(attackMobility('idle'));

    run(attacker, ATTACK.active + 0.02);
    expect(attacker.attack.phase).toBe('recovery');

    run(attacker, ATTACK.recovery + 0.02);
    expect(attacker.attack.phase).toBe('idle');
  });

  it('cannot be re-triggered mid-swing and needs the cooldown afterwards', () => {
    const attacker = make('a', 'player', 0, 0);
    requestAttack(attacker);
    expect(requestAttack(attacker, 1)).toBe(false);

    run(attacker, ATTACK.windup + ATTACK.active + ATTACK.recovery + 0.02);
    expect(attacker.attack.phase).toBe('idle');
    expect(canSwing(attacker)).toBe(false);

    run(attacker, ATTACK.cooldown + 0.08);
    expect(canSwing(attacker)).toBe(true);
  });

  it('commits the manual aim and never re-aims inside the commitment window', () => {
    const attacker = make('a', 'player', 0, 0);
    requestAttack(attacker, Math.PI / 2);
    expect(attacker.actor.facing).toBeCloseTo(Math.PI / 2, 5);
    expect(requestAttack(attacker, -Math.PI / 2)).toBe(false);
    expect(attacker.actor.facing).toBeCloseTo(Math.PI / 2, 5);
  });

  it('reports a monotonic progress inside the windup for the HUD', () => {
    const attacker = make('a', 'player', 0, 0);
    requestAttack(attacker);
    const steps = Math.round((ATTACK.windup / 2) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepCombatant(attacker, idle, SIM_STEP, world);
    expect(attacker.attack.time / ATTACK.windup).toBeGreaterThan(0.3);
    expect(attacker.attack.time / ATTACK.windup).toBeLessThan(0.7);
  });
});

describe('attack area', () => {
  it('hits a hostile inside the arc exactly once per swing', () => {
    const attacker = make('a', 'player', 0, 0);
    const front = make('front', 'enemy', 0, 1.8);
    const behind = make('behind', 'enemy', 0, -1.8);
    const far = make('far', 'enemy', 0, ATTACK.reach + 0.5);
    const friend = make('friend', 'ally', 0.3, 1.2);

    requestAttack(attacker, 0);
    run(attacker, ATTACK.windup + 0.01);
    expect(attacker.attack.phase).toBe('active');

    const hits = resolveSwings([attacker, front, behind, far, friend], DRILL.respawn, world);
    expect(hits.map((hit) => hit.targetId)).toEqual(['front']);
    const dealt = Math.max(1, Math.round(ATTACK.damage * (ATTACK.damageFalloff + (1 - ATTACK.damageFalloff) * Math.pow(1 - 1.8 / ATTACK.reach, 2))));
    expect(front.actor.hp).toBe(100 - dealt);
    expect(behind.actor.hp).toBe(100);
    expect(far.actor.hp).toBe(100);
    expect(friend.actor.hp).toBe(100);

    // Same active window, later step: the target is not struck twice.
    expect(resolveSwings([attacker, front, behind, far, friend], DRILL.respawn, world)).toHaveLength(0);
  });

  it('respects the arc edge: a target just outside the cone survives', () => {
    const attacker = make('a', 'player', 0, 0);
    const inside = make('inside', 'enemy', 0, 1.6);
    const outside = make('outside', 'enemy', 0.5, 1.6);
    requestAttack(attacker, 0);
    run(attacker, ATTACK.windup + 0.01);
    const hits = resolveSwings([attacker, inside, outside], DRILL.respawn, world);
    expect(hits.map((hit) => hit.targetId)).toEqual(['inside']);
  });

  it('downs a target and returns it to its anchor after the drill timer', () => {
    const attacker = make('a', 'player', 0, 0);
    const target = make('target', 'enemy', 0, 1.6, 1);

    requestAttack(attacker, 0);
    run(attacker, ATTACK.windup + 0.01);
    const hits = resolveSwings([attacker, target], DRILL.respawn, world);
    expect(hits).toHaveLength(1);
    expect(isAlive(target)).toBe(false);
    expect(target.downed).toBe(DRILL.respawn);

    const steps = Math.round((DRILL.respawn + 0.1) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) stepCombatant(target, idle, SIM_STEP, world);
    expect(isAlive(target)).toBe(true);
    expect(target.actor.hp).toBe(target.actor.maxHp);
    expect(target.actor.pos.z).toBeCloseTo(1.6, 5);
  });

  it('never roots the feet: a committed swing keeps most of the run speed', () => {
    const runner = make('a', 'player', 0, 0);
    const intent: MoveIntent = { x: 1, z: 0, sprint: false };
    // The equipped weapon's mobility stat scales locomotion (armory contract).
    const walkSpeed = MOVEMENT.runSpeed * weaponById(runner.weaponId).stats.moveSpeedMult;
    for (let i = 0; i < Math.round(0.5 / SIM_STEP); i += 1) {
      stepCombatant(runner, intent, SIM_STEP, world);
    }
    expect(speedOf(runner.actor)).toBeCloseTo(walkSpeed, 1);

    requestAttack(runner, 0);
    for (let i = 0; i < Math.round(0.1 / SIM_STEP); i += 1) {
      stepCombatant(runner, intent, SIM_STEP, world);
    }
    expect(runner.attack.phase).toBe('windup');
    expect(speedOf(runner.actor)).toBeGreaterThan(walkSpeed * 0.7);
  });

  it('keeps the strike out of covered bodies but lets it pass over low crates', () => {
    const strike = (cover: SimWorld): number => {
      const attacker = createCombatant('a', 'a', 'player', 0, 0, 100, cover);
      const target = createCombatant('t', 't', 'enemy', 0, 2.2, 100, cover);
      requestAttack(attacker, 0);
      for (let i = 0; i < Math.round((ATTACK.windup + 0.01) / SIM_STEP); i += 1) {
        stepCombatant(attacker, idle, SIM_STEP, cover);
      }
      return resolveSwings([attacker, target], DRILL.respawn, cover).length;
    };

    const wall: SimWorld = {
      halfWidth: 15,
      halfDepth: 10,
      obstacles: [{ x: 0, z: 1.25, hw: 1.2, hh: 0.2, h: ATTACK.coverHeight + 0.2 }],
    };
    expect(strike(wall)).toBe(0);

    const crate: SimWorld = {
      halfWidth: 15,
      halfDepth: 10,
      obstacles: [{ x: 0, z: 1.25, hw: 1.2, hh: 0.2, h: ATTACK.coverHeight - 0.2 }],
    };
    expect(strike(crate)).toBe(1);
  });

  it('slows movement while the swing is committed and restores it after', () => {
    const attacker = make('a', 'player', 0, 0);
    const control = make('control', 'player', 0, 0);
    const intent: MoveIntent = { x: 1, z: 0, sprint: false };

    requestAttack(attacker, 0);
    // Stop one step short of the active window so the sample is the swing, not recovery.
    const steps = Math.round((ATTACK.windup + ATTACK.active - SIM_STEP) / SIM_STEP);
    for (let i = 0; i < steps; i += 1) {
      stepCombatant(attacker, intent, SIM_STEP, world);
      stepCombatant(control, intent, SIM_STEP, world);
    }

    expect(attacker.attack.phase).toBe('active');
    expect(speedOf(attacker.actor)).toBeLessThan(speedOf(control.actor) * 0.9);

    // Halfway through recovery: the punish window is a window, not a root.
    const halfRecovery = Math.round((ATTACK.recovery * 0.5) / SIM_STEP);
    for (let i = 0; i < halfRecovery; i += 1) stepCombatant(attacker, intent, SIM_STEP, world);
    expect(attacker.attack.phase).toBe('recovery');
    expect(speedOf(attacker.actor)).toBeGreaterThan(speedOf(control.actor) * 0.9);

    for (let i = 0; i < halfRecovery + 2; i += 1) stepCombatant(attacker, intent, SIM_STEP, world);
    expect(attacker.attack.phase).toBe('idle');
    for (let i = 0; i < Math.round(0.4 / SIM_STEP); i += 1) stepCombatant(attacker, intent, SIM_STEP, world);
    expect(speedOf(attacker.actor)).toBeCloseTo(speedOf(control.actor), 1);
  });
});

describe('drill', () => {
  it('is deterministic for identical inputs', () => {
    const simulate = (): number[] => {
      const drill = createDrill(world);
      for (let i = 0; i < 240; i += 1) {
        stepDrill(drill, { x: i < 90 ? 0.6 : 0, z: i < 90 ? -0.4 : 0, sprint: false }, SIM_STEP, world);
      }
      return drill.combatants.flatMap((combatant) => [
        combatant.actor.pos.x,
        combatant.actor.pos.z,
        combatant.actor.hp,
        combatant.attack.phase === 'idle' ? 0 : 1,
      ]);
    };

    expect(simulate()).toEqual(simulate());
  });

  it('buffers a press but never repeats it while the button stays down', () => {
    const drill = createDrill(world);
    const player = playerOf(drill);

    queuePlayerAttack(drill, Math.PI / 2);
    expect(player.actor.facing).toBeCloseTo(Math.PI / 2, 5);
    expect(drill.buffer).toBe(ATTACK.buffer);

    let swings = 0;
    let lastPhase = player.attack.phase;
    let presses = 0;
    for (let i = 0; i < 160; i += 1) {
      // One held press during the very first windup: it must expire, not queue a second swing.
      if (i === 2) {
        queuePlayerAttack(drill, 0);
        presses += 1;
      }
      stepDrill(drill, idle, SIM_STEP, world);
      if (player.attack.phase === 'windup' && lastPhase !== 'windup') swings += 1;
      lastPhase = player.attack.phase;
    }

    expect(presses).toBe(1);
    expect(swings).toBe(1);
    expect(canSwing(player)).toBe(true);
  });

  it('repeats while the attack is held and never re-aims a committed swing', () => {
    const drill = createDrill(world);
    const player = playerOf(drill);
    // Solo drill: incoming hits must not end the measured window.
    drill.combatants.splice(1);

    let swings = 0;
    let lastPhase = player.attack.phase;
    let committedFacing = Number.NaN;
    for (let i = 0; i < 420; i += 1) {
      // What main does every frame while the input stays held.
      queuePlayerAttack(drill, 0.6);
      stepDrill(drill, idle, SIM_STEP, world);
      if (player.attack.phase === 'windup' && lastPhase !== 'windup') {
        swings += 1;
        committedFacing = player.actor.facing;
      }
      if (player.attack.phase !== 'idle') {
        expect(player.actor.facing).toBeCloseTo(committedFacing, 5);
      }
      lastPhase = player.attack.phase;
    }

    expect(swings).toBeGreaterThanOrEqual(3);
  });

  it('restores stamina and clears the sprint at respawn', () => {
    const target = make('target', 'enemy', 0, 0, 100);
    target.actor.hp = 0;
    target.downed = 0.05;
    target.actor.stamina = 2;
    target.actor.sprinting = true;
    target.actor.sprintTime = 0.3;
    target.actor.restCooldown = 0.4;
    target.actor.regenDelay = 0.5;

    for (let i = 0; i < Math.round(0.1 / SIM_STEP); i += 1) stepCombatant(target, idle, SIM_STEP, world);

    expect(isAlive(target)).toBe(true);
    expect(target.actor.hp).toBe(target.actor.maxHp);
    expect(target.actor.stamina).toBe(STAMINA.max);
    expect(target.actor.sprinting).toBe(false);
    expect(target.actor.sprintTime).toBe(0);
    expect(target.actor.restCooldown).toBe(0);
  });

  it('keeps the player downed for the respawn window instead of teleporting instantly', () => {
    const drill = createDrill(world);
    const player = playerOf(drill);
    player.actor.hp = 0;
    player.downed = DRILL.respawn;

    for (let i = 0; i < Math.round((DRILL.respawn / 2) / SIM_STEP); i += 1) {
      stepDrill(drill, { x: 1, z: 0, sprint: false }, SIM_STEP, world);
    }
    expect(isAlive(player)).toBe(false);
    expect(player.actor.pos.x).toBeCloseTo(player.anchor.x, 5);
  });
});
