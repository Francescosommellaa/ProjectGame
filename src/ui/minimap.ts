/**
 * Competitive minimap.
 *
 * Drawn from the same map tables the simulation collides against. It shows the
 * map, sites, spawns, bushes and allies; enemies only when the local client can
 * actually see them. No fog shortcut, no invented contacts: in a networked match
 * this reads the visible set the server sends.
 */

import { ATTACK, MINIMAP } from '../core/config';
import type { AttackPhase, Faction } from '../sim/combat';
import type { TacticalMap } from '../sim/map';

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
  /** False for enemies outside line of sight or concealed in a bush. */
  visible: boolean;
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

const FLOOR_COLOR: Readonly<Record<string, string>> = Object.freeze({
  path: '#37584c',
  a: '#66563a',
  b: '#3f6270',
  mid: '#465f6d',
  attack: '#2c6b70',
  defend: '#6d4046',
});

export function createMinimap(map: TacticalMap): Minimap {
  const element = document.createElement('div');
  element.className = 'minimap';

  const canvas = document.createElement('canvas');
  canvas.className = 'minimap-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mappa di Emberhold');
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
  const bushChip = document.createElement('span');
  bushChip.className = 'minimap-key';
  const bushDot = document.createElement('i');
  bushDot.className = 'bush';
  bushChip.append(bushDot, document.createTextNode('Bush'));
  legend.append(bushChip);
  element.append(legend);

  const context = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const baseContext = base.getContext('2d');
  if (!context || !baseContext) throw new Error('Minimap 2D context unavailable');

  let pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

  const innerWidth = MINIMAP.width - MINIMAP.padding * 2;
  const innerHeight = MINIMAP.height - MINIMAP.padding * 2;
  const scale = Math.min(innerWidth / (map.bounds.halfWidth * 2), innerHeight / (map.bounds.halfDepth * 2));
  const centreX = MINIMAP.width / 2;
  const centreY = MINIMAP.height / 2;

  const mapX = (x: number): number => centreX + x * scale;
  const mapY = (z: number): number => centreY + z * scale;

  function sizeCanvas(target: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
    target.width = Math.round(MINIMAP.width * pixelRatio);
    target.height = Math.round(MINIMAP.height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function buildBase(): void {
    const ctx = baseContext as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, MINIMAP.width, MINIMAP.height);

    const left = mapX(-map.bounds.halfWidth);
    const top = mapY(-map.bounds.halfDepth);
    const width = map.bounds.halfWidth * 2 * scale;
    const height = map.bounds.halfDepth * 2 * scale;
    const cell = map.grid.cell * scale;

    ctx.fillStyle = '#0b111d';
    ctx.fillRect(0, 0, MINIMAP.width, MINIMAP.height);

    /* floor by zone: same information the world floor tint carries */
    for (let row = 0; row < map.grid.rows; row += 1) {
      for (let col = 0; col < map.grid.cols; col += 1) {
        const kind = map.grid.floors[row * map.grid.cols + col];
        if (kind === 'blocked') continue;
        ctx.fillStyle = FLOOR_COLOR[kind] ?? FLOOR_COLOR.path;
        ctx.fillRect(
          left + col * cell + 0.3,
          top + row * cell + 0.3,
          cell - 0.6,
          cell - 0.6,
        );
      }
    }

    ctx.strokeStyle = 'rgba(170, 190, 226, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, width - 1, height - 1);

    /* structural walls */
    ctx.fillStyle = '#b6a6d8';
    for (const wall of map.walls) {
      ctx.fillRect(
        mapX(wall.x - wall.w / 2),
        mapY(wall.z - wall.d / 2),
        Math.max(1, wall.w * scale),
        Math.max(1, wall.d * scale),
      );
    }

    /* low cover: dimmer than walls, still an obstacle */
    ctx.fillStyle = 'rgba(210, 196, 232, 0.55)';
    for (const prop of map.props) {
      ctx.fillRect(
        mapX(prop.x - prop.w / 2),
        mapY(prop.z - prop.d / 2),
        Math.max(1, prop.w * scale),
        Math.max(1, prop.d * scale),
      );
    }

    /* bushes: the tactical layer, drawn as soft green pads */
    ctx.fillStyle = 'rgba(92, 190, 96, 0.7)';
    for (const bush of map.bushes) {
      ctx.beginPath();
      ctx.ellipse(
        mapX(bush.x),
        mapY(bush.z),
        Math.max(2, (bush.w / 2) * scale),
        Math.max(2, (bush.d / 2) * scale),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    /* sites: letter and ring, the same A/B the HUD calls out */
    for (const site of map.sites) {
      const px = mapX(site.x);
      const py = mapY(site.z);
      const colour = site.id === 'A' ? '#f0c063' : '#a491ff';
      ctx.beginPath();
      ctx.arc(px, py, site.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = site.id === 'A' ? 'rgba(240, 192, 99, 0.14)' : 'rgba(164, 145, 255, 0.14)';
      ctx.fill();
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(site.id, px, py + 0.5);
    }

    /* spawns: team tinted strips */
    for (const spawn of map.spawns) {
      const colour = spawn.team === 'attack' ? 'rgba(143, 229, 239, 0.5)' : 'rgba(255, 138, 114, 0.5)';
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        mapX(spawn.x - spawn.w / 2),
        mapY(spawn.z - spawn.d / 2),
        spawn.w * scale,
        spawn.d * scale,
      );
    }
  }

  function syncPixelRatio(): void {
    const next = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (next === pixelRatio) return;
    pixelRatio = next;
    sizeCanvas(canvas, context as CanvasRenderingContext2D);
    sizeCanvas(base, baseContext as CanvasRenderingContext2D);
    buildBase();
  }

  sizeCanvas(canvas, context);
  sizeCanvas(base, baseContext);
  buildBase();

  function draw(state: MinimapState): void {
    syncPixelRatio();
    const ctx = context as CanvasRenderingContext2D;
    ctx.clearRect(0, 0, MINIMAP.width, MINIMAP.height);
    ctx.drawImage(base, 0, 0, MINIMAP.width, MINIMAP.height);

    // Attack areas: the same cone the simulation resolves, only for visible bodies.
    for (const combatant of state.combatants) {
      if (!combatant.alive || combatant.phase === 'idle' || !combatant.visible) continue;
      const alpha = ATTACK_ALPHA[combatant.phase];
      if (alpha <= 0) continue;
      const px = mapX(combatant.x);
      const py = mapY(combatant.z);
      const angle = Math.atan2(Math.cos(combatant.facing), Math.sin(combatant.facing));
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

    for (const combatant of state.combatants) {
      if (combatant.faction === 'enemy' && !combatant.visible) continue;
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
