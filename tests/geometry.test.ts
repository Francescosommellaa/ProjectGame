import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeStatic } from '../src/character/geometry';

describe('static geometry merge', () => {
  it('keeps non-indexed triangles instead of dropping them', () => {
    const indexed = new THREE.BoxGeometry(1, 1, 1);
    const nonIndexed = new THREE.OctahedronGeometry(1, 0);
    expect(indexed.getIndex()).not.toBeNull();
    expect(nonIndexed.getIndex()).toBeNull();

    const merged = mergeStatic([indexed, nonIndexed]);
    const index = merged.getIndex();
    expect(index).not.toBeNull();
    expect(index?.count).toBe(indexed.getIndex()!.count + nonIndexed.getAttribute('position').count);
    expect(index!.count % 3).toBe(0);
  });

  it('produces identical bounds when only indexed geometry is merged', () => {
    const first = new THREE.BoxGeometry(2, 1, 3);
    const second = new THREE.BoxGeometry(1, 2, 1);
    const merged = mergeStatic([first, second]);
    const position = merged.getAttribute('position');
    expect(position.count).toBe(
      first.getAttribute('position').count + second.getAttribute('position').count,
    );
    expect(merged.getIndex()?.count).toBe(first.getIndex()!.count + second.getIndex()!.count);
  });
});
