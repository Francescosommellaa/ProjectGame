/**
 * Character options and anatomical proportions.
 *
 * Male and defense bases are independent skeletons and surfaces: different
 * shoulder/hip ratios, ribcage depth, waist, skull and jaw. The defense base is
 * not a scaled male mesh (§5).
 */

export type Side = 'attack' | 'defense';
export type Build = 'slim' | 'athletic' | 'muscular';
export type FaceId = 'a' | 'b' | 'c';
export type HairId = 'mShort' | 'mMiddle' | 'mBuzz' | 'fBob' | 'fPonytail' | 'fBraid';

export interface MorphValues {
  jaw: number;
  cheek: number;
  brow: number;
}

export interface CharacterOptions {
  side: Side;
  build: Build;
  face: FaceId;
  hair: HairId;
  skin: string;
  hairColor: string;
  eyeColor: string;
  morphs: MorphValues;
}

export const SIDES: readonly Side[] = ['attack', 'defense'];
export const BUILDS: readonly Build[] = ['slim', 'athletic', 'muscular'];
export const FACES: readonly FaceId[] = ['a', 'b', 'c'];

export const HAIR_BY_SIDE: Readonly<Record<Side, readonly HairId[]>> = {
  attack: ['mShort', 'mMiddle', 'mBuzz'],
  defense: ['fBob', 'fPonytail', 'fBraid'],
};

export const HAIR_LABELS: Readonly<Record<HairId, string>> = {
  mShort: 'Corti texturizzati',
  mMiddle: 'Mezzo diviso',
  mBuzz: 'Rasati sfumati',
  fBob: 'Bob corto',
  fPonytail: 'Coda alta',
  fBraid: 'Treccia raccolta',
};

export const SKIN_TONES = ['#f0cfae', '#e0b48f', '#c98f68', '#a9714f', '#82513a', '#5c3a2b'] as const;
export const HAIR_COLORS = ['#1d1a20', '#2b2029', '#4a3129', '#6b4426', '#9a7a3f', '#b9b3ad', '#7c3f3a', '#b8323f', '#6a4bbf'] as const;
export const EYE_COLORS = ['#8fd8c6', '#d9ac62', '#7fa86b', '#a98bd6', '#9fb4c4', '#c0725f'] as const;

export const BUILD_LABELS: Readonly<Record<Build, string>> = {
  slim: 'Snella',
  athletic: 'Atletica',
  muscular: 'Muscolosa',
};

export const SIDE_LABELS: Readonly<Record<Side, string>> = {
  attack: 'Attacco',
  defense: 'Difesa',
};

export interface HeadShape {
  jawWidth: number;
  cheekWidth: number;
  cheekHeight: number;
  skullWidth: number;
  skullDepth: number;
  chinLength: number;
  browRidge: number;
  noseLength: number;
  eyeSpacing: number;
  lipWidth: number;
}

export interface Anatomy {
  height: number;
  hipsY: number;
  spineY: number;
  chestY: number;
  shoulderY: number;
  neckY: number;
  headY: number;
  elbowY: number;
  wristY: number;
  thighY: number;
  kneeY: number;
  ankleY: number;
  shoulderX: number;
  hipX: number;
  elbowX: number;
  wristX: number;
  ankleX: number;
  chestRx: number;
  chestRz: number;
  waistRx: number;
  waistRz: number;
  hipRx: number;
  hipRz: number;
  neckR: number;
  armR: number;
  forearmR: number;
  wristR: number;
  thighR: number;
  calfR: number;
  ankleR: number;
  head: HeadShape;
}

const FACE_SHAPES: Readonly<Record<FaceId, Omit<HeadShape, 'eyeSpacing'>>> = {
  a: {
    jawWidth: 1.07,
    cheekWidth: 1.02,
    cheekHeight: 0.97,
    skullWidth: 1.0,
    skullDepth: 1.0,
    chinLength: 1.03,
    browRidge: 1.18,
    noseLength: 1.06,
    lipWidth: 1.04,
  },
  b: {
    jawWidth: 0.94,
    cheekWidth: 1.0,
    cheekHeight: 1.0,
    skullWidth: 1.0,
    skullDepth: 1.0,
    chinLength: 1.0,
    browRidge: 1.0,
    noseLength: 1.0,
    lipWidth: 1.0,
  },
  c: {
    jawWidth: 0.87,
    cheekWidth: 1.1,
    cheekHeight: 1.07,
    skullWidth: 0.98,
    skullDepth: 1.02,
    chinLength: 1.07,
    browRidge: 0.92,
    noseLength: 0.98,
    lipWidth: 0.96,
  },
};

export function buildAnatomy(options: CharacterOptions): Anatomy {
  const defense = options.side === 'defense';
  const base = defense
    ? {
        height: 1.7,
        shoulderX: 0.196,
        hipX: 0.117,
        chestRx: 0.186,
        chestRz: 0.128,
        waistRx: 0.146,
        waistRz: 0.104,
        hipRx: 0.196,
        hipRz: 0.128,
        neckR: 0.048,
        armR: 0.049,
        forearmR: 0.042,
        wristR: 0.031,
        thighR: 0.091,
        calfR: 0.071,
        ankleR: 0.043,
      }
    : {
        height: 1.78,
        shoulderX: 0.226,
        hipX: 0.104,
        chestRx: 0.208,
        chestRz: 0.138,
        waistRx: 0.176,
        waistRz: 0.118,
        hipRx: 0.184,
        hipRz: 0.122,
        neckR: 0.055,
        armR: 0.059,
        forearmR: 0.049,
        wristR: 0.036,
        thighR: 0.088,
        calfR: 0.073,
        ankleR: 0.046,
      };

  const build = options.build;
  const width = build === 'slim' ? 0.93 : build === 'muscular' ? 1.07 : 1;
  const limb = build === 'slim' ? 0.88 : build === 'muscular' ? 1.14 : 1;
  const waist = build === 'slim' ? 0.93 : build === 'muscular' ? 1.02 : 1;

  const height = base.height * (build === 'slim' ? 1.0 : build === 'muscular' ? 1.01 : 1.005);
  const face = FACE_SHAPES[options.face];

  return {
    height,
    /* Chibi-adjacent proportions: short legs, compact torso, big head (see ART_DIRECTION). */
    hipsY: height * 0.47,
    spineY: height * 0.545,
    chestY: height * 0.625,
    shoulderY: height * 0.715,
    neckY: height * 0.762,
    headY: height * 0.823,
    elbowY: height * 0.59,
    wristY: height * 0.46,
    thighY: height * 0.45,
    kneeY: height * 0.25,
    ankleY: height * 0.055,
    shoulderX: base.shoulderX * width * 1.06,
    hipX: base.hipX * (build === 'slim' ? 0.96 : build === 'muscular' ? 1.04 : 1),
    elbowX: base.shoulderX * width * 1.08,
    wristX: base.shoulderX * width * 1.11,
    ankleX: base.hipX * 1.06,
    chestRx: base.chestRx * width * 1.05,
    chestRz: base.chestRz * (build === 'muscular' ? 1.07 : 1),
    waistRx: base.waistRx * waist,
    waistRz: base.waistRz * waist,
    hipRx: base.hipRx * width,
    hipRz: base.hipRz,
    neckR: base.neckR * 1.22 * (build === 'muscular' ? 1.08 : 1),
    armR: base.armR * limb * 1.08,
    forearmR: base.forearmR * limb * 1.05,
    wristR: base.wristR * limb,
    thighR: base.thighR * limb,
    calfR: base.calfR * limb,
    ankleR: base.ankleR * limb,
    head: {
      jawWidth: face.jawWidth * (defense ? 0.9 : 1),
      cheekWidth: face.cheekWidth,
      cheekHeight: face.cheekHeight,
      skullWidth: face.skullWidth * (defense ? 0.965 : 1),
      skullDepth: face.skullDepth,
      chinLength: face.chinLength * (defense ? 0.95 : 1),
      browRidge: face.browRidge * (defense ? 0.78 : 1),
      noseLength: face.noseLength,
      eyeSpacing: defense ? 0.0465 : 0.049,
      lipWidth: face.lipWidth * (defense ? 0.94 : 1),
    },
  };
}

/** Colonne a tre valori (0 = neutro, 1 = massimo) per i blend shape del volto. */
export function applyMorphToHead(head: HeadShape, morphs: MorphValues): HeadShape {
  const jaw = (morphs.jaw - 0.5) * 2;
  const cheek = (morphs.cheek - 0.5) * 2;
  const brow = (morphs.brow - 0.5) * 2;
  return {
    ...head,
    jawWidth: head.jawWidth * (1 + jaw * 0.12),
    cheekWidth: head.cheekWidth * (1 + cheek * 0.1),
    cheekHeight: head.cheekHeight * (1 + cheek * 0.05),
    browRidge: head.browRidge * (1 + brow * 0.35),
  };
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))] as T;
}

export function randomOptions(random: () => number = Math.random): CharacterOptions {
  const side = pick(SIDES, random);
  return {
    side,
    build: pick(BUILDS, random),
    face: pick(FACES, random),
    hair: pick(HAIR_BY_SIDE[side], random),
    skin: pick(SKIN_TONES, random),
    hairColor: pick(HAIR_COLORS, random),
    eyeColor: pick(EYE_COLORS, random),
    morphs: {
      jaw: Math.round(random() * 100) / 100,
      cheek: Math.round(random() * 100) / 100,
      brow: Math.round(random() * 100) / 100,
    },
  };
}
