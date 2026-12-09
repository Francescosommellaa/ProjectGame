/**
 * Emberhold presentation.
 *
 * Brawl-Stars-like readability over a dark fantasy palette: chunky rounded
 * volumes, saturated zone floors, dark outlines and a bright top face on every
 * wall. The floor tint names the area (A warm, B cool, mid stone, spawns team
 * tinted) before the minimap is consulted, and every bush is a real cluster of
 * volumes, not a flat decal.
 *
 * Only presentation lives here: no collision or sight data is derived from this
 * file. Geometry is generated from the map tables already compiled by
 * `src/sim/map.ts`.
 */

import * as THREE from 'three';
import { MAP_METRICS, PRESENTATION, type VisualMode } from '../core/config';
import { box, loft, mergeStatic } from '../character/geometry';
import type { FloorKind, TacticalMap } from '../sim/map';
import { materials, type MaterialFamily } from './materials';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Bucket {
  family: MaterialFamily;
  tint: number;
  emissive?: number;
  list: THREE.BufferGeometry[];
}

export interface MapView {
  group: THREE.Group;
  dispose(): void;
}

export function createMapView(map: TacticalMap, mode: VisualMode): MapView {
  const profile = PRESENTATION[mode];
  const palette = profile.map;
  const group = new THREE.Group();
  group.name = `map:${map.id}`;

  const buckets = new Map<string, Bucket>();
  const put = (family: MaterialFamily, tint: number, geometry: THREE.BufferGeometry, emissive?: number): void => {
    const key = `${family}:${tint}:${emissive ?? ''}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { family, tint, emissive, list: [] };
      buckets.set(key, bucket);
    }
    bucket.list.push(geometry);
  };

  /* ------------------------------------------------------------------ floor */

  const cell = map.grid.cell;
  for (let row = 0; row < map.grid.rows; row += 1) {
    for (let col = 0; col < map.grid.cols; col += 1) {
      const kind = map.grid.floors[row * map.grid.cols + col];
      if (kind === 'blocked') continue;
      const tint = floorTint(kind, col, row);
      const height = 0.05 + ((col * 3 + row * 5) % 3) * 0.004;
      const x = map.grid.minX + cell * (col + 0.5);
      const z = map.grid.minZ + cell * (row + 0.5);
      put('foliage', tint, box(cell - 0.08, height, cell - 0.08, V(x, height / 2, z)));
    }
  }

  function floorTint(kind: FloorKind, col: number, row: number): number {
    const tint = palette.floor[kind === 'blocked' ? 'path' : kind];
    return tint[(col * 7 + row * 13) % tint.length];
  }

  /* dark earth under and around the map, so the edge never shows a void */
  put('stone', palette.earth, box(map.bounds.halfWidth * 2 + 16, 0.6, map.bounds.halfDepth * 2 + 16, V(0, -0.3, 0)));

  /* ------------------------------------------------------------ structural */

  map.walls.forEach((wall, wallIndex) => {
    const h = wall.h;
    const low = h < MAP_METRICS.sightBlockHeight;
    const side = low ? palette.wallDark : palette.wallSide;
    const top = low ? palette.wallDark : palette.wallTop;
    /* Base and body share one footprint: no coincident faces, no coplanar
       overlaps and no grid seam under the wall. */
    const baseH = Math.min(0.45, h * 0.45);
    put('stone', palette.wallDark, box(wall.w, baseH, wall.d, V(wall.x, baseH / 2, wall.z)));
    put('stone', side, box(wall.w, h - baseH, wall.d, V(wall.x, baseH + (h - baseH) / 2, wall.z)));
    /* One coping per rectangle: a dark rim wider than the body, then a light
       plate that covers the full footprint. Neighbouring plates meet edge to
       edge, so a wall run reads as one solid block, not slabs with dark gaps. */
    put('stone', palette.wallDark, box(wall.w + 0.2, 0.22, wall.d + 0.2, V(wall.x, h + 0.02, wall.z)));
    put('stone', top, box(wall.w, 0.16, wall.d, V(wall.x, h + 0.15, wall.z)));
    const band = Math.min(0.62, h * 0.55);
    // A few millimetres of separation keep neighbouring bands from sharing a plane.
    put('metal', palette.trim, box(wall.w + 0.1, 0.07, wall.d + 0.1, V(wall.x, band + (wallIndex % 4) * 0.004, wall.z)));
  });

  /* ------------------------------------------------------------------ props */

  for (const prop of map.props) {
    if (prop.id === 'mid-shrine-base') {
      /* Two-step octagonal plinth: low cover, never a sight blocker. */
      const plinth = loft(
        [
          { y: 0, rx: 1.75, rz: 1.75, power: 3 },
          { y: 0.16, rx: 1.75, rz: 1.75, power: 3 },
          { y: 0.22, rx: 1.58, rz: 1.58, power: 3 },
          { y: 0.44, rx: 1.5, rz: 1.5, power: 3 },
          { y: 0.5, rx: 1.3, rz: 1.3, power: 3 },
        ],
        12,
      );
      plinth.translate(prop.x, 0, prop.z);
      put('stone', palette.shrine, plinth);
      put('stone', palette.shrineTop, loft([
        { y: 0.5, rx: 1.32, rz: 1.32, power: 3 },
        { y: 0.56, rx: 1.18, rz: 1.18, power: 3 },
      ], 12).translate(prop.x, 0, prop.z));
      put('metal', palette.trim, box(prop.w * 0.82, 0.05, prop.d * 0.82, V(prop.x, 0.35, prop.z)));
      continue;
    }
    if (prop.id === 'a-altar') {
      /* A is the ceremonial site: a stepped stone altar on the back edge,
         kept off the talisman so the device stays readable. */
      put('stone', palette.wallDark, box(prop.w, 0.28, prop.d, V(prop.x, 0.14, prop.z)));
      put('stone', palette.shrine, box(prop.w * 0.84, prop.h - 0.42, prop.d * 0.84, V(prop.x, 0.28 + (prop.h - 0.42) / 2, prop.z)));
      put('stone', palette.shrineTop, box(prop.w * 0.94, 0.18, prop.d * 0.94, V(prop.x, prop.h - 0.09, prop.z)));
      put('metal', palette.trim, box(prop.w * 0.88, 0.06, prop.d * 0.88, V(prop.x, 0.42, prop.z)));
      put('metal', palette.trim, box(prop.w * 0.5, 0.035, prop.d * 0.5, V(prop.x, prop.h + 0.01, prop.z)));
      continue;
    }
    if (prop.id === 'mid-shrine-core') {
      /* Tapered shrine tower with a warm flame: the mid landmark. */
      const tower = loft(
        [
          { y: 0.55, rx: 1.18, rz: 1.18, power: 5 },
          { y: 0.72, rx: 1.06, rz: 1.06, power: 5 },
          { y: 2.4, rx: 0.74, rz: 0.74, power: 5 },
          { y: 2.62, rx: 0.9, rz: 0.9, power: 5 },
          { y: 3.0, rx: 1.0, rz: 1.0, power: 5 },
        ],
        8,
      );
      tower.translate(prop.x, 0, prop.z);
      put('stone', palette.shrine, tower);
      put('stone', palette.shrineTop, box(2.1, 0.16, 2.1, V(prop.x, 3.08, prop.z)));
      put('metal', palette.trim, box(2.16, 0.07, 2.16, V(prop.x, 2.94, prop.z)));
      put('metal', palette.trim, box(1.7, 0.05, 1.7, V(prop.x, 1.24, prop.z)));
      const bowl = loft(
        [
          { y: 3.18, rx: 0.28, rz: 0.28, power: 3 },
          { y: 3.26, rx: 0.5, rz: 0.5, power: 3 },
          { y: 3.36, rx: 0.56, rz: 0.56, power: 3 },
          { y: 3.42, rx: 0.44, rz: 0.44, power: 3 },
        ],
        10,
      );
      bowl.translate(prop.x, 0, prop.z);
      put('metal', palette.trim, bowl);
      const flame = new THREE.OctahedronGeometry(0.36, 0);
      flame.scale(1, 1.9, 1);
      flame.translate(prop.x, 3.82, prop.z);
      put('emissive', 0xff8a3d, flame, 0xff6a00);
      put('metal', palette.trim, new THREE.TorusGeometry(0.62, 0.04, 4, 10).rotateX(Math.PI / 2).translate(prop.x, 3.18, prop.z));
      continue;
    }
    if (prop.kind === 'crate') {
      const lidH = 0.16;
      put('wood', palette.crate, box(prop.w, prop.h - lidH, prop.d, V(prop.x, (prop.h - lidH) / 2, prop.z)));
      put('wood', palette.crateBand, box(prop.w + 0.05, lidH, prop.d + 0.05, V(prop.x, prop.h - lidH / 2, prop.z)));
      put('metal', palette.trim, box(prop.w * 0.9, 0.05, prop.d * 0.12, V(prop.x, prop.h + 0.02, prop.z)));
      for (const side of [-1, 1]) {
        for (const face of [-1, 1]) {
          put('metal', palette.trim, box(0.1, prop.h - lidH, 0.1, V(prop.x + side * (prop.w / 2 - 0.06), (prop.h - lidH) / 2, prop.z + face * (prop.d / 2 - 0.06))));
        }
      }
    } else if (prop.kind === 'pillar') {
      const r = Math.min(prop.w, prop.d) / 2;
      const geometry = loft(
        [
          { y: 0, rx: r * 1.1, rz: r * 1.1, power: 4 },
          { y: 0.26, rx: r * 0.94, rz: r * 0.94, power: 4 },
          { y: 0.44, rx: r * 0.78, rz: r * 0.78, power: 4 },
          { y: prop.h - 0.36, rx: r * 0.7, rz: r * 0.7, power: 4 },
          { y: prop.h - 0.16, rx: r * 0.94, rz: r * 0.94, power: 4 },
          { y: prop.h, rx: r * 1.08, rz: r * 1.08, power: 4 },
        ],
        8,
      );
      geometry.translate(prop.x, 0, prop.z);
      put('stone', palette.wallSide, geometry);
      put('stone', palette.wallTop, box(prop.w * 1.02, 0.14, prop.d * 1.02, V(prop.x, prop.h + 0.06, prop.z)));
      put('metal', palette.trim, box(prop.w * 0.76, 0.08, prop.d * 0.76, V(prop.x, prop.h * 0.62, prop.z)));
    } else {
      put('stone', palette.wallSide, box(prop.w, prop.h, prop.d, V(prop.x, prop.h / 2, prop.z)));
      put('metal', palette.trim, box(prop.w + 0.08, 0.08, prop.d + 0.08, V(prop.x, prop.h + 0.02, prop.z)));
      put('stone', palette.wallDark, box(prop.w + 0.12, 0.16, prop.d + 0.12, V(prop.x, 0.08, prop.z)));
    }
  }

  /* ----------------------------------------------------------------- bushes */

  const crownProfile = (radius: number, height: number): THREE.BufferGeometry =>
    loft(
      [
        { y: 0, rx: radius * 1.02, rz: radius * 1.02, power: 2.3 },
        { y: height * 0.34, rx: radius * 1.12, rz: radius * 1.12, power: 2.3 },
        { y: height * 0.63, rx: radius * 0.94, rz: radius * 0.94, power: 2.3 },
        { y: height * 0.84, rx: radius * 0.55, rz: radius * 0.55, power: 2.3 },
        { y: height, rx: radius * 0.12, rz: radius * 0.12, power: 2.3 },
      ],
      8,
    );

  /* Overlapping crowns, all inside the authored footprint: the concealment
     ellipse in `map.bushAt` covers every leaf the player can see. */
  const blobPattern: readonly { x: number; z: number; size: number; height: number }[] = [
    { x: 0, z: 0, size: 0.62, height: 2.0 },
    { x: 0.46, z: 0.14, size: 0.47, height: 1.72 },
    { x: -0.44, z: 0.2, size: 0.48, height: 1.8 },
    { x: 0.08, z: 0.46, size: 0.45, height: 1.64 },
    { x: -0.14, z: -0.48, size: 0.44, height: 1.6 },
    { x: 0.46, z: -0.42, size: 0.4, height: 1.44 },
    { x: -0.5, z: -0.36, size: 0.41, height: 1.48 },
    { x: 0.02, z: 0.12, size: 0.5, height: 2.2 },
    { x: -0.02, z: -0.06, size: 0.34, height: 2.44 },
  ];

  for (let index = 0; index < map.bushes.length; index += 1) {
    const bush = map.bushes[index];
    const halfW = bush.w / 2;
    const halfD = bush.d / 2;
    const r = Math.min(halfW, halfD);
    /* Opaque skirt fills the whole footprint: the floor never shows through
       the cluster, and its dark edge is the outline Brawl-style bushes use. */
    const skirt = loft(
      [
        { y: 0.015, rx: halfW - 0.03, rz: halfD - 0.03, power: 2.6 },
        { y: 0.2, rx: halfW - 0.03, rz: halfD - 0.03, power: 2.6 },
        { y: 0.44, rx: halfW * 0.92, rz: halfD * 0.92, power: 2.4 },
        { y: 0.52, rx: halfW * 0.74, rz: halfD * 0.74, power: 2.4 },
      ],
      12,
    );
    skirt.translate(bush.x, 0, bush.z);
    put('foliage', palette.bushDark, skirt);

    for (let blob = 0; blob < blobPattern.length; blob += 1) {
      const { x, z, size, height } = blobPattern[blob];
      const radius = r * size;
      const crown = crownProfile(radius, radius * height);
      crown.translate(bush.x + x * halfW, 0.06, bush.z + z * halfD);
      put('foliage', palette.bush[(index * 2 + blob) % palette.bush.length], crown);
    }
  }

  /* ------------------------------------------------------------------ sites */

  for (const site of map.sites) {
    const tint = site.id === 'A' ? palette.siteA : palette.siteB;
    const ring = new THREE.TorusGeometry(site.r - 0.3, 0.085, 5, 52);
    ring.rotateX(Math.PI / 2);
    ring.translate(site.x, 0.1, site.z);
    put('metal', tint, ring);

    const inner = new THREE.TorusGeometry(site.r - 0.85, 0.035, 4, 44);
    inner.rotateX(Math.PI / 2);
    inner.translate(site.x, 0.085, site.z);
    put('emissive', tint, inner, tint);

    /* The objective landmark is the site talisman (render/talisman.ts), not a
       floating crystal: two emissive markers on one point hid each other. */

    /* two banners on the site edge, so the zone reads from any approach */
    const bannerX = site.x + (site.id === 'A' ? 3.6 : -3.6);
    const pole = box(0.09, 2.5, 0.09, V(bannerX, 1.25, site.z + 2.6));
    pole.rotateY(site.id === 'A' ? -0.4 : 0.4);
    put('metal', palette.trim, pole);
    const cloth = box(0.95, 1.0, 0.05, V(bannerX + (site.id === 'A' ? 0.42 : -0.42), 2.05, site.z + 2.6));
    cloth.rotateY(site.id === 'A' ? -0.4 : 0.4);
    put('cloth', tint, cloth);
  }

  /* ---------------------------------------------------------------- spawns */

  for (const spawn of map.spawns) {
    const tint = spawn.team === 'attack' ? palette.spawnAttack : palette.spawnDefend;
    const pad = loft(
      [
        { y: 0.01, rx: 3.0, rz: 2.2, power: 2.6 },
        { y: 0.07, rx: 2.9, rz: 2.1, power: 2.6 },
      ],
      28,
    );
    pad.translate(spawn.x, 0, spawn.z - 1.6);
    put('stone', tint, pad);

    const ring = new THREE.TorusGeometry(2.86, 0.06, 4, 44);
    ring.rotateX(Math.PI / 2);
    ring.scale(1, 0.74, 1);
    ring.translate(spawn.x, 0.11, spawn.z - 1.6);
    put('metal', tint, ring);

    for (const side of [-1, 1]) {
      const x = spawn.x + side * (spawn.w / 2 - 1.3);
      const pole = box(0.12, 3.2, 0.12, V(x, 1.6, spawn.z + (spawn.team === 'attack' ? 1.2 : -1.2)));
      put('metal', palette.trim, pole);
      const flag = box(0.08, 1.1, 0.85, V(x, 2.65, spawn.z + (spawn.team === 'attack' ? 1.75 : -1.75)));
      put('cloth', tint, flag);
    }
  }

  /* The attacker muster dais is where the hero waits in the hub. Walkable. */
  const dais = loft(
    [
      { y: 0, rx: 2.9, rz: 2.9, power: 3 },
      { y: 0.07, rx: 2.9, rz: 2.9, power: 3 },
      { y: 0.12, rx: 2.72, rz: 2.72, power: 3 },
    ],
    32,
  );
  dais.translate(map.hub.x, 0, map.hub.z);
  put('stone', palette.floor.attack[2], dais);
  const daisRing = new THREE.TorusGeometry(2.2, 0.06, 5, 44);
  daisRing.rotateX(Math.PI / 2);
  daisRing.translate(map.hub.x, 0.14, map.hub.z);
  put('metal', palette.trim, daisRing);

  /* ------------------------------------------------------------- landscape */

  for (const [x, z, scale] of [
    [-34, -26, 1.2],
    [-29, -29, 0.95],
    [34, -25, 1.15],
    [29, -28, 0.9],
    [-35, 24, 1.1],
    [-28, 28, 0.92],
    [35, 23, 1.18],
    [30, 27, 0.96],
    [0, -30, 1.05],
    [0, 30, 1.0],
    [-15, -29, 0.85],
    [16, 29, 0.88],
  ] as const) {
    const trunk = loft(
      [
        { y: 0, rx: 0.24 * scale, rz: 0.24 * scale },
        { y: 1.5 * scale, rx: 0.15 * scale, rz: 0.15 * scale },
        { y: 2.5 * scale, rx: 0.1 * scale, rz: 0.1 * scale },
      ],
      7,
    );
    trunk.translate(x, 0, z);
    put('wood', 0x8a5a30, trunk);
    for (let tier = 0; tier < 3; tier += 1) {
      const baseY = (1.55 + tier * 0.95) * scale;
      const radius = (1.6 - tier * 0.36) * scale;
      const cone = loft(
        [
          { y: baseY, rx: radius, rz: radius, power: 2.2 },
          { y: baseY + 1.3 * scale, rx: radius * 0.12, rz: radius * 0.12, power: 2.2 },
        ],
        9,
      );
      cone.translate(x, 0, z);
      put('foliage', tier % 2 === 0 ? 0x4aa84a : 0x55b855, cone);
    }
  }

  for (const [x, z, size] of [
    [-32, -20, 1.1],
    [31, -19, 0.9],
    [-31, 20, 0.85],
    [32, 19, 1.05],
    [-24, -27, 0.7],
    [25, 27, 0.72],
  ] as const) {
    const rock = loft(
      [
        { y: 0, rx: 0.9 * size, rz: 0.7 * size, power: 2.6 },
        { y: 0.45 * size, rx: 1.0 * size, rz: 0.8 * size, power: 2.6 },
        { y: 0.85 * size, rx: 0.55 * size, rz: 0.5 * size, power: 2.6 },
      ],
      7,
    );
    rock.translate(x, 0, z);
    put('stone', 0x8a7a60, rock);
  }

  /* ------------------------------------------------------------------- bake */

  for (const bucket of buckets.values()) {
    const merged = mergeStatic(bucket.list);
    const mesh = new THREE.Mesh(merged, materials.get(bucket.family, bucket.tint, bucket.emissive));
    mesh.name = `map:${bucket.family}:${bucket.tint.toString(16)}`;
    mesh.castShadow = bucket.family !== 'emissive';
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const geometry of bucket.list) geometry.dispose();
  }

  function dispose(): void {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
  }

  return { group, dispose };
}
