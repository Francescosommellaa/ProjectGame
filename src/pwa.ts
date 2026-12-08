/** Helpers for the "add to home screen" (PWA) flow and the play gate. */

export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

/**
 * Every display mode the manifest can resolve to. The manifest asks for
 * `fullscreen` (with `standalone` as the override), so a detector that only
 * looked at `(display-mode: standalone)` would refuse to play in the very mode
 * the installed app launches in. That mismatch was a real bug: the gate said
 * "not installed" inside the installed fullscreen app.
 */
export const PWA_DISPLAY_MODES = Object.freeze([
  'standalone',
  'fullscreen',
  'window-controls-overlay',
]);

/** The display mode the window is running in, or null when it is a browser tab. */
export function displayMode(win: Window = window): string | null {
  try {
    if (typeof win.matchMedia === 'function') {
      for (const mode of PWA_DISPLAY_MODES) {
        if (win.matchMedia(`(display-mode: ${mode})`).matches) return mode;
      }
    }
  } catch {
    /* matchMedia can be missing in embedded browsers */
  }
  return null;
}

export function isStandalone(win: Window = window): boolean {
  if (displayMode(win) !== null) return true;
  try {
    // iOS Safari exposes its own flag for home-screen web apps.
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
