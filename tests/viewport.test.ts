import { describe, expect, it } from 'vitest';
import { computeViewport, DESIGN_HEIGHT, STAGE_ASPECT } from '../src/core/viewport';

const DEVICES: [string, number, number][] = [
  ['iPhone SE', 667, 375],
  ['iPhone 15', 852, 393],
  ['Pixel 8', 915, 412],
  ['iPad mini', 1024, 768],
  ['iPad Pro', 1366, 1024],
  ['Laptop 1440p', 2560, 1440],
  ['Ultrawide', 3440, 1440],
  ['Small laptop', 1280, 720],
  ['Portrait phone', 393, 852],
  ['Square window', 900, 900],
];

describe('competitive viewport', () => {
  it('always shows the same 16:9 play field', () => {
    for (const [name, width, height] of DEVICES) {
      const view = computeViewport(width, height);
      const aspect = view.stage.w / view.stage.h;
      expect(Math.abs(aspect - STAGE_ASPECT), `${name} aspect`).toBeLessThan(0.02);
    }
  });

  it('keeps the stage inside the window and centred', () => {
    for (const [name, width, height] of DEVICES) {
      const view = computeViewport(width, height);
      expect(view.stage.x, name).toBeGreaterThanOrEqual(0);
      expect(view.stage.y, name).toBeGreaterThanOrEqual(0);
      expect(view.stage.x + view.stage.w, name).toBeLessThanOrEqual(view.width);
      expect(view.stage.y + view.stage.h, name).toBeLessThanOrEqual(view.height);
      expect(Math.abs(view.stage.x - (view.width - view.stage.w - view.stage.x)), name).toBeLessThanOrEqual(2);
    }
  });

  it('scales UI with the stage instead of revealing more map', () => {
    const phone = computeViewport(844, 390);
    const tablet = computeViewport(1366, 768);
    expect(tablet.stage.h).toBeGreaterThan(phone.stage.h);
    expect(tablet.ui).toBeGreaterThan(phone.ui);
    expect(tablet.ui / phone.ui).toBeCloseTo(tablet.stage.h / phone.stage.h, 3);
    expect(Math.abs(phone.ui - phone.stage.h / DESIGN_HEIGHT)).toBeLessThan(0.001);
  });

  it('never produces a zero-sized stage', () => {
    for (const [width, height] of [
      [1, 1],
      [0, 0],
      [320, 640],
      [5000, 100],
    ] as const) {
      const view = computeViewport(width, height);
      expect(view.stage.w).toBeGreaterThan(0);
      expect(view.stage.h).toBeGreaterThan(0);
    }
  });
});
