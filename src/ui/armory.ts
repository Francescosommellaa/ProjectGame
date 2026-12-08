/**
 * Armory bench: inspect every weapon in 3D with stats and an in-game preview
 * of the telegraph arc/reticule cycling through windup/active/recovery.
 */

import * as THREE from 'three';
import {
  WEAPONS,
  damageAtRange,
  fireCycleSeconds,
  roundsPerMinute,
  weaponById,
  type WeaponCategory,
  type WeaponDef,
} from '../sim/weapons';
import { materials } from '../render/materials';
import { createFocusTrap, type FocusTrap } from './focusTrap';

export interface Armory {
  element: HTMLElement;
  setOpen(open: boolean, restoreFocusTo?: HTMLElement | null): void;
  isOpen(): boolean;
  select(weaponId: string): void;
}

interface ArmoryCallbacks {
  onClose?: () => void;
}

function stat(label: string, value: string): HTMLElement {
  const row = document.createElement('div');
  row.className = 'armory-stat';
  const k = document.createElement('span');
  k.className = 'armory-stat-key';
  k.textContent = label;
  const v = document.createElement('span');
  v.className = 'armory-stat-val';
  v.textContent = value;
  row.append(k, v);
  return row;
}

function weaponMesh(w: WeaponDef): THREE.Group {
  const group = new THREE.Group();
  const accent = w.visual.accent;
  const L = w.visual.length;
  const metal = materials.get('metal', 0x2a2a2a);
  const lightMetal = materials.get('metal', 0xb0bec5);
  const darkMetal = materials.get('metal', 0x1a1a1a);
  const gripMat = materials.get('leather', 0x3a2a1a);
  const glowMat = materials.get('emissive', accent, accent);
  const muzzleMat = materials.get('emissive', 0xffffff, 0xffffff);

  // Per-weapon unique models; fall back to silhouette if id unknown.
  switch (w.id) {
    // ---- Pistols ----
    case 'sidearm-0': { // Guardiana: classic service pistol
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.26), metal);
      slide.position.set(0, 0.04, 0.05);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L * 0.55, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.22 + L * 0.15);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, 0.10), gripMat);
      grip.position.set(0, -0.12, -0.02);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 16, Math.PI), darkMetal);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(0, -0.06, 0.08);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 12), muzzleMat);
      muzzle.position.set(0, 0.04, 0.22 + L * 0.15 + L * 0.28);
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.04), glowMat);
      sight.position.set(0, 0.10, 0.0);
      group.add(slide, barrel, grip, guard, muzzle, sight);
      break;
    }
    case 'sidearm-1': { // Vipera: compact sub-compact
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.20), metal);
      slide.position.set(0, 0.03, 0.04);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L * 0.5, 10), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.03, 0.18 + L * 0.12);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), gripMat);
      grip.position.set(0, -0.10, -0.01);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 16, Math.PI), darkMetal);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(0, -0.05, 0.06);
      const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), glowMat);
      laser.rotation.x = Math.PI / 2;
      laser.position.set(0.05, 0.0, 0.12);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), muzzleMat);
      muzzle.position.set(0, 0.03, 0.18 + L * 0.12 + L * 0.25);
      group.add(slide, barrel, grip, guard, laser, muzzle);
      break;
    }
    case 'sidearm-2': { // Mangusta: heavy long-barrel pistol
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.30), metal);
      slide.position.set(0, 0.04, 0.06);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, L * 0.6, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.24 + L * 0.18);
      const comp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.06, 12), darkMetal);
      comp.rotation.x = Math.PI / 2;
      comp.position.set(0, 0.04, 0.24 + L * 0.18 + L * 0.30 + 0.03);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.11), gripMat);
      grip.position.set(0, -0.13, -0.02);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 16, Math.PI), darkMetal);
      guard.rotation.x = Math.PI / 2;
      guard.position.set(0, -0.06, 0.10);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), muzzleMat);
      muzzle.position.set(0, 0.04, 0.24 + L * 0.18 + L * 0.30 + 0.10);
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.06), glowMat);
      sight.position.set(0, 0.11, 0.02);
      group.add(slide, barrel, comp, grip, guard, muzzle, sight);
      break;
    }
    // ---- SMG ----
    case 'short-1': { // Fiamma: standard SMG, folding stock
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.34), metal);
      receiver.position.set(0, 0.04, 0.05);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L * 0.45, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.28 + L * 0.12);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.09), darkMetal);
      mag.position.set(0, -0.10, 0.02);
      mag.rotation.x = 0.15;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), gripMat);
      stock.position.set(0, 0.0, -0.22);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.08), gripMat);
      grip.position.set(0, -0.10, 0.12);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), muzzleMat);
      muzzle.position.set(0, 0.04, 0.28 + L * 0.12 + L * 0.23);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, 0.30), glowMat);
      accentStrip.position.set(0.075, 0.04, 0.05);
      group.add(receiver, barrel, mag, stock, grip, muzzle, accentStrip);
      break;
    }
    case 'short-2': { // Tempesta: longer barrel, vertical grip
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.38), metal);
      receiver.position.set(0, 0.04, 0.06);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L * 0.55, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.30 + L * 0.15);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.10), darkMetal);
      mag.position.set(0, -0.11, 0.03);
      mag.rotation.x = 0.12;
      const vGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 10), gripMat);
      vGrip.position.set(0, -0.14, 0.18);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.22), gripMat);
      stock.position.set(0, 0.0, -0.24);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.05, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.30 + L * 0.15 + L * 0.28 + 0.025);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, 0.34), glowMat);
      accentStrip.position.set(0.08, 0.04, 0.06);
      group.add(receiver, barrel, mag, vGrip, stock, muzzle, accentStrip);
      break;
    }
    case 'short-3': { // Pompa: pump-action shotgun
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.40), metal);
      receiver.position.set(0, 0.04, 0.05);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L * 0.5, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.26 + L * 0.12);
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 12), darkMetal);
      pump.rotation.x = Math.PI / 2;
      pump.position.set(0, -0.02, 0.14);
      const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L * 0.48, 8), darkMetal);
      magTube.rotation.x = Math.PI / 2;
      magTube.position.set(0, -0.05, 0.24);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 0.26), gripMat);
      stock.position.set(0, 0.0, -0.26);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.08), gripMat);
      grip.position.set(0, -0.10, 0.16);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.06, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.26 + L * 0.12 + L * 0.25 + 0.03);
      const accentRing = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 16), glowMat);
      accentRing.rotation.x = Math.PI / 2;
      accentRing.position.set(0, 0.04, 0.10);
      group.add(receiver, barrel, pump, magTube, stock, grip, muzzle, accentRing);
      break;
    }
    // ---- Rifles ----
    case 'mid-1': { // Venti: standard assault rifle
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.45), metal);
      receiver.position.set(0, 0.04, 0.0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L * 0.7, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.30 + L * 0.2);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.10), darkMetal);
      mag.position.set(0, -0.12, 0.0);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.28), gripMat);
      stock.position.set(0, 0.0, -0.32);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.08), gripMat);
      grip.position.set(0, -0.10, 0.12);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 12), darkMetal);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0, 0.13, 0.0);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.30 + L * 0.2 + L * 0.35 + 0.03);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.40), glowMat);
      accentStrip.position.set(0.07, 0.04, 0.0);
      group.add(receiver, barrel, mag, stock, grip, scope, muzzle, accentStrip);
      break;
    }
    case 'mid-2': { // Lunare: marksman rifle, longer barrel, bipod
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.50), metal);
      receiver.position.set(0, 0.04, 0.02);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, L * 0.8, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.32 + L * 0.25);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.08), darkMetal);
      mag.position.set(0, -0.10, 0.0);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.32), gripMat);
      stock.position.set(0, 0.0, -0.34);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.07), gripMat);
      grip.position.set(0, -0.09, 0.14);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), darkMetal);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0, 0.15, 0.02);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 12), glowMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0, 0.15, 0.13);
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), darkMetal);
      bipodL.rotation.x = Math.PI / 2 + 0.35;
      bipodL.position.set(-0.05, -0.12, 0.28);
      const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), darkMetal);
      bipodR.rotation.x = Math.PI / 2 - 0.35;
      bipodR.position.set(0.05, -0.12, 0.28);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.32 + L * 0.25 + L * 0.40 + 0.025);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.46), glowMat);
      accentStrip.position.set(0.065, 0.04, 0.02);
      group.add(receiver, barrel, mag, stock, grip, scope, lens, bipodL, bipodR, muzzle, accentStrip);
      break;
    }
    case 'mid-3': { // Boia: heavy rifle, box mag, thick barrel
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.48), metal);
      receiver.position.set(0, 0.04, 0.0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, L * 0.65, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.30 + L * 0.18);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.12), darkMetal);
      mag.position.set(0, -0.14, 0.0);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.10, 0.30), gripMat);
      stock.position.set(0, 0.0, -0.34);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17, 0.09), gripMat);
      grip.position.set(0, -0.11, 0.14);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.08), darkMetal);
      handle.position.set(0, 0.0, 0.20);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.30 + L * 0.18 + L * 0.33 + 0.035);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.44), glowMat);
      accentStrip.position.set(0.085, 0.04, 0.0);
      group.add(receiver, barrel, mag, stock, grip, handle, muzzle, accentStrip);
      break;
    }
    // ---- Snipers ----
    case 'sniper-1': { // Gheppio: bolt-action sniper
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.40), metal);
      receiver.position.set(0, 0.04, -0.05);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, L * 0.95, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.25 + L * 0.3);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), darkMetal);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(0.07, 0.08, -0.05);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.08), darkMetal);
      mag.position.set(0, -0.10, -0.05);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.32), gripMat);
      stock.position.set(0, 0.0, -0.35);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.07), gripMat);
      grip.position.set(0, -0.09, 0.05);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.22, 12), darkMetal);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0, 0.16, -0.05);
      const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), glowMat);
      scopeLens.rotation.z = Math.PI / 2;
      scopeLens.position.set(0, 0.16, 0.06);
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), darkMetal);
      bipodL.rotation.x = Math.PI / 2 + 0.4;
      bipodL.position.set(-0.06, -0.12, 0.25);
      const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), darkMetal);
      bipodR.rotation.x = Math.PI / 2 - 0.4;
      bipodR.position.set(0.06, -0.12, 0.25);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.25 + L * 0.3 + L * 0.47 + 0.025);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.36), glowMat);
      accentStrip.position.set(0.065, 0.04, -0.05);
      group.add(receiver, barrel, bolt, mag, stock, grip, scope, scopeLens, bipodL, bipodR, muzzle, accentStrip);
      break;
    }
    case 'sniper-2': { // Falco: semi-auto sniper, box mag
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.42), metal);
      receiver.position.set(0, 0.04, -0.04);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, L * 0.9, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.26 + L * 0.28);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.10), darkMetal);
      mag.position.set(0, -0.12, -0.04);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.30), gripMat);
      stock.position.set(0, 0.0, -0.34);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.07), gripMat);
      grip.position.set(0, -0.09, 0.06);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 12), darkMetal);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0, 0.17, -0.04);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12), glowMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0, 0.17, 0.08);
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), darkMetal);
      bipodL.rotation.x = Math.PI / 2 + 0.4;
      bipodL.position.set(-0.06, -0.12, 0.26);
      const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), darkMetal);
      bipodR.rotation.x = Math.PI / 2 - 0.4;
      bipodR.position.set(0.06, -0.12, 0.26);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.26 + L * 0.28 + L * 0.45 + 0.025);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.03, 0.38), glowMat);
      accentStrip.position.set(0.068, 0.04, -0.04);
      group.add(receiver, barrel, mag, stock, grip, scope, lens, bipodL, bipodR, muzzle, accentStrip);
      break;
    }
    case 'sniper-3': { // Ciclone: anti-materiel, very long, heavy
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.46), metal);
      receiver.position.set(0, 0.04, -0.06);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, L * 1.0, 12), lightMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.04, 0.28 + L * 0.32);
      const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.08, 12), darkMetal);
      muzzleBrake.rotation.x = Math.PI / 2;
      muzzleBrake.position.set(0, 0.04, 0.28 + L * 0.32 + L * 0.50 + 0.04);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.12), darkMetal);
      mag.position.set(0, -0.13, -0.06);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.34), gripMat);
      stock.position.set(0, 0.0, -0.38);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.08), gripMat);
      grip.position.set(0, -0.10, 0.06);
      const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 12), darkMetal);
      scope.rotation.z = Math.PI / 2;
      scope.position.set(0, 0.18, -0.06);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), glowMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0, 0.18, 0.07);
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), darkMetal);
      bipodL.rotation.x = Math.PI / 2 + 0.4;
      bipodL.position.set(-0.08, -0.14, 0.30);
      const bipodR = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), darkMetal);
      bipodR.rotation.x = Math.PI / 2 - 0.4;
      bipodR.position.set(0.08, -0.14, 0.30);
      const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 8), muzzleMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, 0.04, 0.28 + L * 0.32 + L * 0.50 + 0.10);
      const accentStrip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.42), glowMat);
      accentStrip.position.set(0.08, 0.04, -0.06);
      group.add(receiver, barrel, muzzleBrake, mag, stock, grip, scope, lens, bipodL, bipodR, muzzle, accentStrip);
      break;
    }
    default: {
      // Silhouette fallback (should not be used)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.26), metal);
      group.add(body);
      break;
    }
  }
  group.rotation.x = -0.35;
  group.rotation.y = 0.6;
  return group;
}

const CATEGORY_LABEL: Record<WeaponCategory, string> = {
  sidearm: 'Pistole',
  shortBlade: 'SMG',
  midBlade: 'Fucili',
  sniper: 'Cecchini',
};

const CATEGORY_TABS: readonly { id: WeaponCategory; label: string }[] = [
  { id: 'sidearm', label: 'Pistole' },
  { id: 'shortBlade', label: 'SMG' },
  { id: 'midBlade', label: 'Fucili' },
  { id: 'sniper', label: 'Cecchini' },
];

const MAX_DAMAGE = Math.max(...WEAPONS.map((w) => w.stats.damage));
const MAX_REACH = Math.max(...WEAPONS.map((w) => w.stats.reach));
// Fire rate is the whole shot cycle, exactly as the simulation runs it.
const MAX_RATE = Math.max(...WEAPONS.map((w) => roundsPerMinute(w.stats)));
const MIN_MOBILITY = Math.min(...WEAPONS.map((w) => w.stats.moveSpeedMult));
const MAX_MOBILITY = Math.max(...WEAPONS.map((w) => w.stats.moveSpeedMult));

function priceLabel(price: number): string {
  return price === 0 ? 'Gratis' : `${price} $`;
}

function ratio(value: number, min: number, max: number): number {
  return Math.max(0, Math.min(1, (value - min) / Math.max(1e-4, max - min)));
}

function node(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function statBar(label: string, readout: string, fill: number): HTMLElement {
  const row = node('div', 'armory-bar');
  const head = node('div', 'armory-bar-head');
  head.append(node('span', 'armory-bar-key', label), node('span', 'armory-bar-val', readout));
  const track = node('div', 'armory-bar-track');
  const bar = document.createElement('i');
  bar.style.width = `${Math.round(ratio(fill, 0, 1) * 100)}%`;
  track.append(bar);
  row.append(head, track);
  return row;
}

function detailRow(label: string, value: string): HTMLElement {
  const row = node('div', 'armory-detail');
  row.append(node('span', 'armory-detail-key', label), node('span', 'armory-detail-val', value));
  return row;
}

function timingBar(w: WeaponDef): HTMLElement {
  const s = w.stats;
  const total = Math.max(1e-4, s.windup + s.active + s.recovery);
  const wrap = node('div', 'armory-timing');
  const track = node('div', 'armory-timing-track');
  const phases: readonly { key: string; label: string; seconds: number }[] = [
    { key: 'windup', label: 'Carica', seconds: s.windup },
    { key: 'active', label: 'Colpo', seconds: s.active },
    { key: 'recovery', label: 'Recupero', seconds: s.recovery },
  ];
  for (const phase of phases) {
    const segment = node('span', 'armory-timing-seg', phase.label);
    segment.dataset.phase = phase.key;
    segment.style.flexGrow = String(Math.max(0.06, phase.seconds / total));
    segment.title = `${phase.label} ${phase.seconds.toFixed(2)} s`;
    track.append(segment);
  }
  wrap.append(track);
  return wrap;
}

function statsBlock(w: WeaponDef): HTMLElement {
  const s = w.stats;
  const sheet = node('div', 'armory-sheet');

  const eyebrow = node('p', 'armory-sheet-eyebrow', `${CATEGORY_LABEL[w.category]} · ${priceLabel(w.price)}`);
  const title = node('h2', 'armory-sheet-name', w.name);
  const meta = node(
    'p',
    'armory-sheet-meta',
    `${s.ammo} colpi · ${s.reloadTime.toFixed(2)} s di ricarica · ${s.pellets > 1 ? `${s.pellets} pallini` : 'colpo singolo'}`,
  );

  const bars = node('div', 'armory-bars');
  bars.append(
    statBar('Danno', String(s.damage), s.damage / MAX_DAMAGE),
    statBar('Portata', `${s.reach.toFixed(1)} m`, s.reach / MAX_REACH),
    statBar('Cadenza', `${Math.round(roundsPerMinute(s))}/min`, roundsPerMinute(s) / MAX_RATE),
    statBar(
      'Mobilità',
      `${s.moveSpeedMult >= 1 ? '+' : ''}${Math.round((s.moveSpeedMult - 1) * 100)}%`,
      ratio(s.moveSpeedMult, MIN_MOBILITY, MAX_MOBILITY),
    ),
  );

  const midDamage = damageAtRange(s, 0.5);
  const longDamage = damageAtRange(s, 1);

  const ballistics = node('div', 'armory-details');
  ballistics.append(
    detailRow('Danno corto', String(s.damage)),
    detailRow('Danno medio', String(midDamage)),
    detailRow('Danno lungo', String(longDamage)),
    detailRow('Cono di mira', `${((s.halfAngle * 180) / Math.PI).toFixed(2)}°`),
    detailRow('Proiettili', s.pellets > 1 ? `${s.pellets} · spread ${s.spread.toFixed(2)}` : '1'),
    detailRow('Knockback', s.knockbackForce.toFixed(2)),
  );

  const timings = node('div', 'armory-details');
  timings.append(
    detailRow('Carica', `${s.windup.toFixed(2)} s`),
    detailRow('Colpo', `${s.active.toFixed(2)} s`),
    detailRow('Recupero', `${s.recovery.toFixed(2)} s`),
    detailRow('Ciclo colpo', `${fireCycleSeconds(s).toFixed(2)} s`),
    detailRow('Ricarica caricatore', `${s.reloadTime.toFixed(2)} s`),
    detailRow('Mobilità in carica', `${Math.round(s.windupMobility * 100)}%`),
    detailRow('Mobilità in colpo', `${Math.round(s.activeMobility * 100)}%`),
  );

  sheet.append(
    eyebrow,
    title,
    meta,
    bars,
    node('p', 'armory-section-label', 'Balistica'),
    ballistics,
    node('p', 'armory-section-label', 'Tempi dell’attacco'),
    timingBar(w),
    timings,
  );
  return sheet;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });
}

export function createArmory(callbacks: ArmoryCallbacks = {}): Armory {
  let open = false;
  let selectedId = WEAPONS[0]?.id ?? 'sidearm-0';
  let activeCategory: WeaponCategory = weaponById(selectedId).category;
  let restoreFocus: HTMLElement | null = null;
  let yaw = 0.7;
  let dragging = false;
  let lastPointerX = 0;

  const element = document.createElement('aside');
  element.id = 'armory';
  element.className = 'armory';
  element.hidden = true;
  element.tabIndex = -1;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Armeria');
  const focusTrap: FocusTrap = createFocusTrap(element);

  const scrim = document.createElement('div');
  scrim.className = 'armory-scrim';
  scrim.addEventListener('pointerdown', () => {
    if (callbacks.onClose) callbacks.onClose();
    else setOpen(false);
  });

  const panel = node('section', 'armory-panel');

  const head = node('header', 'armory-head');
  const headText = node('div', 'armory-head-text');
  headText.append(
    node('p', 'armory-eyebrow', 'Emberhold · Banco armi'),
    node('h2', 'armory-title', 'Armeria'),
  );
  const count = node('span', 'armory-count', `${WEAPONS.length} armi · statistiche di gioco`);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'armory-close';
  close.setAttribute('aria-label', 'Chiudi armeria');
  close.textContent = '✕';
  close.addEventListener('click', () => {
    if (callbacks.onClose) callbacks.onClose();
    else setOpen(false);
  });
  head.append(headText, count, close);

  const body = node('div', 'armory-body');
  const rail = node('div', 'armory-rail');
  const tabs = node('div', 'armory-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Categorie di armi');
  const list = node('div', 'armory-list');
  rail.append(tabs, list);

  const stage = node('div', 'armory-stage');
  const canvas = document.createElement('canvas');
  canvas.className = 'armory-canvas';
  stage.append(canvas);
  const hint = node('p', 'armory-stage-hint', 'Trascina per ruotare · ← → cambia arma');
  stage.append(hint);

  const sheetHost = node('div', 'armory-sheet-host');
  body.append(rail, stage, sheetHost);
  panel.append(head, body);
  element.append(scrim, panel);

  const tabButtons = new Map<WeaponCategory, HTMLButtonElement>();
  for (const tab of CATEGORY_TABS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'armory-tab';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', 'false');
    const label = node('span', 'armory-tab-label', tab.label);
    const tally = node('span', 'armory-tab-count', String(WEAPONS.filter((w) => w.category === tab.id).length));
    button.append(label, tally);
    button.addEventListener('click', () => {
      const first = WEAPONS.find((w) => w.category === tab.id);
      if (first) select(first.id);
    });
    tabButtons.set(tab.id, button);
    tabs.append(button);
  }

  /* ------------------------------------------------------------- 3D bench */

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.72, 3.5);
  camera.lookAt(0, 0.02, 0);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.7);
  keyLight.position.set(2.4, 3.4, 2.8);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0x9fc4ff, 0.6);
  fillLight.position.set(-2.6, 1.3, -1.6);
  scene.add(fillLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.42));
  const rimLight = new THREE.PointLight(0xffd24a, 2.4, 7);
  rimLight.position.set(-1.5, 1.0, -1.3);
  scene.add(rimLight);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.2, 48), materials.get('stone', 0x0a0f18));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.44;
  scene.add(ground);
  const accentRing = new THREE.Mesh(
    new THREE.RingGeometry(0.94, 0.955, 64),
    materials.get('metal', 0xffd24a),
  );
  accentRing.rotation.x = -Math.PI / 2;
  accentRing.position.y = -0.43;
  scene.add(accentRing);

  let weaponGroup: THREE.Group | null = null;
  let weaponBaseY = 0;
  let animId = 0;

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false);
    }
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);
  resizeObserver.observe(stage);

  function rebuildList(): void {
    list.replaceChildren();
    for (const w of WEAPONS) {
      if (w.category !== activeCategory) continue;
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'armory-item';
      item.dataset.id = w.id;
      item.classList.toggle('selected', w.id === selectedId);
      const dot = node('span', 'armory-item-dot');
      dot.style.background = `#${w.visual.accent.toString(16).padStart(6, '0')}`;
      const name = node('span', 'armory-item-name', w.name);
      const price = node('span', 'armory-item-price', priceLabel(w.price));
      item.append(dot, name, price);
      item.addEventListener('click', () => select(w.id));
      list.append(item);
    }
    for (const [id, button] of tabButtons) {
      button.setAttribute('aria-selected', String(id === activeCategory));
    }
  }

  function select(id: string): void {
    const weapon = weaponById(id);
    selectedId = weapon.id;
    activeCategory = weapon.category;
    rebuildList();
    sheetHost.replaceChildren(statsBlock(weapon));

    if (weaponGroup) {
      scene.remove(weaponGroup);
      disposeGroup(weaponGroup);
      weaponGroup = null;
    }
    weaponGroup = weaponMesh(weapon);
    // Every weapon fills the same stage: the bench normalises the model instead
    // of showing a pistol at sniper distance.
    const bounds = new THREE.Box3().setFromObject(weaponGroup);
    const size = new THREE.Vector3();
    bounds.getSize(size);
    const longest = Math.max(size.x, size.y, size.z, 0.001);
    const fit = 1.75 / longest;
    const center = bounds.getCenter(new THREE.Vector3());
    weaponGroup.scale.setScalar(fit);
    weaponGroup.position.set(-center.x * fit, -center.y * fit, -center.z * fit);
    weaponBaseY = weaponGroup.position.y;
    weaponGroup.rotation.set(-0.24, yaw, 0);
    // The white muzzle marker is a combat flash, not a part of the weapon.
    const muzzleMaterial = materials.get('emissive', 0xffffff, 0xffffff);
    weaponGroup.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh && mesh.material === muzzleMaterial) mesh.visible = false;
    });
    scene.add(weaponGroup);

    const accent = weapon.visual.accent;
    rimLight.color.setHex(accent);
    accentRing.material = materials.get('metal', accent);
    resize();
  }

  function tick(): void {
    animId = requestAnimationFrame(tick);
    resize();
    if (!dragging) yaw += 0.0045;
    if (weaponGroup) {
      weaponGroup.rotation.y = yaw;
      weaponGroup.position.y = weaponBaseY + Math.sin(performance.now() * 0.0011) * 0.018;
    }
    renderer.render(scene, camera);
  }

  /* Drag to inspect: the model turns with the pointer, never with the game. */
  stage.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastPointerX = event.clientX;
    stage.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  stage.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    yaw += (event.clientX - lastPointerX) * 0.011;
    lastPointerX = event.clientX;
  });
  const endDrag = (event: PointerEvent): void => {
    if (!dragging) return;
    dragging = false;
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  element.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const index = WEAPONS.findIndex((w) => w.id === selectedId);
    const step = event.key === 'ArrowRight' ? 1 : WEAPONS.length - 1;
    const next = WEAPONS[(index + step) % WEAPONS.length];
    if (next) select(next.id);
  });

  function setOpen(next: boolean, restoreFocusTo: HTMLElement | null = null): void {
    if (next) {
      if (restoreFocusTo instanceof HTMLElement) restoreFocus = restoreFocusTo;
      else if (!restoreFocus && document.activeElement instanceof HTMLElement) restoreFocus = document.activeElement;
      if (!open) {
        open = true;
        element.hidden = false;
        select(selectedId);
        if (!animId) tick();
        focusTrap.activate();
      }
    } else if (open) {
      focusTrap.deactivate();
      open = false;
      element.hidden = true;
      if (animId) cancelAnimationFrame(animId);
      animId = 0;
      const target = restoreFocus;
      restoreFocus = null;
      target?.focus();
      window.setTimeout(() => target?.focus(), 0);
    }
  }

  select(selectedId);

  return {
    element,
    setOpen,
    isOpen: () => open,
    select,
  };
}
