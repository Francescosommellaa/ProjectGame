/**
 * Procedural sculpting toolkit.
 *
 * Everything is generated from lofted cross-sections instead of visible
 * primitives: a limb is a tapered, superelliptic volume with real muscle
 * bulges, a skull is a stack of shaped rings, hair is lofted mass plus strands.
 * Geometry is authored once at bind pose, then skinned with deterministic
 * weights so joints bend instead of coming apart.
 */

import * as THREE from 'three';
import type { MaterialFamily } from '../render/materials';

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  cx?: number;
  cz?: number;
  /** 2 = ellipse, above 2 = squarer section (armour, stylised planes). */
  power?: number;
}

export interface LoftOptions {
  capTop?: boolean;
  capBottom?: boolean;
  phase?: number;
}

const TAU = Math.PI * 2;

function superPoint(angle: number, ring: LoftRing): [number, number] {
  const power = ring.power ?? 2;
  const exponent = 2 / power;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = Math.sign(c) * Math.pow(Math.abs(c), exponent) * ring.rx;
  const z = Math.sign(s) * Math.pow(Math.abs(s), exponent) * ring.rz;
  return [x, z];
}

/** Closed volume through a stack of shaped rings, capped by fans. */
export function loft(rings: LoftRing[], radial = 16, options: LoftOptions = {}): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const phase = options.phase ?? 0;
  const capBottom = options.capBottom ?? true;
  const capTop = options.capTop ?? true;

  for (const ring of rings) {
    for (let i = 0; i < radial; i += 1) {
      const angle = phase + (i / radial) * TAU;
      const [x, z] = superPoint(angle, ring);
      positions.push(x + (ring.cx ?? 0), ring.y, z + (ring.cz ?? 0));
    }
  }

  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < radial; i += 1) {
      const next = (i + 1) % radial;
      const a = r * radial + i;
      const b = r * radial + next;
      const c = (r + 1) * radial + i;
      const d = (r + 1) * radial + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (capBottom) {
    const ring = rings[0];
    const centre = positions.length / 3;
    positions.push(ring.cx ?? 0, ring.y, ring.cz ?? 0);
    for (let i = 0; i < radial; i += 1) {
      indices.push(centre, i, (i + 1) % radial);
    }
  }

  if (capTop) {
    const ring = rings[rings.length - 1];
    const base = (rings.length - 1) * radial;
    const centre = positions.length / 3;
    positions.push(ring.cx ?? 0, ring.y, ring.cz ?? 0);
    for (let i = 0; i < radial; i += 1) {
      indices.push(centre, base + ((i + 1) % radial), base + i);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Tapered tube along a path, used for limbs, fingers, braids and hair strands. */
export function tube(points: THREE.Vector3[], radii: number[], radial = 8): THREE.BufferGeometry {
  const count = points.length;
  const positions: number[] = [];
  const indices: number[] = [];
  const refUp = new THREE.Vector3(0, 0, 1);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();

  for (let p = 0; p < count; p += 1) {
    const current = points[p];
    const prev = points[Math.max(0, p - 1)];
    const next = points[Math.min(count - 1, p + 1)];
    tangent.subVectors(next, prev);
    if (tangent.lengthSq() < 1e-10) tangent.set(0, 1, 0);
    tangent.normalize();

    side.crossVectors(tangent, refUp);
    if (side.lengthSq() < 1e-6) side.crossVectors(tangent, new THREE.Vector3(0, 1, 0));
    side.normalize();
    up.crossVectors(side, tangent).normalize();

    const radius = radii[Math.min(radii.length - 1, p)];
    for (let i = 0; i < radial; i += 1) {
      const angle = (i / radial) * TAU;
      const cos = Math.cos(angle) * radius;
      const sin = Math.sin(angle) * radius;
      positions.push(
        current.x + side.x * cos + up.x * sin,
        current.y + side.y * cos + up.y * sin,
        current.z + side.z * cos + up.z * sin,
      );
    }
  }

  for (let p = 0; p < count - 1; p += 1) {
    for (let i = 0; i < radial; i += 1) {
      const next = (i + 1) % radial;
      const a = p * radial + i;
      const b = p * radial + next;
      const c = (p + 1) * radial + i;
      const d = (p + 1) * radial + next;
      indices.push(a, c, b, b, c, d);
    }
  }

  // End caps, oriented along the path.
  const first = points[0];
  const firstCentre = positions.length / 3;
  positions.push(first.x, first.y, first.z);
  for (let i = 0; i < radial; i += 1) indices.push(firstCentre, (i + 1) % radial, i);

  const last = points[count - 1];
  const base = (count - 1) * radial;
  const lastCentre = positions.length / 3;
  positions.push(last.x, last.y, last.z);
  for (let i = 0; i < radial; i += 1) indices.push(lastCentre, base + i, base + ((i + 1) % radial));

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function ellipsoid(
  rx: number,
  ry: number,
  rz: number,
  centre: THREE.Vector3,
  widthSegments = 12,
  heightSegments = 8,
): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, widthSegments, heightSegments);
  geometry.applyMatrix4(new THREE.Matrix4().makeScale(rx, ry, rz));
  geometry.translate(centre.x, centre.y, centre.z);
  return geometry;
}

export function box(w: number, h: number, d: number, centre: THREE.Vector3): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(centre.x, centre.y, centre.z);
  return geometry;
}

/** A vaulted shell used for pauldrons, knee guards and boot cuffs. */
export function dome(
  centre: THREE.Vector3,
  rx: number,
  ry: number,
  rz: number,
  segments = 12,
  rings = 5,
  sweep = 1,
): THREE.BufferGeometry {
  const profile: LoftRing[] = [];
  for (let i = 0; i <= rings; i += 1) {
    const t = i / rings;
    const angle = (t * Math.PI) / 2;
    profile.push({
      y: centre.y + Math.sin(angle) * ry,
      rx: Math.cos(angle) * rx * sweep,
      rz: Math.cos(angle) * rz * sweep,
      cx: centre.x,
      cz: centre.z,
    });
  }
  return loft(profile, segments, { capTop: false, capBottom: true });
}

export interface BoneSegment {
  name: string;
  a: THREE.Vector3;
  b: THREE.Vector3;
}

export interface SkinnedPart {
  geometry: THREE.BufferGeometry;
  family: MaterialFamily;
  tint?: number;
  emissive?: number;
  /** Optional tag so morph targets can find a sub-range after merging. */
  tag?: string;
}

export interface MergedSkinned {
  geometry: THREE.BufferGeometry;
  ranges: Map<string, { start: number; count: number }>;
  triangles: number;
}

function distanceToSegment(px: number, py: number, pz: number, a: THREE.Vector3, b: THREE.Vector3): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const apx = px - a.x;
  const apy = py - a.y;
  const apz = pz - a.z;
  const denom = abx * abx + aby * aby + abz * abz;
  let t = denom > 1e-9 ? (apx * abx + apy * aby + apz * abz) / denom : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - (a.x + abx * t);
  const dy = py - (a.y + aby * t);
  const dz = pz - (a.z + abz * t);
  return Math.hypot(dx, dy, dz);
}

/**
 * Deterministic smooth weights: inverse-distance to the allowed bones of the
 * part's chain, top four influences, normalised. No solver, no randomness.
 */
export function applySkin(
  geometry: THREE.BufferGeometry,
  segments: readonly BoneSegment[],
  chain: readonly string[],
  forcedBone?: string,
): THREE.BufferGeometry {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const count = position.count;
  const indices = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const boneIndex = new Map<string, number>();
  segments.forEach((segment, index) => boneIndex.set(segment.name, index));

  const allowed = chain
    .map((name) => ({ index: boneIndex.get(name) ?? -1, segment: segments[boneIndex.get(name) ?? -1] }))
    .filter((entry) => entry.segment !== undefined && entry.index >= 0);

  const forced = forcedBone !== undefined ? boneIndex.get(forcedBone) : undefined;

  for (let i = 0; i < count; i += 1) {
    const px = position.getX(i);
    const py = position.getY(i);
    const pz = position.getZ(i);

    if (forced !== undefined) {
      indices[i * 4] = forced;
      weights[i * 4] = 1;
      continue;
    }

    const scored: { index: number; weight: number }[] = [];
    let nearest = -1;
    let nearestDistance = Infinity;

    for (const entry of allowed) {
      const distance = distanceToSegment(px, py, pz, entry.segment.a, entry.segment.b);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = entry.index;
      }
      const falloff = Math.max(0, 1 - distance / 0.42);
      if (falloff > 0) scored.push({ index: entry.index, weight: falloff * falloff * falloff });
    }

    if (scored.length === 0) {
      indices[i * 4] = nearest >= 0 ? nearest : 0;
      weights[i * 4] = 1;
      continue;
    }

    scored.sort((a, b) => b.weight - a.weight || a.index - b.index);
    const top = scored.slice(0, 4);
    let total = 0;
    for (const entry of top) total += entry.weight;
    for (let k = 0; k < top.length; k += 1) {
      indices[i * 4 + k] = top[k].index;
      weights[i * 4 + k] = top[k].weight / total;
    }
  }

  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return geometry;
}

function copyAttribute(source: THREE.BufferAttribute, target: Float32Array | Uint16Array, itemSize: number, offset: number): void {
  const array = source.array;
  const start = offset * itemSize;
  for (let i = 0; i < array.length; i += 1) {
    (target as Float32Array)[start + i] = (array as ArrayLike<number>)[i];
  }
}

/** Merge parts that already carry skin attributes into one skinned geometry. */
export function mergeSkinned(parts: readonly SkinnedPart[]): MergedSkinned {
  let vertexCount = 0;
  let indexCount = 0;
  for (const part of parts) {
    vertexCount += part.geometry.getAttribute('position').count;
    indexCount += part.geometry.getIndex()?.count ?? 0;
  }

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const skinIndices = new Uint16Array(vertexCount * 4);
  const skinWeights = new Float32Array(vertexCount * 4);
  const indices = new Uint32Array(indexCount);
  const ranges = new Map<string, { start: number; count: number }>();

  let vertexOffset = 0;
  let indexOffset = 0;

  for (const part of parts) {
    const geometry = part.geometry;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    const index = geometry.getIndex();

    copyAttribute(position, positions, 3, vertexOffset);
    copyAttribute(normal, normals, 3, vertexOffset);
    copyAttribute(geometry.getAttribute('skinIndex') as THREE.BufferAttribute, skinIndices, 4, vertexOffset);
    copyAttribute(geometry.getAttribute('skinWeight') as THREE.BufferAttribute, skinWeights, 4, vertexOffset);

    if (index) {
      for (let i = 0; i < index.count; i += 1) indices[indexOffset + i] = index.getX(i) + vertexOffset;
      indexOffset += index.count;
    }

    if (part.tag) ranges.set(part.tag, { start: vertexOffset, count: position.count });
    vertexOffset += position.count;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();

  return { geometry, ranges, triangles: indexCount / 3 };
}

/** Merge static (non-skinned) geometry for arena props. */
export function mergeStatic(geometries: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vertexCount = 0;
  let indexCount = 0;
  for (const geometry of geometries) {
    const positionCount = geometry.getAttribute('position').count;
    vertexCount += positionCount;
    /* Non-indexed geometry still draws one vertex per corner: treat it as a
       sequential index list instead of dropping its triangles. */
    indexCount += geometry.getIndex()?.count ?? positionCount;
  }

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);

  let vertexOffset = 0;
  let indexOffset = 0;

  for (const geometry of geometries) {
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    copyAttribute(position, positions, 3, vertexOffset);
    copyAttribute(normal, normals, 3, vertexOffset);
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


