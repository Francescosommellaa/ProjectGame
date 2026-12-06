import { describe, expect, it } from 'vitest';
import { MOVEMENT, SIM_STEP, STAMINA } from '../src/core/config';
import { advance, canSprint, createActor, speedOf, stepActor, type MoveIntent, type SimWorld } from '../src/sim/sim';

const world: SimWorld = {
  halfWidth: 15,
  halfDepth: 10,
  obstacles: [{ x: 0, z: -3, hw: 1, hh: 1 }],
};

const intent = (x: number, z: number, sprint = false): MoveIntent => ({ x, z, sprint });

describe('movement', () => {
  it('accelerates to the run speed and clamps there', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(1, 0), 1.2, world);
    expect(speedOf(actor)).toBeCloseTo(MOVEMENT.runSpeed, 1);
    expect(speedOf(actor)).toBeLessThanOrEqual(MOVEMENT.runSpeed + 0.001);
  });

  it('normalises diagonals: no free speed', () => {
    const straight = createActor(world, -5, 5);
    const diagonal = createActor(world, -5, 5);
    advance(straight, intent(1, 0), 0.8, world);
    advance(diagonal, intent(1, 1), 0.8, world);
    expect(speedOf(diagonal)).toBeCloseTo(speedOf(straight), 2);
  });

  it('stops within a fraction of a second after release', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(1, 0), 0.6, world);
    advance(actor, intent(0, 0), 0.25, world);
    expect(speedOf(actor)).toBeLessThan(0.05);
  });

  it('turns toward the manual aim without snapping through NaN', () => {
    const actor = createActor(world, 0, 0);
    for (let i = 0; i < 60; i += 1) stepActor(actor, intent(0, 0), SIM_STEP, world);
    expect(actor.facing).toBe(0);
  });
});

describe('sprint and stamina', () => {
  it('is faster than running while it lasts', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(-1, 0), 0.4, world);
    advance(actor, intent(-1, 0, true), 0.3, world);
    expect(speedOf(actor)).toBeGreaterThan(MOVEMENT.runSpeed + 1);
  });

  it('is a burst, then needs recovery', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(-1, 0, true), STAMINA.burst + 0.05, world);
    expect(actor.sprinting).toBe(false);
    expect(canSprint(actor)).toBe(false);
    expect(actor.stamina).toBeLessThan(STAMINA.max);
  });

  it('never goes negative and regenerates while moving', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(1, 0, true), 2.5, world);
    expect(actor.stamina).toBeGreaterThanOrEqual(0);
    const before = actor.stamina;
    advance(actor, intent(1, 0), 1.5, world);
    expect(actor.stamina).toBeGreaterThan(before);
    expect(actor.stamina).toBeLessThanOrEqual(STAMINA.max);
  });

  it('cannot sprint without stamina or while standing still', () => {
    const actor = createActor(world, -5, 5);
    advance(actor, intent(0, 0, true), 1, world);
    expect(actor.sprinting).toBe(false);
    expect(actor.stamina).toBe(STAMINA.max);

    actor.stamina = STAMINA.minStart - 1;
    actor.regenDelay = 10;
    advance(actor, intent(1, 0, true), 0.4, world);
    expect(actor.sprinting).toBe(false);
  });
});

describe('collision and bounds', () => {
  it('does not pass through an obstacle', () => {
    const actor = createActor(world, 0, 2);
    advance(actor, intent(0, -1), 2, world);
    // Obstacle spans z in [-4, -2]; actor radius keeps it outside.
    expect(actor.pos.z).toBeGreaterThan(-2 + actor.radius - 0.05);
  });

  it('stays inside the arena', () => {
    const actor = createActor(world, 0, 0);
    advance(actor, intent(1, 1), 8, world);
    expect(actor.pos.x).toBeLessThanOrEqual(world.halfWidth - actor.radius + 0.001);
    expect(actor.pos.z).toBeLessThanOrEqual(world.halfDepth - actor.radius + 0.001);
  });

  it('is deterministic for identical inputs', () => {
    const a = createActor(world, 2, 3);
    const b = createActor(world, 2, 3);
    for (let i = 0; i < 240; i += 1) {
      const x = Math.sin(i * 0.05) * 0.7 + 0.2;
      const z = Math.cos(i * 0.031) * 0.6;
      stepActor(a, intent(x, z, i % 90 === 0), SIM_STEP, world);
      stepActor(b, intent(x, z, i % 90 === 0), SIM_STEP, world);
    }
    expect(a.pos.x).toBe(b.pos.x);
    expect(a.pos.z).toBe(b.pos.z);
    expect(a.stamina).toBe(b.stamina);
  });
});
