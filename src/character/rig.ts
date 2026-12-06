/**
 * Skeleton and locomotion.
 *
 * Bones are authored in bind pose at the same joint positions the surfaces are
 * built around, so deformation is anatomical rather than guessed. Clips are
 * hand-keyed here (idle / run / sprint) and blended by the character controller:
 * geometry and timing stay decoupled from gameplay state.
 */

import * as THREE from 'three';
import type { Anatomy } from './anatomy';
import type { BoneSegment } from './geometry';

export interface Rig {
  root: THREE.Bone;
  bones: Record<string, THREE.Bone>;
  all: THREE.Bone[];
  skeleton: THREE.Skeleton;
  segments: BoneSegment[];
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildRig(anatomy: Anatomy): Rig {
  const H = anatomy;
  const positions: Record<string, THREE.Vector3> = {
    hips: V(0, H.hipsY, 0),
    spine: V(0, H.spineY, 0),
    chest: V(0, H.chestY, 0),
    neck: V(0, H.neckY, 0),
    head: V(0, H.headY, 0),
    shoulderL: V(0.045, H.shoulderY - 0.02, 0),
    upperArmL: V(H.shoulderX, H.shoulderY - 0.032, 0),
    foreArmL: V(H.elbowX, H.elbowY, 0),
    handL: V(H.wristX, H.wristY, 0),
    shoulderR: V(-0.045, H.shoulderY - 0.02, 0),
    upperArmR: V(-H.shoulderX, H.shoulderY - 0.032, 0),
    foreArmR: V(-H.elbowX, H.elbowY, 0),
    handR: V(-H.wristX, H.wristY, 0),
    thighL: V(H.hipX, H.thighY, 0),
    shinL: V(H.ankleX, H.kneeY, 0),
    footL: V(H.ankleX, H.ankleY, 0),
    thighR: V(-H.hipX, H.thighY, 0),
    shinR: V(-H.ankleX, H.kneeY, 0),
    footR: V(-H.ankleX, H.ankleY, 0),
  };

  const parents: Record<string, string | null> = {
    hips: null,
    spine: 'hips',
    chest: 'spine',
    neck: 'chest',
    head: 'neck',
    shoulderL: 'chest',
    upperArmL: 'shoulderL',
    foreArmL: 'upperArmL',
    handL: 'foreArmL',
    shoulderR: 'chest',
    upperArmR: 'shoulderR',
    foreArmR: 'upperArmR',
    handR: 'foreArmR',
    thighL: 'hips',
    shinL: 'thighL',
    footL: 'shinL',
    thighR: 'hips',
    shinR: 'thighR',
    footR: 'shinR',
  };

  const order = [
    'hips',
    'spine',
    'chest',
    'neck',
    'head',
    'shoulderL',
    'upperArmL',
    'foreArmL',
    'handL',
    'shoulderR',
    'upperArmR',
    'foreArmR',
    'handR',
    'thighL',
    'shinL',
    'footL',
    'thighR',
    'shinR',
    'footR',
  ];

  const bones: Record<string, THREE.Bone> = {};
  for (const name of order) {
    const bone = new THREE.Bone();
    bone.name = name;
    bones[name] = bone;
  }

  for (const name of order) {
    const parentName = parents[name];
    const bone = bones[name];
    const world = positions[name];
    if (parentName) {
      const parent = bones[parentName];
      parent.add(bone);
      bone.position.copy(world).sub(positions[parentName]);
    } else {
      bone.position.copy(world);
    }
  }

  for (const name of order) {
    if (!bones[name].position) continue;
    bones[name].updateMatrix();
  }

  const tails: Record<string, THREE.Vector3> = {};
  for (const name of order) {
    const parentOf = Object.keys(parents).find((child) => parents[child] === name);
    if (parentOf) {
      tails[name] = positions[parentOf].clone();
    }
  }
  tails.head = positions.head.clone().add(V(0, 0.2, 0));
  tails.handL = positions.handL.clone().add(V(0, -0.085, 0));
  tails.handR = positions.handR.clone().add(V(0, -0.085, 0));
  tails.footL = positions.footL.clone().add(V(0, 0, 0.22));
  tails.footR = positions.footR.clone().add(V(0, 0, 0.22));

  const segments: BoneSegment[] = order.map((name) => ({
    name,
    a: positions[name].clone(),
    b: (tails[name] ?? positions[name].clone().add(V(0, 0.05, 0))).clone(),
  }));

  const all = order.map((name) => bones[name]);
  bones.hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(all);

  return { root: bones.hips, bones, all, skeleton, segments };
}

type Key = [time: number, x: number, y: number, z: number];

function quaternionTrack(bone: string, keys: Key[]): THREE.QuaternionKeyframeTrack {
  const times: number[] = [];
  const values: number[] = [];
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  for (const [time, x, y, z] of keys) {
    times.push(time);
    euler.set(x, y, z, 'XYZ');
    quaternion.setFromEuler(euler);
    values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values);
}

function hipsPositionTrack(rig: Rig, keys: [number, number][]): THREE.VectorKeyframeTrack {
  const rest = rig.bones.hips.position;
  const times: number[] = [];
  const values: number[] = [];
  for (const [time, offset] of keys) {
    times.push(time);
    values.push(rest.x, rest.y + offset, rest.z);
  }
  return new THREE.VectorKeyframeTrack('hips.position', times, values);
}

export interface LocomotionClips {
  idle: THREE.AnimationClip;
  run: THREE.AnimationClip;
  sprint: THREE.AnimationClip;
}

export function buildLocomotionClips(rig: Rig): LocomotionClips {
  const idle = new THREE.AnimationClip('idle', 3.2, [
    hipsPositionTrack(rig, [
      [0, 0],
      [1.6, -0.012],
      [3.2, 0],
    ]),
    quaternionTrack('spine', [
      [0, 0.01, 0, 0],
      [1.6, 0.025, 0, 0.006],
      [3.2, 0.01, 0, 0],
    ]),
    quaternionTrack('chest', [
      [0, 0.015, 0.02, 0],
      [1.6, -0.012, -0.02, -0.008],
      [3.2, 0.015, 0.02, 0],
    ]),
    quaternionTrack('neck', [
      [0, -0.01, 0, 0],
      [1.6, 0.02, 0.04, 0.01],
      [3.2, -0.01, 0, 0],
    ]),
    quaternionTrack('head', [
      [0, 0.01, -0.05, 0],
      [1.6, -0.015, 0.06, -0.01],
      [3.2, 0.01, -0.05, 0],
    ]),
    quaternionTrack('upperArmL', [
      [0, 0.02, 0, 0.06],
      [1.6, -0.02, 0, 0.085],
      [3.2, 0.02, 0, 0.06],
    ]),
    quaternionTrack('upperArmR', [
      [0, 0.02, 0, -0.06],
      [1.6, -0.02, 0, -0.085],
      [3.2, 0.02, 0, -0.06],
    ]),
    quaternionTrack('foreArmL', [
      [0, 0.12, 0, -0.05],
      [1.6, 0.16, 0, -0.06],
      [3.2, 0.12, 0, -0.05],
    ]),
    quaternionTrack('foreArmR', [
      [0, 0.12, 0, 0.05],
      [1.6, 0.16, 0, 0.06],
      [3.2, 0.12, 0, 0.05],
    ]),
    quaternionTrack('thighL', [
      [0, 0, 0, 0.01],
      [1.6, 0, 0, -0.01],
      [3.2, 0, 0, 0.01],
    ]),
    quaternionTrack('thighR', [
      [0, 0, 0, -0.01],
      [1.6, 0, 0, 0.01],
      [3.2, 0, 0, -0.01],
    ]),
  ]);

  const runCycle = 0.74;
  const run = new THREE.AnimationClip('run', runCycle, [
    hipsPositionTrack(rig, [
      [0, 0],
      [runCycle * 0.25, 0.028],
      [runCycle * 0.5, 0],
      [runCycle * 0.75, 0.028],
      [runCycle, 0],
    ]),
    quaternionTrack('spine', [
      [0, 0.05, 0.03, 0.02],
      [runCycle * 0.5, 0.05, -0.03, -0.02],
      [runCycle, 0.05, 0.03, 0.02],
    ]),
    quaternionTrack('chest', [
      [0, 0.06, -0.05, 0.04],
      [runCycle * 0.5, 0.06, 0.05, -0.04],
      [runCycle, 0.06, -0.05, 0.04],
    ]),
    quaternionTrack('head', [
      [0, -0.05, 0.04, 0],
      [runCycle * 0.5, -0.05, -0.04, 0],
      [runCycle, -0.05, 0.04, 0],
    ]),
    quaternionTrack('thighL', [
      [0, -0.52, 0, 0],
      [runCycle * 0.5, 0.44, 0, 0],
      [runCycle, -0.52, 0, 0],
    ]),
    quaternionTrack('shinL', [
      [0, 0.34, 0, 0],
      [runCycle * 0.28, 0.08, 0, 0],
      [runCycle * 0.5, 0.06, 0, 0],
      [runCycle * 0.78, 0.92, 0, 0],
      [runCycle, 0.34, 0, 0],
    ]),
    quaternionTrack('footL', [
      [0, -0.18, 0, 0],
      [runCycle * 0.5, 0.2, 0, 0],
      [runCycle, -0.18, 0, 0],
    ]),
    quaternionTrack('thighR', [
      [0, 0.44, 0, 0],
      [runCycle * 0.5, -0.52, 0, 0],
      [runCycle, 0.44, 0, 0],
    ]),
    quaternionTrack('shinR', [
      [0, 0.06, 0, 0],
      [runCycle * 0.28, 0.92, 0, 0],
      [runCycle * 0.5, 0.34, 0, 0],
      [runCycle * 0.78, 0.08, 0, 0],
      [runCycle, 0.06, 0, 0],
    ]),
    quaternionTrack('footR', [
      [0, 0.2, 0, 0],
      [runCycle * 0.5, -0.18, 0, 0],
      [runCycle, 0.2, 0, 0],
    ]),
    quaternionTrack('upperArmL', [
      [0, 0.42, 0, 0.16],
      [runCycle * 0.5, -0.5, 0, 0.1],
      [runCycle, 0.42, 0, 0.16],
    ]),
    quaternionTrack('foreArmL', [
      [0, 0.42, 0, -0.08],
      [runCycle * 0.5, 0.72, 0, -0.08],
      [runCycle, 0.42, 0, -0.08],
    ]),
    quaternionTrack('upperArmR', [
      [0, -0.5, 0, -0.1],
      [runCycle * 0.5, 0.42, 0, -0.16],
      [runCycle, -0.5, 0, -0.1],
    ]),
    quaternionTrack('foreArmR', [
      [0, 0.72, 0, 0.08],
      [runCycle * 0.5, 0.42, 0, 0.08],
      [runCycle, 0.72, 0, 0.08],
    ]),
  ]);

  const sprintCycle = 0.56;
  const sprint = new THREE.AnimationClip('sprint', sprintCycle, [
    hipsPositionTrack(rig, [
      [0, 0.01],
      [sprintCycle * 0.25, 0.045],
      [sprintCycle * 0.5, 0.01],
      [sprintCycle * 0.75, 0.045],
      [sprintCycle, 0.01],
    ]),
    quaternionTrack('spine', [
      [0, 0.16, 0.04, 0.02],
      [sprintCycle * 0.5, 0.16, -0.04, -0.02],
      [sprintCycle, 0.16, 0.04, 0.02],
    ]),
    quaternionTrack('chest', [
      [0, 0.12, -0.06, 0.04],
      [sprintCycle * 0.5, 0.12, 0.06, -0.04],
      [sprintCycle, 0.12, -0.06, 0.04],
    ]),
    quaternionTrack('head', [
      [0, -0.16, 0.04, 0],
      [sprintCycle * 0.5, -0.16, -0.04, 0],
      [sprintCycle, -0.16, 0.04, 0],
    ]),
    quaternionTrack('thighL', [
      [0, -0.72, 0, 0],
      [sprintCycle * 0.5, 0.6, 0, 0],
      [sprintCycle, -0.72, 0, 0],
    ]),
    quaternionTrack('shinL', [
      [0, 0.42, 0, 0],
      [sprintCycle * 0.26, 0.12, 0, 0],
      [sprintCycle * 0.5, 0.1, 0, 0],
      [sprintCycle * 0.78, 1.25, 0, 0],
      [sprintCycle, 0.42, 0, 0],
    ]),
    quaternionTrack('footL', [
      [0, -0.24, 0, 0],
      [sprintCycle * 0.5, 0.26, 0, 0],
      [sprintCycle, -0.24, 0, 0],
    ]),
    quaternionTrack('thighR', [
      [0, 0.6, 0, 0],
      [sprintCycle * 0.5, -0.72, 0, 0],
      [sprintCycle, 0.6, 0, 0],
    ]),
    quaternionTrack('shinR', [
      [0, 0.1, 0, 0],
      [sprintCycle * 0.26, 1.25, 0, 0],
      [sprintCycle * 0.5, 0.42, 0, 0],
      [sprintCycle * 0.78, 0.12, 0, 0],
      [sprintCycle, 0.1, 0, 0],
    ]),
    quaternionTrack('footR', [
      [0, 0.26, 0, 0],
      [sprintCycle * 0.5, -0.24, 0, 0],
      [sprintCycle, 0.26, 0, 0],
    ]),
    quaternionTrack('upperArmL', [
      [0, 0.66, 0, 0.2],
      [sprintCycle * 0.5, -0.78, 0, 0.12],
      [sprintCycle, 0.66, 0, 0.2],
    ]),
    quaternionTrack('foreArmL', [
      [0, 0.62, 0, -0.08],
      [sprintCycle * 0.5, 1.0, 0, -0.08],
      [sprintCycle, 0.62, 0, -0.08],
    ]),
    quaternionTrack('upperArmR', [
      [0, -0.78, 0, -0.12],
      [sprintCycle * 0.5, 0.66, 0, -0.2],
      [sprintCycle, -0.78, 0, -0.12],
    ]),
    quaternionTrack('foreArmR', [
      [0, 1.0, 0, 0.08],
      [sprintCycle * 0.5, 0.62, 0, 0.08],
      [sprintCycle, 1.0, 0, 0.08],
    ]),
  ]);

  return { idle, run, sprint };
}
