import { abilityById, ABILITIES, ECONOMY, SHIELDS, WEAPONS, weaponById } from '../sim/weapons';
import { buyAbility, buyShield, buyWeapon, sellAbility, sellShield, sellWeapon, teamOf } from '../sim/pvp';
import type { PvpMatch } from '../sim/pvp';
import type { Combatant } from '../sim/combat';

export interface BuyPanel {
  element: HTMLElement;
  update(match: PvpMatch, player: Combatant): void;
}

const CALLS = [
  'Eco',
  'Full buy',
  'Save',
  'Push A',
  'Push B',
  'Hold',
  'Rotate',
];

let toastTimer: number | null = null;
function showToast(text: string): void {
  let toast = document.getElementById('buyToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'buyToast';
    toast.className = 'buy-toast';
    document.body.append(toast);
  }
  toast.textContent = text;
  toast.hidden = false;
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast!.hidden = true;
  }, 2500);
}

export function createBuyPanel(): BuyPanel {
  const shell = document.createElement('div');
  shell.id = 'buyPanel';
  shell.className = 'buy-shell';

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'buy-toggle';
  toggle.textContent = 'Acquisto ▾';
  shell.append(toggle);

  const body = document.createElement('div');
  body.className = 'buy-body';
  shell.append(body);

  let open = true;
  toggle.addEventListener('click', () => {
    open = !open;
    body.hidden = !open;
    toggle.textContent = open ? 'Acquisto ▾' : 'Acquisto ▸';
  });

  let lastBuild = 0;

  function build(match: PvpMatch, player: Combatant): void {
    const side = teamOf(match, player.faction);
    body.replaceChildren();

    const head = document.createElement('div');
    head.className = 'buy-head';
    const title = document.createElement('strong');
    title.textContent = `Acquisto — ${Math.ceil(match.buyRemaining)}s`;
    const money = document.createElement('span');
    money.className = 'buy-money';
    money.textContent = `${player.money} $`;
    head.append(title, money);
    body.append(head);

    // Weapons
    const wSection = document.createElement('section');
    wSection.className = 'buy-section';
    const wTitle = document.createElement('h3');
    wTitle.textContent = 'Armi';
    wSection.append(wTitle);

    const categories = ['sidearm', 'shortBlade', 'midBlade', 'sniper'] as const;
    for (const cat of categories) {
      const group = document.createElement('div');
      group.className = 'buy-group';
      const label = document.createElement('span');
      label.className = 'buy-cat';
      label.textContent = cat;
      group.append(label);

      for (const w of WEAPONS.filter((x) => x.category === cat)) {
        if (w.side !== 'both' && w.side !== side) continue;
        const row = document.createElement('div');
        row.className = 'buy-row';
        const info = document.createElement('div');
        info.className = 'buy-info';
        const name = document.createElement('b');
        name.textContent = w.name;
        const stats = document.createElement('small');
        stats.textContent = `dmg ${w.stats.damage} · rng ${w.stats.reach} · wu ${w.stats.windup.toFixed(2)} · spd ${w.stats.moveSpeedMult.toFixed(2)}`;
        info.append(name, stats);

        const actions = document.createElement('div');
        actions.className = 'buy-actions';
        const buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'buy-btn';
        buyBtn.textContent = w.price === 0 ? 'Gratis' : `${w.price}$`;
        const equipped = player.weaponId === w.id;
        if (equipped) buyBtn.textContent = 'Equip.';
        buyBtn.disabled = player.money < w.price || equipped;
        buyBtn.addEventListener('click', () => {
          if (buyWeapon(match, player.id, w.id)) build(match, player);
        });
        actions.append(buyBtn);

        if (equipped && w.id !== 'sidearm-0') {
          const sellBtn = document.createElement('button');
          sellBtn.type = 'button';
          sellBtn.className = 'buy-btn buy-sell';
          sellBtn.textContent = 'Vendi';
          sellBtn.addEventListener('click', () => {
            if (sellWeapon(match, player.id)) build(match, player);
          });
          actions.append(sellBtn);
        }

        row.append(info, actions);
        group.append(row);
      }
      wSection.append(group);
    }
    body.append(wSection);

    // Shields
    const sSection = document.createElement('section');
    sSection.className = 'buy-section';
    const sTitle = document.createElement('h3');
    sTitle.textContent = 'Scudi';
    sSection.append(sTitle);
    for (const sh of SHIELDS) {
      const row = document.createElement('div');
      row.className = 'buy-row';
      const info = document.createElement('div');
      info.className = 'buy-info';
      const name = document.createElement('b');
      name.textContent = sh.name;
      const stats = document.createElement('small');
      stats.textContent = sh.hp === 0 ? 'Nessun bonus PV' : `+${sh.hp} PV`;
      info.append(name, stats);

      const actions = document.createElement('div');
      actions.className = 'buy-actions';
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'buy-btn';
      buyBtn.textContent = sh.price === 0 ? 'Gratis' : `${sh.price}$`;
      const equipped = player.shieldId === sh.id;
      if (equipped) buyBtn.textContent = 'Equip.';
      buyBtn.disabled = player.money < sh.price || equipped;
      buyBtn.addEventListener('click', () => {
        if (buyShield(match, player.id, sh.id)) build(match, player);
      });
      actions.append(buyBtn);

      if (equipped && sh.id !== 'none') {
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'buy-btn buy-sell';
        sellBtn.textContent = 'Vendi';
        sellBtn.addEventListener('click', () => {
          if (sellShield(match, player.id)) build(match, player);
        });
        actions.append(sellBtn);
      }

      row.append(info, actions);
      sSection.append(row);
    }
    body.append(sSection);

    // Abilities (side-specific)
    const aSection = document.createElement('section');
    aSection.className = 'buy-section';
    const aTitle = document.createElement('h3');
    aTitle.textContent = 'Abilità (max 3)';
    aSection.append(aTitle);
    for (const ab of ABILITIES) {
      if (ab.side !== 'both' && ab.side !== side) continue;
      const row = document.createElement('div');
      row.className = 'buy-row';
      const info = document.createElement('div');
      info.className = 'buy-info';
      const name = document.createElement('b');
      name.textContent = ab.name;
      const stats = document.createElement('small');
      stats.textContent = `${ab.family} · ${ab.description}`;
      info.append(name, stats);

      const actions = document.createElement('div');
      actions.className = 'buy-actions';
      const owned = player.abilities.includes(ab.id);
      const full = player.abilities.length >= ECONOMY.maxAbilities;
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'buy-btn';
      buyBtn.textContent = `${ab.price}$`;
      if (owned) buyBtn.textContent = 'Posseduta';
      buyBtn.disabled = player.money < ab.price || owned || full;
      buyBtn.addEventListener('click', () => {
        if (buyAbility(match, player.id, ab.id)) build(match, player);
      });
      actions.append(buyBtn);

      if (owned) {
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'buy-btn buy-sell';
        sellBtn.textContent = 'Vendi';
        sellBtn.addEventListener('click', () => {
          if (sellAbility(match, player.id, ab.id)) build(match, player);
        });
        actions.append(sellBtn);
      }

      row.append(info, actions);
      aSection.append(row);
    }
    body.append(aSection);

    // Quick calls
    const cSection = document.createElement('section');
    cSection.className = 'buy-section';
    const cTitle = document.createElement('h3');
    cTitle.textContent = 'Call rapide';
    cSection.append(cTitle);
    const callRow = document.createElement('div');
    callRow.className = 'buy-calls';
    for (const call of CALLS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy-call';
      btn.textContent = call;
      btn.addEventListener('click', () => {
        showToast(`Call: ${call}`);
      });
      callRow.append(btn);
    }
    cSection.append(callRow);
    body.append(cSection);
  }

  return {
    element: shell,
    update(match: PvpMatch, player: Combatant): void {
      const visible = match.buyRemaining > 0;
      shell.hidden = !visible;
      toggle.hidden = !visible;
      if (!visible) return;
      if (!open) {
        // keep toggle usable; do not rebuild
        return;
      }
      const now = performance.now();
      if (now - lastBuild < 150) return;
      lastBuild = now;
      build(match, player);
    },
  };
}
