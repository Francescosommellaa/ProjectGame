/**
 * Focus containment for the Controlli and Personaggio panels.
 *
 * The panels are not native <dialog> elements, so Tab/Shift+Tab and stray
 * focus changes are kept inside them while they are open. The trap is only
 * active while a panel is open and never touches keyboard events other than
 * Tab, so WASD, Space and the rest of the game input remain untouched.
 */

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

export interface FocusTrap {
  activate(): void;
  deactivate(): void;
}

function focusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0,
  );
}

export function createFocusTrap(container: HTMLElement): FocusTrap {
  let active = false;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!active || event.key !== 'Tab') return;

    const elements = focusableElements(container);
    if (elements.length === 0) {
      event.preventDefault();
      container.focus();
      return;
    }

    const first = elements[0];
    const last = elements[elements.length - 1];
    const current = document.activeElement;

    if (event.shiftKey) {
      if (current === first || !container.contains(current)) {
        event.preventDefault();
        last.focus();
      }
    } else if (current === last || !container.contains(current)) {
      event.preventDefault();
      first.focus();
    }
  };

  const onFocusIn = (event: FocusEvent): void => {
    if (!active) return;
    const target = event.target as Node | null;
    if (target && !container.contains(target)) {
      const first = focusableElements(container)[0];
      if (first) first.focus();
      else container.focus();
    }
  };

  return {
    activate(): void {
      if (active) return;
      active = true;
      document.addEventListener('keydown', onKeyDown, true);
      document.addEventListener('focusin', onFocusIn, true);
      window.setTimeout(() => {
        const first = focusableElements(container)[0];
        if (first) first.focus();
        else container.focus();
      }, 0);
    },
    deactivate(): void {
      if (!active) return;
      active = false;
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
    },
  };
}
