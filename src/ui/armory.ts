/**
 * Armory overlay: clean, card-based browsing of weapons (stats + live range
 * preview) and character skin entry points. Selections persist in localStorage.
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
const EQUIPPED_KEY = 'projectgame:armory:equippedWeapon';
const WEAPON_SKIN_KEY = 'projectgame:armory:weaponSkin';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function loadEquipped(): string {
  try { return localStorage.getItem(EQUIPPED_KEY) || 'sidearm-0'; } catch { return 'sidearm-0'; }
}
function loadSkin(): string {
  try { return localStorage.getItem(WEAPON_SKIN_KEY) || '#ffd24a'; } catch { return '#ffd24a'; }
}

interface CardRefs {
  weapon: WeaponDef;
  canvas: HTMLCanvasElement;
  equipBtn: HTMLButtonElement;
}

export function createArmory(callbacks: ArmoryCallbacks): Armory {
  let open = false;
  let equippedId = loadEquipped();
  let skinColor = loadSkin();
  let rafId = 0;
  const cards: CardRefs[] = [];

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

  const grid = el('div', 'armory-grid');
  for (const w of WEAPONS) {
    const card = el('article', 'armory-card');
    const preview = el('canvas', 'armory-preview') as HTMLCanvasElement;
    preview.width = 160;
    preview.height = 120;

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
      sw.addEventListener('click', () => {
        skinColor = color;
        try { localStorage.setItem(WEAPON_SKIN_KEY, color); } catch { /* ignore */ }
      });
      skins.append(sw);
    }

    const equip = el('button', 'armory-equip') as HTMLButtonElement;
    equip.type = 'button';
    equip.textContent = equippedId === w.id ? 'Equipaggiato' : 'Equipaggia';
    equip.disabled = equippedId === w.id;
    equip.addEventListener('click', () => {
      equippedId = w.id;
      try { localStorage.setItem(EQUIPPED_KEY, w.id); } catch { /* ignore */ }
      for (const c of cards) {
        c.equipBtn.textContent = c.weapon.id === equippedId ? 'Equipaggiato' : 'Equipaggia';
        c.equipBtn.disabled = c.weapon.id === equippedId;
      }
    });

    card.append(preview, name, meta, stats, skins, equip);
    grid.append(card);
    cards.push({ weapon: w, canvas: preview, equipBtn: equip });
  }
  weaponsView.append(grid);

  const chars = el('div', 'armory-chars');
  for (const side of ['attack', 'defense'] as const) {
    const card = el('div', 'armory-char-card');
    const title = el('h3', 'armory-card-title');
    title.textContent = side === 'attack' ? 'Attaccante' : 'Difensore';
    const desc = el('p', 'armory-char-desc');
    desc.textContent = side === 'attack'
      ? 'Corazza blu, agilità e portata media.'
      : 'Corazza rosa, resistenza e controllo.';
    const skins = el('div', 'armory-skins');
    for (const color of WEAPON_SKINS) {
      const sw = el('button', 'armory-skin');
      sw.type = 'button';
      sw.style.background = color;
      skins.append(sw);
    }
    const btn = el('button', 'armory-equip');
    btn.type = 'button';
    btn.textContent = 'Personalizza';
    btn.addEventListener('click', () => callbacks.onCharacter());
    card.append(title, desc, skins, btn);
    chars.append(card);
  }
  charsView.append(chars);

  content.append(weaponsView, charsView);
  panel.append(head, tabs, content);
  element.append(panel);

  function drawAll(time: number): void {
    for (const c of cards) {
      const ctx = c.canvas.getContext('2d');
      if (!ctx) continue;
      const w = c.canvas.width;
      const h = c.canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(10, 20, 50, 0.6)';
      ctx.fillRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.72;
      const scale = 18;
      const reach = c.weapon.stats.reach * scale;
      const half = c.weapon.stats.halfAngle;
      // range sector
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, reach, -Math.PI / 2 - half, -Math.PI / 2 + half);
      ctx.closePath();
      ctx.fillStyle = skinColor + '33';
      ctx.fill();
      ctx.strokeStyle = skinColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      // sweep
      const sweep = (time / 900) % (Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, reach, sweep - 0.35, sweep + 0.35);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();
      // player dot
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#4ad9e8';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(`${c.weapon.stats.reach.toFixed(1)}m`, cx, cy - reach - 6);
    }
    if (open) rafId = requestAnimationFrame(drawAll);
  }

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
    if (next) {
      rafId = requestAnimationFrame(drawAll);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  return { element, setOpen, isOpen: () => open };
}
