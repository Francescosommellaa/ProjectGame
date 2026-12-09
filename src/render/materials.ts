/**
 * Material System (§4). Every surface in ProjectGame must come from here.
 * A contract test fails the build if a material is constructed anywhere else.
 *
 * Families are art-direction decisions, not per-asset shaders: one shared
 * program per family, tinted per instance, with a controlled rim term so
 * silhouettes read against dark terrain without hiding geometry.
 */

import * as THREE from 'three';

export const MATERIAL_FAMILIES = [
  'skin',
  'cloth',
  'leather',
  'hair',
  'metal',
  'wood',
  'stone',
  /** Environment extension: foliage keeps its own family so terrain never
   *  borrows a character surface. */
  'foliage',
  'emissive',
  'weaponGlow',
  /** Controlled extension: sclera/cornea only. Irises use `emissive`. */
  'eye',
] as const;

export type MaterialFamily = (typeof MATERIAL_FAMILIES)[number];

export interface FamilySpec {
  /** Representative albedo. Instance tints are blended toward this. */
  color: number;
  roughness: number;
  metalness: number;
  /** Strength of the silhouette rim. Kept low so it never masks geometry. */
  rim: number;
  rimColor: number;
  /** Directional hair/cloth sheen. */
  sheen: number;
  emissive: number;
  emissiveIntensity: number;
  flatShading: boolean;
}

export const FAMILY_SPECS: Readonly<Record<MaterialFamily, FamilySpec>> = Object.freeze({
  skin: {
    color: 0xe8b48f,
    roughness: 0.58,
    metalness: 0,
    rim: 0.09,
    rimColor: 0xfff0dd,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  cloth: {
    color: 0x4a90d9,
    roughness: 0.72,
    metalness: 0,
    rim: 0.12,
    rimColor: 0xeaf2ff,
    sheen: 0.12,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  leather: {
    color: 0xc08444,
    roughness: 0.5,
    metalness: 0.06,
    rim: 0.16,
    rimColor: 0xffe0b0,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  hair: {
    color: 0x3a2a1a,
    roughness: 0.4,
    metalness: 0,
    rim: 0.18,
    rimColor: 0xffe8cc,
    sheen: 0.9,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  metal: {
    color: 0xb0bec5,
    roughness: 0.25,
    metalness: 0.88,
    rim: 0.32,
    rimColor: 0xfff2d6,
    sheen: 0.12,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  wood: {
    color: 0xa07040,
    roughness: 0.75,
    metalness: 0,
    rim: 0.06,
    rimColor: 0xffe0b0,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  stone: {
    color: 0xd0c8b8,
    roughness: 0.82,
    metalness: 0,
    rim: 0.05,
    rimColor: 0xfff2d6,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  foliage: {
    color: 0x4aa84a,
    roughness: 0.9,
    metalness: 0,
    rim: 0.04,
    rimColor: 0xc8e8a0,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  emissive: {
    color: 0xffd24a,
    roughness: 0.35,
    metalness: 0,
    rim: 0.12,
    rimColor: 0xffffff,
    sheen: 0,
    emissive: 0xffd24a,
    emissiveIntensity: 1.0,
    flatShading: false,
  },
  weaponGlow: {
    color: 0xffd24a,
    roughness: 0.3,
    metalness: 0.3,
    rim: 0.24,
    rimColor: 0xfff2d6,
    sheen: 0,
    emissive: 0xffd24a,
    emissiveIntensity: 0.35,
    flatShading: false,
  },
  eye: {
    color: 0xffffff,
    roughness: 0.15,
    metalness: 0,
    rim: 0.3,
    rimColor: 0xffffff,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
});

const RIM_UNIFORMS = /* glsl */ `
uniform float uPgRim;
uniform float uPgSheen;
uniform vec3 uPgRimColor;
`;

const RIM_INJECTION = /* glsl */ `
  {
    vec3 pgViewDir = normalize( vViewPosition );
    float pgNdotV = saturate( dot( normalize( normal ), pgViewDir ) );
    float pgEdge = pow( 1.0 - pgNdotV, 3.0 );
    float pgSheen = pow( 1.0 - saturate( abs( pgNdotV ) ), 6.0 );
    reflectedLight.directSpecular += uPgRimColor * ( uPgRim * pgEdge );
    reflectedLight.directSpecular += uPgRimColor * ( uPgSheen * pgSheen * 0.55 );
  }
`;

function tinted(base: number, tint: number | undefined, amount = 0.72): number {
  if (tint === undefined) return base;
  const a = new THREE.Color(base);
  const b = new THREE.Color(tint);
  return a.lerp(b, amount).getHex();
}

export function createMaterial(family: MaterialFamily, tint?: number, emissiveTint?: number): THREE.MeshStandardMaterial {
  const spec = FAMILY_SPECS[family];
  const material = new THREE.MeshStandardMaterial({
    color: tinted(spec.color, tint),
    roughness: spec.roughness,
    metalness: spec.metalness,
    flatShading: spec.flatShading,
  });

  if (spec.emissiveIntensity > 0) {
    material.emissive = new THREE.Color(emissiveTint ?? spec.emissive);
    material.emissiveIntensity = spec.emissiveIntensity;
  }

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPgRim = { value: spec.rim };
    shader.uniforms.uPgSheen = { value: spec.sheen };
    shader.uniforms.uPgRimColor = { value: new THREE.Color(spec.rimColor) };
    shader.fragmentShader = RIM_UNIFORMS + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>\n${RIM_INJECTION}`,
    );
  };
  material.customProgramCacheKey = () => `projectgame:${family}`;

  return material;
}

/**
 * Private copy for one owner that changes opacity at runtime (the local body
 * inside a bush). Never cached and never shared; the owner disposes it.
 * The shader hooks are carried over so a ghost keeps the family rim.
 */
export function ownMaterial(material: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const copy = material.clone();
  copy.name = `${material.name}:owned`;
  copy.onBeforeCompile = material.onBeforeCompile;
  copy.customProgramCacheKey = material.customProgramCacheKey;
  return copy;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Shared, cached materials. Never hold scene-owned state here. */
export class MaterialLibrary {
  get(family: MaterialFamily, tint?: number, emissiveTint?: number): THREE.MeshStandardMaterial {
    const key = `${family}:${tint ?? 'base'}:${emissiveTint ?? 'none'}`;
    let material = cache.get(key);
    if (!material) {
      material = createMaterial(family, tint, emissiveTint);
      material.name = key;
      cache.set(key, material);
    }
    return material;
  }

  disposeAll(): void {
    for (const material of cache.values()) material.dispose();
    cache.clear();
  }
}

export const materials = new MaterialLibrary();
