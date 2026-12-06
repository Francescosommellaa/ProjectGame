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
    color: 0xc48a63,
    roughness: 0.72,
    metalness: 0,
    rim: 0.075,
    rimColor: 0xf3d9bd,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  cloth: {
    color: 0x6d5a64,
    roughness: 0.9,
    metalness: 0,
    rim: 0.11,
    rimColor: 0xe6dcc4,
    sheen: 0.08,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  leather: {
    color: 0x6b4632,
    roughness: 0.56,
    metalness: 0.04,
    rim: 0.14,
    rimColor: 0xf0cfa4,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  hair: {
    color: 0x2b2329,
    roughness: 0.46,
    metalness: 0,
    rim: 0.16,
    rimColor: 0xd8c7c2,
    sheen: 0.8,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  metal: {
    color: 0x9dabb3,
    roughness: 0.31,
    metalness: 0.82,
    rim: 0.3,
    rimColor: 0xf5e7c6,
    sheen: 0.1,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: false,
  },
  wood: {
    color: 0x83603f,
    roughness: 0.84,
    metalness: 0,
    rim: 0.05,
    rimColor: 0xd9c39b,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  stone: {
    color: 0x8b8d82,
    roughness: 0.94,
    metalness: 0,
    rim: 0.04,
    rimColor: 0xd7dcc9,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  foliage: {
    color: 0x6f8a58,
    roughness: 0.95,
    metalness: 0,
    rim: 0.03,
    rimColor: 0xc2d6a4,
    sheen: 0,
    emissive: 0x000000,
    emissiveIntensity: 0,
    flatShading: true,
  },
  emissive: {
    color: 0x8fe5ef,
    roughness: 0.4,
    metalness: 0,
    rim: 0.1,
    rimColor: 0xffffff,
    sheen: 0,
    emissive: 0x8fe5ef,
    emissiveIntensity: 0.9,
    flatShading: false,
  },
  weaponGlow: {
    color: 0x9fe8e3,
    roughness: 0.34,
    metalness: 0.28,
    rim: 0.22,
    rimColor: 0xa7e8e8,
    sheen: 0,
    emissive: 0xa7e8e8,
    emissiveIntensity: 0.22,
    flatShading: false,
  },
  eye: {
    color: 0x8f8f88,
    roughness: 0.2,
    metalness: 0,
    rim: 0.28,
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

function tinted(base: number, tint: number | undefined, amount = 0.6): number {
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
