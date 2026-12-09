/**
 * Attack telegraph. The arc is built from the same ATTACK constants the
 * simulation uses to resolve hits, so the drawn area can never lie.
 *
 * Phase language (readable at a glance, identical for every faction):
 *   windup   dark zone + bright fill growing to full reach
 *   active   full bright fill + white rim
 *   recovery huge dark zone only: this is the punish window
 *
 * Faction colours follow ART_DIRECTION §11: gold for the player, mint for allies,
 * ember red for enemies. Opaque emissive geometry, no transparency blending.
 */

import * as THREE from 'three';
import { ATTACK } from '../core/config';
import type { AttackPhase, Faction } from '../sim/combat';
import { materials } from './materials';

interface Palette {
  zone: number;
  fill: number;
  edge: number;
  flash: number;
}

/**
 * Zone and fill use the matte leather family: its warm base keeps the hue under
 * the cool key light (the emissive family washes bright tints to white). The
 * thin rim and the active flash stay emissive, so the strike still glows.
 */
const PALETTE: Readonly<Record<Faction, Palette>> = Object.freeze({
  player: { zone: 0x1a1404, fill: 0xffd24a, edge: 0xffe8a0, flash: 0xffffff },
  ally: { zone: 0x08241b, fill: 0x6fe3b4, edge: 0xb8fff0, flash: 0xe4fff5 },
  enemy: { zone: 0x260805, fill: 0xff6a58, edge: 0xff8a6a, flash: 0xffd6cb },
});

const GROUND_Y = 0.125;

function sector(inner: number, outer: number, halfAngle: number): THREE.BufferGeometry {
  // RingGeometry lives in XY with angles from +X; rotating it flat and starting
  // at -90° centres the arc on +Z, which is the facing convention of the game.
  const geometry = new THREE.RingGeometry(inner, outer, 44, 1, -Math.PI / 2 - halfAngle, halfAngle * 2);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

export interface Telegraph {
  group: THREE.Group;
  update(
    x: number,
    z: number,
    facing: number,
    phase: AttackPhase,
    progress: number,
    alive: boolean,
    /** Player only: current manual aim, drawn as a thin resting arc. */
    aimFacing?: number,
    aimVisible?: boolean,
  ): void;
  /**
   * Rebuilds the arc for a new gun: bought weapons change reach and cone, so
   * the drawn area must follow the simulation instead of the spawn loadout.
   */
  setWeapon(reach: number, halfAngle: number): void;
  dispose(): void;
}

export function createTelegraph(faction: Faction, reach: number = ATTACK.reach, halfAngle: number = ATTACK.halfAngle): Telegraph {
  const palette = PALETTE[faction];
  const group = new THREE.Group();
  group.name = `telegraph:${faction}`;

  let currentReach = reach;
  let currentHalfAngle = halfAngle;
  let zoneGeometry = sector(reach * 0.2, reach, halfAngle);
  let fillGeometry = sector(reach * 0.05, reach * 0.93, halfAngle * 0.96);
  let edgeGeometry = sector(reach * 0.94, reach, halfAngle);
  let flashGeometry = sector(reach, reach * 1.07, halfAngle * 1.05);
  // Slightly thicker than the phase rim: at rest this is the player's only
  // direction cue, and it must survive the bright stone floor.
  let aimGeometry = sector(reach * 0.9, reach, halfAngle);

  const zone = new THREE.Mesh(zoneGeometry, materials.get('leather', palette.zone));
  const fill = new THREE.Mesh(fillGeometry, materials.get('leather', palette.fill));
  const edge = new THREE.Mesh(edgeGeometry, materials.get('emissive', palette.edge, palette.edge));
  const flash = new THREE.Mesh(flashGeometry, materials.get('emissive', palette.flash, palette.flash));
  // Aim preview: rim only, so the resting player reads where the swing will go
  // without painting the ground every frame. Same family and gold as the strike.
  const aimEdge = new THREE.Mesh(aimGeometry, materials.get('emissive', 0xffd24a, 0xffd24a));
  aimEdge.name = 'telegraph:aim';
  aimEdge.position.y = 0.014;
  aimEdge.visible = false;
  aimEdge.castShadow = false;
  aimEdge.receiveShadow = false;
  group.add(aimEdge);

  zone.name = 'telegraph:zone';
  fill.name = 'telegraph:fill';
  edge.name = 'telegraph:edge';
  flash.name = 'telegraph:flash';

  zone.position.y = 0;
  fill.position.y = 0.006;
  edge.position.y = 0.012;
  flash.position.y = 0.018;

  for (const mesh of [zone, fill, edge, flash]) {
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.visible = false;
    group.add(mesh);
  }

  group.visible = false;

  function update(
    x: number,
    z: number,
    facing: number,
    phase: AttackPhase,
    progress: number,
    alive: boolean,
    aimFacing?: number,
    aimVisible?: boolean,
  ): void {
    const preview = alive && phase === 'idle' && !!aimVisible && aimFacing !== undefined;
    const visible = alive && (phase !== 'idle' || preview);
    group.visible = visible;
    if (!visible) return;

    group.position.set(x, GROUND_Y, z);
    group.rotation.y = preview ? (aimFacing as number) : facing;
    aimEdge.visible = preview;

    zone.visible = phase === 'windup' || phase === 'recovery';
    fill.visible = phase === 'windup' || phase === 'active';
    edge.visible = phase === 'windup' || phase === 'active';
    flash.visible = phase === 'active';

    const grown = phase === 'active' ? 1.04 : 0.12 + 0.88 * Math.max(0, Math.min(1, progress));
    fill.scale.setScalar(grown);
    // Recovery keeps only a spent, shorter patch: the full reach belongs to the strike.
    zone.scale.setScalar(phase === 'recovery' ? 0.55 : 1);
  }

  function setWeapon(nextReach: number, nextHalfAngle: number): void {
    if (nextReach === currentReach && nextHalfAngle === currentHalfAngle) return;
    currentReach = nextReach;
    currentHalfAngle = nextHalfAngle;
    for (const geometry of [zoneGeometry, fillGeometry, edgeGeometry, flashGeometry, aimGeometry]) {
      geometry.dispose();
    }
    zoneGeometry = sector(nextReach * 0.2, nextReach, nextHalfAngle);
    fillGeometry = sector(nextReach * 0.05, nextReach * 0.93, nextHalfAngle * 0.96);
    edgeGeometry = sector(nextReach * 0.94, nextReach, nextHalfAngle);
    flashGeometry = sector(nextReach, nextReach * 1.07, nextHalfAngle * 1.05);
    aimGeometry = sector(nextReach * 0.9, nextReach, nextHalfAngle);
    zone.geometry = zoneGeometry;
    fill.geometry = fillGeometry;
    edge.geometry = edgeGeometry;
    flash.geometry = flashGeometry;
    aimEdge.geometry = aimGeometry;
  }

  function dispose(): void {
    group.remove(zone, fill, edge, flash, aimEdge);
    for (const geometry of [zoneGeometry, fillGeometry, edgeGeometry, flashGeometry, aimGeometry]) geometry.dispose();
  }

  return { group, update, setWeapon, dispose };
}
