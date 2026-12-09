import {
  ABILITIES,
  DEFAULT_WEAPON_ID,
  ECONOMY,
  SHIELDS,
  WEAPONS,
  fireCycleSeconds,
  shieldById,
  weaponById,
  type AbilityDef,
  type ShieldDef,
  type WeaponDef,
} from '../sim/weapons';
import {
  buyAbility,
  buyShield,
  buyWeapon,
  sellAbility,
  sellShield,
  sellWeapon,
  teamOf,
} from '../sim/pvp';
import type { PvpMatch } from '../sim/pvp';
import type { Combatant } from '../sim/combat';

export interface BuyPanel {
  element: HTMLElement;
  update(match: PvpMatch, player: Combatant, state: BuyPanelState): void;
  toggle(): boolean;
  close(): void;
  isOpen(): boolean;
}

export interface BuyPanelState {
  /** True only while the player is in a live match, not in the hub. */
  inPlay: boolean;
  /** True while the player is actively moving. */
  walking: boolean;
}

type TabId = 'sidearm' | 'shortBlade' | 'midBlade' | 'sniper' | 'shields' | 'abilities';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'sidearm', label: 'Pistole' },
  { id: 'shortBlade', label: 'SMG' },
  { id: 'midBlade', label: 'Fucili' },
  { id: 'sniper', label: 'Cecchini' },
  { id: 'shields', label: 'Scudi' },
  { id: 'abilities', label: 'Abilità' },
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
    if (toast) toast.hidden = true;
  }, 2200);
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function priceLabel(price: number): string {
  return price === 0 ? 'Gratis' : `${price} $`;
}

/** 2D side-view silhouette used on the buy cards. */
function weaponIcon(w: WeaponDef): string {
  const accent = hex(w.visual.accent);
  const body = '#141d2e';
  const line = '#c7d4e8';

  if (w.visual.silhouette === 'pistol') {
    const barrel = 12 + w.visual.length * 14;
    return `<svg viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      <g fill="${body}" stroke="${line}" stroke-width="2" stroke-linejoin="round">
        <path d="M18 12h48v12H18z"/>
        <path d="M66 16h${barrel.toFixed(1)}v6H66z"/>
        <path d="M32 24h16l-5 14H27z"/>
        <path d="M48 24h12v7H48z" fill="none"/>
      </g>
      <rect x="23" y="14" width="12" height="3" rx="1.5" fill="${accent}"/>
      <circle cx="${(66 + barrel - 2).toFixed(1)}" cy="19" r="2.4" fill="${accent}"/>
    </svg>`;
  }

  if (w.visual.silhouette === 'smg') {
    const barrel = 14 + w.visual.length * 18;
    return `<svg viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      <g fill="${body}" stroke="${line}" stroke-width="2" stroke-linejoin="round">
        <path d="M6 14h14v7H6z"/>
        <path d="M20 12h54v14H20z"/>
        <path d="M74 16h${barrel.toFixed(1)}v6H74z"/>
        <path d="M36 26h14l-4 12H32z"/>
        <path d="M54 26h10v12H54z"/>
      </g>
      <rect x="26" y="14" width="14" height="3" rx="1.5" fill="${accent}"/>
      <circle cx="${(74 + barrel - 2).toFixed(1)}" cy="19" r="2.4" fill="${accent}"/>
    </svg>`;
  }

  if (w.visual.silhouette === 'rifle') {
    const barrel = 16 + w.visual.length * 18;
    return `<svg viewBox="0 0 120 44" aria-hidden="true" focusable="false">
      <g fill="${body}" stroke="${line}" stroke-width="2" stroke-linejoin="round">
        <path d="M6 15h18v10H6z"/>
        <path d="M24 12h50v14H24z"/>
        <path d="M74 16h${barrel.toFixed(1)}v6H74z"/>
        <path d="M42 26h12v10H42z"/>
        <path d="M58 26h10v12H58z"/>
        <path d="M38 7h24v4H38z"/>
      </g>
      <rect x="28" y="14" width="16" height="3" rx="1.5" fill="${accent}"/>
      <circle cx="${(74 + barrel - 2).toFixed(1)}" cy="19" r="2.4" fill="${accent}"/>
    </svg>`;
  }

  const barrel = 10 + w.visual.length * 16;
  return `<svg viewBox="0 0 120 44" aria-hidden="true" focusable="false">
    <g fill="${body}" stroke="${line}" stroke-width="2" stroke-linejoin="round">
      <path d="M4 15h22v8H4z"/>
      <path d="M26 12h44v12H26z"/>
      <path d="M70 16h${barrel.toFixed(1)}v4H70z"/>
      <path d="M40 6h24v5H40z"/>
      <path d="M44 24h10v10H44z"/>
      <path d="M58 24h8v12H58z"/>
      <path d="M78 22l-7 16M82 22l7 16" fill="none"/>
    </g>
    <rect x="30" y="14" width="16" height="2.5" rx="1.25" fill="${accent}"/>
    <circle cx="${(70 + barrel - 2).toFixed(1)}" cy="18" r="2.2" fill="${accent}"/>
  </svg>`;
}

function shieldIcon(sh: ShieldDef): string {
  const accent = sh.id === 'heavy' ? '#7c9cff' : sh.id === 'light' ? '#6fe3b4' : '#9aa6b8';
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M32 5l23 8v16c0 14-9 25-23 30C18 54 9 43 9 29V13z" fill="#141d2e" stroke="#c7d4e8" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M32 14l13 5v9c0 9-5 16-13 20-8-4-13-11-13-20v-9z" fill="${accent}" opacity=".28"/>
    <path d="M32 22v14M25 29h14" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
}

function abilityIcon(ab: AbilityDef): string {
  const colors: Record<string, string> = {
    danno: '#ff7a5a',
    ingresso: '#4ad9e8',
    casino: '#c084fc',
    'blocco visuale': '#9aa6b8',
    rotazione: '#ffd24a',
    supporto: '#6fe3b4',
  };
  const accent = colors[ab.family] ?? '#ffd24a';
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M32 5l8 19 19 8-19 8-8 19-8-19-19-8 19-8z" fill="#141d2e" stroke="#c7d4e8" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="6" fill="${accent}"/>
  </svg>`;
}

export function createBuyPanel(): BuyPanel {
  let open = false;
  let buyActive = false;
  let phaseWasActive = false;
  let openedAt = 0;
  let activeTab: TabId = 'sidearm';
  let matchRef: PvpMatch | null = null;
  let playerRef: Combatant | null = null;
  let lastSignature = '';
  let lastRosterSignature = '';

  const shell = document.createElement('div');
  shell.id = 'buyPanel';
  shell.className = 'buy-shell';
  shell.hidden = true;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'buy-toggle';
  toggle.innerHTML = '<span>Acquisto</span><kbd>B</kbd>';
  toggle.setAttribute('aria-label', 'Apri il menu acquisti (B)');
  toggle.addEventListener('click', () => {
    toggleMenu();
  });

  const overlay = document.createElement('div');
  overlay.className = 'buy-overlay';
  overlay.hidden = true;
  overlay.addEventListener('pointerdown', (event) => {
    if (event.target === overlay) setOpen(false);
  });

  const menu = document.createElement('section');
  menu.className = 'buy-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Menu acquisti');

  const head = document.createElement('header');
  head.className = 'buy-head';

  const heading = document.createElement('div');
  heading.className = 'buy-heading';
  const title = document.createElement('h2');
  title.className = 'buy-title';
  title.textContent = 'Acquisto';
  const phase = document.createElement('span');
  phase.className = 'buy-phase';
  phase.textContent = 'Preparazione';
  heading.append(title, phase);

  const timer = document.createElement('span');
  timer.className = 'buy-timer';
  timer.textContent = `${ECONOMY.buyPhaseSeconds}s`;

  const money = document.createElement('span');
  money.className = 'buy-money';
  money.textContent = '0 $';

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'buy-close';
  close.setAttribute('aria-label', 'Chiudi menu acquisti');
  close.textContent = '✕';
  close.addEventListener('click', () => setOpen(false));

  head.append(heading, timer, money, close);

  const roster = document.createElement('div');
  roster.className = 'buy-roster';
  roster.setAttribute('aria-label', 'Crediti e dotazione della squadra');

  const tabs = document.createElement('div');
  tabs.className = 'buy-tabs';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Categorie acquisti');

  const tabButtons = new Map<TabId, HTMLButtonElement>();
  for (const tab of TABS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'buy-tab';
    button.textContent = tab.label;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(tab.id === activeTab));
    button.addEventListener('click', () => {
      if (activeTab === tab.id) return;
      activeTab = tab.id;
      rebuild();
    });
    tabButtons.set(tab.id, button);
    tabs.append(button);
  }

  const grid = document.createElement('div');
  grid.className = 'buy-grid';

  const foot = document.createElement('footer');
  foot.className = 'buy-foot';
  const footHint = document.createElement('span');
  footHint.textContent = 'B apre o chiude · muoviti per chiudere';
  const footPhase = document.createElement('span');
  footPhase.textContent = 'Acquisti attivi solo in preparazione';
  foot.append(footHint, footPhase);

  menu.append(head, roster, tabs, grid, foot);
  overlay.append(menu);
  shell.append(toggle, overlay);

  function signature(player: Combatant): string {
    return [
      activeTab,
      player.money,
      player.weaponId,
      player.shieldId,
      player.abilities.join(','),
    ].join('|');
  }

  /** Shield refund is prorated on the protection still standing. */
  function shieldRefund(player: Combatant, shield: ShieldDef): number {
    const left = Math.max(0, Math.min(shield.hp, player.actor.hp - 100));
    return Math.round((shield.price * left) / Math.max(1, shield.hp));
  }

  function gearLabel(combatant: Combatant): string {
    const weapon = weaponById(combatant.weaponId).name;
    const shield = combatant.shieldId === 'none' ? 'No scudo' : shieldById(combatant.shieldId).name;
    return `${weapon} · ${shield}`;
  }

  function rosterSignature(match: PvpMatch, player: Combatant): string {
    return match.skirmish.combatants
      .filter((combatant) => combatant.team === player.team)
      .map((combatant) => `${combatant.id}:${combatant.money}:${combatant.weaponId}:${combatant.shieldId}`)
      .join('|');
  }

  /** Personal credits, teammate credits, what each body is carrying. */
  function renderRoster(match: PvpMatch, player: Combatant): void {
    roster.replaceChildren();
    for (const combatant of match.skirmish.combatants) {
      if (combatant.team !== player.team) continue;
      const row = document.createElement('span');
      row.className = 'buy-roster-row';
      row.dataset.self = String(combatant.id === player.id);

      const name = document.createElement('span');
      name.className = 'buy-roster-name';
      name.textContent = combatant.id === player.id ? 'Tu' : combatant.name;
      const moneyLabel = document.createElement('span');
      moneyLabel.className = 'buy-roster-money';
      moneyLabel.textContent = `${combatant.money} $`;
      const gear = document.createElement('span');
      gear.className = 'buy-roster-gear';
      gear.textContent = gearLabel(combatant);
      row.append(name, moneyLabel, gear);
      roster.append(row);
    }
  }

  /** Minimum next-round income and the loss bonus, from the live economy. */
  function nextRoundText(match: PvpMatch, player: Combatant): string {
    if (match.period === 'overtime') {
      return `Prossimo round: ${ECONOMY.overtimeMoney} $ (overtime)`;
    }
    const streak = match.lossStreak[player.team];
    const loss = streak === 0 ? ECONOMY.lossFirst : ECONOMY.lossRepeat;
    return `Prossimo round: min ${ECONOMY.survivorReduced} $ · sconfitta ${loss} $`;
  }

  function weaponCard(
    w: WeaponDef,
    match: PvpMatch,
    player: Combatant,
    side: 'attack' | 'defense',
  ): HTMLElement {
    const equipped = player.weaponId === w.id;
    const allowed = w.side === 'both' || w.side === side;
    const affordable = player.money >= w.price;
    // One gun at a time: the held weapon must be sold first.
    const holdingOther = player.weaponId !== DEFAULT_WEAPON_ID && !equipped;

    const root = document.createElement('div');
    root.className = 'buy-card';
    root.dataset.equipped = String(equipped);
    root.dataset.affordable = String(affordable);

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'buy-card-main';
    main.disabled = equipped || !affordable || !allowed || holdingOther;
    main.setAttribute(
      'aria-label',
      `${w.name}, ${priceLabel(w.price)}${equipped ? ', in uso' : ''}`,
    );

    const icon = document.createElement('span');
    icon.className = 'buy-card-icon';
    icon.innerHTML = weaponIcon(w);

    const name = document.createElement('span');
    name.className = 'buy-card-name';
    name.textContent = w.name;

    const meta = document.createElement('span');
    meta.className = 'buy-card-meta';
    meta.textContent = `${w.stats.damage} dmg · ${w.stats.reach.toFixed(1)} m · ${fireCycleSeconds(w.stats).toFixed(2)} s/colpo`;

    const cardFoot = document.createElement('span');
    cardFoot.className = 'buy-card-foot';
    const price = document.createElement('span');
    price.className = 'buy-card-price';
    price.textContent = priceLabel(w.price);
    const state = document.createElement('span');
    state.className = 'buy-card-state';
    state.textContent = equipped
      ? 'In uso'
      : !allowed
        ? 'Non disp.'
        : holdingOther
          ? 'Vendi prima'
          : !affordable
            ? 'Fondi insuff.'
            : '';
    cardFoot.append(price, state);

    main.append(icon, name, meta, cardFoot);
    main.addEventListener('click', () => {
      if (!buyWeapon(match, player.id, w.id)) return;
      showToast(`Acquistata ${w.name}`);
      rebuild();
    });
    root.append(main);

    if (equipped && w.id !== DEFAULT_WEAPON_ID) {
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'buy-sell';
      sell.textContent = `Vendi +${w.price} $`;
      sell.setAttribute('aria-label', `Vendi ${w.name}`);
      sell.addEventListener('click', () => {
        if (!sellWeapon(match, player.id)) return;
        showToast(`Venduta ${w.name}`);
        rebuild();
      });
      root.append(sell);
    }

    return root;
  }

  function shieldCard(sh: ShieldDef, match: PvpMatch, player: Combatant): HTMLElement {
    const equipped = player.shieldId === sh.id;
    const affordable = player.money >= sh.price;

    const root = document.createElement('div');
    root.className = 'buy-card';
    root.dataset.equipped = String(equipped);
    root.dataset.affordable = String(affordable);

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'buy-card-main';
    main.disabled = equipped || !affordable;
    main.setAttribute('aria-label', `${sh.name}, ${priceLabel(sh.price)}`);

    const icon = document.createElement('span');
    icon.className = 'buy-card-icon';
    icon.innerHTML = shieldIcon(sh);

    const name = document.createElement('span');
    name.className = 'buy-card-name';
    name.textContent = sh.name;

    const meta = document.createElement('span');
    meta.className = 'buy-card-meta';
    meta.textContent = sh.hp === 0 ? 'Nessun bonus PV' : `+${sh.hp} PV`;

    const cardFoot = document.createElement('span');
    cardFoot.className = 'buy-card-foot';
    const price = document.createElement('span');
    price.className = 'buy-card-price';
    price.textContent = priceLabel(sh.price);
    const state = document.createElement('span');
    state.className = 'buy-card-state';
    state.textContent = equipped ? 'In uso' : !affordable ? 'Fondi insuff.' : '';
    cardFoot.append(price, state);

    main.append(icon, name, meta, cardFoot);
    main.addEventListener('click', () => {
      if (!buyShield(match, player.id, sh.id)) return;
      showToast(`Equipaggiato ${sh.name}`);
      rebuild();
    });
    root.append(main);

    if (equipped && sh.id !== 'none') {
      const refund = shieldRefund(player, sh);
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'buy-sell';
      sell.textContent = `Vendi +${refund} $`;
      sell.setAttribute('aria-label', `Vendi ${sh.name}`);
      sell.addEventListener('click', () => {
        if (!sellShield(match, player.id)) return;
        showToast(`Venduto ${sh.name}`);
        rebuild();
      });
      root.append(sell);
    }

    return root;
  }

  function abilityCard(ab: AbilityDef, match: PvpMatch, player: Combatant): HTMLElement {
    const owned = player.abilities.includes(ab.id);
    const full = player.abilities.length >= ECONOMY.maxAbilities;
    const affordable = player.money >= ab.price;
    // An ability with no simulation effect is never sold: the shop shows it as
    // planned content instead of taking money for nothing.
    const available = ab.implemented;

    const root = document.createElement('div');
    root.className = 'buy-card';
    root.dataset.equipped = String(owned);
    root.dataset.affordable = String(affordable && available);
    root.dataset.planned = String(!available);

    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'buy-card-main';
    main.disabled = !available || owned || !affordable || full;
    main.setAttribute('aria-label', `${ab.name}, ${priceLabel(ab.price)}`);

    const icon = document.createElement('span');
    icon.className = 'buy-card-icon';
    icon.innerHTML = abilityIcon(ab);

    const name = document.createElement('span');
    name.className = 'buy-card-name';
    name.textContent = ab.name;

    const meta = document.createElement('span');
    meta.className = 'buy-card-meta';
    meta.textContent = ab.family;

    const description = document.createElement('span');
    description.className = 'buy-card-desc';
    description.textContent = ab.description;

    const cardFoot = document.createElement('span');
    cardFoot.className = 'buy-card-foot';
    const price = document.createElement('span');
    price.className = 'buy-card-price';
    price.textContent = priceLabel(ab.price);
    const state = document.createElement('span');
    state.className = 'buy-card-state';
    state.textContent = !available
      ? 'In arrivo'
      : owned
        ? 'Posseduta'
        : full
          ? 'Max 3'
          : !affordable
            ? 'Fondi insuff.'
            : '';
    cardFoot.append(price, state);

    main.append(icon, name, meta, description, cardFoot);
    main.addEventListener('click', () => {
      if (!buyAbility(match, player.id, ab.id)) return;
      showToast(`Acquistata ${ab.name}`);
      rebuild();
    });
    root.append(main);

    if (owned) {
      const sell = document.createElement('button');
      sell.type = 'button';
      sell.className = 'buy-sell';
      sell.textContent = `Vendi +${ab.price} $`;
      sell.setAttribute('aria-label', `Vendi ${ab.name}`);
      sell.addEventListener('click', () => {
        if (!sellAbility(match, player.id, ab.id)) return;
        showToast(`Venduta ${ab.name}`);
        rebuild();
      });
      root.append(sell);
    }

    return root;
  }

  function rebuild(): void {
    const match = matchRef;
    const player = playerRef;
    if (!match || !player) return;

    const side = teamOf(match, player.faction) === 'attack' ? 'attack' : 'defense';
    grid.replaceChildren();

    if (activeTab === 'shields') {
      for (const sh of SHIELDS) grid.append(shieldCard(sh, match, player));
    } else if (activeTab === 'abilities') {
      for (const ab of ABILITIES) {
        if (ab.side !== 'both' && ab.side !== side) continue;
        grid.append(abilityCard(ab, match, player));
      }
    } else {
      for (const w of WEAPONS) {
        if (w.category !== activeTab) continue;
        grid.append(weaponCard(w, match, player, side));
      }
    }

    if (grid.childElementCount === 0) {
      const empty = document.createElement('p');
      empty.className = 'buy-empty';
      empty.textContent = 'Nessun oggetto disponibile per questo lato.';
      grid.append(empty);
    }

    for (const [id, button] of tabButtons) {
      button.setAttribute('aria-selected', String(id === activeTab));
    }
    lastSignature = signature(player);
    lastRosterSignature = rosterSignature(match, player);
    renderRoster(match, player);
  }

  function setOpen(next: boolean): void {
    if (next && !buyActive) return;
    if (next === open) return;
    open = next;
    overlay.hidden = !next;
    toggle.hidden = next;
    if (next) {
      openedAt = performance.now();
      rebuild();
    }
  }

  function toggleMenu(): boolean {
    if (!buyActive) return false;
    setOpen(!open);
    return true;
  }

  function updateHeader(match: PvpMatch, player: Combatant): void {
    const timerText = `${Math.ceil(match.buyRemaining)}s`;
    if (timer.textContent !== timerText) timer.textContent = timerText;
    const moneyText = `${player.money} $`;
    if (money.textContent !== moneyText) money.textContent = moneyText;
    const nextText = nextRoundText(match, player);
    if (footPhase.textContent !== nextText) footPhase.textContent = nextText;
  }

  function update(match: PvpMatch, player: Combatant, state: BuyPanelState): void {
    matchRef = match;
    playerRef = player;

    const active = state.inPlay && match.phase === 'preparation' && match.buyRemaining > 0;
    if (!active) {
      if (open) setOpen(false);
      buyActive = false;
      phaseWasActive = false;
      shell.hidden = true;
      return;
    }

    shell.hidden = false;
    buyActive = true;

    if (!phaseWasActive) {
      phaseWasActive = true;
      setOpen(true);
    }

    updateHeader(match, player);

    if (open && state.walking && performance.now() - openedAt > 250) {
      setOpen(false);
    }
    toggle.hidden = open;

    const nextSignature = signature(player);
    const nextRoster = rosterSignature(match, player);
    if (nextSignature !== lastSignature || nextRoster !== lastRosterSignature) {
      lastSignature = nextSignature;
      rebuild();
    }
  }

  return {
    element: shell,
    update,
    toggle: toggleMenu,
    close: () => setOpen(false),
    isOpen: () => open,
  };
}
