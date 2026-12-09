/**
 * Three surfaces, one rule (brief §2, §9, §10):
 *
 * - App viewport: the whole display, safe areas included.
 * - Competitive viewport: the largest 16:9 field that fits. The camera, the
 *   fov and the stage aspect are fixed, so every device sees the same map.
 * - UI overlay: the whole display. HUD and controls are placed against the app
 *   viewport, never against the scene, so the excess space is usable.
 *
 * Outside a match the scene itself fills the app viewport. That is a
 * presentation choice only: it can never change the competitive framing.
 */

export const STAGE_ASPECT = 16 / 9;
export const DESIGN_HEIGHT = 720;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Viewport {
  /** App viewport: the whole display. */
  width: number;
  height: number;
  /** Scene viewport: 16:9 in a match, the app viewport outside one. */
  stage: Rect;
  /** HUD scale, derived from the scene height so combat UI is stable. */
  ui: number;
  /** Menu scale, derived from the app viewport. */
  appUi: number;
  isPortrait: boolean;
}

function integer(value: number): number {
  return Math.max(1, Math.round(value));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * @param fillStage true outside competitive play: the scene uses the whole app.
 */
export function computeViewport(width: number, height: number, fillStage = false): Viewport {
  const w = integer(width);
  const h = integer(height);

  let stage: Rect;
  if (fillStage) {
    stage = { x: 0, y: 0, w, h };
  } else {
    let stageWidth = w;
    let stageHeight = Math.round(w / STAGE_ASPECT);
    if (stageHeight > h) {
      stageHeight = h;
      stageWidth = Math.round(h * STAGE_ASPECT);
    }
    stage = {
      x: Math.round((w - stageWidth) / 2),
      y: Math.round((h - stageHeight) / 2),
      w: stageWidth,
      h: stageHeight,
    };
  }

  // Menus scale with the smaller axis: a 21:9 window must not make a button
  // taller than the thumb that has to hit it.
  const appUi = clamp(Math.min(w / 1280, h / 720), 0.72, 1.9);

  return {
    width: w,
    height: h,
    stage,
    ui: clamp(stage.h / DESIGN_HEIGHT, 0.5, 2.4),
    appUi,
    isPortrait: h > w,
  };
}

/** CSS variables consumed by the stylesheet and by the input controller. */
export function applyViewport(view: Viewport, root: HTMLElement): void {
  const stage = view.stage;
  root.style.setProperty('--app-w', `${view.width}px`);
  root.style.setProperty('--app-h', `${view.height}px`);
  root.style.setProperty('--app-aspect', String(view.width / Math.max(1, view.height)));
  root.style.setProperty('--scene-x', `${stage.x}px`);
  root.style.setProperty('--scene-y', `${stage.y}px`);
  root.style.setProperty('--scene-w', `${stage.w}px`);
  root.style.setProperty('--scene-h', `${stage.h}px`);
  root.style.setProperty('--ui', view.ui.toFixed(4));
  root.style.setProperty('--app-ui', view.appUi.toFixed(4));
}

/** Screen point → scene point. Used for hitboxes and world projection. */
export function screenToStage(view: Viewport, x: number, y: number): { x: number; y: number } {
  return { x: x - view.stage.x, y: y - view.stage.y };
}

/** Scene point → screen point. The inverse of screenToStage. */
export function stageToScreen(view: Viewport, x: number, y: number): { x: number; y: number } {
  return { x: x + view.stage.x, y: y + view.stage.y };
}

/** True when a screen point lies inside the competitive field. */
export function insideStage(view: Viewport, x: number, y: number): boolean {
  return (
    x >= view.stage.x &&
    y >= view.stage.y &&
    x < view.stage.x + view.stage.w &&
    y < view.stage.y + view.stage.h
  );
}
