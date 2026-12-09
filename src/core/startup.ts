/**
 * Startup flow (D20). The game has exactly three entry states:
 *
 * INSTALL_REQUIRED  mobile browser tab, app not installed
 * ROTATE_REQUIRED   installed app held in portrait
 * GAME_READY         installed app in landscape, or a desktop browser
 *
 * The renderer and the hub are created only in GAME_READY. The resolver is
 * pure so the same rule runs on every client and can be tested without a DOM.
 */

export type StartupState = 'INSTALL_REQUIRED' | 'ROTATE_REQUIRED' | 'GAME_READY';

export interface StartupFacts {
  /** Running as an installed app: standalone display mode or iOS flag. */
  installed: boolean;
  /** A mobile browser, not a desktop browser. */
  mobile: boolean;
  /** The viewport is taller than it is wide. */
  portrait: boolean;
}

export function resolveStartup(facts: StartupFacts): StartupState {
  // Desktop is a supported platform and has no home screen. It is never asked
  // to install: the install gate exists only for a mobile browser tab.
  if (!facts.mobile) return 'GAME_READY';
  if (!facts.installed) return 'INSTALL_REQUIRED';
  if (facts.portrait) return 'ROTATE_REQUIRED';
  return 'GAME_READY';
}

/** A landscape launch is the only one that can enter the hub directly. */
export function isReadyForHub(state: StartupState): boolean {
  return state === 'GAME_READY';
}
