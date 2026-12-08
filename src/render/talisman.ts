/**
 * Site talismans: the two permanent devices that activate the objective card.
 *
 * Each site owns one original device, not a placeholder: A is a solar plinth
 * with a toothed sun ring and three gold claws; B is a lunar cradle of two
 * crescent horns around a hanging shard. Both are built from the same procedural
 * toolkit as the map (loft, box, tube) and the same material families, so they
 * read as part of Emberhold instead of a dropped-in prop.
 *
 * Presentation only: it reads the simulation state handed to `update` and never
 * writes it. The light pulse uses the same interval the audio reads, so sound
 * and light can never drift apart.
 */

import * as THREE from 'three';
import { box, loft, tube } from '../character/geometry';
import { TALISMANS } from '../sim/bomb';
import type { TalismanState } from '../sim/bomb';
import { createMaterial } from './materials';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Vertical disc (axis along Z) used for the solar seal. */
const disc = (radius: number, thickness: number, at: THREE.Vector3): THREE.BufferGeometry => {
  const geometry = new THREE.CylinderGeometry(radius, radius, thickness, 20);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(at.x, at.y, at.z);
  return geometry;
};

export interface Talisman {
  root: THREE.Group;
  /** State colour currently in use, for the beacon light in the scene. */
  light: THREE.PointLight;
  update(state: TalismanState, clock: number, pulseInterval: number, plantProgress: number): void;
  dispose(): void;
}

/** State colours, shared with the site ring so ground and device agree. */
export const TALISMAN_TINT: Readonly<Record<TalismanState, number>> = Object.freeze({
  inactive: 0x7a8a99,
  planting: 0xffb347,
  activated: 0xffd24a,
  imminent: 0xff4a3a,
  defused: 0x6fe3b4,
  detonated: 0x3a2420,
});

/** One device per site. Called once per match. */
export function createTalisman(site: 'A' | 'B'): Talisman {
  const def = TALISMANS[site];
  const root = new THREE.Group();
  root.name = `talisman:${site}`;

  const stoneParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];
  const slotParts: THREE.BufferGeometry[] = [];

  /* Shared by both designs: a stepped plinth that reads as permanent ground. */
  stoneParts.push(
    box(2.1, 0.16, 2.1, V(0, 0.08, 0)),
    box(1.7, 0.14, 1.7, V(0, 0.23, 0)),
    loft(
      [
        { y: 0.30, rx: 0.86, rz: 0.86, power: 4 },
        { y: 0.42, rx: 0.78, rz: 0.78, power: 4 },
        { y: 0.52, rx: 0.66, rz: 0.66, power: 4 },
      ],
      12,
    ),
  );

  if (site === 'A') {
    /* Solar talisman: disc raised by three claws, a toothed ring, a card slot. */
    metalParts.push(
      /* three gold claws holding the disc */
      box(0.16, 0.9, 0.16, V(-0.52, 0.95, -0.3)),
      box(0.16, 0.9, 0.16, V(0.52, 0.95, -0.3)),
      box(0.16, 1.1, 0.16, V(0, 1.05, 0.5)),
      /* disc backing: a vertical seal, not a table top, so the ring of teeth and
         the core stay readable from the tilted top-down camera */
      disc(0.94, 0.18, V(0, 1.47, 0)),
      disc(0.66, 0.24, V(0, 1.47, 0.02)),
    );
    /* sun rays: twelve teeth around the disc */
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2;
      const tooth = box(0.1, 0.22, 0.09, V(Math.cos(angle) * 1.06, 1.47 + Math.sin(angle) * 1.06, 0));
      tooth.rotateZ(angle + Math.PI / 2);
      metalParts.push(tooth);
    }
    /* the glowing core ring and the slot where the card lands */
    const ring = new THREE.TorusGeometry(0.52, 0.055, 6, 40);
    ring.translate(0, 1.47, 0.13);
    glowParts.push(ring);
    slotParts.push(box(0.34, 0.5, 0.06, V(0, 1.47, 0.16)));
    stoneParts.push(box(0.5, 0.12, 0.34, V(0, 0.56, 0.16)));
  } else {
    /* Lunar talisman: two crescent horns around a hanging shard. */
    const arc = (mirror: number): THREE.BufferGeometry => {
      const points: THREE.Vector3[] = [];
      const radii: number[] = [];
      for (let index = 0; index <= 8; index += 1) {
        const t = index / 8;
        const angle = -0.25 + t * 1.7;
        points.push(V(Math.cos(angle) * 0.86 * mirror, 0.75 + Math.sin(angle) * 0.95, 0));
        radii.push(0.19 * (1 - 0.45 * t));
      }
      return tube(points, radii, 7);
    };
    metalParts.push(arc(1), arc(-1));
    metalParts.push(
      loft(
        [
          { y: 0.52, rx: 0.28, rz: 0.28, power: 5 },
          { y: 1.7, rx: 0.1, rz: 0.1, power: 5 },
        ],
        6,
      ),
    );
    const cradle = new THREE.TorusGeometry(0.3, 0.035, 5, 18);
    cradle.rotateX(Math.PI / 2);
    cradle.translate(0, 1.74, 0);
    metalParts.push(cradle);
    /* hanging shard: an elongated octahedron, the lunar slot */
    const shard = new THREE.OctahedronGeometry(0.34, 0);
    shard.scale(0.72, 1.5, 0.72);
    shard.translate(0, 1.34, 0);
    glowParts.push(shard);
    slotParts.push(box(0.26, 0.42, 0.05, V(0, 1.32, -0.3)));
    /* a small crescent moon plate on the plinth face */
    const moon = new THREE.TorusGeometry(0.26, 0.07, 5, 16, Math.PI * 1.35);
    moon.rotateX(Math.PI / 2);
    moon.rotateZ(0.4);
    moon.translate(0, 0.56, 0.42);
    metalParts.push(moon);
  }

  const stoneMat = createMaterial('stone', 0xb8a07a);
  const metalMat = createMaterial('metal', site === 'A' ? 0xffd24a : 0xb8c8ff);
  const glowMat = createMaterial('emissive', def.idleTint, def.idleTint);
  const slotMat = createMaterial('weaponGlow', 0x1a2830, def.idleTint);

  const stone = new THREE.Mesh(merge(stoneParts), stoneMat);
  stone.name = `talisman:${site}:stone`;
  stone.castShadow = true;
  stone.receiveShadow = true;
  root.add(stone);

  const metal = new THREE.Mesh(merge(metalParts), metalMat);
  metal.name = `talisman:${site}:metal`;
  metal.castShadow = true;
  metal.receiveShadow = true;
  root.add(metal);

  const glow = new THREE.Mesh(merge(glowParts), glowMat);
  glow.name = `talisman:${site}:glow`;
  glow.castShadow = false;
  root.add(glow);

  const slot = new THREE.Mesh(merge(slotParts), slotMat);
  slot.name = `talisman:${site}:slot`;
  slot.castShadow = false;
  root.add(slot);

  const light = new THREE.PointLight(def.idleTint, 0.6, 7, 2);
  light.position.set(0, site === 'A' ? 1.5 : 1.3, 0);
  root.add(light);

  const baseGlow = glowMat.emissive.clone();
  const targetGlow = new THREE.Color(def.idleTint);
  const tint = new THREE.Color();
  let detonatedBlend = 0;

  function update(state: TalismanState, clock: number, pulseInterval: number, plantProgress: number): void {
    tint.setHex(TALISMAN_TINT[state]);
    targetGlow.copy(tint);
    // Pulse shape comes from the same cadence the audio uses.
    const period = Math.max(0.05, pulseInterval);
    const wave = 0.5 + 0.5 * Math.cos((clock / period) * Math.PI * 2);
    const urgency =
      state === 'inactive'
        ? 0.12
        : state === 'planting'
          ? 0.25 + 0.6 * plantProgress
          : state === 'activated'
            ? 0.55
            : state === 'imminent'
              ? 0.85
              : state === 'defused'
                ? 0.4
                : 0.05;

    if (state === 'detonated') {
      detonatedBlend = Math.min(1, detonatedBlend + 0.06);
      glowMat.emissive.copy(baseGlow).lerp(tint, detonatedBlend);
      glowMat.emissiveIntensity = 0.05;
      metalMat.color.setHex(0x3a2a22);
      glow.scale.setScalar(1 - detonatedBlend * 0.35);
      light.intensity = 0;
      return;
    }

    glowMat.emissive.copy(baseGlow).lerp(targetGlow, 0.85);
    glowMat.emissiveIntensity = 0.5 + urgency * (0.8 + 0.7 * wave);
    slotMat.emissive.copy(targetGlow);
    slotMat.emissiveIntensity = state === 'inactive' ? 0.08 : 0.3 + 0.7 * wave * urgency;
    light.color.copy(targetGlow);
    light.intensity = state === 'inactive' ? 0.35 : 0.6 + 2.4 * urgency * wave;
    // A slow idle sway keeps the device alive without touching the pulse signal.
    glow.rotation.y = state === 'inactive' ? Math.sin(clock * 0.6) * 0.06 : 0;
    glow.position.y = state === 'inactive' ? Math.sin(clock * 1.1) * 0.012 : 0;
  }

  function dispose(): void {
    stone.geometry.dispose();
    metal.geometry.dispose();
    glow.geometry.dispose();
    slot.geometry.dispose();
    stoneMat.dispose();
    metalMat.dispose();
    glowMat.dispose();
    slotMat.dispose();
    for (const parts of [stoneParts, metalParts, glowParts, slotParts]) {
      for (const geometry of parts) geometry.dispose();
    }
  }

  return { root, light, update, dispose };
}

/** Merge helper kept local: talisman geometry is static and never skinned. */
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
