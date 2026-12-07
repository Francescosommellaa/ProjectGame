import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHARACTER_DEFAULT } from '../src/core/config';
import { HAIR_BY_SIDE, type CharacterOptions, type HairId } from '../src/character/anatomy';
import { createCharacter, type Character } from '../src/character/character';
import { MATERIAL_FAMILIES, materials } from '../src/render/materials';

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFiles(path));
    else if (entry.name.endsWith('.ts')) out.push(path);
  }
  return out;
}

const options = (patch: Partial<CharacterOptions> = {}): CharacterOptions => ({
  ...CHARACTER_DEFAULT,
  morphs: { ...CHARACTER_DEFAULT.morphs },
  ...patch,
});

function skinMesh(character: Character): THREE.SkinnedMesh {
  const mesh = character.root.getObjectByName('character:skin');
  expect(mesh, 'skin mesh').toBeTruthy();
  return mesh as THREE.SkinnedMesh;
}

function vertexSignature(meshes: readonly THREE.Mesh[]): string {
  let count = 0;
  let hash = 2166136261;
  for (const mesh of meshes) {
    const position = mesh.geometry.getAttribute('position');
    count += position.count;
    for (let i = 0; i < position.count; i += 7) {
      hash ^= Math.round(position.getX(i) * 1000);
      hash = Math.imul(hash, 16777619);
      hash ^= Math.round(position.getY(i) * 1000);
      hash = Math.imul(hash, 16777619);
    }
  }
  return count === 0 ? 'missing' : `${count}:${hash >>> 0}`;
}

function meshesOf(character: Character, prefix: string): THREE.Mesh[] {
  return character.root.children.filter(
    (child): child is THREE.Mesh => child instanceof THREE.Mesh && child.name.startsWith(prefix),
  );
}

describe('material system', () => {
  it('covers every family required by the art direction', () => {
    for (const family of ['skin', 'cloth', 'leather', 'hair', 'metal', 'wood', 'stone', 'emissive', 'weaponGlow']) {
      expect(MATERIAL_FAMILIES).toContain(family);
    }
    for (const family of MATERIAL_FAMILIES) {
      const material = materials.get(family);
      expect(material.roughness, family).toBeGreaterThanOrEqual(0);
      expect(material.roughness, family).toBeLessThanOrEqual(1);
      expect(material.metalness, family).toBeGreaterThanOrEqual(0);
      expect(material.emissiveIntensity ?? 0, family).toBeLessThanOrEqual(1);
    }
  });

  it('is the only place that constructs materials', () => {
    const forbidden = /new THREE\.(MeshStandardMaterial|MeshPhysicalMaterial|MeshBasicMaterial|MeshLambertMaterial|MeshPhongMaterial|ShaderMaterial|RawShaderMaterial)/;
    for (const file of sourceFiles('src')) {
      if (file.endsWith('materials.ts')) continue;
      const source = readFileSync(file, 'utf8');
      expect(forbidden.test(source), `${file} constructs a material directly`).toBe(false);
    }
  });

  it('caches materials by family and tint', () => {
    expect(materials.get('skin', 0x112233)).toBe(materials.get('skin', 0x112233));
    expect(materials.get('skin', 0x112233)).not.toBe(materials.get('skin', 0x445566));
  });
});

describe('character geometry', () => {
  it('builds a complete, budgeted character', () => {
    const character = createCharacter(options());
    expect(character.stats.bones).toBe(19);
    expect(character.stats.drawCalls).toBeGreaterThanOrEqual(5);
    expect(character.stats.drawCalls).toBeLessThanOrEqual(12);
    expect(character.stats.triangles).toBeGreaterThan(3000);
    expect(character.stats.triangles).toBeLessThan(25000);
    expect(character.anatomy.height).toBeGreaterThan(1.6);

    for (const child of character.root.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const position = child.geometry.getAttribute('position');
      const normal = child.geometry.getAttribute('normal');
      expect(position.count).toBeGreaterThan(0);
      for (let i = 0; i < position.count; i += 13) {
        expect(Number.isFinite(position.getX(i))).toBe(true);
        expect(Number.isFinite(position.getY(i))).toBe(true);
        expect(Number.isFinite(position.getZ(i))).toBe(true);
        expect(Number.isFinite(normal.getX(i))).toBe(true);
      }
    }
    character.dispose();
  });

  it('keeps attack and defense bases independent', () => {
    const attack = createCharacter(options({ side: 'attack', hair: 'mShort', build: 'athletic' }));
    const defense = createCharacter(options({ side: 'defense', hair: 'fBob', build: 'athletic' }));

    expect(attack.anatomy.height).not.toBeCloseTo(defense.anatomy.height, 2);
    expect(attack.anatomy.shoulderX).toBeGreaterThan(defense.anatomy.shoulderX);
    expect(attack.anatomy.hipRx).toBeLessThan(defense.anatomy.hipRx);
    // Different volumes, not the same mesh scaled: the surface hash must differ.
    expect(vertexSignature(meshesOf(attack, 'character:skin'))).not.toBe(vertexSignature(meshesOf(defense, 'character:skin')));

    attack.dispose();
    defense.dispose();
  });

  it('produces geometrically different hairstyles', () => {
    for (const side of ['attack', 'defense'] as const) {
      const signatures = new Set<string>();
      for (const hair of HAIR_BY_SIDE[side]) {
        const character = createCharacter(options({ side, hair: hair as HairId }));
        const names = character.root.children.map((child) => child.name);
        expect(names, `${side} ${hair} meshes`).toContain('character:hair');
        signatures.add(vertexSignature(meshesOf(character, 'character:hair')));
        character.dispose();
      }
      expect(signatures.size, `${side} hairstyles must differ in geometry`).toBe(HAIR_BY_SIDE[side].length);
    }
  });

  it('exposes three real facial blend shapes', () => {
    const character = createCharacter(options({ morphs: { jaw: 1, cheek: 0, brow: 0.5 } }));
    const mesh = skinMesh(character);
    expect(mesh.morphTargetInfluences?.length).toBe(3);
    expect(mesh.morphTargetInfluences?.[0]).toBeCloseTo(1, 5);
    expect(mesh.morphTargetInfluences?.[1]).toBeCloseTo(-1, 5);

    const attributes = mesh.geometry.morphAttributes.position ?? [];
    expect(attributes.length).toBe(3);
    for (const attribute of attributes) {
      const array = attribute.array as Float32Array;
      let moved = 0;
      for (const value of array) if (Math.abs(value) > 0.0004) moved += 1;
      expect(moved).toBeGreaterThan(20);
    }

    character.setMorphs({ jaw: 0.5, cheek: 0.5, brow: 0.5 });
    expect(mesh.morphTargetInfluences?.[0]).toBe(0);
    character.dispose();
  });

  it('skins every vertex with normalised weights on valid bones', () => {
    const character = createCharacter(options());
    const mesh = skinMesh(character);
    const weights = mesh.geometry.getAttribute('skinWeight');
    const indices = mesh.geometry.getAttribute('skinIndex');
    expect(mesh.skeleton.bones.length).toBe(19);

    for (let i = 0; i < weights.count; i += 17) {
      let total = 0;
      for (let k = 0; k < 4; k += 1) {
        total += weights.getComponent(i, k);
        expect(indices.getComponent(i, k)).toBeLessThan(19);
      }
      expect(total).toBeCloseTo(1, 3);
    }
    character.dispose();
  });

  it('animates with clips that target real bones', () => {
    const character = createCharacter(options());
    const names = new Set(character.rig.all.map((bone) => bone.name));
    let tracks = 0;
    for (const action of (character.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) {
      for (const track of action.getClip().tracks) {
        expect(names.has(track.name.split('.')[0]), track.name).toBe(true);
        tracks += 1;
      }
    }
    expect(tracks).toBeGreaterThan(20);
    character.setLocomotion(4, false, 1 / 60);
    character.setLocomotion(7, true, 1 / 60);
    character.dispose();
  });
});
