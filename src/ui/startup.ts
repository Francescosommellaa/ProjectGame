/**
 * Entry surfaces (brief §1, §3). No game code is loaded here: these screens are
 * plain DOM and CSS, so a mobile browser tab never downloads the renderer or
 * shows the hub before the app is actually ready.
 *
 * The install screen has exactly one action. The guide it reveals is text and
 * pictures, not a second call to action, and nothing reports success unless the
 * browser fires a real installation event.
 */

import {
  IOS_STEPS,
  MANUAL_STEPS,
  installMode,
  type BeforeInstallPromptEvent,
  type InstallMode,
} from '../pwa';

export interface InstallScreen {
  element: HTMLElement;
  /** The event must come from the browser; there is no simulated prompt. */
  setPrompt(event: BeforeInstallPromptEvent | null): void;
  show(): void;
  hide(): void;
}

export interface RotateScreen {
  element: HTMLElement;
  show(): void;
  hide(): void;
}

export interface StartupScreens {
  install: InstallScreen;
  rotate: RotateScreen;
}

function logo(): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'startup-logo';

  const mark = document.createElement('span');
  mark.className = 'startup-mark';
  mark.setAttribute('aria-hidden', 'true');

  const word = document.createElement('span');
  word.className = 'startup-word';
  word.textContent = 'ProjectGame';

  const tag = document.createElement('span');
  tag.className = 'startup-tag';
  tag.textContent = 'Emberhold · 4v4 tattico';

  wrap.append(mark, word, tag);
  return wrap;
}

function stepList(steps: readonly string[]): HTMLElement {
  const list = document.createElement('ol');
  list.className = 'install-steps';
  steps.forEach((text, index) => {
    const item = document.createElement('li');
    const number = document.createElement('span');
    number.className = 'install-step-index';
    number.textContent = String(index + 1).padStart(2, '0');
    const label = document.createElement('span');
    label.className = 'install-step-text';
    label.textContent = text;
    item.append(number, label);
    list.append(item);
  });
  return list;
}

function shareIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('install-share-icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M12 3v11m0-11l-4 4m4-4l4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.7');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

export function createStartupScreens(): StartupScreens {
  /* ------------------------------------------------------------- install */

  const installElement = document.createElement('section');
  installElement.id = 'installGate';
  installElement.className = 'startup-screen install-gate';
  installElement.hidden = true;
  installElement.setAttribute('aria-label', 'Installa ProjectGame');

  const installArt = document.createElement('div');
  installArt.className = 'install-art';
  installArt.setAttribute('aria-hidden', 'true');
  const artGlow = document.createElement('span');
  artGlow.className = 'install-glow';
  const artRing = document.createElement('span');
  artRing.className = 'install-ring';
  const artRune = document.createElement('span');
  artRune.className = 'install-rune';
  installArt.append(artGlow, artRing, artRune);

  const installBody = document.createElement('div');
  installBody.className = 'install-body';
  installBody.append(logo());

  const installLead = document.createElement('p');
  installLead.className = 'install-lead';
  installLead.textContent = 'Il gioco completo, a tutto schermo, dalla tua Home.';

  const installButton = document.createElement('button');
  installButton.type = 'button';
  installButton.className = 'install-action';
  installButton.textContent = 'Aggiungi alla Home';

  const installHint = document.createElement('p');
  installHint.className = 'install-hint';
  installHint.textContent = 'Nessun account. Nessun download dallo store.';

  const guide = document.createElement('div');
  guide.className = 'install-guide';
  guide.hidden = true;

  const guideTitle = document.createElement('p');
  guideTitle.className = 'install-guide-title';

  const guideHead = document.createElement('div');
  guideHead.className = 'install-guide-head';

  const guideSteps = document.createElement('div');
  guideSteps.className = 'install-guide-steps';

  const guideList = document.createElement('div');
  guideList.className = 'install-guide-list';

  const guideNote = document.createElement('p');
  guideNote.className = 'install-note';

  guide.append(guideTitle, guideHead, guideSteps, guideNote);
  installBody.append(installLead, installButton, installHint, guide);
  installElement.append(installArt, installBody);

  let promptEvent: BeforeInstallPromptEvent | null = null;
  let mode: InstallMode = 'manual';

  function showGuide(next: InstallMode): void {
    guide.hidden = false;
    installHint.hidden = true;
    guideTitle.textContent =
      next === 'ios' ? 'Aggiungi da Safari in tre passaggi' : 'Aggiungi dal menu del browser';
    guideHead.replaceChildren();
    guideSteps.replaceChildren();
    guideList.replaceChildren();
    if (next === 'ios') {
      guideHead.append(shareIcon());
      guideSteps.append(stepList(IOS_STEPS));
      guideNote.textContent =
        'Safari non offre un pulsante di installazione diretto: il passaggio dalla Home è obbligatorio.';
    } else {
      guideSteps.append(stepList(MANUAL_STEPS));
      guideNote.textContent =
        'Questo browser non espone l’installazione diretta. Se il menu non mostra la voce, apri ProjectGame in Chrome, Edge o Safari.';
    }
  }

  installButton.addEventListener('click', () => {
    if (!promptEvent) {
      // No prompt exists on iOS Safari (and on browsers without direct
      // installation): read the platform now, not at page load.
      mode = installMode(false);
      showGuide(mode);
      return;
    }
    const prompt = promptEvent;
    promptEvent = null;
    installButton.disabled = true;
    installButton.textContent = 'Richiesta inviata al browser';
    void prompt
      .prompt()
      .then(() => prompt.userChoice)
      .then((choice) => {
        if (choice.outcome === 'accepted') {
          installHint.hidden = false;
          installHint.textContent = 'Installazione accettata. Apri ProjectGame dalla Home.';
          return;
        }
        promptEvent = prompt;
        installButton.disabled = false;
        installButton.textContent = 'Aggiungi alla Home';
        installHint.hidden = false;
        installHint.textContent = 'Installazione annullata. Puoi riprovare quando vuoi.';
      })
      .catch(() => {
        promptEvent = prompt;
        installButton.disabled = false;
        installButton.textContent = 'Aggiungi alla Home';
      });
  });

  function setPrompt(event: BeforeInstallPromptEvent | null): void {
    promptEvent = event;
    mode = installMode(event !== null);
  }

  /* -------------------------------------------------------------- rotate */

  const rotateElement = document.createElement('section');
  rotateElement.id = 'rotateScreen';
  rotateElement.className = 'startup-screen rotate-screen';
  rotateElement.hidden = true;
  rotateElement.setAttribute('aria-label', 'Ruota il dispositivo');

  const rotateArt = document.createElement('div');
  rotateArt.className = 'rotate-phone';
  rotateArt.setAttribute('aria-hidden', 'true');
  const phoneBody = document.createElement('span');
  phoneBody.className = 'rotate-phone-body';
  const phoneScreen = document.createElement('span');
  phoneScreen.className = 'rotate-phone-screen';
  const phoneArrow = document.createElement('span');
  phoneArrow.className = 'rotate-phone-arrow';
  phoneBody.append(phoneScreen, phoneArrow);
  rotateArt.append(phoneBody);

  const rotateTitle = document.createElement('h1');
  rotateTitle.className = 'rotate-title';
  rotateTitle.textContent = 'Ruota il dispositivo per giocare';

  const rotateHint = document.createElement('p');
  rotateHint.className = 'rotate-hint';
  rotateHint.textContent = 'ProjectGame usa tutto lo schermo in orizzontale.';

  rotateElement.append(rotateArt, rotateTitle, rotateHint);

  return {
    install: {
      element: installElement,
      setPrompt,
      show: () => {
        installElement.hidden = false;
        rotateElement.hidden = true;
      },
      hide: () => {
        installElement.hidden = true;
      },
    },
    rotate: {
      element: rotateElement,
      show: () => {
        rotateElement.hidden = false;
        installElement.hidden = true;
      },
      hide: () => {
        rotateElement.hidden = true;
      },
    },
  };
}
