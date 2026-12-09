/**
 * Emberhold — the first competitive map.
 *
 * The map is data, not code (MAP_DESIGN §4). A 2 m authored grid defines the
 * walkable floor and the structural walls; props, bushes, sites, spawns and
 * callouts are tables. The compiler produces collision, sight occluders and a
 * 1 m navigation grid from those same numbers, so what the renderer draws, what
 * blocks movement and what blocks line of sight cannot disagree.
 *
 * Layout follows the CS-style grammar required by BRIEF §13:
 *
 *   defender spawn (north)
 *     A link        CT mid        B link
 *   A site  ——— A short — Mid — B window ——— B site
 *     |            (A hall)                 |
 *   A long                             B tunnel
 *     \                                  /
 *            attacker spawn (south)
 *
 * A is an open, long-sightline site with three approaches. B is a compact
 * courtyard with a tight door, a window and more cover. Mid holds the shrine,
 * the fastest rotation and the A hall flank, but no direct route to B tunnel.
 *
 * Pure simulation: no DOM, no Three.js, no timers, no randomness.
 */

import { BUSH, MAP_METRICS } from '../core/config';
import type { Aabb, SimWorld, Vec2 } from './sim';

export type FloorKind = 'blocked' | 'path' | 'a' | 'b' | 'mid' | 'attack' | 'defend';
export type PropKind = 'crate' | 'pillar' | 'barricade';
export type TeamSide = 'attack' | 'defend';

export interface MapRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

/** A compiled structural wall; `h` is authored by the map compiler. */
export interface WallRect extends MapRect {
  h: number;
}

export interface SolidProp extends MapRect {
  id: string;
  kind: PropKind;
  h: number;
}

export interface BushPatch extends MapRect {
  id: string;
}

export interface SiteZone {
  id: 'A' | 'B';
  name: string;
  x: number;
  z: number;
  r: number;
}

export interface SpawnZone {
  team: TeamSide;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  points: readonly Vec2[];
}

export interface Callout {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

const CELL = MAP_METRICS.cell;

/* ------------------------------------------------------------------ floor */

const GRID: readonly string[] = [
  '##############################',
  '###########DDDDDDDD###########',
  '####.......DDDDDDDD.......####',
  '####.......DDDDDDDD.......####',
  '####....###DDD..DDD###....####',
  '##AAAAAAAA####..#####BBBBBBB##',
  '##AAAAAAAA####..#####BBBBBBB##',
  '##AAAAAAAA####..#####BBBBBBB##',
  '##AAAAAAAA#MMMMMMMM##BBBBBBB##',
  '##AAAAAAAA#MMMMMMMM..BBBBBBB##',
  '##AAAAAAAA...MMMMMM##BBBBBBB##',
  '##......#....MMMMMM#####..####',
  '##......###MMMMMMMM###......##',
  '##............MM######......##',
  '##............MM######......##',
  '##......######MM######......##',
  '##......######MM######......##',
  '##......######MM######......##',
  '##......#SSSSSSSSSSSS#......##',
  '##......SSSSSSSSSSSSSS......##',
  '#########SSSSSSSSSSSS#########',
  '#########SSSSSSSSSSSS#########',
  '##############################',
];

const FLOOR_BY_CHAR: Readonly<Record<string, FloorKind>> = Object.freeze({
  '#': 'blocked',
  '.': 'path',
  A: 'a',
  B: 'b',
  M: 'mid',
  S: 'attack',
  D: 'defend',
});

const COLS = GRID[0].length;
const ROWS = GRID.length;
const HALF_WIDTH = (COLS * CELL) / 2;
const HALF_DEPTH = (ROWS * CELL) / 2;
const MIN_X = -HALF_WIDTH;
const MIN_Z = -HALF_DEPTH;

const FLOORS: readonly FloorKind[] = GRID.flatMap((row) =>
  row.split('').map((char) => FLOOR_BY_CHAR[char] ?? 'blocked'),
);
const WALKABLE_CELLS = FLOORS.reduce((total, kind) => total + (kind === 'blocked' ? 0 : 1), 0);

function floorAt(x: number, z: number): FloorKind {
  const col = Math.floor((x - MIN_X) / CELL);
  const row = Math.floor((z - MIN_Z) / CELL);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return 'blocked';
  return FLOORS[row * COLS + col];
}

/* ------------------------------------------------------------------ props */

const PROPS: readonly SolidProp[] = Object.freeze([
  /* A site — open plaza, three real blind angles. The altar is the back step of
     the site: it stays clear of the talisman so the device is never covered. */
  { id: 'a-altar', kind: 'crate', x: -20, z: -11.3, w: 3.4, d: 1.5, h: 1.0 },
  { id: 'a-tower', kind: 'pillar', x: -14.4, z: -11.4, w: 2.4, d: 2.4, h: 3.2 },
  { id: 'a-statue', kind: 'pillar', x: -24.6, z: -5.6, w: 1.8, d: 1.8, h: 2.8 },
  { id: 'a-crate', kind: 'crate', x: -15, z: -5.2, w: 1.8, d: 1.8, h: 0.9 },
  { id: 'a-crate2', kind: 'crate', x: -23.5, z: -11.4, w: 1.6, d: 1.6, h: 0.9 },
  /* A long — wide lane with a cross wall and one tall corner */
  { id: 'a-mouth-west', kind: 'pillar', x: -24.5, z: -0.8, w: 3, d: 2, h: 3.2 },
  { id: 'a-mouth-east', kind: 'pillar', x: -15.5, z: -1.2, w: 2, d: 2.4, h: 3 },
  { id: 'a-long-pillar', kind: 'pillar', x: -25.2, z: 3.8, w: 1.8, d: 1.8, h: 3 },
  { id: 'a-long-wall', kind: 'barricade', x: -21.5, z: 6.5, w: 7, d: 1, h: 1.25 },
  { id: 'a-long-crate', kind: 'crate', x: -16.5, z: 10.5, w: 2, d: 2, h: 0.9 },
  /* A hall / A short — cover on the mid flanks */
  { id: 'a-hall-crate', kind: 'crate', x: -8.5, z: 4, w: 1.8, d: 1.6, h: 0.9 },
  { id: 'a-short-crate', kind: 'crate', x: -11, z: -2, w: 1.4, d: 1.8, h: 0.9 },
  /* Mid — a low plinth you can shoot over and a tall shrine core that blocks
     the central sightline. The split keeps what you see and what blocks equal. */
  { id: 'mid-shrine-base', kind: 'barricade', x: 0, z: -3, w: 3.6, d: 3.6, h: 0.55 },
  { id: 'mid-shrine-core', kind: 'pillar', x: 0, z: -3, w: 2.4, d: 2.4, h: 3.4 },
  { id: 'mid-crate-west', kind: 'crate', x: -5.8, z: -5.8, w: 2, d: 2, h: 0.9 },
  { id: 'mid-crate-east', kind: 'crate', x: 5.8, z: 0, w: 2, d: 2, h: 0.9 },
  { id: 'mid-door-crate', kind: 'crate', x: 0.4, z: -9.2, w: 1.6, d: 1.6, h: 0.95 },
  /* B site — compact, two pillars and a low wall split the retake */
  { id: 'b-pillar-one', kind: 'pillar', x: 16.5, z: -5, w: 2.2, d: 2.2, h: 3.4 },
  { id: 'b-pillar-two', kind: 'pillar', x: 22.5, z: -9.5, w: 1.8, d: 1.8, h: 3 },
  { id: 'b-crate-one', kind: 'crate', x: 14, z: -11, w: 2, d: 2, h: 0.9 },
  { id: 'b-crate-two', kind: 'crate', x: 24.5, z: -2.5, w: 1.8, d: 1.8, h: 0.9 },
  { id: 'b-lowwall', kind: 'barricade', x: 18, z: -3.4, w: 5, d: 0.9, h: 1.2 },
  /* B tunnel — one dogleg wall and an east corner */
  { id: 'b-tunnel-wall', kind: 'barricade', x: 18, z: 9, w: 6, d: 1, h: 1.25 },
  { id: 'b-tunnel-crate', kind: 'crate', x: 24, z: 4.2, w: 1.8, d: 1.8, h: 0.9 },
  { id: 'b-tunnel-pillar', kind: 'pillar', x: 24.8, z: 7.5, w: 1.6, d: 1.6, h: 3 },
]);

/* ----------------------------------------------------------------- bushes */

const BUSHES: readonly BushPatch[] = Object.freeze([
  { id: 'bush-a-north', x: -24, z: -8.5, w: 3, d: 2.4 },
  { id: 'bush-a-south', x: -17.5, z: -4.2, w: 3, d: 2.4 },
  { id: 'bush-a-long', x: -23.5, z: 12, w: 3.4, d: 2.8 },
  { id: 'bush-a-long-north', x: -16.5, z: 2.8, w: 2.8, d: 2.4 },
  { id: 'bush-a-hall', x: -11.5, z: 4, w: 2.4, d: 1.8 },
  { id: 'bush-a-short', x: -8, z: -1.8, w: 2.4, d: 2 },
  { id: 'bush-mid-west', x: -6.2, z: -1.4, w: 2.6, d: 2.2 },
  { id: 'bush-mid-east', x: 6, z: -5.6, w: 2.4, d: 2 },
  { id: 'bush-mid-door', x: -4.4, z: -6, w: 2.2, d: 1.4 },
  { id: 'bush-b-north', x: 18.6, z: -11.4, w: 2.6, d: 1.8 },
  { id: 'bush-b-east', x: 24.8, z: -7, w: 2.4, d: 2.4 },
  { id: 'bush-b-south', x: 21.6, z: -5, w: 2.2, d: 2 },
  { id: 'bush-b-window', x: 13.2, z: -4.2, w: 2.2, d: 2.2 },
  { id: 'bush-b-tunnel', x: 23.5, z: 13.5, w: 3.2, d: 2.6 },
  { id: 'bush-b-tunnel-north', x: 15.6, z: 5.2, w: 2.4, d: 2.2 },
  { id: 'bush-a-approach', x: -19.5, z: 14.5, w: 3, d: 2.4 },
  { id: 'bush-b-approach', x: 19.5, z: 15, w: 3, d: 2.4 },
]);

/* ---------------------------------------------------------------- regions */

const SITES: readonly SiteZone[] = Object.freeze([
  { id: 'A', name: 'Sito A', x: -19, z: -7, r: 3.2 },
  { id: 'B', name: 'Sito B', x: 19, z: -7, r: 3.0 },
]);

const SPAWNS: readonly SpawnZone[] = Object.freeze([
  {
    team: 'attack',
    name: 'Spawn attaccanti',
    x: 0,
    z: 17,
    w: 24,
    d: 8,
    points: [
      { x: 0, z: 19.5 },
      { x: -3.6, z: 19.3 },
      { x: 3.6, z: 19.3 },
      { x: 0, z: 16.2 },
    ],
  },
  {
    team: 'defend',
    name: 'Spawn difensori',
    x: 0,
    z: -17,
    w: 16,
    d: 8,
    points: [
      { x: 0, z: -19.5 },
      { x: -5.5, z: -18.5 },
      { x: 5.5, z: -18.5 },
      { x: 0, z: -16.2 },
    ],
  },
]);

const CALLOUTS: readonly Callout[] = Object.freeze([
  { id: 'a-site', name: 'Sito A', x: -19, z: -7, w: 14, d: 12 },
  { id: 'b-site', name: 'Sito B', x: 19, z: -7, w: 14, d: 12 },
  { id: 'a-long', name: 'A lunga', x: -20, z: 8, w: 12, d: 18 },
  { id: 'a-hall', name: 'A hall', x: -8, z: 5, w: 12, d: 4 },
  { id: 'a-short', name: 'A short', x: -9, z: -1, w: 6, d: 4 },
  { id: 'a-link', name: 'A link', x: -15, z: -17, w: 14, d: 4 },
  { id: 'mid', name: 'Mid', x: 0, z: -2, w: 16, d: 10 },
  { id: 'mid-lane', name: 'Mid lane', x: 0, z: 8, w: 4, d: 10 },
  { id: 'ct-mid', name: 'CT mid', x: 0, z: -10, w: 4, d: 6 },
  { id: 'b-tunnel', name: 'B tunnel', x: 20, z: 9, w: 12, d: 16 },
  { id: 'b-window', name: 'B finestra', x: 10, z: -4, w: 4, d: 2 },
  { id: 'b-doors', name: 'B porte', x: 20, z: 0, w: 4, d: 2 },
  { id: 'b-link', name: 'B link', x: 14, z: -17, w: 12, d: 4 },
  { id: 'attack-spawn', name: 'Spawn attaccanti', x: 0, z: 17, w: 24, d: 8 },
  { id: 'defend-spawn', name: 'Spawn difensori', x: 0, z: -17, w: 16, d: 8 },
]);

/** Hold points by side and site. Defender lurks sit inside bushes. */
export const HOLD_POINTS = Object.freeze({
  attackA: [
    { x: -16.8, z: -7.8 },
    { x: -21.8, z: -3.6 },
    { x: -20.8, z: -10.6 },
  ],
  attackB: [
    { x: 14.8, z: -4.2 },
    { x: 20.6, z: -10.8 },
    { x: 19.2, z: -2.2 },
  ],
  defendA: [
    { x: -23.2, z: -8 },
    { x: -19, z: -11.2 },
    { x: -21.2, z: -2.2 },
  ],
  defendB: [
    { x: 15, z: -8 },
    { x: 24.8, z: -7 },
    { x: 20.5, z: -9.5 },
  ],
  rotateMid: [
    { x: -4.8, z: -4.2 },
    { x: 4.8, z: -4.2 },
  ],
} as const);

/* ------------------------------------------------------------- collisions */

function circleFree(
  x: number,
  z: number,
  radius: number,
  walls: readonly MapRect[],
  props: readonly MapRect[],
  halfWidth: number,
  halfDepth: number,
): boolean {
  if (x < -halfWidth + radius || x > halfWidth - radius) return false;
  if (z < -halfDepth + radius || z > halfDepth - radius) return false;

  for (const rect of walls) {
    const closestX = Math.max(rect.x - rect.w / 2, Math.min(x, rect.x + rect.w / 2));
    const closestZ = Math.max(rect.z - rect.d / 2, Math.min(z, rect.z + rect.d / 2));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  for (const rect of props) {
    const closestX = Math.max(rect.x - rect.w / 2, Math.min(x, rect.x + rect.w / 2));
    const closestZ = Math.max(rect.z - rect.d / 2, Math.min(z, rect.z + rect.d / 2));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) return false;
  }
  return true;
}

/** Slab-method segment/AABB test, inclusive. */
function segmentHitsRect(ax: number, az: number, bx: number, bz: number, rect: MapRect): boolean {
  const minX = rect.x - rect.w / 2;
  const maxX = rect.x + rect.w / 2;
  const minZ = rect.z - rect.d / 2;
  const maxZ = rect.z + rect.d / 2;
  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-9) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-9) {
    if (az < minZ || az > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - az) * inv;
    let t2 = (maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= 0 && tMin <= 1;
}

/* ------------------------------------------------------------------ walls */

interface WallRun {
  start: number;
  end: number;
  firstRow: number;
  lastRow: number;
}

/** Merge blocked grid cells into as few rectangles as possible. */
function compileWalls(): WallRect[] {
  const walls: WallRect[] = [];
  let active = new Map<string, WallRun>();

  const emit = (run: WallRun): void => {
    const w = (run.end - run.start + 1) * CELL;
    const d = (run.lastRow - run.firstRow + 1) * CELL;
    /* The outer ring is a low rim: the camera sits behind the south edge at
       every spawn and a 3.2 m wall there would hide the player. */
    const outerRow = run.firstRow === 0 || run.lastRow === ROWS - 1;
    walls.push({
      x: MIN_X + (run.start * CELL + w / 2),
      z: MIN_Z + (run.firstRow * CELL + d / 2),
      w,
      d,
      h: outerRow ? MAP_METRICS.rimHeight : MAP_METRICS.wallHeight,
    });
  };

  for (let row = 0; row < ROWS; row += 1) {
    const line = GRID[row];
    const current = new Map<string, WallRun>();
    let col = 0;
    while (col < COLS) {
      if (line[col] !== '#') {
        col += 1;
        continue;
      }
      let end = col;
      while (end + 1 < COLS && line[end + 1] === '#') end += 1;
      const key = `${col}:${end}`;
      const previous = active.get(key);
      if (previous && previous.lastRow === row - 1) {
        previous.lastRow = row;
        current.set(key, previous);
      } else {
        if (previous) emit(previous);
        current.set(key, { start: col, end, firstRow: row, lastRow: row });
      }
      col = end + 1;
    }
    for (const [key, run] of active) {
      if (current.get(key) !== run) emit(run);
    }
    active = current;
  }
  for (const run of active.values()) emit(run);
  return walls;
}

/* -------------------------------------------------------------- entrances */

/**
 * Counts distinct approaches into a site: boundary cells that touch a walkable
 * cell outside the site, clustered when adjacent (a 12 m mouth counts once).
 */
function countEntrances(floors: readonly FloorKind[], target: 'a' | 'b'): number {
  const boundary = new Set<number>();
  const isSite = (index: number): boolean => floors[index] === target;
  const isOpen = (index: number): boolean => floors[index] !== 'blocked';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const index = row * COLS + col;
      if (!isSite(index)) continue;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        const neighbour = nr * COLS + nc;
        if (isOpen(neighbour) && !isSite(neighbour)) boundary.add(neighbour);
      }
    }
  }

  let entrances = 0;
  const seen = new Set<number>();
  for (const start of boundary) {
    if (seen.has(start)) continue;
    entrances += 1;
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const current = queue.pop() as number;
      const col = current % COLS;
      const row = (current - col) / COLS;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
        const neighbour = nr * COLS + nc;
        if (!boundary.has(neighbour) || seen.has(neighbour)) continue;
        seen.add(neighbour);
        queue.push(neighbour);
      }
    }
  }
  return entrances;
}

/* ------------------------------------------------------------ navigation */

const NAV_EIGHT: readonly (readonly [number, number])[] = Object.freeze([
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]);

export class NavGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cell: number;
  readonly minX: number;
  readonly minZ: number;
  private readonly blocked: Uint8Array;
  private readonly walls: readonly MapRect[];
  private readonly props: readonly MapRect[];
  private readonly halfWidth: number;
  private readonly halfDepth: number;

  constructor(
    cols: number,
    rows: number,
    cell: number,
    minX: number,
    minZ: number,
    walls: readonly MapRect[],
    props: readonly MapRect[],
    halfWidth: number,
    halfDepth: number,
  ) {
    this.cols = cols;
    this.rows = rows;
    this.cell = cell;
    this.minX = minX;
    this.minZ = minZ;
    this.walls = walls;
    this.props = props;
    this.halfWidth = halfWidth;
    this.halfDepth = halfDepth;
    this.blocked = new Uint8Array(cols * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = minX + (col + 0.5) * cell;
        const z = minZ + (row + 0.5) * cell;
        this.blocked[row * cols + col] = circleFree(
          x,
          z,
          MAP_METRICS.navClearance,
          walls,
          props,
          halfWidth,
          halfDepth,
        )
          ? 0
          : 1;
      }
    }
  }

  private indexAt(x: number, z: number): number {
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cell)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cell)));
    return row * this.cols + col;
  }

  centre(index: number): Vec2 {
    const col = index % this.cols;
    const row = (index - col) / this.cols;
    return {
      x: this.minX + (col + 0.5) * this.cell,
      z: this.minZ + (row + 0.5) * this.cell,
    };
  }

  walkable(index: number): boolean {
    return this.blocked[index] === 0;
  }

  freeAt(x: number, z: number, radius: number = MAP_METRICS.navClearance): boolean {
    return circleFree(x, z, radius, this.walls, this.props, this.halfWidth, this.halfDepth);
  }

  private nearestFree(index: number): number {
    if (this.walkable(index)) return index;
    const col = index % this.cols;
    const row = (index - col) / this.cols;
    for (let radius = 1; radius <= 8; radius += 1) {
      for (let dr = -radius; dr <= radius; dr += 1) {
        for (let dc = -radius; dc <= radius; dc += 1) {
          if (Math.abs(dc) !== radius && Math.abs(dr) !== radius) continue;
          const nc = col + dc;
          const nr = row + dr;
          if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
          const candidate = nr * this.cols + nc;
          if (this.walkable(candidate)) return candidate;
        }
      }
    }
    return -1;
  }

  /** True when a body of `radius` can walk the straight segment. */
  lineClear(from: Vec2, to: Vec2, radius: number = MAP_METRICS.navClearance): boolean {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-5) return this.freeAt(from.x, from.z, radius);
    const steps = Math.max(1, Math.ceil(distance / 0.25));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      if (!this.freeAt(from.x + dx * t, from.z + dz * t, radius)) return false;
    }
    return true;
  }

  /** BFS path on the nav grid, then string-pulled into a walkable polyline. */
  findPath(start: Vec2, goal: Vec2): Vec2[] {
    const startIndex = this.nearestFree(this.indexAt(start.x, start.z));
    const goalIndex = this.nearestFree(this.indexAt(goal.x, goal.z));
    if (startIndex < 0 || goalIndex < 0) return [];
    if (startIndex === goalIndex) return [{ x: goal.x, z: goal.z }];

    const total = this.cols * this.rows;
    const previous = new Int32Array(total).fill(-1);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    previous[startIndex] = startIndex;
    queue[tail] = startIndex;
    tail += 1;

    while (head < tail && previous[goalIndex] === -1) {
      const current = queue[head];
      head += 1;
      const col = current % this.cols;
      const row = (current - col) / this.cols;
      for (const [dc, dr] of NAV_EIGHT) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const neighbour = nr * this.cols + nc;
        if (previous[neighbour] !== -1 || !this.walkable(neighbour)) continue;
        if (dc !== 0 && dr !== 0) {
          // Never cut a diagonal through two blocked orthogonal cells.
          if (!this.walkable(row * this.cols + nc) || !this.walkable(nr * this.cols + col)) continue;
        }
        previous[neighbour] = current;
        queue[tail] = neighbour;
        tail += 1;
      }
    }

    if (previous[goalIndex] === -1) return [];

    const cells: number[] = [];
    let cursor = goalIndex;
    while (cursor !== startIndex) {
      cells.push(cursor);
      cursor = previous[cursor];
    }
    cells.push(startIndex);
    cells.reverse();

    const points = cells.map((index) => this.centre(index));
    points[0] = { x: start.x, z: start.z };
    const smoothed: Vec2[] = [points[0]];
    let anchor = 0;
    while (anchor < points.length - 1) {
      let next = points.length - 1;
      while (next > anchor + 1 && !this.lineClear(points[anchor], points[next], 0.36)) next -= 1;
      smoothed.push(points[next]);
      anchor = next;
    }
    if (this.freeAt(goal.x, goal.z, 0.34) && this.lineClear(smoothed[smoothed.length - 1], goal, 0.34)) {
      smoothed.push({ x: goal.x, z: goal.z });
    }
    return smoothed;
  }

  /** Shortest walkable distance in metres, or null when unreachable. */
  distance(from: Vec2, to: Vec2): number | null {
    const startIndex = this.nearestFree(this.indexAt(from.x, from.z));
    const goalIndex = this.nearestFree(this.indexAt(to.x, to.z));
    if (startIndex < 0 || goalIndex < 0) return null;

    const total = this.cols * this.rows;
    const depth = new Int32Array(total).fill(-1);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    depth[startIndex] = 0;
    queue[tail] = startIndex;
    tail += 1;
    while (head < tail) {
      const current = queue[head];
      head += 1;
      if (current === goalIndex) break;
      const col = current % this.cols;
      const row = (current - col) / this.cols;
      for (const [dc, dr] of NAV_EIGHT) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const neighbour = nr * this.cols + nc;
        if (depth[neighbour] !== -1 || !this.walkable(neighbour)) continue;
        depth[neighbour] = depth[current] + 1;
        queue[tail] = neighbour;
        tail += 1;
      }
    }
    return depth[goalIndex] < 0 ? null : depth[goalIndex] * this.cell;
  }
}

/* ------------------------------------------------------------ tactical map */

export interface TacticalMap {
  id: string;
  name: string;
  bounds: { halfWidth: number; halfDepth: number };
  grid: { cols: number; rows: number; cell: number; minX: number; minZ: number; floors: readonly FloorKind[] };
  walls: readonly WallRect[];
  props: readonly SolidProp[];
  bushes: readonly BushPatch[];
  sites: readonly SiteZone[];
  spawns: readonly SpawnZone[];
  callouts: readonly Callout[];
  world: SimWorld;
  nav: NavGrid;
  hub: Vec2;
  stats: {
    walkableCells: number;
    wallRects: number;
    entrancesA: number;
    entrancesB: number;
    attackToA: number;
    attackToB: number;
    defendToA: number;
    defendToB: number;
    rotation: number;
  };
  isFree(x: number, z: number, radius?: number): boolean;
  floorKind(x: number, z: number): FloorKind;
  bushAt(x: number, z: number): BushPatch | null;
  siteAt(x: number, z: number): SiteZone | null;
  calloutAt(x: number, z: number): Callout | null;
  sightBlocked(ax: number, az: number, bx: number, bz: number): boolean;
  spawnPoint(team: TeamSide, index: number): Vec2;
}

function buildMap(): TacticalMap {
  const walls = compileWalls();
  const obstacles: Aabb[] = [
    ...walls.map((rect) => ({ x: rect.x, z: rect.z, hw: rect.w / 2, hh: rect.d / 2 })),
    ...PROPS.map((prop) => ({ x: prop.x, z: prop.z, hw: prop.w / 2, hh: prop.d / 2 })),
  ];
  const world: SimWorld = { halfWidth: HALF_WIDTH, halfDepth: HALF_DEPTH, obstacles };

  const nav = new NavGrid(
    Math.round((HALF_WIDTH * 2) / MAP_METRICS.navCell),
    Math.round((HALF_DEPTH * 2) / MAP_METRICS.navCell),
    MAP_METRICS.navCell,
    MIN_X,
    MIN_Z,
    walls,
    PROPS,
    HALF_WIDTH,
    HALF_DEPTH,
  );

  const attackSpawn = SPAWNS[0].points[0];
  const defendSpawn = SPAWNS[1].points[0];
  const aSite = SITES[0];
  const bSite = SITES[1];
  const attackToA = nav.distance(attackSpawn, { x: aSite.x, z: aSite.z }) ?? 0;
  const attackToB = nav.distance(attackSpawn, { x: bSite.x, z: bSite.z }) ?? 0;
  const defendToA = nav.distance(defendSpawn, { x: aSite.x, z: aSite.z }) ?? 0;
  const defendToB = nav.distance(defendSpawn, { x: bSite.x, z: bSite.z }) ?? 0;

  /* Smallest rectangle wins: a short corridor must not report its parent lane. */
  const orderedCallouts = [...CALLOUTS].sort((a, b) => a.w * a.d - b.w * b.d);

  const isFree = (x: number, z: number, radius: number = MAP_METRICS.navClearance): boolean =>
    circleFree(x, z, radius, walls, PROPS, HALF_WIDTH, HALF_DEPTH);

  return {
    id: 'emberhold',
    name: 'Emberhold',
    bounds: { halfWidth: HALF_WIDTH, halfDepth: HALF_DEPTH },
    grid: { cols: COLS, rows: ROWS, cell: CELL, minX: MIN_X, minZ: MIN_Z, floors: FLOORS },
    walls,
    props: PROPS,
    bushes: BUSHES,
    sites: SITES,
    spawns: SPAWNS,
    callouts: CALLOUTS,
    world,
    nav,
    hub: { x: 0, z: 19.5 },
    stats: {
      walkableCells: WALKABLE_CELLS,
      wallRects: walls.length,
      entrancesA: countEntrances(FLOORS, 'a'),
      entrancesB: countEntrances(FLOORS, 'b'),
      attackToA,
      attackToB,
      defendToA,
      defendToB,
      rotation: (defendToA + defendToB) / 2,
    },
    isFree,
    floorKind: floorAt,
    bushAt(x, z) {
      /* The concealment footprint follows the rounded foliage silhouette, not
         the authored rectangle. A body standing on the visible leaves is hidden
         even at a corner, and the moment it steps off the leaves it is exposed. */
      for (const bush of BUSHES) {
        const rx = bush.w / 2 + BUSH.footprintPad;
        const rz = bush.d / 2 + BUSH.footprintPad;
        const nx = (x - bush.x) / rx;
        const nz = (z - bush.z) / rz;
        if (nx * nx + nz * nz <= 1) return bush;
      }
      return null;
    },
    siteAt(x, z) {
      for (const site of SITES) {
        if (Math.hypot(x - site.x, z - site.z) <= site.r) return site;
      }
      return null;
    },
    calloutAt(x, z) {
      for (const callout of orderedCallouts) {
        if (
          x >= callout.x - callout.w / 2 &&
          x <= callout.x + callout.w / 2 &&
          z >= callout.z - callout.d / 2 &&
          z <= callout.z + callout.d / 2
        ) {
          return callout;
        }
      }
      return null;
    },
    sightBlocked(ax, az, bx, bz) {
      for (const wall of walls) {
        if (wall.h < MAP_METRICS.sightBlockHeight) continue;
        if (segmentHitsRect(ax, az, bx, bz, wall)) return true;
      }
      for (const prop of PROPS) {
        if (prop.h < MAP_METRICS.sightBlockHeight) continue;
        if (segmentHitsRect(ax, az, bx, bz, prop)) return true;
      }
      return false;
    },
    spawnPoint(team, index) {
      const zone = team === 'attack' ? SPAWNS[0] : SPAWNS[1];
      const point = zone.points[index % zone.points.length];
      return { x: point.x, z: point.z };
    },
  };
}

export const EMBERHOLD: TacticalMap = buildMap();
