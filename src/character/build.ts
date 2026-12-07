/**
 * Character surfaces.
 *
 * Build order follows the brief: neutral anatomical base first, then modular
 * clothing on top. Nothing here is a texture swap: every option changes real
 * geometry (jaw, cheek, skull, hair mass, outfit cut).
 */

import * as THREE from 'three';
import {
  applySkin,
  box,
  dome,
  ellipsoid,
  loft,
  mergeStatic,
  tube,
  type BoneSegment,
  type LoftRing,
  type SkinnedPart,
} from './geometry';
import { applyMorphToHead, type Anatomy, type CharacterOptions, type HeadShape, type MorphValues } from './anatomy';

export interface BuildPart extends SkinnedPart {
  chain: string[];
  bone?: string;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const hex = (value: string): number => Number.parseInt(value.replace('#', ''), 16);

function mix(a: number, b: number, t: number): number {
  const ca = new THREE.Color(a);
  return ca.lerp(new THREE.Color(b), t).getHex();
}

/* ------------------------------------------------------------------ head --- */

/**
 * The head is built at realistic scale, then enlarged as one rigid volume
 * around the neck pivot (chibi silhouette). Everything head-mounted — skull,
 * eyes, hair — must go through this matrix so nothing drifts apart.
 */
const HEAD_SCALE = 1.75;
const HEAD_WIDTH = 1.12;

function headScaleMatrix(anatomy: Anatomy): THREE.Matrix4 {
  const pivotY = anatomy.headY + 0.11;
  return new THREE.Matrix4()
    .makeTranslation(0, pivotY, 0)
    .multiply(new THREE.Matrix4().makeScale(HEAD_SCALE * HEAD_WIDTH, HEAD_SCALE, HEAD_SCALE * 1.04))
    .multiply(new THREE.Matrix4().makeTranslation(0, -pivotY, 0));
}

export function headGeometry(anatomy: Anatomy, head: HeadShape): THREE.BufferGeometry {
  const y = anatomy.headY;
  const skullRings: LoftRing[] = [
    { y: y + 0.01 * head.chinLength, rx: 0.028, rz: 0.034, cz: 0.03 },
    { y: y + 0.034 * head.chinLength, rx: 0.056 * head.jawWidth, rz: 0.06, cz: 0.02 },
    { y: y + 0.068, rx: 0.076 * head.jawWidth, rz: 0.078, cz: 0.008 },
    { y: y + 0.098, rx: 0.086 * head.cheekWidth, rz: 0.09, cz: 0.002 },
    { y: y + 0.122 * head.cheekHeight, rx: 0.09 * head.skullWidth, rz: 0.094 * head.skullDepth, cz: 0 },
    { y: y + 0.15, rx: 0.086 * head.skullWidth, rz: 0.092 * head.skullDepth, cz: -0.004 },
    { y: y + 0.186, rx: 0.07 * head.skullWidth, rz: 0.078 * head.skullDepth, cz: -0.01 },
    { y: y + 0.212, rx: 0.04 * head.skullWidth, rz: 0.05 * head.skullDepth, cz: -0.014 },
    { y: y + 0.226, rx: 0.01, rz: 0.014, cz: -0.014 },
  ];

  const skull = loft(skullRings, 18);

  const nose = tube(
    [V(0, y + 0.128, 0.086), V(0, y + 0.11, 0.104), V(0, y + 0.09, 0.099)],
    [0.009, 0.0135, 0.0105],
    6,
  );

  const lips = tube(
    [V(-0.026 * head.lipWidth, y + 0.058, 0.076), V(0, y + 0.053, 0.092), V(0.026 * head.lipWidth, y + 0.058, 0.076)],
    [0.0062, 0.0085, 0.0062],
    5,
  );

  const brows = [
    ellipsoid(0.024, 0.0034 * head.browRidge, 0.011, V(0.031, y + 0.151, 0.084), 8, 5),
    ellipsoid(0.024, 0.0034 * head.browRidge, 0.011, V(-0.031, y + 0.151, 0.084), 8, 5),
  ];

  const ears = [
    ellipsoid(0.011, 0.027, 0.018, V(0.089 * head.skullWidth, y + 0.112, -0.002), 6, 6),
    ellipsoid(0.011, 0.027, 0.018, V(-0.089 * head.skullWidth, y + 0.112, -0.002), 6, 6),
  ];

  const cheeks = [
    ellipsoid(0.024 * head.cheekWidth, 0.014, 0.016, V(0.05, y + 0.098, 0.068), 6, 5),
    ellipsoid(0.024 * head.cheekWidth, 0.014, 0.016, V(-0.05, y + 0.098, 0.068), 6, 5),
  ];

  const headGeometryResult = mergeStatic([skull, nose, lips, ...brows, ...ears, ...cheeks]);
  headGeometryResult.applyMatrix4(headScaleMatrix(anatomy));
  return headGeometryResult;
}

/* ------------------------------------------------------------------ hair --- */

type HairMass = { geometry: THREE.BufferGeometry; family: 'hair' | 'leather' };

function crownCap(anatomy: Anatomy): THREE.BufferGeometry {
  const y = anatomy.headY;
  return loft(
    [
      { y: y + 0.236, rx: 0.034, rz: 0.04, cz: -0.012 },
      { y: y + 0.228, rx: 0.06, rz: 0.068, cz: -0.013 },
      { y: y + 0.208, rx: 0.082, rz: 0.09, cz: -0.012 },
      { y: y + 0.18, rx: 0.094, rz: 0.101, cz: -0.008 },
      { y: y + 0.158, rx: 0.097, rz: 0.104, cz: -0.004 },
    ],
    16,
  );
}

function backMass(anatomy: Anatomy, length: number, width = 1): THREE.BufferGeometry {
  const y = anatomy.headY;
  const rings: LoftRing[] = [
    { y: y + 0.158, rx: 0.08 * width, rz: 0.05, cz: -0.05 },
    { y: y + 0.12, rx: 0.082 * width, rz: 0.048, cz: -0.056 },
    { y: y + 0.08, rx: 0.074 * width, rz: 0.042, cz: -0.06 },
    { y: y + 0.04, rx: 0.058 * width, rz: 0.034, cz: -0.062 },
    { y: y - length, rx: 0.03 * width, rz: 0.02, cz: -0.062 },
  ];
  return loft(rings, 12);
}

function sideMass(anatomy: Anatomy, side: 1 | -1, length: number, width: number): THREE.BufferGeometry {
  const y = anatomy.headY;
  return loft(
    [
      { y: y + 0.152, rx: 0.018 * width, rz: 0.05, cx: 0.072 * side, cz: -0.028 },
      { y: y + 0.11, rx: 0.022 * width, rz: 0.052, cx: 0.076 * side, cz: -0.03 },
      { y: y + 0.06, rx: 0.02 * width, rz: 0.045, cx: 0.074 * side, cz: -0.032 },
      { y: y - length, rx: 0.012 * width, rz: 0.03, cx: 0.07 * side, cz: -0.03 },
    ],
    8,
  );
}

function fringe(anatomy: Anatomy, sweep: number): THREE.BufferGeometry[] {
  const y = anatomy.headY;
  const pieces: THREE.BufferGeometry[] = [];
  const count = 5;
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1) - 0.5;
    const x = t * 0.1;
    const drop = 0.026 + Math.abs(t) * 0.01 + (i % 2) * 0.004;
    const start = V(x * 0.92, y + 0.182, 0.086 - Math.abs(t) * 0.012);
    const end = V(x * 1.1 + sweep * 0.014, y + 0.182 - drop, 0.104 - Math.abs(t) * 0.016);
    pieces.push(tube([start, V((start.x + end.x) / 2, y + 0.172, 0.104), end], [0.034, 0.027, 0.006], 6));
  }
  return pieces;
}

function topClumps(anatomy: Anatomy): THREE.BufferGeometry[] {
  const y = anatomy.headY;
  const pieces: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const r = 0.05 + (i % 3) * 0.012;
    const start = V(Math.cos(a) * r, y + 0.2 + (i % 2) * 0.012, -0.01 + Math.sin(a) * r);
    const end = V(Math.cos(a) * (r + 0.03), y + 0.232 + (i % 2) * 0.006, -0.03 + Math.sin(a) * (r + 0.024));
    pieces.push(tube([start, V((start.x + end.x) / 2, (start.y + end.y) / 2 + 0.01, (start.z + end.z) / 2), end], [0.02, 0.014, 0.004], 5));
  }
  return pieces;
}

export function buildHair(anatomy: Anatomy, options: CharacterOptions): HairMass[] {
  const y = anatomy.headY;
  const parts: HairMass[] = [];
  const cap = crownCap(anatomy);
  parts.push({ geometry: cap, family: 'hair' });

  switch (options.hair) {
    case 'mShort': {
      parts.push({ geometry: backMass(anatomy, 0.02, 0.94), family: 'hair' });
      for (const strand of topClumps(anatomy)) parts.push({ geometry: strand, family: 'hair' });
      break;
    }
    case 'mMiddle': {
      parts.push({ geometry: backMass(anatomy, 0.06, 1.04), family: 'hair' });
      for (const strand of fringe(anatomy, -1)) parts.push({ geometry: strand, family: 'hair' });
      parts.push({ geometry: tube([V(-0.07, y + 0.14, 0.05), V(-0.06, y + 0.1, 0.04), V(-0.055, y + 0.055, 0.02)], [0.024, 0.016, 0.006], 6), family: 'hair' });
      parts.push({ geometry: tube([V(0.07, y + 0.14, 0.05), V(0.06, y + 0.1, 0.04), V(0.055, y + 0.055, 0.02)], [0.024, 0.016, 0.006], 6), family: 'hair' });
      break;
    }
    case 'mBuzz': {
      parts.push({ geometry: backMass(anatomy, -0.01, 0.88), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, 1, -0.03, 0.7), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, -1, -0.03, 0.7), family: 'hair' });
      break;
    }
    case 'fBob': {
      parts.push({ geometry: backMass(anatomy, 0.075, 1.08), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, 1, 0.085, 1.15), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, -1, 0.085, 1.15), family: 'hair' });
      for (const strand of fringe(anatomy, 1)) parts.push({ geometry: strand, family: 'hair' });
      parts.push({ geometry: tube([V(-0.072, y + 0.07, -0.03), V(-0.078, y + 0.02, -0.012), V(-0.07, y - 0.005, 0.02)], [0.024, 0.018, 0.006], 5), family: 'hair' });
      parts.push({ geometry: tube([V(0.072, y + 0.07, -0.03), V(0.078, y + 0.02, -0.012), V(0.07, y - 0.005, 0.02)], [0.024, 0.018, 0.006], 5), family: 'hair' });
      break;
    }
    case 'fPonytail': {
      parts.push({ geometry: backMass(anatomy, 0.02, 0.96), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, 1, -0.005, 0.66), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, -1, -0.005, 0.66), family: 'hair' });
      parts.push({
        geometry: tube(
          [V(0, y + 0.112, -0.108), V(0, y + 0.04, -0.158), V(0, y - 0.07, -0.168), V(0, y - 0.175, -0.138)],
          [0.036, 0.048, 0.033, 0.006],
          8,
        ),
        family: 'hair',
      });
      parts.push({ geometry: loft([{ y: y + 0.112, rx: 0.026, rz: 0.015, cz: -0.11 }, { y: y + 0.13, rx: 0.026, rz: 0.015, cz: -0.106 }], 8), family: 'leather' });
      for (const strand of fringe(anatomy, 1)) parts.push({ geometry: strand, family: 'hair' });
      break;
    }
    case 'fBraid': {
      parts.push({ geometry: backMass(anatomy, 0.01, 0.94), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, 1, 0.012, 0.82), family: 'hair' });
      parts.push({ geometry: sideMass(anatomy, -1, 0.012, 0.82), family: 'hair' });
      parts.push({ geometry: ellipsoid(0.05, 0.042, 0.045, V(0, y + 0.158, -0.086), 10, 8), family: 'hair' });
      for (let i = 0; i < 5; i += 1) {
        const t = i / 4;
        parts.push({
          geometry: ellipsoid(
            0.026 - t * 0.012,
            0.02 - t * 0.006,
            0.022 - t * 0.009,
            V((i % 2 === 0 ? 1 : -1) * 0.01, y + 0.12 - i * 0.032, -0.1 - t * 0.01),
            7,
            6,
          ),
          family: 'hair',
        });
      }
      parts.push({ geometry: loft([{ y: y - 0.03, rx: 0.016, rz: 0.012, cz: -0.108 }, { y: y - 0.015, rx: 0.017, rz: 0.013, cz: -0.108 }], 6), family: 'leather' });
      for (const strand of fringe(anatomy, 1)) parts.push({ geometry: strand, family: 'hair' });
      break;
    }
  }

  return parts;
}

/* ------------------------------------------------------------------ body --- */

interface OutfitPalette {
  cloth: number;
  leather: number;
  trim: number;
  metal: number;
  boot: number;
}

function outfitPalette(side: CharacterOptions['side']): OutfitPalette {
  return side === 'defense'
    ? { cloth: 0xff5a7a, leather: 0x7a2040, trim: 0xffd24a, metal: 0xffd24a, boot: 0x4a1830 }
    : { cloth: 0x3a86ff, leather: 0x1a2a5a, trim: 0xffd24a, metal: 0xffd24a, boot: 0x101a3a };
}

export function buildParts(
  options: CharacterOptions,
  anatomy: Anatomy,
  segments: readonly BoneSegment[],
  morphs: MorphValues,
): BuildPart[] {
  const H = anatomy;
  const skin = hex(options.skin);
  const hairColor = hex(options.hairColor);
  const eyeColor = hex(options.eyeColor);
  const outfit = outfitPalette(options.side);
  const parts: BuildPart[] = [];

  const push = (
    geometry: THREE.BufferGeometry,
    family: SkinnedPart['family'],
    chain: string[],
    tint?: number,
    extras: { bone?: string; tag?: string; emissive?: number } = {},
  ): void => {
    applySkin(geometry, segments, chain, extras.bone);
    parts.push({ geometry, family, tint, chain, ...extras });
  };

  /* torso: pelvis to trapezius */
  push(
    loft(
      [
        { y: H.hipsY - 0.1, rx: H.hipRx * 0.9, rz: H.hipRz * 0.88, cz: 0.004 },
        { y: H.hipsY - 0.02, rx: H.hipRx, rz: H.hipRz, cz: 0.002 },
        { y: H.hipsY + 0.1, rx: H.hipRx * 0.97, rz: H.hipRz * 0.95 },
        { y: H.spineY, rx: H.waistRx, rz: H.waistRz },
        { y: H.spineY + 0.08, rx: H.waistRx * 1.05, rz: H.waistRz * 1.06 },
        { y: H.chestY, rx: H.chestRx * 0.97, rz: H.chestRz, cz: 0.004 },
        { y: H.chestY + 0.055, rx: H.chestRx, rz: H.chestRz * 1.02, cz: 0.012 },
        { y: H.chestY + 0.095, rx: H.chestRx * 0.99, rz: H.chestRz * 0.95, cz: 0.006 },
        { y: H.shoulderY, rx: H.shoulderX * 0.92, rz: H.chestRz * 0.88 },
        { y: H.shoulderY + 0.03, rx: H.shoulderX * 0.68, rz: H.chestRz * 0.66 },
      ],
      18,
    ),
    'skin',
    ['hips', 'spine', 'chest', 'neck'],
    skin,
  );

  /* neck */
  push(
    loft(
      [
        { y: H.shoulderY + 0.012, rx: H.neckR * 1.25, rz: H.neckR * 1.2, cz: 0.004 },
        { y: H.neckY, rx: H.neckR, rz: H.neckR * 1.02, cz: 0.006 },
        { y: H.headY + 0.02, rx: H.neckR * 0.95, rz: H.neckR, cz: 0.006 },
      ],
      12,
    ),
    'skin',
    ['chest', 'neck', 'head'],
    skin,
  );

  /* head + facial planes, tagged for blend shapes */
  const head = applyMorphToHead(H.head, morphs);
  push(headGeometry(H, head), 'skin', ['head'], skin, { tag: 'head' });

  /* eyes: oversized cartoon eyes with a sclera glint, built in head space */
  const headSpace = headScaleMatrix(H);
  const toHead = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometry.applyMatrix4(headSpace);
    return geometry;
  };
  for (const side of [1, -1] as const) {
    const x = head.eyeSpacing * side;
    push(toHead(ellipsoid(0.0198, 0.0182, 0.0115, V(x, H.headY + 0.12, 0.0778), 12, 10)), 'hair', ['head'], mix(hairColor, 0x000000, 0.25), { bone: 'head' });
    push(toHead(ellipsoid(0.0176, 0.0162, 0.0095, V(x, H.headY + 0.12, 0.0802), 12, 10)), 'eye', ['head'], 0xf2ead8, { bone: 'head' });
    /* iris/pupil sit just proud of the sclera: a flat cartoon decal, fully visible */
    push(toHead(ellipsoid(0.0132, 0.0132, 0.0016, V(x, H.headY + 0.12, 0.0905), 14, 12)), 'eye', ['head'], eyeColor, { bone: 'head' });
    push(toHead(ellipsoid(0.0058, 0.006, 0.0012, V(x, H.headY + 0.12, 0.0926), 10, 8)), 'eye', ['head'], 0x141110, { bone: 'head' });
    push(toHead(ellipsoid(0.003, 0.003, 0.001, V(x + 0.0055 * side, H.headY + 0.127, 0.0942), 6, 5)), 'eye', ['head'], 0xf2ead8, { bone: 'head' });
    push(
      toHead(
        tube(
          [V(x - 0.022 * side, H.headY + 0.1425, 0.086), V(x, H.headY + 0.1455, 0.091), V(x + 0.022 * side, H.headY + 0.142, 0.086)],
          [0.0034, 0.0038, 0.003],
          5,
        ),
      ),
      'hair',
      ['head'],
      // Same tint as the brows on purpose: one merged mesh, no extra draw call.
      mix(hairColor, 0x000000, 0.25),
    );
    push(
      toHead(
        tube(
          [V(x - 0.024 * side, H.headY + 0.152, 0.088), V(x, H.headY + 0.1575, 0.091), V(x + 0.024 * side, H.headY + 0.151, 0.088)],
          [0.0058, 0.0068, 0.0052],
          5,
        ),
      ),
      'hair',
      ['head'],
      mix(hairColor, 0x000000, 0.25),
    );
  }

  /* arms */
  for (const side of [1, -1] as const) {
    const suffix = side === 1 ? 'L' : 'R';
    const shoulder = V(H.shoulderX * side, H.shoulderY - 0.045, 0);
    const elbow = V(H.elbowX * side, H.elbowY, 0);
    const wrist = V(H.wristX * side, H.wristY, 0);
    const midUpper = shoulder.clone().lerp(elbow, 0.45);
    const midFore = elbow.clone().lerp(wrist, 0.5);

    push(
      tube(
        [shoulder, midUpper, elbow, midFore, wrist],
        [H.armR * 1.12, H.armR * 1.06, H.armR * 0.84, H.forearmR * 1.0, H.wristR],
        10,
      ),
      'skin',
      [`shoulder${suffix}`, `upperArm${suffix}`, `foreArm${suffix}`, `hand${suffix}`],
      skin,
    );

    /* deltoid: closes the shoulder seam and gives the arm an origin */
    push(
      ellipsoid(
        H.armR * 1.32,
        H.armR * 1.5,
        H.armR * 1.32,
        V(shoulder.x * 0.94, shoulder.y - 0.012, 0),
        10,
        8,
      ),
      'skin',
      [`shoulder${suffix}`, `upperArm${suffix}`],
      skin,
    );

    /* palm: oversized cartoon hand */
    const palm = loft(
      [
        { y: H.wristY - 0.005, rx: H.wristR * 1.28, rz: H.wristR * 0.95, cx: H.wristX * side },
        { y: H.wristY - 0.045, rx: H.wristR * 1.6, rz: H.wristR * 1.05, cx: H.wristX * 1.008 * side },
        { y: H.wristY - 0.088, rx: H.wristR * 1.5, rz: H.wristR * 1.0, cx: H.wristX * 1.012 * side },
      ],
      10,
    );
    push(palm, 'skin', [`foreArm${suffix}`, `hand${suffix}`], skin);

    for (let f = 0; f < 4; f += 1) {
      const spread = (f - 1.5) * 0.023;
      const start = V(H.wristX * side + spread, H.wristY - 0.086, 0.006);
      const end = V(H.wristX * side + spread * 1.12, H.wristY - 0.165 + Math.abs(f - 1.5) * 0.006, 0.016);
      push(tube([start, start.clone().lerp(end, 0.55), end], [0.0115, 0.0105, 0.0055], 5), 'skin', [`hand${suffix}`], skin);
    }
    push(
      tube(
        [V(H.wristX * side - 0.032 * side, H.wristY - 0.045, 0.01), V(H.wristX * side - 0.052 * side, H.wristY - 0.082, 0.026)],
        [0.013, 0.0075],
        5,
      ),
      'skin',
      [`hand${suffix}`],
      skin,
    );

    /* legs */
    const hip = V(H.hipX * side, H.thighY, 0);
    const knee = V(H.ankleX * side, H.kneeY, 0);
    const ankle = V(H.ankleX * side, H.ankleY, 0);
    push(
      tube(
        [hip, hip.clone().lerp(knee, 0.45), knee, knee.clone().lerp(ankle, 0.42), ankle],
        [H.thighR * 1.06, H.thighR, H.thighR * 0.72, H.calfR * 0.98, H.ankleR * 0.92],
        10,
      ),
      'skin',
      [`thigh${suffix}`, `shin${suffix}`, `foot${suffix}`],
      skin,
    );
  }

  /* outfit: modular garments over the neutral base */
  const tunicTop = H.shoulderY - 0.055;
  push(
    loft(
      [
        { y: H.hipsY - 0.14, rx: H.hipRx + 0.028, rz: H.hipRz + 0.026, cz: 0.002 },
        { y: H.hipsY - 0.01, rx: H.hipRx + 0.022, rz: H.hipRz + 0.02 },
        { y: H.spineY, rx: H.waistRx + 0.02, rz: H.waistRz + 0.019 },
        { y: H.chestY, rx: H.chestRx + 0.018, rz: H.chestRz + 0.018, cz: 0.004 },
        { y: tunicTop + 0.03, rx: H.chestRx * 0.99, rz: H.chestRz * 0.98, cz: 0.006 },
        { y: tunicTop + 0.06, rx: H.shoulderX * 0.78, rz: H.chestRz * 0.78 },
      ],
      18,
    ),
    'cloth',
    ['hips', 'spine', 'chest'],
    outfit.cloth,
  );

  /* gold hem on the tunic, the cartoon "expensive" edge */
  push(
    loft(
      [
        { y: H.hipsY - 0.148, rx: H.hipRx + 0.03, rz: H.hipRz + 0.028 },
        { y: H.hipsY - 0.126, rx: H.hipRx + 0.033, rz: H.hipRz + 0.031 },
      ],
      18,
    ),
    'metal',
    ['hips'],
    outfit.trim,
  );

  /* belt */
  push(
    loft(
      [
        { y: H.spineY - 0.035, rx: H.waistRx + 0.031, rz: H.waistRz + 0.029 },
        { y: H.spineY + 0.012, rx: H.waistRx + 0.033, rz: H.waistRz + 0.031 },
        { y: H.spineY + 0.045, rx: H.waistRx + 0.029, rz: H.waistRz + 0.027 },
      ],
      16,
    ),
    'leather',
    ['spine', 'hips'],
    outfit.leather,
  );
  push(box(0.085, 0.075, 0.022, V(0, H.spineY + 0.006, H.waistRz + 0.036)), 'metal', ['spine'], outfit.trim);

  /* collar and a leather strap that ties the pauldron to the belt */
  push(
    loft(
      [
        { y: H.shoulderY - 0.012, rx: H.neckR * 1.72, rz: H.neckR * 1.62, cz: 0.006 },
        { y: H.shoulderY + 0.042, rx: H.neckR * 1.5, rz: H.neckR * 1.42, cz: 0.006 },
      ],
      14,
    ),
    'cloth',
    ['chest', 'neck'],
    mix(outfit.cloth, outfit.trim, 0.42),
  );
  push(
    loft(
      [
        { y: H.shoulderY + 0.038, rx: H.neckR * 1.5, rz: H.neckR * 1.42, cz: 0.006 },
        { y: H.shoulderY + 0.052, rx: H.neckR * 1.56, rz: H.neckR * 1.48, cz: 0.006 },
      ],
      14,
    ),
    'metal',
    ['chest', 'neck'],
    outfit.trim,
  );
  push(
    tube(
      [
        V(H.shoulderX * 0.7, H.shoulderY - 0.05, 0.09),
        V(H.shoulderX * 0.2, H.chestY - 0.02, 0.135),
        V(-H.hipX * 0.55, H.hipsY + 0.04, 0.105),
      ],
      [0.019, 0.021, 0.017],
      6,
    ),
    'leather',
    ['chest', 'spine', 'hips'],
    outfit.leather,
  );

  /* pauldron on the left shoulder */
  push(
    dome(V(H.shoulderX * 0.98, H.shoulderY - 0.052, 0), H.armR * 2.05, H.armR * 1.35, H.armR * 1.85, 12, 4),
    'leather',
    ['chest', 'shoulderL'],
    outfit.leather,
  );
  push(
    dome(V(H.shoulderX * 0.98, H.shoulderY - 0.04, 0), H.armR * 2.1, H.armR * 0.45, H.armR * 1.9, 12, 2),
    'metal',
    ['chest', 'shoulderL'],
    outfit.trim,
  );

  /* bracers and boots */
  for (const side of [1, -1] as const) {
    const suffix = side === 1 ? 'L' : 'R';
    push(
      tube(
        [V(H.elbowX * side, H.elbowY + 0.01, 0), V(H.wristX * side, H.wristY + 0.02, 0)],
        [H.forearmR * 1.16, H.wristR * 1.24],
        8,
      ),
      'leather',
      [`foreArm${suffix}`, `hand${suffix}`],
      outfit.leather,
    );

    push(
      tube(
        [V(H.ankleX * side, H.kneeY - 0.06, 0), V(H.ankleX * side, H.ankleY + 0.02, 0)],
        [H.calfR * 1.22, H.ankleR * 1.3],
        9,
      ),
      'leather',
      [`shin${suffix}`, `foot${suffix}`],
      outfit.boot,
    );

    push(box(0.145, 0.105, 0.265, V(H.ankleX * side, 0.05, 0.06)), 'leather', [`foot${suffix}`], outfit.boot, { bone: `foot${suffix}` });
    push(ellipsoid(0.07, 0.052, 0.07, V(H.ankleX * side, 0.05, 0.175), 8, 6), 'leather', [`foot${suffix}`], outfit.boot, { bone: `foot${suffix}` });
    push(box(0.12, 0.035, 0.06, V(H.ankleX * side, 0.032, 0.21)), 'metal', [`foot${suffix}`], outfit.metal, { bone: `foot${suffix}` });
  }

  /* hairstyle: same head-space matrix, so hair never detaches from the skull */
  for (const mass of buildHair(H, options)) {
    mass.geometry.applyMatrix4(headSpace);
    push(mass.geometry, mass.family, ['head'], mass.family === 'hair' ? hairColor : outfit.leather, { bone: 'head' });
  }

  return parts;
}
