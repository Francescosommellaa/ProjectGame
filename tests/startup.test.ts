import { describe, expect, it } from 'vitest';
import { isReadyForHub, resolveStartup, type StartupFacts } from '../src/core/startup';

const facts = (overrides: Partial<StartupFacts> = {}): StartupFacts => ({
  installed: false,
  mobile: true,
  portrait: false,
  ...overrides,
});

describe('startup flow', () => {
  it('sends a mobile browser tab to the install screen, never the hub', () => {
    expect(resolveStartup(facts())).toBe('INSTALL_REQUIRED');
    expect(resolveStartup(facts({ installed: true }))).toBe('GAME_READY');
  });

  it('asks an installed portrait app to rotate and admits landscape directly', () => {
    expect(resolveStartup(facts({ installed: true, portrait: true }))).toBe('ROTATE_REQUIRED');
    expect(resolveStartup(facts({ installed: true, portrait: true, mobile: false }))).toBe('GAME_READY');
    expect(isReadyForHub('ROTATE_REQUIRED')).toBe(false);
    expect(isReadyForHub('GAME_READY')).toBe(true);
  });

  it('keeps a desktop test path without a public mobile bypass', () => {
    const desktop = resolveStartup({ installed: false, mobile: false, portrait: true });
    expect(desktop).toBe('GAME_READY');
    // The desktop exception is the device class, not a URL flag.
    expect(resolveStartup(facts({ installed: false, mobile: true }))).toBe('INSTALL_REQUIRED');
  });
});
