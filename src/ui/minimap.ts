/**
 * Arena minimap. Canvas 2D, drawn from the same arena table the simulation
 * collides against and the same attack constants the telegraph uses. It shows
 * only what the local client already knows: no fog-of-war shortcut, no invented
 * contacts. In a networked match this reads the visible set the server sends.
 */

import { ARENA, ARENA_PROPS, ATTACK, MINIMAP } from '../core/config';
import type { AttackPhase, Faction } from '../sim/combat';

export interface MinimapCombatant {
  faction: Faction;
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  phase: AttackPhase;
  /** 0..1 across the current phase, same clock as the world telegraph. */
  progress: number;
}

export interface MinimapState {
  combatants: readonly MinimapCombatant[];
}

export interface Minimap {
  element: HTMLElement;
  draw(state: MinimapState): void;
}

const FACTION_COLOR: Readonly<Record<Faction, string>> = Object.freeze({
  player: '#ffd58a',
  ally: '#6fe3b4',
  enemy: '#ff6a58',
});

const ATTACK_ALPHA: Readonly<Record<AttackPhase, number>> = Object.freeze({
  idle: 0,
  windup: 0.22,
  active: 0.6,
  recovery: 0.14,
});

export function createMinimap(): Minimap {
  const element = document.createElement('div');
  element.className = 'minimap';

  const canvas = document.createElement('canvas');
  canvas.className = 'minimap-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', "Mappa dell'arena");
  element.append(canvas);

  const legend = document.createElement('div');
  legend.className = 'minimap-legend';
  for (const [faction, label] of [
    ['player', 'Tu'],
    ['ally', 'Alleati'],
    ['enemy', 'Nemici'],
  ] as const) {
    const chip = document.createElement('span');
    chip.className = 'minimap-key';
    const dot = document.createElement('i');
    dot.style.background = FACTION_COLOR[faction];
    chip.append(dot, document.createTextNode(label));
    legend.append(chip);
  }
  element.append(legend);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('Minimap 2D context unavailable');

  let pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = Math.round(MINIMAP.width * pixelRatio);
  canvas.height = Math.round(MINIMAP.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  /** Browser zoom and monitor changes move devicePixelRatio: keep the map sharp. */
  function syncPixelRatio(): void {
    const next = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (next === pixelRatio) return;
    pixelRatio = next;
    canvas.width = Math.round(MINIMAP.width * pixelRatio);
    canvas.height = Math.round(MINIMAP.height * pixelRatio);
    context?.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  const innerWidth = MINIMAP.width - MINIMAP.padding * 2;
  const innerHeight = MINIMAP.height - MINIMAP.padding * 2;
  const scale = Math.min(innerWidth / (ARENA.halfWidth * 2), innerHeight / (ARENA.halfDepth * 2));
  const centreX = MINIMAP.width / 2;
  const centreY = MINIMAP.height / 2;

  const mapX = (x: number): number => centreX + x * scale;
  const mapY = (z: number): number => centreY + z * scale;

  function draw(state: MinimapState): void {
    syncPixelRatio();
    const ctx = context as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, MINIMAP.width, MINIMAP.height);

    const left = mapX(-ARENA.halfWidth);
    const top = mapY(-ARENA.halfDepth);
    const width = ARENA.halfWidth * 2 * scale;
    const height = ARENA.halfDepth * 2 * scale;

    ctx.fillStyle = 'rgba(14, 20, 38, 0.92)';
    ctx.fillRect(left, top, width, height);
    ctx.strokeStyle = 'rgba(176, 192, 228, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);

    // Playable floor boundary (the visual wall sits just outside it).
    ctx.strokeStyle = 'rgba(130, 148, 190, 0.3)';
    ctx.strokeRect(left + 2.5, top + 2.5, width - 5, height - 5);

    // Dais
    ctx.beginPath();
    ctx.arc(centreX, centreY, ARENA.daisRadius * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(207, 174, 109, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(207, 174, 109, 0.42)';
    ctx.stroke();

    // Props, exactly the collision table
    ctx.fillStyle = 'rgba(152, 168, 208, 0.7)';
    for (const prop of ARENA_PROPS) {
      ctx.fillRect(
        mapX(prop.x - prop.w / 2),
        mapY(prop.z - prop.d / 2),
        Math.max(2, prop.w * scale),
        Math.max(2, prop.d * scale),
      );
    }

    // Attack areas: the same cone the simulation resolves.
    for (const combatant of state.combatants) {
      if (!combatant.alive || combatant.phase === 'idle') continue;
      const alpha = ATTACK_ALPHA[combatant.phase];
      if (alpha <= 0) continue;
      const px = mapX(combatant.x);
      const py = mapY(combatant.z);
      const angle = Math.atan2(Math.cos(combatant.facing), Math.sin(combatant.facing));
      // Same growth as the world telegraph: charging grows, the strike is full,
      // recovery keeps only a spent patch.
      const reach =
        combatant.phase === 'active'
          ? 1.03
          : combatant.phase === 'windup'
            ? 0.25 + 0.75 * Math.max(0, Math.min(1, combatant.progress))
            : 0.55;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, ATTACK.reach * reach * scale, angle - ATTACK.halfAngle, angle + ATTACK.halfAngle);
      ctx.closePath();
      ctx.fillStyle = FACTION_COLOR[combatant.faction];
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Bodies
    for (const combatant of state.combatants) {
      const px = mapX(combatant.x);
      const py = mapY(combatant.z);
      const colour = FACTION_COLOR[combatant.faction];

      if (!combatant.alive) {
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = colour;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }

      if (combatant.faction === 'player') {
        const dirX = Math.sin(combatant.facing);
        const dirZ = Math.cos(combatant.facing);
        const backX = px - dirX * 3;
        const backY = py - dirZ * 3;
        ctx.beginPath();
        ctx.moveTo(px + dirX * 6.2, py + dirZ * 6.2);
        ctx.lineTo(backX - dirZ * 4.1, backY + dirX * 4.1);
        ctx.lineTo(backX + dirZ * 4.1, backY - dirX * 4.1);
        ctx.closePath();
        ctx.fillStyle = colour;
        ctx.fill();
      } else if (combatant.faction === 'ally') {
        ctx.beginPath();
        ctx.moveTo(px, py - 4.2);
        ctx.lineTo(px + 4.2, py);
        ctx.lineTo(px, py + 4.2);
        ctx.lineTo(px - 4.2, py);
        ctx.closePath();
        ctx.fillStyle = colour;
        ctx.fill();
      } else {
        ctx.fillStyle = colour;
        ctx.fillRect(px - 3.4, py - 3.4, 6.8, 6.8);
      }

      // Facing tick
      ctx.strokeStyle = 'rgba(6, 10, 20, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + Math.sin(combatant.facing) * 8, py + Math.cos(combatant.facing) * 8);
      ctx.stroke();
    }
  }

  return { element, draw };
}
