/**
 * Training constructs: the ally and enemy bodies used by the drill.
 *
 * They are animated stone-and-magic sentinels, not disguised copies of the
 * player character: the hero keeps its own subsystem. Three meshes per
 * construct (stone body, emissive core, weapon arm) and a procedural swing that
 * follows the same phase clock as the simulation, so the body and the telegraph
 * never disagree.
 */

import * as THREE from 'three';
import { box, loft, mergeStatic } from '../character/geometry';
import type { AttackPhase, Faction } from '../sim/combat';
import { materials } from './materials';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Palette {
  stone: number;
  core: number;
}

const PALETTE: Readonly<Record<Faction, Palette>> = Object.freeze({
  player: { stone: 0x6b5a7a, core: 0xffd58a },
  ally: { stone: 0x35575a, core: 0x6fe3b4 },
  enemy: { stone: 0x452a4c, core: 0xff6a58 },
});

export interface Construct {
  root: THREE.Group;
  update(alive: boolean, phase: AttackPhase, progress: number, speed: number, dt: number): void;
  dispose(): void;
}

export function createConstruct(faction: Faction): Construct {
  const palette = PALETTE[faction];
  const root = new THREE.Group();
  root.name = `construct:${faction}`;

  const body = new THREE.Group();
  root.add(body);

  const stoneParts: THREE.BufferGeometry[] = [
    box(0.95, 0.16, 0.75, V(0, 0.08, 0)),
    box(0.5, 0.78, 0.42, V(0, 0.55, 0)),
    loft(
      [
        { y: 0.9, rx: 0.36, rz: 0.26, power: 3 },
        { y: 1.2, rx: 0.44, rz: 0.3, power: 3 },
        { y: 1.5, rx: 0.5, rz: 0.32, power: 3 },
        { y: 1.62, rx: 0.34, rz: 0.24, power: 3 },
      ],
      10,
    ),
    box(1.2, 0.2, 0.36, V(0, 1.54, 0)),
    box(0.42, 0.4, 0.42, V(0, 1.84, 0)),
    // two horns so the silhouette is not a box stack
    box(0.09, 0.28, 0.09, V(-0.19, 2.1, 0)),
    box(0.09, 0.28, 0.09, V(0.19, 2.1, 0)),
  ];

  const stoneMesh = new THREE.Mesh(mergeStatic(stoneParts), materials.get('stone', palette.stone));
  stoneMesh.name = 'construct:stone';
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;
  body.add(stoneMesh);
  for (const part of stoneParts) part.dispose();

  const coreParts: THREE.BufferGeometry[] = [];
  coreParts.push(box(0.3, 0.07, 0.04, V(0, 1.86, 0.22)));
  const core = new THREE.OctahedronGeometry(0.14, 0);
  core.translate(0, 1.32, 0.2);
  coreParts.push(core);
  const coreMesh = new THREE.Mesh(mergeStatic(coreParts), materials.get('emissive', palette.core, palette.core));
  coreMesh.name = 'construct:core';
  coreMesh.castShadow = false;
  body.add(coreMesh);
  for (const part of coreParts) part.dispose();

  /* weapon arm: pivot at the right shoulder, blade along +Z */
  const arm = new THREE.Group();
  arm.position.set(-0.62, 1.52, 0);
  body.add(arm);
  const armParts: THREE.BufferGeometry[] = [
    box(0.34, 0.3, 0.34, V(0, 0.02, 0)),
    box(0.16, 0.5, 0.16, V(0, -0.24, 0)),
    box(0.11, 0.14, 1.25, V(0, -0.42, 0.58)),
    box(0.24, 0.06, 0.1, V(0, -0.42, 0.02)),
  ];
  const armMesh = new THREE.Mesh(mergeStatic(armParts), materials.get('metal', palette.stone));
  armMesh.name = 'construct:arm';
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  arm.add(armMesh);
  for (const part of armParts) part.dispose();

  let clock = 0;
  let downedBlend = 0;

  const ease = (t: number): number => t * t * (3 - 2 * t);

  function update(alive: boolean, phase: AttackPhase, progress: number, speed: number, dt: number): void {
    clock += dt;
    const p = Math.max(0, Math.min(1, progress));

    // Arm pose is continuous across phase boundaries: raised during windup,
    // sweeping through the active window, settling during recovery.
    let armPitch = 0;
    let lean = 0;
    if (phase === 'windup') {
      armPitch = -1.55 * ease(p);
      lean = -0.12 * ease(p);
    } else if (phase === 'active') {
      armPitch = -1.55 + 2.7 * p;
      lean = -0.12 + 0.26 * p;
    } else if (phase === 'recovery') {
      armPitch = 1.15 * (1 - p);
      lean = 0.14 * (1 - p);
    }

    arm.rotation.x = armPitch;
    body.rotation.x = lean;
    body.rotation.z = Math.sin(clock * 7.4) * 0.025 * Math.min(1, speed / 4);

    const bob = Math.sin(clock * 1.7) * 0.015;
    downedBlend += ((alive ? 0 : 1) - downedBlend) * (1 - Math.exp(-9 * dt));
    body.position.y = bob * (1 - downedBlend) - downedBlend * 0.55;
    body.rotation.z += downedBlend * 1.35;
    coreMesh.scale.setScalar(1 + Math.sin(clock * 3.1) * 0.06);
    coreMesh.visible = alive;
    arm.visible = alive;
    stoneMesh.rotation.y = 0;
  }

  function dispose(): void {
    root.remove(body);
    stoneMesh.geometry.dispose();
    coreMesh.geometry.dispose();
    armMesh.geometry.dispose();
  }

  return { root, update, dispose };
}
