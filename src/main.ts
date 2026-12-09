/**
 * Startup shell (D20). This module owns the way in:
 *
 *   mobile browser tab   → INSTALL_REQUIRED
 *   installed, portrait  → ROTATE_REQUIRED
 *   installed, landscape → GAME_READY  (desktop browsers are always ready)
 *
 * The renderer, the scene and the hub live in `game.ts`, which is imported only
 * when the device reaches GAME_READY. A mobile browser therefore never builds
 * the hub behind the install screen.
 */

import './styles.css';
import { resolveStartup, type StartupState } from './core/startup';
import {
  isInstalled,
  isMobileDevice,
  isPortraitViewport,
  type BeforeInstallPromptEvent,
} from './pwa';
import { createStartupScreens } from './ui/startup';

const app = document.getElementById('app') as HTMLElement;
if (!app) throw new Error('Missing app surface');

const screens = createStartupScreens();
app.append(screens.install.element, screens.rotate.element);

let state: StartupState | null = null;
let booted = false;

const bootError = document.createElement('section');
bootError.className = 'startup-screen boot-error';
bootError.hidden = true;
bootError.innerHTML =
  '<h1>ProjectGame non si è avviato</h1><p>Ricarica la pagina. Se il problema resta, chiudi e riapri l’app.</p><button type="button">Ricarica</button>';
bootError.querySelector('button')?.addEventListener('click', () => window.location.reload());
app.append(bootError);

function facts() {
  return {
    installed: isInstalled(),
    mobile: isMobileDevice(),
    portrait: isPortraitViewport(),
  };
}

function render(next: StartupState): void {
  app.dataset.startup = next;
  if (next === 'INSTALL_REQUIRED') {
    screens.install.show();
    screens.rotate.hide();
    return;
  }
  if (next === 'ROTATE_REQUIRED') {
    screens.rotate.show();
    screens.install.hide();
    return;
  }
  screens.install.hide();
  screens.rotate.hide();
}

function evaluate(): void {
  // Once the game is running, orientation changes must not unload it or reset
  // the match. The flow gate is an entry rule only.
  if (booted) return;
  const next = resolveStartup(facts());
  if (next === state) return;
  state = next;
  render(next);
  if (next === 'GAME_READY') void boot();
}

async function boot(): Promise<void> {
  if (booted) return;
  booted = true;
  app.dataset.startup = 'GAME_READY';
  bootError.hidden = true;
  try {
    await import('./game');
  } catch (error) {
    console.error('ProjectGame boot failed', error);
    booted = false;
    bootError.hidden = false;
  }
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  screens.install.setPrompt(event as BeforeInstallPromptEvent);
});

window.addEventListener('appinstalled', () => {
  screens.install.setPrompt(null);
  // Only a real browser event reaches this line. The app still decides from the
  // launch mode: an installed tab in portrait goes to the rotate screen.
  evaluate();
});

window.addEventListener('resize', evaluate);
window.addEventListener('orientationchange', () => window.setTimeout(evaluate, 120));
for (const mode of ['standalone', 'minimal-ui', 'window-controls-overlay']) {
  try {
    window.matchMedia(`(display-mode: ${mode})`).addEventListener('change', evaluate);
  } catch {
    /* old browsers expose only addListener */
  }
}

evaluate();

/* ---------------------------------------------------------- app updates */

/*
 * Production-only shell worker. Navigation is network-first, so a new deploy
 * replaces index.html and its hashed assets on the next launch. The worker is
 * re-checked when the app returns to the foreground; the running match is never
 * reloaded from under the player.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        const check = (): void => {
          if (document.visibilityState === 'visible') void registration.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', check);
        window.setInterval(check, 30 * 60 * 1000);
      })
      .catch((error: unknown) => {
        console.warn('Service worker non registrato:', error);
      });
  });
}
