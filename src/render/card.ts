/**
 * The objective card in the world.
 *
 * A small arcane-tech plate: a dark frame, a luminous rune band and a floating
 * shard that turns while the card is carried. It appears over the carrier, lies
 * on the ground when dropped and shrinks into the talisman slot during the
 * handoff. Presentation only: position and state come from the simulation.
 */

import * as THREE from 'three';
import { box } from '../character/geometry';
import { CARD } from '../sim/bomb';
import { createMaterial } from './materials';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type CardMode = 'held' | 'ground' | 'inserting' | 'inserted';

export interface CardView {
  root: THREE.Group;
  /** Where the card goes and how big it is for this frame. */
  update(clock: number, mode: CardMode, insertProgress: number): void;
  dispose(): void;
}

export function createCardView(): CardView {
  const root = new THREE.Group();
  root.name = 'objective:card';

  const frameParts: THREE.BufferGeometry[] = [
    box(0.36, 0.5, 0.05, V(0, 0, 0)),
    box(0.3, 0.06, 0.06, V(0, 0.17, 0.01)),
    box(0.3, 0.06, 0.06, V(0, -0.17, 0.01)),
  ];
  const frameMat = createMaterial('metal', 0x22303a);
  const frame = new THREE.Mesh(merge(frameParts), frameMat);
  frame.name = 'objective:card:frame';
  frame.castShadow = true;
  root.add(frame);

  const runeParts: THREE.BufferGeometry[] = [
    box(0.2, 0.2, 0.02, V(0, 0.02, 0.035)),
    box(0.08, 0.34, 0.015, V(0, 0, 0.045)),
  ];
  const runeMat = createMaterial('emissive', CARD.rune, CARD.rune);
  const rune = new THREE.Mesh(merge(runeParts), runeMat);
  rune.name = 'objective:card:rune';
  rune.castShadow = false;
  root.add(rune);

  const gemGeometry = new THREE.OctahedronGeometry(0.09, 0);
  gemGeometry.scale(0.8, 1.4, 0.8);
  gemGeometry.translate(0, 0.02, 0.09);
  const gemMat = createMaterial('emissive', CARD.accent, CARD.accent);
  const gem = new THREE.Mesh(gemGeometry, gemMat);
  gem.name = 'objective:card:gem';
  gem.castShadow = false;
  root.add(gem);

  function update(clock: number, mode: CardMode, insertProgress: number): void {
    const p = Math.max(0, Math.min(1, insertProgress));
    if (mode === 'held') {
      root.rotation.set(0, clock * 1.2, 0.18);
      root.position.y = 0.02 + Math.sin(clock * 2.4) * 0.03;
      root.scale.setScalar(1);
    } else if (mode === 'ground') {
      root.rotation.set(-Math.PI / 2, 0, clock * 0.5);
      root.position.y = 0.02 + Math.sin(clock * 1.8) * 0.04;
      root.scale.setScalar(1.05);
    } else {
      // Insertion: the card sinks into the slot and shrinks out of sight.
      root.rotation.set(0, Math.PI * 2 * p, 0.18);
      root.position.y = 0.02 - 0.32 * p;
      root.scale.setScalar(1 - 0.72 * p);
    }
    runeMat.emissiveIntensity = 0.5 + 0.5 * Math.sin(clock * 5) ** 2;
    gem.rotation.y = clock * 2.6;
  }

  function dispose(): void {
    frame.geometry.dispose();
    rune.geometry.dispose();
    gemGeometry.dispose();
    frameMat.dispose();
    runeMat.dispose();
    gemMat.dispose();
    for (const parts of [frameParts, runeParts]) {
      for (const geometry of parts) geometry.dispose();
    }
  }

  return { root, update, dispose };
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
