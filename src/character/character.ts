/**
 * Character assembly.
 *
 * Surfaces (skinned, one per material family) + shared skeleton + three facial
 * morph targets + three locomotion clips blended by speed. Rebuilding the
 * character keeps the same public surface, so the bench and the game share it.
 */

import * as THREE from 'three';
import { MOVEMENT } from '../core/config';
import { materials, ownMaterial, type MaterialFamily } from '../render/materials';
import { applyMorphToHead, buildAnatomy, type Anatomy, type CharacterOptions, type MorphValues } from './anatomy';
import { buildParts, headGeometry } from './build';
import { mergeSkinned, type SkinnedPart } from './geometry';
import { buildLocomotionClips, buildRig, type Rig } from './rig';
import type { AttackPhase } from '../sim/combat';

export interface CharacterStats {
  triangles: number;
  vertices: number;
  bones: number;
  drawCalls: number;
  height: number;
}

export interface Character {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  rig: Rig;
  anatomy: Anatomy;
  stats: CharacterStats;
  /** `surge` is the 0..1 step blend: it pushes the sprint pose and speeds its cycle. */
  setLocomotion(speed: number, sprinting: boolean, dt: number, surge?: number): void;
  /** Adds the swing pose on top of the blended locomotion pose. Call after setLocomotion. */
  setAttack(phase: AttackPhase, progress: number): void;
  setMorphs(morphs: MorphValues): void;
  /** 1 is solid; lower fades the body (local bush-concealment feedback). */
  setOpacity(opacity: number): void;
  dispose(): void;
}

interface Bucket {
  family: MaterialFamily;
  tint?: number;
  emissive?: number;
  parts: SkinnedPart[];
}

const NEUTRAL: MorphValues = { jaw: 0.5, cheek: 0.5, brow: 0.5 };
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export function createCharacter(options: CharacterOptions): Character {
  const anatomy = buildAnatomy(options);
  const rig = buildRig(anatomy);
  const built = buildParts(options, anatomy, rig.segments, NEUTRAL);

  const buckets = new Map<string, Bucket>();
  for (const part of built) {
    const key = `${part.family}|${part.tint ?? ''}|${part.emissive ?? ''}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { family: part.family, tint: part.tint, emissive: part.emissive, parts: [] };
      buckets.set(key, bucket);
    }
    bucket.parts.push(part);
  }

  const mergedBuckets = [...buckets.values()].map((bucket) => ({ bucket, merged: mergeSkinned(bucket.parts) }));

  let triangles = 0;
  let vertices = 0;
  let skinGeo: THREE.BufferGeometry | null = null;
  let skinHead: { start: number; count: number } | null = null;

  for (const { merged } of mergedBuckets) {
    triangles += merged.triangles;
    vertices += merged.geometry.getAttribute('position').count;
  }

  const skinEntry = mergedBuckets.find((entry) => entry.bucket.family === 'skin');
  if (skinEntry) {
    skinGeo = skinEntry.merged.geometry;
    skinHead = skinEntry.merged.ranges.get('head') ?? null;
  }

  if (skinGeo && skinHead) applyFacialMorphs(skinGeo, skinHead, anatomy);

  const root = new THREE.Group();
  root.name = 'character';
  root.add(rig.root);
  root.updateMatrixWorld(true);

  const meshes: THREE.SkinnedMesh[] = [];
  const ownedMaterials: THREE.MeshStandardMaterial[] = [];
  const familyOrdinals = new Map<MaterialFamily, number>();
  let skinMesh: THREE.SkinnedMesh | null = null;

  for (const { bucket, merged } of mergedBuckets) {
    // Per-body copy: only the local character ever changes opacity, and the
    // cached family material must never be mutated by one body.
    const material = ownMaterial(materials.get(bucket.family, bucket.tint, bucket.emissive));
    ownedMaterials.push(material);
    const mesh = new THREE.SkinnedMesh(merged.geometry, material);
    const ordinal = familyOrdinals.get(bucket.family) ?? 0;
    familyOrdinals.set(bucket.family, ordinal + 1);
    mesh.name = ordinal === 0 ? `character:${bucket.family}` : `character:${bucket.family}:${ordinal + 1}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    mesh.bind(rig.skeleton);
    mesh.updateMorphTargets();
    meshes.push(mesh);
    if (bucket.family === 'skin') skinMesh = mesh;
  }

  if (skinMesh) setInfluences(skinMesh, options.morphs);

  const clips = buildLocomotionClips(rig);
  const mixer = new THREE.AnimationMixer(root);
  const idle = mixer.clipAction(clips.idle);
  const run = mixer.clipAction(clips.run);
  const sprint = mixer.clipAction(clips.sprint);
  for (const action of [idle, run, sprint]) {
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.enabled = true;
    action.setEffectiveWeight(0);
    action.play();
  }
  idle.setEffectiveWeight(1);

  let sprintBlend = 0;
  let bodyOpacity = 1;
  const attackEuler = new THREE.Euler();
  const attackQuat = new THREE.Quaternion();

  const stats: CharacterStats = {
    triangles,
    vertices,
    bones: rig.all.length,
    drawCalls: meshes.length,
    height: anatomy.height,
  };

  return {
    root,
    mixer,
    rig,
    anatomy,
    stats,
    setLocomotion(speed: number, sprinting: boolean, dt: number, surge = 0): void {
      const t = Math.max(0, Math.min(1.6, speed / MOVEMENT.runSpeed));
      const push = clamp01(surge);
      // A step reads as a sprint pushed harder: the legs must not wait for the
      // blend to catch up, or the surge looks like the body is being dragged.
      const target = Math.max(sprinting ? 1 : 0, push);
      sprintBlend += (target - sprintBlend) * (1 - Math.exp(-30 * dt));

      const idleWeight = Math.max(0, 1 - t);
      const runWeight = Math.min(1, t) * (1 - sprintBlend);
      const sprintWeight = sprintBlend;
      const total = idleWeight + runWeight + sprintWeight || 1;

      idle.setEffectiveWeight(idleWeight / total);
      run.setEffectiveWeight(runWeight / total);
      sprint.setEffectiveWeight(sprintWeight / total);

      run.setEffectiveTimeScale(Math.max(0.6, Math.min(1.6, t * 0.9 + 0.15)));
      sprint.setEffectiveTimeScale(1.05 + push * 0.6);
      mixer.update(dt);
    },
    setAttack(phase: AttackPhase, progress: number): void {
      const p = clamp01(progress);
      let lean = 0;
      let twist = 0;
      let raise = 0;
      let bend = 0;

      if (phase === 'windup') {
        lean = -0.1 * p;
        twist = -0.45 * p;
        raise = 0.85 * p;
        bend = 0.45 * p;
      } else if (phase === 'active') {
        lean = -0.1 + 0.24 * p;
        twist = -0.45 + 1.0 * p;
        raise = 0.85 - 1.05 * p;
        bend = 0.45 - 0.35 * p;
      } else if (phase === 'recovery') {
        lean = 0.14 * (1 - p);
        twist = 0.55 * (1 - p);
        raise = -0.2 * (1 - p);
        bend = 0.1 * (1 - p);
      }

      root.rotation.x = lean;
      attackEuler.set(0, twist, 0);
      rig.bones.chest.quaternion.multiply(attackQuat.setFromEuler(attackEuler));
      attackEuler.set(0, 0, -raise);
      rig.bones.upperArmR.quaternion.multiply(attackQuat.setFromEuler(attackEuler));
      attackEuler.set(0, 0, -bend);
      rig.bones.foreArmR.quaternion.multiply(attackQuat.setFromEuler(attackEuler));
    },
    setMorphs(morphs: MorphValues): void {
      if (skinMesh) setInfluences(skinMesh, morphs);
    },
    setOpacity(opacity: number): void {
      const next = clamp01(opacity);
      if (Math.abs(next - bodyOpacity) < 0.001) return;
      bodyOpacity = next;
      const ghost = next < 0.995;
      for (const mesh of meshes) {
        const material = mesh.material as THREE.MeshStandardMaterial;
        material.opacity = next;
        // Ghost drawn over the leaves: the local player must see the body cue,
        // even when the crown is between the camera and the hero.
        material.depthWrite = !ghost;
        material.depthTest = !ghost;
        mesh.castShadow = !ghost;
        if (material.transparent !== ghost) {
          material.transparent = ghost;
          material.needsUpdate = true;
        }
      }
    },
    dispose(): void {
      mixer.stopAllAction();
      for (const mesh of meshes) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
      for (const material of ownedMaterials) material.dispose();
      root.remove(rig.root);
    },
  };
}

function setInfluences(mesh: THREE.SkinnedMesh, morphs: MorphValues): void {
  if (!mesh.morphTargetInfluences) return;
  mesh.morphTargetInfluences[0] = (clamp01(morphs.jaw) - 0.5) * 2;
  mesh.morphTargetInfluences[1] = (clamp01(morphs.cheek) - 0.5) * 2;
  mesh.morphTargetInfluences[2] = (clamp01(morphs.brow) - 0.5) * 2;
}

/**
 * Blend shapes are stored as relative deltas. Only the head vertex range is
 * touched, so clothing and body stay untouched while the face resculpts.
 */
function applyFacialMorphs(
  geometry: THREE.BufferGeometry,
  head: { start: number; count: number },
  anatomy: Anatomy,
): void {
  const variants: MorphValues[] = [
    { ...NEUTRAL, jaw: 1 },
    { ...NEUTRAL, cheek: 1 },
    { ...NEUTRAL, brow: 1 },
  ];

  const neutralGeometry = headGeometry(anatomy, applyMorphToHead(anatomy.head, NEUTRAL));
  const neutral = neutralGeometry.getAttribute('position') as THREE.BufferAttribute;
  const vertexTotal = geometry.getAttribute('position').count;
  const attributes: THREE.Float32BufferAttribute[] = [];

  for (const variant of variants) {
    const variantGeometry = headGeometry(anatomy, applyMorphToHead(anatomy.head, variant));
    const moved = variantGeometry.getAttribute('position') as THREE.BufferAttribute;
    const delta = new Float32Array(vertexTotal * 3);
    const limit = Math.min(head.count, neutral.count, moved.count);
    for (let i = 0; i < limit; i += 1) {
      const index = (head.start + i) * 3;
      delta[index] = moved.getX(i) - neutral.getX(i);
      delta[index + 1] = moved.getY(i) - neutral.getY(i);
      delta[index + 2] = moved.getZ(i) - neutral.getZ(i);
    }
    attributes.push(new THREE.Float32BufferAttribute(delta, 3));
    variantGeometry.dispose();
  }

  neutralGeometry.dispose();
  geometry.morphAttributes.position = attributes;
  geometry.morphTargetsRelative = true;
}
