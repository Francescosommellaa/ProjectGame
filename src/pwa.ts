/**
 * Launch-mode detection. Access depends on how the app actually started, never
 * on a simulated install and never on a browser window that merely pushed the
 * page into fullscreen.
 *
 * The manifest now asks for `standalone` (D20). Display-mode `fullscreen` is a
 * browser capability, not proof of installation, so it is deliberately absent
 * from the installed modes.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/** Display modes that mean "launched from the home screen". */
export const INSTALLED_DISPLAY_MODES = Object.freeze([
  'standalone',
  'minimal-ui',
  'window-controls-overlay',
]);

/** True only for a real installed app, never for browser fullscreen. */
export function installedDisplayMode(win: Window = window): string | null {
  try {
    if (typeof win.matchMedia === 'function') {
      for (const mode of INSTALLED_DISPLAY_MODES) {
        if (win.matchMedia(`(display-mode: ${mode})`).matches) return mode;
      }
    }
  } catch {
    /* matchMedia can be missing in embedded browsers */
  }
  return null;
}

/** Kept as the public name used by tests and the debug API. */
export function displayMode(win: Window = window): string | null {
  return installedDisplayMode(win);
}

export function isInstalled(win: Window = window): boolean {
  if (installedDisplayMode(win) !== null) return true;
  try {
    const nav = win.navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true;
  } catch {
    return false;
  }
}

/** Historical alias: the play gate now reads `isInstalled`. */
export function isStandalone(win: Window = window): boolean {
  return isInstalled(win);
}

export function isIos(win: Window = window): boolean {
  try {
    const nav = win.navigator;
    const ua = nav.userAgent ?? '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    // iPadOS 13+ reports a Mac user agent but exposes a touch screen.
    return nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1;
  } catch {
    return false;
  }
}

/** A mobile browser, including tablets. Touch laptops stay desktop. */
export function isMobileDevice(win: Window = window): boolean {
  try {
    const nav = win.navigator as Navigator & {
      userAgentData?: { mobile?: boolean };
    };
    if (nav.userAgentData?.mobile === true) return true;
    if (isIos(win)) return true;
    const ua = nav.userAgent ?? '';
    if (/Android|Mobile|Tablet|Silk|Kindle/i.test(ua)) return true;
    // A coarse pointer with no desktop UA is a tablet-class device.
    return (
      typeof win.matchMedia === 'function' &&
      win.matchMedia('(pointer: coarse)').matches &&
      !/Windows NT|Macintosh|Linux x86_64/i.test(ua)
    );
  } catch {
    return false;
  }
}

export function isPortraitViewport(win: Window = window): boolean {
  try {
    if (typeof win.matchMedia === 'function') {
      return win.matchMedia('(orientation: portrait)').matches;
    }
    return win.innerHeight > win.innerWidth;
  } catch {
    return false;
  }
}

export type InstallMode = 'prompt' | 'ios' | 'manual';

/** What the install button can honestly offer on this browser. */
export function installMode(promptAvailable: boolean, win: Window = window): InstallMode {
  if (promptAvailable) return 'prompt';
  if (isIos(win)) return 'ios';
  return 'manual';
}

export const IOS_STEPS = Object.freeze([
  'Tocca il pulsante Condividi nella barra di Safari.',
  'Scegli “Aggiungi alla schermata Home”.',
  'Conferma con “Aggiungi” e apri ProjectGame dalla Home.',
]);

export const MANUAL_STEPS = Object.freeze([
  'Apri il menu del browser (⋮ o ⋯).',
  'Scegli “Installa app” o “Aggiungi alla Home”.',
  'Apri ProjectGame dall’icona installata.',
]);
