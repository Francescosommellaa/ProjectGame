import { describe, expect, it } from 'vitest';
import {
  computeViewport,
  DESIGN_HEIGHT,
  insideStage,
  screenToStage,
  stageToScreen,
  STAGE_ASPECT,
} from '../src/core/viewport';

const DEVICES: [string, number, number][] = [
  ['16:9 phone', 844, 390],
  ['18:9 phone', 810, 405],
  ['19.5:9 phone', 844, 390],
  ['20:9 phone', 900, 405],
  ['21:9 phone', 960, 411],
  ['16:10 tablet', 1280, 800],
  ['4:3 tablet', 1024, 768],
  ['Laptop 1440p', 2560, 1440],
  ['Ultrawide', 3440, 1440],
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

  it('keeps the stage inside the app viewport and centred', () => {
    for (const [name, width, height] of DEVICES) {
      const view = computeViewport(width, height);
      expect(view.stage.x, name).toBeGreaterThanOrEqual(0);
      expect(view.stage.y, name).toBeGreaterThanOrEqual(0);
      expect(view.stage.x + view.stage.w, name).toBeLessThanOrEqual(view.width);
      expect(view.stage.y + view.stage.h, name).toBeLessThanOrEqual(view.height);
      expect(Math.abs(view.stage.x - (view.width - view.stage.w - view.stage.x)), name).toBeLessThanOrEqual(2);
      expect(Math.abs(view.stage.y - (view.height - view.stage.h - view.stage.y)), name).toBeLessThanOrEqual(2);
    }
  });

  it('gives menus the whole display, with no scene bands', () => {
    for (const [name, width, height] of DEVICES) {
      const view = computeViewport(width, height, true);
      expect(view.stage, name).toEqual({ x: 0, y: 0, w: width, h: height });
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

  it('maps screen points to the scene and back', () => {
    const view = computeViewport(960, 411);
    const screen = stageToScreen(view, 100, 50);
    const back = screenToStage(view, screen.x, screen.y);
    expect(back.x).toBeCloseTo(100, 6);
    expect(back.y).toBeCloseTo(50, 6);
    expect(insideStage(view, screen.x, screen.y)).toBe(true);
    expect(insideStage(view, -1, 100)).toBe(false);
    expect(insideStage(view, view.stage.x + view.stage.w + 1, 100)).toBe(false);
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
      expect(view.width).toBeGreaterThan(0);
      expect(view.height).toBeGreaterThan(0);
    }
  });
});
