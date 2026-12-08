/**
 * Detonation presentation: the stylised blast that closes a round.
 *
 * Three readable beats, all geometry the renderer already owns:
 *  - charge: a tightening sphere of energy at the talisman before the blast;
 *  - flash: a bright core and a flat ground ring that expands once;
 *  - wave: a low shockwave dome, spinning shards and fading embers.
 *
 * The timing comes from PVP.explosionWaveDuration, the same value the
 * simulation uses to damage the wave. Presentation never applies damage.
 */

import * as THREE from 'three';
import { PVP } from '../core/config';
import { box, loft } from '../character/geometry';
import { materials } from './materials';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export interface BombFx {
  group: THREE.Group;
  /** Build-up at the talisman, 0..1. Called in the last seconds of the fuse. */
  charge(x: number, z: number, amount: number): void;
  /** Start the blast at a world position. */
  boom(x: number, z: number): void;
  update(dt: number): void;
  dispose(): void;
}

export function createBombFx(): BombFx {
  const group = new THREE.Group();
  group.name = 'bomb:fx';

  /* Charge: a tightening sphere of light above the talisman. */
  const chargeGeometry = new THREE.IcosahedronGeometry(1, 1);
  const chargeMesh = new THREE.Mesh(chargeGeometry, materials.get('emissive', 0xffe8a0, 0xffc24a));
  chargeMesh.name = 'bomb:charge';
  chargeMesh.visible = false;
  group.add(chargeMesh);

  /* Flash core. */
  const coreGeometry = new THREE.IcosahedronGeometry(1, 2);
  const core = new THREE.Mesh(coreGeometry, materials.get('emissive', 0xfff6d0, 0xfff0b0));
  core.name = 'bomb:flash';
  core.visible = false;
  group.add(core);

  /* Flat ground ring. */
  const ringGeometry = new THREE.TorusGeometry(1, 0.16, 6, 48);
  ringGeometry.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeometry, materials.get('emissive', 0xffb347, 0xff8a3d));
  ring.name = 'bomb:ring';
  ring.visible = false;
  group.add(ring);

  /* Shockwave dome: a shallow lofted shell, never a lit hemisphere. */
  const domeGeometry = loft(
    [
      { y: 0, rx: 1, rz: 1, power: 2 },
      { y: 0.35, rx: 0.92, rz: 0.92, power: 2 },
      { y: 0.62, rx: 0.66, rz: 0.66, power: 2 },
      { y: 0.78, rx: 0.3, rz: 0.3, power: 2 },
    ],
    20,
  );
  const dome = new THREE.Mesh(domeGeometry, materials.get('emissive', 0xffd24a, 0xffa040));
  dome.name = 'bomb:wave';
  dome.visible = false;
  group.add(dome);

  /* Shards and embers: one merged mesh, flyweights cheap on mobile. */
  const shardParts: THREE.BufferGeometry[] = [];
  for (let index = 0; index < 14; index += 1) {
    const angle = (index / 14) * Math.PI * 2;
    const radius = 0.4 + (index % 3) * 0.22;
    shardParts.push(
      box(0.1, 0.1 + (index % 4) * 0.05, 0.1, V(Math.cos(angle) * radius, 0.28 + (index % 5) * 0.12, Math.sin(angle) * radius)),
    );
  }
  const shardGeometry = merge(shardParts);
  const shards = new THREE.Mesh(shardGeometry, materials.get('emissive', 0xff6a3a, 0xff4a20));
  shards.name = 'bomb:shards';
  shards.visible = false;
  group.add(shards);

  let active = false;
  let timer = 0;
  let originX = 0;
  let originZ = 0;
  let chargeAmount = 0;

  function charge(x: number, z: number, amount: number): void {
    const a = Math.max(0, Math.min(1, amount));
    chargeAmount = a;
    chargeMesh.visible = a > 0.01;
    if (!chargeMesh.visible) return;
    chargeMesh.position.set(x, 1.3, z);
    // Tighten as the fuse runs out: a visible accumulation, not a new object.
    const scale = 1.5 - 1.15 * a;
    chargeMesh.scale.setScalar(scale);
    const material = chargeMesh.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = 0.5 + a;
  }

  function boom(x: number, z: number): void {
    active = true;
    timer = 0;
    originX = x;
    originZ = z;
    chargeMesh.visible = false;
    for (const mesh of [core, ring, dome, shards]) {
      mesh.visible = true;
      mesh.position.set(x, 0, z);
      mesh.scale.setScalar(0.001);
    }
    core.position.y = 1.1;
    ring.position.y = 0.12;
  }

  function update(dt: number): void {
    if (!active) return;
    timer += dt;
    const t = Math.min(1, timer / Math.max(0.1, PVP.explosionWaveDuration));
    const ease = 1 - (1 - t) * (1 - t);

    core.scale.setScalar(0.4 + 2.2 * ease * (1 - t * 0.4));
    core.position.y = 1.1 + ease * 2.4;
    ring.scale.setScalar(0.4 + 9.2 * ease * (1 - t * 0.25));
    dome.scale.setScalar(0.4 + 4.6 * ease);
    dome.position.y = 0.02 + ease * 0.5;
    shards.scale.setScalar(0.6 + 5.4 * ease);
    shards.rotation.y = timer * 3.2;

    const fade = 1 - t;
    for (const mesh of [core, ring, dome, shards]) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.emissiveIntensity = Math.max(0.02, fade);
    }

    if (t >= 1) {
      active = false;
      for (const mesh of [core, ring, dome, shards]) mesh.visible = false;
    }
    if (chargeAmount > 0 && !active) chargeAmount = 0;
  }

  function dispose(): void {
    for (const geometry of [chargeGeometry, coreGeometry, ringGeometry, domeGeometry, shardGeometry]) {
      geometry.dispose();
    }
    for (const part of shardParts) part.dispose();
  }

  return { group, charge, boom, update, dispose };
}

function merge(geometries: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vertexCount = 0;
  let indexCount = 0;
  for (const geometry of geometries) {
    vertexCount += geometry.getAttribute('position').count;
    indexCount += geometry.getIndex()?.count ?? geometry.getAttribute('position').count;
  }
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);
  let vertexOffset = 0;
  let indexOffset = 0;
  for (const geometry of geometries) {
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    positions.set(position.array as ArrayLike<number>, vertexOffset * 3);
    normals.set(normal.array as ArrayLike<number>, vertexOffset * 3);
    const index = geometry.getIndex();
    if (index) {
      for (let i = 0; i < index.count; i += 1) indices[indexOffset + i] = index.getX(i) + vertexOffset;
      indexOffset += index.count;
    } else {
      for (let i = 0; i < position.count; i += 1) indices[indexOffset + i] = vertexOffset + i;
      indexOffset += position.count;
    }
    vertexOffset += position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}
