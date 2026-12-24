import { afterEach, expect, it, vi } from 'vitest';
import { defaultSettings, type Settings } from '~/shared/settings';
import { messageRow, douyinChat } from './douyinFixtures';

/** Translation turned off: nobody watches the rows any more, so a recycled one would show another author's deleted line. */
let apply: (next: Settings) => void = () => undefined;
const on = { ...defaultSettings(), enabled: true, keepDeleted: true };
vi.mock('~/shared/settingsClient', () => ({
  fetchSettings: () => Promise.resolve(on),
  patchSettings: () => Promise.resolve(on),
  watchSettings: (cb: (next: Settings) => void) => {
    apply = cb;
    return () => undefined;
  },
}));

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('takes the kept lines away when translation is turned off', async () => {
  vi.stubGlobal('chrome', {
    runtime: { id: 'kt', onMessage: { addListener: () => undefined }, getURL: (p: string) => p, sendMessage: () => Promise.resolve(undefined) },
  });
  history.replaceState(null, '', '/kt_garde');
  document.body.innerHTML = '<div id="chat"><div class="kt-kept">hola</div></div>';
  await import('./index');
  await wait(50);
  apply({ ...on, targetLang: 'de' });
  expect(document.querySelector('.kt-kept')).not.toBeNull();
  apply({ ...on, enabled: false });
  expect(document.querySelector('.kt-kept')).toBeNull();
  // Let the route poll see the copy is gone before the environment is torn down.
  vi.unstubAllGlobals();
  await wait(600);
});

it('writes the label of a kept line again in the interface language just chosen', async () => {
  vi.resetModules();
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'kt',
      onMessage: { addListener: () => undefined },
      getURL: (p: string) => p,
      sendMessage: (m: { type: string }, reply?: (r: unknown) => void) => {
        reply?.(m.type === 'i18n.chat' ? { type: 'i18n.chat', payload: { keptDeleted: 'Supprimé' } } : undefined);
        return Promise.resolve(undefined);
      },
    },
  });
  history.replaceState(null, '', '/kt_garde');
  document.body.innerHTML =
    '<div id="chat"><div class="kt-kept"><span class="kt-kept-mark">Deleted</span><span class="kt-kept-text">hola</span></div></div>';
  await import('./index');
  await wait(50);
  apply({ ...on, uiLang: 'fr' });
  await wait(20);
  expect(document.querySelector('.kt-kept-mark')?.textContent).toBe('Supprimé');
  expect(document.querySelector('.kt-kept-text')?.textContent).toBe('hola');
  apply({ ...on, uiLang: 'en' });
  await wait(20);
  expect(document.querySelector('.kt-kept-mark')?.textContent).toBe('Deleted');
  vi.unstubAllGlobals();
  await wait(600);
});

const row = (user: string, text: string): string => messageRow(text, user);
const chat = (...rows: string[]): string => douyinChat(rows.join(''));
const rowsOf = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[data-index]')];
const open = async (html: string): Promise<void> => {
  vi.resetModules();
  vi.stubGlobal('chrome', {
    runtime: { id: 'kt', onMessage: { addListener: () => undefined }, getURL: (p: string) => p, sendMessage: () => Promise.resolve(undefined) },
  });
  history.replaceState(null, '', '/kt_garde');
  document.body.innerHTML = html;
  await import('./index');
  await wait(50);
};
const words = (): (string | null)[] =>
  [...document.querySelectorAll<HTMLElement>('.kt-kept')].filter((b) => !b.closest('[style*="none"]')).map((b) => b.querySelector('.kt-kept-text')!.textContent);

it('keeps a line under one that was on screen before the option was turned on, through a change of style', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'hola amigos'), row('eve', 'tres')));
  apply({ ...on, keepDeleted: false });
  apply(on);
  await wait(20);
  rowsOf()[1]!.remove();
  await wait(20);
  expect(words()).toEqual(['hola amigos']);
  apply({ ...on, displayStyle: 'inline' });
  await wait(20);
  expect(words()).toEqual(['hola amigos']);
  vi.unstubAllGlobals();
  await wait(600);
});

it('still shows a line kept under one that a blocked word hides afterwards', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres'), row('leo', 'cuatro')));
  rowsOf()[2]!.remove();
  await wait(20);
  expect(words()).toEqual(['tres']);
  apply({ ...on, blockedKeywords: ['dos'] });
  expect(rowsOf()[1]!.style.display).toBe('none');
  expect(words()).toEqual(['tres']);
  vi.unstubAllGlobals();
  await wait(600);
});

it('keeps nothing for a line the site draws again right after the old one', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres')));
  const old = rowsOf()[1]!;
  old.insertAdjacentHTML('afterend', row('bob', 'dos'));
  old.remove();
  await wait(20);
  expect(words()).toEqual([]);
  vi.unstubAllGlobals();
  await wait(600);
});

it('takes no line for deleted when the virtual list stops drawing it, at the top or at the bottom', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres'), row('leo', 'cuatro')));
  rowsOf()[0]!.remove();
  rowsOf()[2]!.remove();
  await wait(20);
  expect(words()).toEqual([]);
  vi.unstubAllGlobals();
  await wait(600);
});

it('keeps nothing for the oldest line trimmed from the top, nor for a chat that is emptied', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres')));
  rowsOf()[0]!.remove();
  await wait(20);
  expect(words()).toEqual([]);
  for (const el of rowsOf()) el.remove();
  await wait(20);
  expect(words()).toEqual([]);
  vi.unstubAllGlobals();
  await wait(600);
});
