/**
 * Scene, lighting, camera and arena.
 *
 * The camera rig is fixed: same fov, distance and framing for every player, no
 * dynamic zoom in competitive play. Arena props are built from the same data
 * the simulation collides against, so visible geometry and collision never
 * disagree.
 */

import * as THREE from 'three';
import { ARENA, ARENA_PROPS, CAMERA, HUB_CAMERA, PRESENTATION, RENDER, type VisualMode } from '../core/config';
import { STAGE_ASPECT } from '../core/viewport';
import { box, loft, mergeStatic } from '../character/geometry';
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
  resize(width: number, height: number): void;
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

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, STAGE_ASPECT, 0.1, 150);
  const lookTarget = new THREE.Vector3(0, CAMERA.lookHeight, 0);
  camera.position.copy(V(profile.camera.x, profile.camera.y, profile.camera.z));
  camera.lookAt(lookTarget);

  /* ------------------------------------------------------------- lighting */

  /* Night palette: cool moon key, warm torch rim, violet fill (ART_DIRECTION §4). */
  const hemi = new THREE.HemisphereLight(profile.hemi.sky, profile.hemi.ground, profile.hemi.intensity);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(profile.key.color, profile.key.intensity);
  key.position.copy(V(9, 17, 7));
  key.castShadow = true;
  key.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 60;
  key.shadow.camera.left = -17;
  key.shadow.camera.right = 17;
  key.shadow.camera.top = 17;
  key.shadow.camera.bottom = -17;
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

  /* ---------------------------------------------------------------- arena */

  const stoneGeometries: THREE.BufferGeometry[] = [];
  const woodGeometries: THREE.BufferGeometry[] = [];
  const metalGeometries: THREE.BufferGeometry[] = [];
  const foliageGeometries: THREE.BufferGeometry[] = [];
  const clothGeometries: THREE.BufferGeometry[] = [];

  /* flagstone floor: slabs with breathing room, three stone tints */
  const slab = 1.55;
  const gap = 0.09;
  const columns = Math.ceil((ARENA.halfWidth * 2) / slab);
  const rows = Math.ceil((ARENA.halfDepth * 2) / slab);
  const tints = profile.floor;

  for (let ix = 0; ix < columns; ix += 1) {
    for (let iz = 0; iz < rows; iz += 1) {
      const x = -ARENA.halfWidth + slab * (ix + 0.5);
      const z = -ARENA.halfDepth + slab * (iz + 0.5);
      if (Math.hypot(x, z) < ARENA.daisRadius + 0.15) continue;
      const tint = tints[(ix * 7 + iz * 13) % tints.length];
      const height = 0.05 + ((ix * 3 + iz * 5) % 3) * 0.004;
      const geometry = box(slab - gap, height, slab - gap, V(x, height / 2, z));
      geometry.userData.tint = tint;
      stoneGeometries.push(geometry);
    }
  }

  const earth = box(ARENA.halfWidth * 2 + 22, 0.7, ARENA.halfDepth * 2 + 22, V(0, -0.36, 0));
  earth.userData.tint = profile.stone.earth;
  stoneGeometries.push(earth);

  const dais = loft(
    [
      { y: 0, rx: ARENA.daisRadius, rz: ARENA.daisRadius, power: 2.4 },
      { y: 0.06, rx: ARENA.daisRadius, rz: ARENA.daisRadius, power: 2.4 },
      { y: 0.1, rx: ARENA.daisRadius - 0.12, rz: ARENA.daisRadius - 0.12, power: 2.4 },
    ],
    36,
  );
  dais.userData.tint = profile.stone.dais;
  stoneGeometries.push(dais);

  const inlay = new THREE.TorusGeometry(2.3, 0.045, 5, 48);
  inlay.rotateX(Math.PI / 2);
  inlay.translate(0, 0.115, 0);
  inlay.userData.tint = 0xcfae6d;
  metalGeometries.push(inlay);

  /* perimeter wall + corner towers */
  const wallH = 1.5;
  const halfW = ARENA.halfWidth;
  const halfD = ARENA.halfDepth;
  for (const [x, z, w, d] of [
    [0, -halfD - 0.55, halfW * 2 + 2.2, 1.1],
    [0, halfD + 0.55, halfW * 2 + 2.2, 1.1],
    [-halfW - 0.55, 0, 1.1, halfD * 2 + 2.2],
    [halfW + 0.55, 0, 1.1, halfD * 2 + 2.2],
  ] as const) {
    const wall = box(w, wallH, d, V(x, wallH / 2, z));
    wall.userData.tint = profile.stone.wall;
    stoneGeometries.push(wall);
    const coping = box(w + 0.12, 0.14, d + 0.12, V(x, wallH + 0.02, z));
    coping.userData.tint = profile.stone.coping;
    stoneGeometries.push(coping);
  }

  for (const [x, z] of [
    [-halfW - 0.55, -halfD - 0.55],
    [halfW + 0.55, -halfD - 0.55],
    [-halfW - 0.55, halfD + 0.55],
    [halfW + 0.55, halfD + 0.55],
  ] as const) {
    const tower = loft(
      [
        { y: 0, rx: 0.85, rz: 0.85, power: 3 },
        { y: 0.5, rx: 0.75, rz: 0.75, power: 3 },
        { y: 2.4, rx: 0.68, rz: 0.68, power: 3 },
        { y: 2.7, rx: 0.86, rz: 0.86, power: 3 },
        { y: 2.95, rx: 0.6, rz: 0.6, power: 3 },
      ],
      10,
    );
    tower.translate(x, 0, z);
    tower.userData.tint = profile.stone.tower;
    stoneGeometries.push(tower);
  }

  /* props from the collision table */
  for (const prop of ARENA_PROPS) {
    if (prop.kind === 'pillar') {
      const pillar = loft(
        [
          { y: 0, rx: prop.w * 0.62, rz: prop.d * 0.62, power: 3 },
          { y: 0.2, rx: prop.w * 0.54, rz: prop.d * 0.54, power: 3 },
          { y: 0.34, rx: prop.w * 0.42, rz: prop.d * 0.42, power: 3 },
          { y: prop.h - 0.36, rx: prop.w * 0.38, rz: prop.d * 0.38, power: 3 },
          { y: prop.h - 0.2, rx: prop.w * 0.52, rz: prop.d * 0.52, power: 3 },
          { y: prop.h - 0.02, rx: prop.w * 0.6, rz: prop.d * 0.6, power: 3 },
        ],
        8,
      );
      pillar.translate(prop.x, 0, prop.z);
      pillar.userData.tint = profile.stone.pillar;
      stoneGeometries.push(pillar);

      const band = box(prop.w * 0.9, 0.06, prop.d * 0.9, V(prop.x, prop.h - 0.5, prop.z));
      band.userData.tint = 0xffc247;
      metalGeometries.push(band);
    } else if (prop.kind === 'crate') {
      const body = box(prop.w, prop.h, prop.d, V(prop.x, prop.h / 2, prop.z));
      body.userData.tint = 0xb86a33;
      woodGeometries.push(body);

      const bandX = box(prop.w + 0.02, 0.07, prop.d + 0.02, V(prop.x, prop.h * 0.72, prop.z));
      bandX.userData.tint = 0x8a5a2a;
      metalGeometries.push(bandX);

      const rim = box(prop.w + 0.03, 0.09, prop.d + 0.03, V(prop.x, prop.h - 0.01, prop.z));
      rim.userData.tint = 0xd08a4a;
      woodGeometries.push(rim);
    } else {
      const wall = box(prop.w, prop.h, prop.d, V(prop.x, prop.h / 2, prop.z));
      wall.userData.tint = profile.stone.pillar;
      stoneGeometries.push(wall);
      const coping = box(prop.w + 0.1, 0.1, prop.d + 0.1, V(prop.x, prop.h + 0.01, prop.z));
      coping.userData.tint = 0x5a648c;
      stoneGeometries.push(coping);
    }
  }

  /* environment beyond the arena: conifers and rocks for depth */
  const treePositions: [number, number, number][] = [
    [-19.5, -13, 1.14],
    [-16.5, -16.5, 0.92],
    [19.5, -12.5, 1.2],
    [16.8, -17, 0.88],
    [-20, 12.5, 1.05],
    [-15.5, 17, 0.95],
    [20, 13.5, 1.1],
    [16, 17.5, 0.9],
    [0, -21, 1.0],
    [2, 21.5, 0.95],
  ];

  for (const [x, z, scale] of treePositions) {
    const trunk = loft(
      [
        { y: 0, rx: 0.22 * scale, rz: 0.22 * scale },
        { y: 1.4 * scale, rx: 0.14 * scale, rz: 0.14 * scale },
        { y: 2.4 * scale, rx: 0.1 * scale, rz: 0.1 * scale },
      ],
      7,
    );
    trunk.translate(x, 0, z);
    trunk.userData.tint = 0x4a3350;
    woodGeometries.push(trunk);

    for (let tier = 0; tier < 3; tier += 1) {
      const baseY = (1.5 + tier * 0.95) * scale;
      const radius = (1.55 - tier * 0.36) * scale;
      const cone = loft(
        [
          { y: baseY, rx: radius, rz: radius, power: 2.2 },
          { y: baseY + 1.25 * scale, rx: radius * 0.12, rz: radius * 0.12, power: 2.2 },
        ],
        9,
      );
      cone.translate(x, 0, z);
      cone.userData.tint = tier % 2 === 0 ? 0x1f4a52 : 0x26565c;
      foliageGeometries.push(cone);
    }
  }

  for (const [x, z, s] of [
    [-13, -11.5, 1.1],
    [12.5, -12.5, 0.9],
    [-12.8, 12, 0.8],
    [13.5, 11.8, 1.15],
    [-6.5, -12.6, 0.65],
    [7.5, 12.4, 0.7],
  ] as const) {
    const rock = loft(
      [
        { y: 0, rx: 0.9 * s, rz: 0.7 * s, power: 2.6 },
        { y: 0.45 * s, rx: 1.0 * s, rz: 0.8 * s, power: 2.6 },
        { y: 0.85 * s, rx: 0.55 * s, rz: 0.5 * s, power: 2.6 },
      ],
      7,
    );
    rock.translate(x, 0, z);
    rock.userData.tint = profile.stone.rock;
    stoneGeometries.push(rock);
  }

  /* braziers on the dais */
  const emberGeometries: THREE.BufferGeometry[] = [];
  for (const [x, z] of [
    [-2.9, -2.9],
    [2.9, -2.9],
    [-2.9, 2.9],
    [2.9, 2.9],
  ] as const) {
    const stem = loft(
      [
        { y: 0, rx: 0.16, rz: 0.16, power: 3 },
        { y: 0.7, rx: 0.12, rz: 0.12, power: 3 },
        { y: 0.95, rx: 0.26, rz: 0.26, power: 2.4 },
        { y: 1.06, rx: 0.2, rz: 0.2, power: 2.4 },
      ],
      8,
    );
    stem.translate(x, 0, z);
    stem.userData.tint = 0x4b5680;
    stoneGeometries.push(stem);
    const ember = new THREE.SphereGeometry(0.15, 8, 6);
    ember.translate(x, 1.02, z);
    ember.userData.emissiveTint = 0xffb45e;
    emberGeometries.push(ember);
  }

  /* palace banners on the north wall: purple cloth, gold rod */
  for (const x of [-6, 0, 6]) {
    const banner = box(1.0, 1.15, 0.05, V(x, 0.72, -9.94));
    banner.userData.tint = profile.accentGlow ? 0x5a2fae : 0x3f2a6a;
    clothGeometries.push(banner);
    const rod = box(1.12, 0.08, 0.09, V(x, 1.32, -9.94));
    rod.userData.tint = 0xffc247;
    metalGeometries.push(rod);
  }

  /* floating magic crystals above the pillars, the map's colour accents */
  /* magic crystals are PvE spectacle; PvP removes them as visual noise */
  const crystalGeometries: THREE.BufferGeometry[] = [];
  if (profile.accentGlow) {
    for (const [x, z, glow] of [
      [-8.4, -5.2, 0x9b6bff],
      [8.4, -5.2, 0x54e0ff],
      [-8.4, 5.2, 0x54e0ff],
      [8.4, 5.2, 0x9b6bff],
    ] as const) {
      const crystal = new THREE.OctahedronGeometry(0.26, 0);
      crystal.scale(1, 1.7, 1);
      crystal.translate(x, 3.66, z);
      crystal.userData.tint = glow;
      crystal.userData.emissiveTint = glow;
      crystalGeometries.push(crystal);
    }
    const crystalLight = new THREE.PointLight(0x8a5cff, 5, 14, 2);
    crystalLight.position.set(-8.4, 3.8, -5.2);
    scene.add(crystalLight);
  }

  /* merged into one mesh per material family */
  const addMerged = (
    geometries: THREE.BufferGeometry[],
    family: 'stone' | 'wood' | 'metal' | 'foliage' | 'emissive' | 'cloth',
  ): void => {
    if (geometries.length === 0) return;
    const groups = new Map<string, { tint: number; emissive?: number; list: THREE.BufferGeometry[] }>();
    for (const geometry of geometries) {
      const tint = (geometry.userData.tint as number | undefined) ?? 0xffffff;
      const emissive =
        family === 'emissive' ? ((geometry.userData.emissiveTint as number | undefined) ?? 0xffa44f) : undefined;
      const key = `${tint}|${emissive ?? ''}`;
      const group = groups.get(key) ?? { tint, emissive, list: [] };
      group.list.push(geometry);
      groups.set(key, group);
    }
    for (const group of groups.values()) {
      const merged = mergeStatic(group.list);
      const mesh = new THREE.Mesh(merged, materials.get(family, group.tint, group.emissive));
      mesh.castShadow = family !== 'foliage' && family !== 'emissive';
      mesh.receiveShadow = true;
      scene.add(mesh);
      for (const geometry of group.list) geometry.dispose();
    }
  };

  addMerged(stoneGeometries, 'stone');
  addMerged(woodGeometries, 'wood');
  addMerged(metalGeometries, 'metal');
  addMerged(foliageGeometries, 'foliage');
  addMerged(clothGeometries, 'cloth');
  addMerged(emberGeometries, 'emissive');
  addMerged(crystalGeometries, 'emissive');

  const emberLightA = new THREE.PointLight(0xffa552, 6, 9, 2);
  emberLightA.position.set(-2.9, 1.35, -2.9);
  scene.add(emberLightA);
  const emberLightB = new THREE.PointLight(0xffa552, 6, 9, 2);
  emberLightB.position.set(2.9, 1.35, 2.9);
  scene.add(emberLightB);

  /* PvP readability: one bright ring under the local player. Nothing else glows. */
  const playerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.045, 6, 40),
    materials.get('emissive', 0x8fe5ef, 0x8fe5ef),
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

  function setFraming(mode: Framing): void {
    if (mode !== framing) hubClock = 0;
    framing = mode;
  }

  function follow(target: THREE.Vector3, dt: number, snap = false): void {
    const k = snap ? 1 : 1 - Math.exp(-CAMERA.followLambda * dt);

    let wantX: number = profile.camera.x;
    let wantY: number = profile.camera.y;
    let wantZ: number = profile.camera.z;
    let wantLook: number = CAMERA.lookHeight;
    let wantLookX: number = 0;

    if (framing === 'inspect') {
      wantX = inspectOffset.x;
      wantY = inspectOffset.y;
      wantZ = inspectOffset.z;
      wantLook = 1.0;
    } else if (framing === 'hub') {
      // Hub is the one place the camera is allowed to move: a slow hero orbit.
      hubClock += dt;
      const yaw = Math.sin(hubClock * HUB_CAMERA.orbitSpeed) * HUB_CAMERA.orbitAmplitude;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      wantX = HUB_CAMERA.offset.x * cos - HUB_CAMERA.offset.z * sin;
      wantY = HUB_CAMERA.offset.y;
      wantZ = HUB_CAMERA.offset.x * sin + HUB_CAMERA.offset.z * cos;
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

  function resize(width: number, height: number): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER.maxPixelRatio));
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.aspect = STAGE_ASPECT;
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
    renderer.dispose();
  }

  return { scene, camera, renderer, resize, follow, setFraming, render, info, dispose };
}
