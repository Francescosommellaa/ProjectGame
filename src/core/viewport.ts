/**
 * Competitive framing rule (§2, §10, §26 of the brief):
 * every player sees the same 16:9 play field, regardless of device.
 * Bigger screens show the same world, only larger. Extra space becomes HUD margin.
 */

export const STAGE_ASPECT = 16 / 9;
export const DESIGN_HEIGHT = 720;

export interface StageRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Viewport {
  width: number;
  height: number;
  stage: StageRect;
  /** UI scale derived from stage height. */
  ui: number;
  isPortrait: boolean;
}

export function computeViewport(width: number, height: number): Viewport {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));

  let stageWidth = w;
  let stageHeight = Math.round(w / STAGE_ASPECT);
  if (stageHeight > h) {
    stageHeight = h;
    stageWidth = Math.round(h * STAGE_ASPECT);
  }

  const stage: StageRect = {
    x: Math.round((w - stageWidth) / 2),
    y: Math.round((h - stageHeight) / 2),
    w: stageWidth,
    h: stageHeight,
  };

  return {
    width: w,
    height: h,
    stage,
    ui: Math.min(2.4, Math.max(0.5, stage.h / DESIGN_HEIGHT)),
    isPortrait: h > w,
  };
}

/** CSS variables consumed by the stylesheet. */
export function applyViewport(view: Viewport, root: HTMLElement): void {
  root.style.setProperty('--stage-w', `${view.stage.w}px`);
  root.style.setProperty('--stage-h', `${view.stage.h}px`);
  root.style.setProperty('--ui', view.ui.toFixed(4));
}
