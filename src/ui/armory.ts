/**
 * Armory bench: inspect every weapon in 3D with stats and an in-game preview
 * of the telegraph arc/reticule cycling through windup/active/recovery.
 */

import * as THREE from 'three';
import { WEAPONS, weaponById, type WeaponDef, type WeaponStats } from '../sim/weapons';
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
  onEquip?: (weaponId: string) => void;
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

function statsBlock(w: WeaponDef): HTMLElement {
  const s: WeaponStats = w.stats;
  const box = document.createElement('div');
  box.className = 'armory-stats';
  const title = document.createElement('h3');
  title.className = 'armory-weapon-name';
  title.textContent = w.name;
  const sub = document.createElement('p');
  sub.className = 'armory-weapon-cat';
  sub.textContent = `${w.category} · ${w.visual.silhouette} · ${w.price === 0 ? 'Gratis' : w.price + '$'}`;
  box.append(title, sub);
  const grid = document.createElement('div');
  grid.className = 'armory-stat-grid';
  const dmgShort = s.damage;
  const dmgMid = Math.max(1, Math.round(s.damage * (s.damageFalloff + (1 - s.damageFalloff) * Math.pow(1 - 0.5, 2))));
  const dmgLong = Math.max(1, Math.round(s.damage * s.damageFalloff));
  grid.append(
    stat('Danno (corto)', String(dmgShort)),
    stat('Danno (medio)', String(dmgMid)),
    stat('Danno (lungo)', String(dmgLong)),
    stat('Portata', s.reach.toFixed(2) + ' m'),
    stat('Cono', (s.halfAngle * 180 / Math.PI).toFixed(2) + '°'),
    stat('Carica', s.windup.toFixed(2) + ' s'),
    stat('Colpo', s.active.toFixed(2) + ' s'),
    stat('Recupero', s.recovery.toFixed(2) + ' s'),
    stat('Ricarica', s.cooldown.toFixed(2) + ' s'),
    stat('Knockback', s.knockbackForce.toFixed(2)),
    stat('Mobilità', s.moveSpeedMult.toFixed(2) + 'x'),
    stat('Munizioni', String(s.ammo)),
    stat('Reload', s.reloadTime.toFixed(2) + ' s'),
    stat('Proiettili', s.pellets > 1 ? s.pellets + ' (spread ' + s.spread.toFixed(2) + ')' : '1'),
  );
  box.append(grid);
  const cap = document.createElement('p');
  cap.className = 'armory-weapon-cat';
  cap.style.marginTop = '8px';
  cap.textContent = 'Anteprima in gioco: reticolo a terra + fasi carica/colpo/recupero';
  box.append(cap);
  return box;
}

function buildTelegraph(w: WeaponDef): THREE.Group {
  const g = new THREE.Group();
  const reach = w.stats.reach;
  const halfAngle = w.stats.halfAngle;
  const accent = w.visual.accent;

  function sector(inner: number, outer: number, ha: number): THREE.BufferGeometry {
    const geometry = new THREE.RingGeometry(inner, outer, 44, 1, -Math.PI / 2 - ha, ha * 2);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }

  const zoneGeom = sector(reach * 0.2, reach, halfAngle);
  const fillGeom = sector(reach * 0.05, reach * 0.93, halfAngle * 0.96);
  const edgeGeom = sector(reach * 0.94, reach, halfAngle);
  const flashGeom = sector(reach, reach * 1.07, halfAngle * 1.05);

  const zone = new THREE.Mesh(zoneGeom, materials.get('leather', 0x1a1404));
  zone.name = 'tg:zone';
  const fill = new THREE.Mesh(fillGeom, materials.get('leather', accent));
  fill.name = 'tg:fill';
  const edge = new THREE.Mesh(edgeGeom, materials.get('emissive', accent, accent));
  edge.name = 'tg:edge';
  const flash = new THREE.Mesh(flashGeom, materials.get('emissive', 0xffffff, 0xffffff));
  flash.name = 'tg:flash';

  zone.position.y = 0.001;
  fill.position.y = 0.006;
  edge.position.y = 0.012;
  flash.position.y = 0.018;

  for (const m of [zone, fill, edge, flash]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.visible = false;
    g.add(m);
  }
  return g;
}

export function createArmory(callbacks: ArmoryCallbacks = {}): Armory {
  let open = false;
  let selectedId = WEAPONS[0]?.id ?? 'sidearm-0';
  let restoreFocus: HTMLElement | null = null;

  const element = document.createElement('aside');
  element.id = 'armory';
  element.className = 'armory';
  element.hidden = true;
  element.tabIndex = -1;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Armeria');
  const focusTrap: FocusTrap = createFocusTrap(element);

  const head = document.createElement('div');
  head.className = 'lab-head';
  const title = document.createElement('h2');
  title.className = 'lab-title';
  title.textContent = 'Armeria';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lab-close';
  close.setAttribute('aria-label', 'Chiudi armeria');
  close.textContent = '✕';
  close.addEventListener('click', () => {
    if (callbacks.onClose) callbacks.onClose();
    else setOpen(false);
  });
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'armory-body';

  const list = document.createElement('div');
  list.className = 'armory-list';
  for (const w of WEAPONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'armory-item';
    btn.dataset.id = w.id;
    const dot = document.createElement('span');
    dot.className = 'armory-item-dot';
    dot.style.background = '#' + w.visual.accent.toString(16).padStart(6, '0');
    const name = document.createElement('span');
    name.className = 'armory-item-name';
    name.textContent = w.name;
    const cat = document.createElement('span');
    cat.className = 'armory-item-cat';
    cat.textContent = w.category;
    btn.append(dot, name, cat);
    btn.addEventListener('click', () => select(w.id));
    list.append(btn);
  }

  const previewWrap = document.createElement('div');
  previewWrap.className = 'armory-preview-wrap';
  const canvas = document.createElement('canvas');
  canvas.className = 'armory-canvas';
  previewWrap.append(canvas);
  const statsHost = document.createElement('div');
  statsHost.className = 'armory-stats-host';

  const right = document.createElement('div');
  right.className = 'armory-right';
  right.append(previewWrap, statsHost);

  body.append(list, right);
  element.append(head, body);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  camera.position.set(0, 0.9, 2.4);
  camera.lookAt(0, 0.1, 0);
  const light = new THREE.DirectionalLight(0xffffff, 1.1);
  light.position.set(2, 3, 2);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), materials.get('stone', 0x1a1a1a));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.6;
  scene.add(ground);

  let weaponGroup: THREE.Group | null = null;
  let telegraphGroup: THREE.Group | null = null;
  let animId = 0;
  let cycleTime = 0;

  function resize(): void {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
    }
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(() => resize());
  resizeObserver.observe(canvas);
  resizeObserver.observe(previewWrap);

  function select(id: string): void {
    selectedId = id;
    const w = weaponById(id);
    for (const btn of list.querySelectorAll<HTMLButtonElement>('.armory-item')) {
      btn.classList.toggle('selected', btn.dataset.id === id);
    }
    if (weaponGroup) {
      scene.remove(weaponGroup);
      weaponGroup = null;
    }
    weaponGroup = weaponMesh(w);
    scene.add(weaponGroup);

    if (telegraphGroup) {
      scene.remove(telegraphGroup);
      telegraphGroup = null;
    }
    telegraphGroup = buildTelegraph(w);
    scene.add(telegraphGroup);

    statsHost.replaceChildren(statsBlock(w));
    cycleTime = 0;
    resize();
  }

  function tick(): void {
    animId = requestAnimationFrame(tick);
    resize();

    const w = weaponById(selectedId);
    cycleTime += 1 / 60;
    const windup = w.stats.windup;
    const active = w.stats.active;
    const recovery = w.stats.recovery;
    const total = windup + active + recovery + 0.5;
    if (cycleTime >= total) cycleTime = 0;

    let phase: 'windup' | 'active' | 'recovery' | 'idle' = 'idle';
    let progress = 0;
    if (cycleTime < windup) {
      phase = 'windup';
      progress = cycleTime / Math.max(1e-4, windup);
    } else if (cycleTime < windup + active) {
      phase = 'active';
      progress = (cycleTime - windup) / Math.max(1e-4, active);
    } else if (cycleTime < windup + active + recovery) {
      phase = 'recovery';
      progress = (cycleTime - windup - active) / Math.max(1e-4, recovery);
    } else {
      phase = 'idle';
      progress = 0;
    }

    if (weaponGroup) {
      weaponGroup.rotation.y += 0.012;
      // Muzzle flash pulse during active phase
      const muzzle = weaponGroup.children.find((c) => (c as THREE.Mesh).geometry instanceof THREE.SphereGeometry || (c as THREE.Mesh).geometry instanceof THREE.ConeGeometry);
      if (muzzle && phase === 'active') {
        muzzle.scale.setScalar(1 + 0.6 * Math.sin(progress * Math.PI));
      } else if (muzzle) {
        muzzle.scale.setScalar(1);
      }
    }

    if (telegraphGroup) {
      const zone = telegraphGroup.getObjectByName('tg:zone') as THREE.Mesh | undefined;
      const fill = telegraphGroup.getObjectByName('tg:fill') as THREE.Mesh | undefined;
      const edge = telegraphGroup.getObjectByName('tg:edge') as THREE.Mesh | undefined;
      const flash = telegraphGroup.getObjectByName('tg:flash') as THREE.Mesh | undefined;

      const grown = phase === 'active' ? 1.04 : 0.12 + 0.88 * Math.max(0, Math.min(1, progress));
      if (zone) zone.visible = phase === 'windup' || phase === 'recovery';
      if (fill) {
        fill.visible = phase === 'windup' || phase === 'active';
        fill.scale.setScalar(grown);
      }
      if (edge) edge.visible = phase === 'windup' || phase === 'active';
      if (flash) flash.visible = phase === 'active';
      if (zone && phase === 'recovery') zone.scale.setScalar(0.55);
      else if (zone) zone.scale.setScalar(1);
    }

    renderer.render(scene, camera);
  }

  function setOpen(next: boolean, restoreFocusTo: HTMLElement | null = null): void {
    if (next) {
      if (restoreFocusTo instanceof HTMLElement) restoreFocus = restoreFocusTo;
      else if (!restoreFocus && document.activeElement instanceof HTMLElement) restoreFocus = document.activeElement;
      if (!open) {
        open = true;
        element.hidden = false;
        select(selectedId);
        tick();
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