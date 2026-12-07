/**
 * Armory overlay: clean, card-based browsing of weapons (stats + range preview)
 * and character skin entry points. Presentation only.
 */

import { WEAPONS, type WeaponDef } from '../sim/weapons';

export interface Armory {
  element: HTMLElement;
  setOpen(open: boolean): void;
  isOpen(): boolean;
}

interface ArmoryCallbacks {
  onClose(): void;
  onCharacter(): void;
}

const WEAPON_SKINS = ['#ffd24a', '#4ad9e8', '#ff6a58', '#6fe3b4'] as const;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function drawRange(canvas: HTMLCanvasElement, weapon: WeaponDef): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.72;
  const scale = 18;
  const reach = weapon.stats.reach * scale;
  const half = weapon.stats.halfAngle;
  // ground
  ctx.fillStyle = 'rgba(10, 20, 50, 0.6)';
  ctx.fillRect(0, 0, w, h);
  // range sector
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, reach, -Math.PI / 2 - half, -Math.PI / 2 + half);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 210, 74, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = 2;
  ctx.stroke();
  // player dot
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#4ad9e8';
  ctx.fill();
  // label
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`${weapon.stats.reach.toFixed(1)}m`, cx, cy - reach - 6);
}

export function createArmory(callbacks: ArmoryCallbacks): Armory {
  let open = false;

  const element = el('section', 'armory');
  element.id = 'armory';
  element.setAttribute('aria-label', 'Armeria');
  element.hidden = true;

  const panel = el('div', 'armory-panel');
  const head = el('div', 'armory-head');
  const title = el('h2', 'armory-title');
  title.textContent = 'Armeria';
  const close = el('button', 'armory-close');
  close.type = 'button';
  close.textContent = '✕';
  close.setAttribute('aria-label', 'Chiudi armeria');
  close.addEventListener('click', () => callbacks.onClose());
  head.append(title, close);

  const tabs = el('div', 'armory-tabs');
  const weaponsTabBtn = el('button', 'armory-tab');
  weaponsTabBtn.type = 'button';
  weaponsTabBtn.textContent = 'Armi';
  weaponsTabBtn.dataset.active = 'true';
  const charsTabBtn = el('button', 'armory-tab');
  charsTabBtn.type = 'button';
  charsTabBtn.textContent = 'Personaggi';
  tabs.append(weaponsTabBtn, charsTabBtn);

  const content = el('div', 'armory-content');
  const weaponsView = el('div', 'armory-view');
  const charsView = el('div', 'armory-view');
  charsView.hidden = true;

  // Weapons grid
  const grid = el('div', 'armory-grid');
  for (const w of WEAPONS) {
    const card = el('article', 'armory-card');
    const preview = el('canvas', 'armory-preview') as HTMLCanvasElement;
    preview.width = 160;
    preview.height = 120;
    drawRange(preview, w);

    const name = el('h3', 'armory-card-title');
    name.textContent = w.name;

    const meta = el('div', 'armory-card-meta');
    meta.textContent = `${w.category} · ${w.price === 0 ? 'Gratis' : w.price + '$'}`;

    const stats = el('div', 'armory-stats');
    const rows: [string, string][] = [
      ['Danno', String(w.stats.damage)],
      ['Portata', `${w.stats.reach.toFixed(1)} m`],
      ['Velocità', w.stats.moveSpeedMult.toFixed(2) + 'x'],
      ['Carica', `${w.stats.windup.toFixed(2)}s`],
    ];
    for (const [k, v] of rows) {
      const r = el('div', 'armory-stat');
      const lk = el('span', 'armory-stat-key');
      lk.textContent = k;
      const lv = el('span', 'armory-stat-val');
      lv.textContent = v;
      r.append(lk, lv);
      stats.append(r);
    }

    const skins = el('div', 'armory-skins');
    for (const color of WEAPON_SKINS) {
      const sw = el('button', 'armory-skin');
      sw.type = 'button';
      sw.style.background = color;
      sw.setAttribute('aria-label', 'Skin ' + color);
      skins.append(sw);
    }

    const equip = el('button', 'armory-equip');
    equip.type = 'button';
    equip.textContent = 'Equipaggia';
    equip.addEventListener('click', () => {
      equip.textContent = 'Equipaggiato';
    });

    card.append(preview, name, meta, stats, skins, equip);
    grid.append(card);
  }
  weaponsView.append(grid);

  // Characters view
  const chars = el('div', 'armory-chars');
  for (const side of ['attack', 'defense'] as const) {
    const card = el('div', 'armory-char-card');
    const title = el('h3', 'armory-card-title');
    title.textContent = side === 'attack' ? 'Attaccante' : 'Difensore';
    const desc = el('p', 'armory-char-desc');
    desc.textContent = side === 'attack'
      ? 'Corazza blu, agilità e portata media.'
      : 'Corazza rosa, resistenza e controllo.';
    const btn = el('button', 'armory-equip');
    btn.type = 'button';
    btn.textContent = 'Personalizza';
    btn.addEventListener('click', () => callbacks.onCharacter());
    const skins = el('div', 'armory-skins');
    for (const color of WEAPON_SKINS) {
      const sw = el('button', 'armory-skin');
      sw.type = 'button';
      sw.style.background = color;
      skins.append(sw);
    }
    card.append(title, desc, skins, btn);
    chars.append(card);
  }
  charsView.append(chars);

  content.append(weaponsView, charsView);
  panel.append(head, tabs, content);
  element.append(panel);

  function switchTab(which: 'weapons' | 'chars'): void {
    weaponsView.hidden = which !== 'weapons';
    charsView.hidden = which !== 'chars';
    weaponsTabBtn.dataset.active = String(which === 'weapons');
    charsTabBtn.dataset.active = String(which === 'chars');
  }
  weaponsTabBtn.addEventListener('click', () => switchTab('weapons'));
  charsTabBtn.addEventListener('click', () => switchTab('chars'));

  function setOpen(next: boolean): void {
    open = next;
    element.hidden = !next;
  }

  return { element, setOpen, isOpen: () => open };
}
