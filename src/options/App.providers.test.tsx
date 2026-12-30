import { render } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEEPL_SETTLED_MS, STORAGE_KEY_SETTINGS } from '~/shared/constants';
import { defaultSettings, type Settings } from '~/shared/settings';

/** A worker that answers like the real one: DeepL is available once it has a key, and rests when that key is refused. */
let settings: Settings = { ...defaultSettings(), providerOrder: ['google', 'deepl'] };
let refused = false;
vi.mock('~/shared/messages', () => ({
  send: vi.fn(async (m: { type: string; payload?: Partial<Settings> }) => {
    if (m.type === 'settings.set') {
      settings = { ...settings, ...m.payload };
      // The real one lets go of the rest once the typing stops.
      if (m.payload?.deeplApiKey ?? m.payload?.deeplPlan) setTimeout(() => (refused = false), DEEPL_SETTLED_MS);
    }
    if (m.type === 'settings.get' || m.type === 'settings.set') return { type: 'settings', payload: settings };
    if (m.type === 'providers.status')
      return {
        type: 'providers',
        payload: settings.providerOrder.map((id) => ({
          id,
          available: id !== 'deepl' || (settings.deeplApiKey !== '' && !refused),
          cooldownLeftSec: id === 'deepl' && refused ? 290 : 0,
        })),
      };
    return { type: 'none' };
  }),
}));
const { App } = await import('./App');

const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

afterEach(() => {
  document.body.textContent = '';
  vi.unstubAllGlobals();
});

/** The page open on its engines, and what it says of DeepL. */
const open = async (storage?: object) => {
  vi.stubGlobal('chrome', { runtime: { getManifest: () => ({ version: '0.0.0' }) }, storage });
  history.replaceState(null, '', '/#providers');
  const root = document.createElement('div');
  document.body.append(root);
  render(<App />, root);
  await settle();
  return { root, deepl: () => [...root.querySelectorAll('li')].find((li) => li.textContent!.includes('DeepL'))!.textContent };
};

describe('the state of an engine after a change', () => {
  it('says DeepL is ready once its key is saved, without a reload', async () => {
    const { root, deepl } = await open();
    expect(deepl()).toContain('Needs a key');

    const key = root.querySelector<HTMLInputElement>('input[aria-label="API key"]')!;
    key.value = 'some-key:fx';
    key.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(deepl()).toContain('Ready');

    // An engine just added has a state too, not an empty place.
    [...root.querySelectorAll('button')].find((b) => b.textContent!.startsWith('+ MyMemory'))!.click();
    await settle();
    expect([...root.querySelectorAll('li')].find((li) => li.textContent!.includes('MyMemory'))!.textContent).toContain('Ready');
    render(null, root);
  });

  // The worker lets go of a refused key's rest a moment after the change: read at once, the state was still the old one.
  it.each([
    ['its refused key is corrected', 'input[aria-label="API key"]', 'right-key:fx', 'input'],
    ['its plan is corrected', 'select[aria-label="Plan"]', 'pro', 'change'],
  ])('says DeepL is ready again once %s', async (_, field, value, event) => {
    settings = { ...settings, deeplApiKey: 'wrong-key:fx', deeplPlan: 'free' };
    refused = true;
    const { root, deepl } = await open();
    expect(deepl()).not.toContain('Ready');
    const el = root.querySelector<HTMLInputElement | HTMLSelectElement>(field)!;
    el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
    await vi.waitFor(() => expect(deepl()).toContain('Ready'), { timeout: DEEPL_SETTLED_MS + 1_000 });
    render(null, root);
  });

  it('says it too when the key was corrected on another page', async () => {
    settings = { ...settings, deeplApiKey: 'wrong-key:fx' };
    refused = true;
    let changed: ((c: Record<string, unknown>, area: string) => void) | undefined;
    const area = { get: async (k: string) => (k === STORAGE_KEY_SETTINGS ? { [k]: settings } : {}), set: async () => undefined };
    const { root, deepl } = await open({
      sync: area, local: area, onChanged: { addListener: (l: typeof changed) => (changed = l), removeListener: () => undefined },
    });
    expect(deepl()).not.toContain('Ready');
    settings = { ...settings, deeplApiKey: 'right-key:fx' };
    setTimeout(() => (refused = false), DEEPL_SETTLED_MS);
    changed!({ [STORAGE_KEY_SETTINGS]: {} }, 'sync');
    await vi.waitFor(() => expect(deepl()).toContain('Ready'), { timeout: DEEPL_SETTLED_MS + 1_000 });
    render(null, root);
    // The page leaves the storage in a deferred cleanup: let it run while the storage is there.
    await new Promise((r) => setTimeout(r, 100));
  });
});
