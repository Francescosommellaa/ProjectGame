/**
 * Scene, lighting and the fixed competitive camera.
 *
 * The camera rig is identical for every player: same fov, distance and framing,
 * no dynamic zoom in competitive play. The map geometry comes from the same
 * data the simulation collides against, so visible walls and blocking walls
 * cannot disagree.
 */

import * as THREE from 'three';
import { CAMERA, HUB_CAMERA, PRESENTATION, RENDER, type VisualMode } from '../core/config';
import { STAGE_ASPECT } from '../core/viewport';
import { EMBERHOLD } from '../sim/map';
import { createMapView, type MapView } from './mapView';
import { materials } from './materials';

export interface WorldInfo {
  drawCalls: number;
  triangles: number;
  programs: number;
}

export interface World {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  map: MapView;
  /** Scene size and camera aspect. Play always passes STAGE_ASPECT. */
  resize(width: number, height: number, aspect?: number): void;
  follow(target: THREE.Vector3, dt: number, snap?: boolean): void;
  /** Play framing is fixed for everyone; hub and inspect only exist outside a match. */
  setFraming(mode: Framing): void;
  render(): void;
  info(): WorldInfo;
  dispose(): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type Framing = 'play' | 'inspect' | 'hub';

export function createWorld(canvas: HTMLCanvasElement, mode: VisualMode): World {
  const profile = PRESENTATION[mode];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = profile.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Touch GPUs fill shadows at a fraction of the desktop rate; the map range is
  // short enough that half resolution is visually identical here.
  const coarsePointer = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const shadowMapSize = coarsePointer ? RENDER.shadowMapSizeCoarse : RENDER.shadowMapSize;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(profile.fog.color);
  scene.fog = new THREE.Fog(profile.fog.color, profile.fog.near, profile.fog.far);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, STAGE_ASPECT, 0.1, 160);
  const lookTarget = new THREE.Vector3(0, CAMERA.lookHeight, 0);
  camera.position.copy(V(profile.camera.x, profile.camera.y, profile.camera.z));
  camera.lookAt(lookTarget);

  /* ------------------------------------------------------------- lighting */

  /* Night palette: cool moon key, warm torch rim, violet fill (ART_DIRECTION §4). */
  const hemi = new THREE.HemisphereLight(profile.hemi.sky, profile.hemi.ground, profile.hemi.intensity);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0xffffff, profile.map.ambient));

  const key = new THREE.DirectionalLight(profile.key.color, profile.key.intensity);
  key.position.copy(V(9, 17, 7));
  key.castShadow = true;
  key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  key.shadow.camera.left = -19;
  key.shadow.camera.right = 19;
  key.shadow.camera.top = 19;
  key.shadow.camera.bottom = -19;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(profile.fill.color, profile.fill.intensity);
  fill.position.copy(V(-11, 8, -9));
  scene.add(fill);

  const rim = new THREE.DirectionalLight(profile.rim.color, profile.rim.intensity);
  rim.position.copy(V(-4, 6, 12));
  scene.add(rim);

  /* Mid landmark: a warm brazier light under the shrine flame. */
  const brazier = new THREE.PointLight(0xff8a3d, profile.map.brazier, 10, 2);
  brazier.position.set(0, 3.9, -3);
  scene.add(brazier);

  /* ------------------------------------------------------------------ map */

  const mapView = createMapView(EMBERHOLD, mode);
  scene.add(mapView.group);

  /* PvP readability: the local player gets the gold ring. Site crystals and the
     mid brazier are the only other authored emissives and both are map information. */
  const playerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.045, 6, 40),
    materials.get('emissive', 0xe8b866, 0xe8b866),
  );
  playerRing.rotation.x = -Math.PI / 2;
  playerRing.position.y = 0.035;
  playerRing.visible = profile.playerRing;
  scene.add(playerRing);

  /* --------------------------------------------------------------- camera */

  const framingOffset = V(profile.camera.x, profile.camera.y, profile.camera.z);
  const inspectOffset = V(1.15, 2.05, 2.85);
  let framing: Framing = 'play';
  let framingLook = CAMERA.lookHeight;
  let framingLookX = 0;
  let hubClock = 0;

  // Scratch vectors for the camera solve: follow() runs every frame.
  const cameraGoal = new THREE.Vector3();
  const lookGoal = new THREE.Vector3();

  function setFraming(next: Framing): void {
    if (next !== framing) hubClock = 0;
    framing = next;
  }

  function follow(target: THREE.Vector3, dt: number, snap = false): void {
    const k = snap ? 1 : 1 - Math.exp(-CAMERA.followLambda * dt);

    let wantX: number = profile.camera.x;
    let wantY: number = profile.camera.y;
    let wantZ: number = profile.camera.z;
    let wantLook: number = CAMERA.lookHeight;
    let wantLookX: number = 0;

    // Menus may fill any aspect. The hub and the bench pull the camera back on
    // narrow screens and move closer on ultrawide ones, so the hero keeps a
    // readable size without stretching a single pixel. Play never uses this.
    const menuFit = Math.min(1.32, Math.max(0.86, STAGE_ASPECT / Math.max(0.5, camera.aspect)));

    if (framing === 'inspect') {
      wantX = inspectOffset.x * menuFit;
      wantY = inspectOffset.y * menuFit;
      wantZ = inspectOffset.z * menuFit;
      wantLook = 1.0;
    } else if (framing === 'hub') {
      // Hub is the one place the camera is allowed to move: a slow hero orbit.
      hubClock += dt;
      const yaw = Math.sin(hubClock * HUB_CAMERA.orbitSpeed) * HUB_CAMERA.orbitAmplitude;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      wantX = (HUB_CAMERA.offset.x * cos - HUB_CAMERA.offset.z * sin) * menuFit;
      wantY = HUB_CAMERA.offset.y * menuFit;
      wantZ = (HUB_CAMERA.offset.x * sin + HUB_CAMERA.offset.z * cos) * menuFit;
      wantLook = HUB_CAMERA.lookHeight;
      wantLookX = HUB_CAMERA.lookX;
    }

    framingOffset.x += (wantX - framingOffset.x) * k;
    framingOffset.y += (wantY - framingOffset.y) * k;
    framingOffset.z += (wantZ - framingOffset.z) * k;
    framingLook += (wantLook - framingLook) * k;
    framingLookX += (wantLookX - framingLookX) * k;

    cameraGoal.set(target.x + framingOffset.x, framingOffset.y, target.z + framingOffset.z);
    camera.position.lerp(cameraGoal, k);
    lookGoal.set(target.x + framingLookX, framingLook, target.z);
    lookTarget.lerp(lookGoal, k);
    camera.lookAt(lookTarget);
    playerRing.position.set(target.x, 0.035, target.z);

    key.position.set(target.x + 9, 17, target.z + 7);
    key.target.position.set(target.x, 0, target.z);
  }

  function resize(width: number, height: number, aspect = STAGE_ASPECT): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio));
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    // A menu may reveal more world horizontally; the competitive fov and rig
    // never change, and play always calls this with STAGE_ASPECT.
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  function render(): void {
    renderer.render(scene, camera);
  }

  function info(): WorldInfo {
    const renderInfo = renderer.info;
    return {
      drawCalls: renderInfo.render.calls,
      triangles: renderInfo.render.triangles,
      programs: renderInfo.programs?.length ?? 0,
    };
  }

  function dispose(): void {
    mapView.dispose();
    renderer.dispose();
  }

  return { scene, camera, renderer, map: mapView, resize, follow, setFraming, render, info, dispose };
}
