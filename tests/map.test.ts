import { describe, expect, it } from 'vitest';
import { BUSH, MAP_METRICS } from '../src/core/config';
import { createCombatant, requestAttack } from '../src/sim/combat';
import { EMBERHOLD } from '../src/sim/map';
import { canSee, isConcealed, visibleEnemies } from '../src/sim/visibility';

const map = EMBERHOLD;

function pathLength(points: readonly { x: number; z: number }[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index].x - points[index - 1].x, points[index].z - points[index - 1].z);
  }
  return total;
}

function insideRect(
  x: number,
  z: number,
  rect: { x: number; z: number; w: number; d: number },
): boolean {
  return Math.abs(x - rect.x) <= rect.w / 2 && Math.abs(z - rect.z) <= rect.d / 2;
}

function rectsOverlap(
  a: { x: number; z: number; w: number; d: number },
  b: { x: number; z: number; w: number; d: number },
): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
}

describe('Emberhold — competitive map contract', () => {
  it('compiles a complete grid at the declared cell size', () => {
    expect(map.grid.cell).toBe(MAP_METRICS.cell);
    expect(map.grid.cols).toBe(30);
    expect(map.grid.rows).toBe(23);
    expect(map.grid.floors).toHaveLength(30 * 23);
    expect(map.bounds.halfWidth).toBe(30);
    expect(map.bounds.halfDepth).toBe(23);
    expect(map.stats.walkableCells).toBeGreaterThan(300);
    expect(map.walls.length).toBeGreaterThan(15);
  });

  it('keeps every spawn point free, inside its camp and outside bushes', () => {
    for (const spawn of map.spawns) {
      expect(spawn.points.length).toBeGreaterThanOrEqual(4);
      for (const point of spawn.points) {
        expect(map.floorKind(point.x, point.z)).not.toBe('blocked');
        expect(map.isFree(point.x, point.z, 0.34), `${spawn.team} spawn ${point.x},${point.z}`).toBe(true);
        expect(map.bushAt(point.x, point.z), `${spawn.team} spawn in bush`).toBeNull();
        const zone = map.spawns.find(
          (entry) => entry.team === spawn.team && insideRect(point.x, point.z, entry),
        );
        expect(zone, `${spawn.team} spawn inside its zone`).toBeTruthy();
      }
    }
  });

  it('has no solid prop sitting on a spawn point', () => {
    for (const spawn of map.spawns) {
      for (const point of spawn.points) {
        for (const prop of map.props) {
          expect(insideRect(point.x, point.z, prop), `${prop.id} on ${spawn.team} spawn`).toBe(false);
        }
      }
    }
  });

  it('reaches every walkable nav cell from the attacker spawn', () => {
    const nav = map.nav;
    const startPoint = map.spawnPoint('attack', 0);
    let start = -1;
    for (let index = 0; index < nav.cols * nav.rows; index += 1) {
      if (!nav.walkable(index)) continue;
      const centre = nav.centre(index);
      if (Math.hypot(centre.x - startPoint.x, centre.z - startPoint.z) < 1.5) {
        start = index;
        break;
      }
    }
    expect(start).toBeGreaterThanOrEqual(0);

    const seen = new Uint8Array(nav.cols * nav.rows);
    const queue = [start];
    seen[start] = 1;
    let reached = 0;
    while (queue.length > 0) {
      const current = queue.pop() as number;
      reached += 1;
      const col = current % nav.cols;
      const row = (current - col) / nav.cols;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= nav.cols || nr < 0 || nr >= nav.rows) continue;
        const next = nr * nav.cols + nc;
        if (seen[next] || !nav.walkable(next)) continue;
        if (dc !== 0 && dr !== 0) {
          if (!nav.walkable(row * nav.cols + nc) || !nav.walkable(nr * nav.cols + col)) continue;
        }
        seen[next] = 1;
        queue.push(next);
      }
    }

    let walkable = 0;
    for (let index = 0; index < nav.cols * nav.rows; index += 1) if (nav.walkable(index)) walkable += 1;
    expect(walkable).toBeGreaterThan(1000);
    expect(reached).toBe(walkable);
  });

  it('balances attacker lanes and defender rotations', () => {
    const stats = map.stats;
    const attackGap = Math.abs(stats.attackToA - stats.attackToB) / Math.max(stats.attackToA, stats.attackToB);
    const defendGap = Math.abs(stats.defendToA - stats.defendToB) / Math.max(stats.defendToA, stats.defendToB);

    expect(stats.attackToA).toBeGreaterThan(20);
    expect(stats.attackToB).toBeGreaterThan(20);
    expect(attackGap, 'attacker paths to A and B must be comparable').toBeLessThan(0.2);
    expect(defendGap, 'defender rotations must be comparable').toBeLessThan(0.25);
  });

  it('produces walkable nav paths into both sites from both spawns', () => {
    for (const team of ['attack', 'defend'] as const) {
      for (const site of map.sites) {
        const start = map.spawnPoint(team, 0);
        const path = map.nav.findPath(start, { x: site.x, z: site.z });
        expect(path.length, `${team} → ${site.id}`).toBeGreaterThan(0);
        expect(pathLength(path)).toBeLessThan(55);
        for (let index = 1; index < path.length; index += 1) {
          expect(
            map.nav.lineClear(path[index - 1], path[index], 0.34),
            `${team} → ${site.id} segment ${index}`,
          ).toBe(true);
        }
      }
    }
  });

  it('gives each site several entrances, bushes and cover', () => {
    expect(map.stats.entrancesA).toBeGreaterThanOrEqual(2);
    expect(map.stats.entrancesB).toBeGreaterThanOrEqual(2);

    for (const site of map.sites) {
      const bushes = map.bushes.filter(
        (bush) => Math.hypot(bush.x - site.x, bush.z - site.z) <= site.r + 5.5,
      );
      const cover = map.props.filter(
        (prop) => Math.hypot(prop.x - site.x, prop.z - site.z) <= site.r + 6,
      );
      expect(bushes.length, `${site.id} approaches need bushes`).toBeGreaterThanOrEqual(2);
      expect(cover.length, `${site.id} needs cover`).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every site device clear of solid props', () => {
    for (const site of map.sites) {
      for (const prop of map.props) {
        expect(
          Math.hypot(prop.x - site.x, prop.z - site.z),
          `${prop.id} covers the ${site.id} talisman`,
        ).toBeGreaterThan(2.6);
      }
    }
  });

  it('places bushes outside spawns and clear of tall geometry', () => {
    for (const bush of map.bushes) {
      for (const spawn of map.spawns) {
        expect(rectsOverlap(bush, spawn), `${bush.id} inside ${spawn.team} spawn`).toBe(false);
      }
      for (const prop of map.props) {
        if (prop.h < MAP_METRICS.sightBlockHeight) continue;
        expect(rectsOverlap(bush, prop), `${bush.id} overlaps tall ${prop.id}`).toBe(false);
      }
    }

    const callouts = new Set(
      map.bushes.map((bush) => map.calloutAt(bush.x, bush.z)?.id ?? 'none'),
    );
    expect(callouts.size).toBeGreaterThanOrEqual(5);
  });

  it('keeps the outer rim below sight so the fixed camera clears it', () => {
    const edgeRows = map.walls.filter(
      (wall) => wall.z - wall.d / 2 <= -map.bounds.halfDepth + 1e-6 || wall.z + wall.d / 2 >= map.bounds.halfDepth - 1e-6,
    );
    expect(edgeRows.length).toBeGreaterThan(0);
    for (const rim of edgeRows) expect(rim.h).toBeLessThan(MAP_METRICS.sightBlockHeight);
    expect(MAP_METRICS.rimHeight).toBeLessThan(MAP_METRICS.sightBlockHeight);
  });

  it('blocks every spawn-to-spawn sightline', () => {
    for (const attacker of map.spawns[0].points) {
      for (const defender of map.spawns[1].points) {
        expect(
          map.sightBlocked(attacker.x, attacker.z, defender.x, defender.z),
          `${attacker.x},${attacker.z} → ${defender.x},${defender.z}`,
        ).toBe(true);
      }
    }
  });

  it('separates tall sight blockers from low movement cover', () => {
    // Mid shrine: the reason the two spawns cannot see each other.
    expect(map.sightBlocked(0, 19.5, 0, -19.5)).toBe(true);
    // The A altar is chest height: it blocks bodies, not eyes.
    expect(map.isFree(-20, -11.3, 0.3)).toBe(false);
    expect(map.sightBlocked(-20, -16, -20, -6)).toBe(false);
    // A structural wall blocks both.
    expect(map.isFree(-30 + 1, 0, 0.3)).toBe(false);
    expect(map.sightBlocked(-19, -7, 19, -7)).toBe(true);
  });
});

describe('visibility and bushes', () => {
  const world = map.world;
  const bush = map.bushes.find((entry) => entry.id === 'bush-mid-west');
  if (!bush) throw new Error('bush-mid-west missing');
  const target = createCombatant('target', 'Target', 'enemy', bush.x, bush.z, 100, world);
  const observer = createCombatant('observer', 'Observer', 'player', bush.x, bush.z + 2.6, 100, world);

  it('conceals a body inside a bush until proximity or a reveal', () => {
    expect(isConcealed(target, map)).toBe(true);
    expect(canSee(observer, target, map)).toBe(false);

    // Same body, close enough that the enemy is standing in the leaves.
    const close = createCombatant('close', 'Close', 'player', bush.x, bush.z + 1.1, 100, world);
    expect(canSee(close, target, map)).toBe(true);

    // Attacking from a bush gives the position away for a moment.
    expect(requestAttack(target, 0)).toBe(true);
    expect(target.reveal).toBeCloseTo(BUSH.attackReveal, 5);
    expect(isConcealed(target, map)).toBe(false);
    expect(canSee(observer, target, map)).toBe(true);
    target.reveal = 0;
  });

  it('conceals every bush patch and exposes the body at its edge', () => {
    const offsets: readonly (readonly [number, number])[] = [
      [0, 0],
      [-0.28, 0.16],
      [0.28, -0.16],
      [0.12, 0.3],
      [-0.12, -0.3],
    ];
    for (const bush of map.bushes) {
      for (let index = 0; index < offsets.length; index += 1) {
        const [fx, fz] = offsets[index];
        const body = createCombatant(
          `${bush.id}:${index}`,
          'Hidden',
          'enemy',
          bush.x + bush.w * fx,
          bush.z + bush.d * fz,
          100,
          world,
        );
        expect(isConcealed(body, map), `${bush.id} hides ${fx},${fz}`).toBe(true);
      }
      /* Just outside the leaves in some direction. Some patches touch another
         patch, so the probe skips positions that still sit in a neighbour. */
      const reach = BUSH.footprintPad + 0.3;
      const probes: readonly (readonly [number, number])[] = [
        [bush.x + bush.w / 2 + reach, bush.z],
        [bush.x - bush.w / 2 - reach, bush.z],
        [bush.x, bush.z + bush.d / 2 + reach],
        [bush.x, bush.z - bush.d / 2 - reach],
      ];
      const outside = probes.find(([x, z]) => map.bushAt(x, z) === null);
      expect(outside, `${bush.id} needs an exposed edge`).toBeTruthy();
      const exposed = createCombatant(
        `${bush.id}:out`,
        'Exposed',
        'enemy',
        (outside as readonly [number, number])[0],
        (outside as readonly [number, number])[1],
        100,
        world,
      );
      expect(isConcealed(exposed, map), `${bush.id} edge`).toBe(false);
    }
  });

  it('never shows a body through a wall, hidden or not', () => {
    const attacker = createCombatant('attacker', 'Attacker', 'player', 0, 19.5, 100, world);
    const defender = createCombatant('defender', 'Defender', 'enemy', 0, -19.5, 100, world);
    expect(canSee(attacker, defender, map)).toBe(false);
    expect(visibleEnemies(attacker, [attacker, defender], map)).toHaveLength(0);
  });

  it('always knows teammates, regardless of walls', () => {
    const attacker = createCombatant('attacker', 'Attacker', 'player', 0, 19.5, 100, world);
    const ally = createCombatant('ally', 'Ally', 'ally', 0, -19.5, 100, world);
    expect(canSee(attacker, ally, map)).toBe(true);
    expect(visibleEnemies(attacker, [attacker, ally], map)).toHaveLength(0);
  });
});
