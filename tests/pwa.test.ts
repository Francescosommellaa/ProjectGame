import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PWA_DISPLAY_MODES, displayMode, isStandalone } from '../src/pwa';

interface FakeWindow {
  matchMedia(query: string): { matches: boolean };
  navigator: { standalone?: boolean };
}

function fakeWindow(modes: string[], iosStandalone?: boolean): Window {
  const fake: FakeWindow = {
    matchMedia(query: string) {
      return { matches: modes.some((mode) => query.includes(`(display-mode: ${mode})`)) };
    },
    navigator: { standalone: iosStandalone },
  };
  return fake as unknown as Window;
}

const root = process.cwd();

describe('installable app detection', () => {
  it('recognises the fullscreen mode the manifest asks for', () => {
    // The regression: the manifest launched in fullscreen, the gate only looked
    // at standalone, so the installed app refused to play.
    expect(displayMode(fakeWindow(['fullscreen']))).toBe('fullscreen');
    expect(isStandalone(fakeWindow(['fullscreen']))).toBe(true);
  });

  it('recognises standalone, window-controls-overlay and iOS home screen', () => {
    expect(isStandalone(fakeWindow(['standalone']))).toBe(true);
    expect(isStandalone(fakeWindow(['window-controls-overlay']))).toBe(true);
    expect(isStandalone(fakeWindow([], true))).toBe(true);
    for (const mode of ['standalone', 'fullscreen', 'window-controls-overlay']) {
      expect(PWA_DISPLAY_MODES).toContain(mode);
    }
  });

  it('keeps a normal browser tab out of the play gate', () => {
    expect(displayMode(fakeWindow([]))).toBeNull();
    expect(isStandalone(fakeWindow([]))).toBe(false);
    expect(isStandalone(fakeWindow([], false))).toBe(false);
  });
});

describe('installability contract', () => {
  const manifest = JSON.parse(
    readFileSync(join(root, 'public/manifest.webmanifest'), 'utf8'),
  ) as {
    display?: string;
    display_override?: string[];
    start_url?: string;
    scope?: string;
    orientation?: string;
    icons?: { src: string; sizes: string; type: string; purpose?: string }[];
  };
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'src/styles.css'), 'utf8');

  it('declares a fullscreen landscape app that can also fall back to standalone', () => {
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.display_override).toContain('fullscreen');
    expect(manifest.display_override).toContain('standalone');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
  });

  it('ships the icons Chrome needs to offer installation', () => {
    const icons = manifest.icons ?? [];
    const at = (size: string, purpose: string) =>
      icons.find((icon) => icon.sizes === size && (icon.purpose ?? 'any') === purpose);
    for (const [size, purpose] of [
      ['192x192', 'any'],
      ['512x512', 'any'],
      ['512x512', 'maskable'],
    ] as const) {
      const icon = at(size, purpose);
      expect(icon, `${size} ${purpose}`).toBeTruthy();
      if (!icon) continue;
      expect(icon.type).toBe('image/png');
      const file = join(root, 'public', icon.src.replace(/^\//, ''));
      expect(existsSync(file), icon.src).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1000);
    }
  });

  it('wires the home-screen meta tags, the safe area and a service worker', () => {
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('apple-touch-icon');
    expect(html).toContain('rel="manifest"');
    expect(css).toContain('env(safe-area-inset-top');
    expect(existsSync(join(root, 'public/sw.js'))).toBe(true);
    const worker = readFileSync(join(root, 'public/sw.js'), 'utf8');
    expect(worker).toContain("addEventListener('fetch'");
    expect(worker).toContain("addEventListener('install'");
  });
});
