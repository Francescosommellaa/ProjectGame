/**
 * Buy-phase spawn gates, drawn from the very slabs the simulation collides with.
 *
 * The ring lives in `PvpMatch.barriers`; this module only gives it a body:
 * stone plinth, metal frame and a gold energy field, all from the material
 * library. It is presentation, so it never decides when the gates are up: the
 * caller toggles it from `match.barriersActive`, which the round state machine
 * owns.
 */

import * as THREE from 'three';
import { materials } from './materials';
import type { SpawnBarrier } from '../sim/pvp';

export interface SpawnBarriersView {
  group: THREE.Group;
  setActive(active: boolean): void;
}

export function createSpawnBarriers(barriers: readonly SpawnBarrier[]): SpawnBarriersView {
  const group = new THREE.Group();
  group.name = 'spawnBarriers';

  const field = materials.get('emissive', 0xffc861, 0xffa53d);
  const metal = materials.get('metal', 0x6b5a38);
  const stone = materials.get('stone', 0x2a2118);

  for (const barrier of barriers) {
    const width = barrier.hw * 2;
    const depth = barrier.hh * 2;
    // Every slab is authored along its long axis; a side slab is the same shape
    // turned a quarter turn, so the ring needs one geometry recipe.
    const alongX = width >= depth;
    const long = alongX ? width : depth;

    const slab = new THREE.Group();
    slab.position.set(barrier.x, 0, barrier.z);
    if (!alongX) slab.rotation.y = Math.PI / 2;

    const fieldHeight = barrier.h * 0.72;
    const fieldBase = 0.35;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(long, fieldBase, 0.44), stone);
    plinth.position.y = fieldBase / 2;
    slab.add(plinth);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(long - 0.12, fieldHeight, 0.16), field);
    panel.position.y = fieldBase + fieldHeight / 2;
    slab.add(panel);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(long, 0.12, 0.24), metal);
    rail.position.y = fieldBase + fieldHeight + 0.06;
    slab.add(rail);

    const ribs = Math.max(2, Math.round(long / 3.2));
    for (let index = 0; index <= ribs; index += 1) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.1, fieldHeight, 0.2), metal);
      rib.position.set(-long / 2 + (long / ribs) * index, fieldBase + fieldHeight / 2, 0);
      slab.add(rib);
    }

    group.add(slab);
  }

  group.visible = false;

  return {
    group,
    setActive(active: boolean): void {
      group.visible = active;
    },
  };
}
