/**
 * Character bench (§5): sex, build, face, hair, tone, colours, facial blend
 * shapes and inspection rotation. Every control rebuilds real geometry; none of
 * it touches simulation stats.
 */

import {
  BUILDS,
  BUILD_LABELS,
  EYE_COLORS,
  FACES,
  HAIR_BY_SEX,
  HAIR_COLORS,
  HAIR_LABELS,
  SEXES,
  SEX_LABELS,
  SKIN_TONES,
  type Build,
  type CharacterOptions,
  type FaceId,
  type HairId,
  type Sex,
} from '../character/anatomy';
import { createFocusTrap, type FocusTrap } from './focusTrap';

export interface CharacterLab {
  element: HTMLElement;
  setOpen(open: boolean, restoreFocusTo?: HTMLElement | null): void;
  isOpen(): boolean;
  setReadout(text: string): void;
  sync(options: CharacterOptions): void;
}

interface LabCallbacks {
  onChange(options: CharacterOptions): void;
  onRotate(degrees: number): void;
  /** The ✕ must travel through the shell so it can re-enable input and the hub. */
  onClose?(): void;
}

const clone = (options: CharacterOptions): CharacterOptions => ({
  ...options,
  morphs: { ...options.morphs },
});

export function createLaboratory(initial: CharacterOptions, callbacks: LabCallbacks): CharacterLab {
  let options = clone(initial);
  let open = false;
  let readout = '';
  let restoreFocus: HTMLElement | null = null;

  const element = document.createElement('aside');
  element.id = 'lab';
  element.className = 'lab';
  element.hidden = true;
  element.tabIndex = -1;
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', 'Banco personaggio');
  const focusTrap: FocusTrap = createFocusTrap(element);

  const head = document.createElement('div');
  head.className = 'lab-head';
  const title = document.createElement('h2');
  title.className = 'lab-title';
  title.textContent = 'Banco personaggio';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'lab-close';
  close.setAttribute('aria-label', 'Chiudi banco personaggio');
  close.textContent = '✕';
  close.addEventListener('click', () => {
    if (callbacks.onClose) callbacks.onClose();
    else setOpen(false);
  });
  head.append(title, close);

  const body = document.createElement('div');
  body.className = 'lab-body';
  element.append(head, body);

  function emit(): void {
    callbacks.onChange(clone(options));
  }

  function group(label: string, children: HTMLElement[]): HTMLElement {
    const wrapper = document.createElement('div');
    wrapper.className = 'lab-group';
    const caption = document.createElement('span');
    caption.className = 'lab-label';
    caption.textContent = label;
    wrapper.append(caption, ...children);
    return wrapper;
  }

  function segmented<T extends string>(
    items: readonly { id: T; label: string }[],
    current: T,
    onPick: (id: T) => void,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'seg';
    for (const item of items) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.label;
      button.setAttribute('aria-pressed', String(item.id === current));
      button.addEventListener('click', () => onPick(item.id));
      row.append(button);
    }
    return row;
  }

  function swatches(
    colors: readonly string[],
    current: string,
    onPick: (color: string) => void,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'swatches';
    for (const color of colors) {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.background = color;
      button.setAttribute('aria-label', color);
      button.setAttribute('aria-pressed', String(color.toLowerCase() === current.toLowerCase()));
      button.addEventListener('click', () => onPick(color));
      row.append(button);
    }
    return row;
  }

  function slider(
    label: string,
    value: number,
    onInput: (value: number) => void,
  ): HTMLElement {
    const row = document.createElement('div');
    row.className = 'slider-row';
    const caption = document.createElement('span');
    caption.className = 'lab-label';
    caption.style.marginBottom = '0';
    caption.textContent = label;
    const output = document.createElement('output');
    output.textContent = String(Math.round(value * 100));
    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    input.step = '1';
    input.value = String(Math.round(value * 100));
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => {
      output.textContent = input.value;
      onInput(Number(input.value) / 100);
    });
    row.append(caption, output);
    const holder = document.createElement('div');
    holder.append(row, input);
    return holder;
  }

  function render(): void {
    body.replaceChildren();

    body.append(
      group(
        'Sesso',
        [segmented<Sex>(
          SEXES.map((sex) => ({ id: sex, label: SEX_LABELS[sex] })),
          options.sex,
          (sex) => {
            options.sex = sex;
            const allowed = HAIR_BY_SEX[sex];
            if (!allowed.includes(options.hair)) options.hair = allowed[0];
            emit();
            render();
          },
        )],
      ),
      group(
        'Corporatura',
        [segmented<Build>(
          BUILDS.map((build) => ({ id: build, label: BUILD_LABELS[build] })),
          options.build,
          (build) => {
            options.build = build;
            emit();
            render();
          },
        )],
      ),
      group(
        'Volto',
        [segmented<FaceId>(
          FACES.map((face, index) => ({ id: face, label: `Volto ${index + 1}` })),
          options.face,
          (face) => {
            options.face = face;
            emit();
            render();
          },
        )],
      ),
      group(
        'Capelli',
        [segmented<HairId>(
          HAIR_BY_SEX[options.sex].map((hair) => ({ id: hair, label: HAIR_LABELS[hair] })),
          options.hair,
          (hair) => {
            options.hair = hair;
            emit();
            render();
          },
        )],
      ),
      group('Carnagione', [
        swatches(SKIN_TONES, options.skin, (skin) => {
          options.skin = skin;
          emit();
          render();
        }),
      ]),
      group('Colore capelli', [
        swatches(HAIR_COLORS, options.hairColor, (hairColor) => {
          options.hairColor = hairColor;
          emit();
          render();
        }),
      ]),
      group('Colore occhi', [
        swatches(EYE_COLORS, options.eyeColor, (eyeColor) => {
          options.eyeColor = eyeColor;
          emit();
          render();
        }),
      ]),
      group('Blend shape volto', [
        slider('Mandibola', options.morphs.jaw, (value) => {
          options.morphs.jaw = value;
          emit();
        }),
        slider('Zigomi', options.morphs.cheek, (value) => {
          options.morphs.cheek = value;
          emit();
        }),
        slider('Sopracciglia', options.morphs.brow, (value) => {
          options.morphs.brow = value;
          emit();
        }),
      ]),
      group('Ispezione', [
        slider('Rotazione', 0, (value) => callbacks.onRotate(value * 360)),
      ]),
    );

    const actions = document.createElement('div');
    actions.className = 'lab-actions';

    const random = document.createElement('button');
    random.type = 'button';
    random.textContent = 'Casuale';
    random.addEventListener('click', () => {
      const sexes = SEXES;
      const sex = sexes[Math.floor(Math.random() * sexes.length)] as Sex;
      const hairs = HAIR_BY_SEX[sex];
      options = {
        sex,
        build: BUILDS[Math.floor(Math.random() * BUILDS.length)] as Build,
        face: FACES[Math.floor(Math.random() * FACES.length)] as FaceId,
        hair: hairs[Math.floor(Math.random() * hairs.length)] as HairId,
        skin: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)] as string,
        hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)] as string,
        eyeColor: EYE_COLORS[Math.floor(Math.random() * EYE_COLORS.length)] as string,
        morphs: {
          jaw: Number(Math.random().toFixed(2)),
          cheek: Number(Math.random().toFixed(2)),
          brow: Number(Math.random().toFixed(2)),
        },
      };
      callbacks.onRotate(360);
      emit();
      render();
    });

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'primary';
    reset.textContent = 'Reset';
    reset.addEventListener('click', () => {
      options = clone(initial);
      callbacks.onRotate(0);
      emit();
      render();
    });

    actions.append(random, reset);

    const readoutElement = document.createElement('div');
    readoutElement.className = 'lab-readout';
    readoutElement.textContent = readout;

    body.append(actions, readoutElement);
  }

  function setOpen(next: boolean, restoreFocusTo: HTMLElement | null = null): void {
    if (next) {
      if (restoreFocusTo instanceof HTMLElement) restoreFocus = restoreFocusTo;
      else if (!restoreFocus && document.activeElement instanceof HTMLElement) restoreFocus = document.activeElement;
      if (!open) {
        open = true;
        element.hidden = false;
        render();
        focusTrap.activate();
      }
    } else if (open) {
      focusTrap.deactivate();
      open = false;
      element.hidden = true;
      const target = restoreFocus;
      restoreFocus = null;
      target?.focus();
      window.setTimeout(() => {
        target?.focus();
      }, 0);
    }
    const toggle = document.getElementById('labToggle');
    toggle?.setAttribute('aria-expanded', String(open));
  }

  render();

  return {
    element,
    setOpen,
    isOpen: () => open,
    setReadout(text: string): void {
      readout = text;
      const target = element.querySelector('.lab-readout');
      if (target) target.textContent = text;
    },
    sync(next: CharacterOptions): void {
      options = clone(next);
      if (open) render();
    },
  };
}
