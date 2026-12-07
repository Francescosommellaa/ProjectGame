/**
 * World-space status plates for every combatant that is not the local player.
 * The plate states the attack phase in words, with the same colour language as
 * the world telegraph: it exists so a player can read an ally or an enemy
 * without taking their eyes off the fight.
 *
 * Positions are projected by the caller; this module only owns the DOM.
 */

import type { AttackPhase, Faction } from '../sim/combat';

export interface PlateEntry {
  id: string;
  name: string;
  faction: Faction;
  hp: number;
  maxHp: number;
  phase: AttackPhase;
  progress: number;
  alive: boolean;
  downed: number;
  /** Stage-space pixels. */
  x: number;
  y: number;
  visible: boolean;
}

export interface Nameplates {
  element: HTMLElement;
  update(entries: readonly PlateEntry[]): void;
  dispose(): void;
}

const PHASE_TEXT: Readonly<Record<AttackPhase, string>> = Object.freeze({
  idle: '',
  windup: 'Carica',
  active: 'Colpo',
  recovery: 'Recupero',
});

interface PlateNode {
  root: HTMLElement;
  name: HTMLElement;
  hpFill: HTMLElement;
  phase: HTMLElement;
  /** Last values written to the DOM; plates update every frame, the DOM must not. */
  transform: string;
  hpKey: number;
  phaseKey: string;
  /** Generation counter used to hide nodes that are absent without a Set allocation. */
  seen: number;
}

export function createNameplates(): Nameplates {
  const element = document.createElement('div');
  element.className = 'plates';
  element.setAttribute('aria-hidden', 'true');

  const nodes = new Map<string, PlateNode>();

  function nodeFor(entry: PlateEntry): PlateNode {
    let node = nodes.get(entry.id);
    if (node) return node;

    const root = document.createElement('div');
    root.className = 'plate';
    root.dataset.faction = entry.faction;

    const name = document.createElement('span');
    name.className = 'plate-name';
    name.textContent = entry.name;

    const hp = document.createElement('span');
    hp.className = 'plate-hp';
    const hpFill = document.createElement('i');
    hp.append(hpFill);

    const phase = document.createElement('span');
    phase.className = 'plate-phase';

    root.append(name, hp, phase);
    element.append(root);

    node = { root, name, hpFill, phase, transform: '', hpKey: -1, phaseKey: '', seen: 0 };
    nodes.set(entry.id, node);
    return node;
  }

  let tick = 0;

  function update(entries: readonly PlateEntry[]): void {
    tick += 1;

    for (const entry of entries) {
      const node = nodeFor(entry);
      node.seen = tick;
      if (node.root.hidden !== !entry.visible) node.root.hidden = !entry.visible;
      if (!entry.visible) continue;

      const transform = `translate3d(${entry.x.toFixed(1)}px, ${entry.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      if (transform !== node.transform) {
        node.root.style.transform = transform;
        node.transform = transform;
      }

      const phaseKey = entry.alive ? entry.phase : 'down';
      if (phaseKey !== node.phaseKey) {
        node.root.dataset.phase = phaseKey;
        node.phaseKey = phaseKey;
      }

      if (node.name.textContent !== entry.name) node.name.textContent = entry.name;

      const ratio = entry.maxHp > 0 ? Math.max(0, Math.min(1, entry.hp / entry.maxHp)) : 0;
      const hpKey = Math.round(ratio * 1000);
      if (hpKey !== node.hpKey) {
        node.hpFill.style.transform = `scaleX(${(hpKey / 1000).toFixed(3)})`;
        node.hpKey = hpKey;
      }

      const phaseText = entry.alive ? PHASE_TEXT[entry.phase] : `Rientro ${entry.downed.toFixed(1)}s`;
      if (node.phase.textContent !== phaseText) node.phase.textContent = phaseText;
    }

    for (const node of nodes.values()) {
      if (node.seen !== tick && !node.root.hidden) node.root.hidden = true;
    }
  }

  function dispose(): void {
    element.remove();
    nodes.clear();
  }

  return { element, update, dispose };
}
