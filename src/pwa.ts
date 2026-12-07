/** Helpers for the "add to home screen" (PWA) flow and the play gate. */

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function isStandalone(win: Window = window): boolean {
  try {
    if (typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
  } catch {
    /* ignore */
  }
  try {
    const nav = win.navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return true;
  } catch {
    /* ignore */
  }
  return false;
}

export function canPlay(win: Window = window): boolean {
  return isStandalone(win);
}

export function isInstalled(win: Window = window): boolean {
  return isStandalone(win);
}

export function isHomeScreenInstalled(win: Window = window): boolean {
  return isStandalone(win);
}

export function installInstructions(): string {
  return 'Per giocare aggiungi ProjectGame alla schermata Home: su iPhone tocca Condividi → "Aggiungi a schermata Home"; su Android/Chrome usa il menu → "Installa app" o il pulsante "Aggiungi alla Home".';
}