import { afterEach, expect, it, vi } from 'vitest';
import { defaultSettings, type Settings } from '~/shared/settings';
import { mentionRow, messageRow, douyinChat, roomMessage } from './douyinFixtures';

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

it('writes the label of a kept line and the preview of a message again in the interface language just chosen', async () => {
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
  const { mountComposePreview } = await import('./composeUi');
  mountComposePreview(document.body.appendChild(document.createElement('textarea')), 'de', { onInsert: () => undefined });
  apply({ ...on, uiLang: 'fr' });
  await wait(20);
  expect(document.querySelector('.kt-compose')?.getAttribute('lang')).toBe('fr');
  expect(document.querySelector('.kt-kept-mark')?.textContent).toBe('Supprimé');
  expect(document.querySelector('.kt-kept-text')?.textContent).toBe('hola');
  apply({ ...on, uiLang: 'en' });
  await wait(20);
  expect(document.querySelector('.kt-kept-mark')?.textContent).toBe('Deleted');
  vi.unstubAllGlobals();
  await wait(600);
});

it('drops the words of a language left before they came', async () => {
  vi.resetModules();
  const replies = new Map<string, (words: string) => void>();
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'kt',
      onMessage: { addListener: () => undefined },
      getURL: (p: string) => p,
      sendMessage: (m: { type: string; locale?: string }, reply?: (r: unknown) => void) => {
        if (m.type === 'i18n.chat') replies.set(m.locale!, (keptDeleted) => reply?.({ type: 'i18n.chat', payload: { keptDeleted } }));
        else reply?.(undefined);
        return Promise.resolve(undefined);
      },
    },
  });
  history.replaceState(null, '', '/kt_garde');
  document.body.innerHTML = '<div id="chat"><div class="kt-kept"><span class="kt-kept-mark">Deleted</span></div></div>';
  await import('./index');
  await wait(50);
  const mark = () => {
    const el = document.querySelector<HTMLElement>('.kt-kept-mark')!;
    return [el.lang, el.textContent];
  };
  apply({ ...on, uiLang: 'fr' });
  apply({ ...on, uiLang: 'en' });
  replies.get('fr')!('Supprimé');
  await wait(20);
  expect(mark()).toEqual(['en', 'Deleted']);
  apply({ ...on, uiLang: 'fr' });
  apply({ ...on, uiLang: 'de' });
  replies.get('de')!('Gelöscht');
  replies.get('fr')!('Supprimé');
  await wait(20);
  expect(mark()).toEqual(['de', 'Gelöscht']);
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

it('keeps a line right after a notice of the site, under that notice', async () => {
  await open(chat(row('ana', 'uno'), row('bob', '关注了'), row('eve', 'tres'), roomMessage('欢迎来到直播间'), row('leo', 'cinco'), row('mia', 'seis')));
  const rows = rowsOf();
  rows[2]!.remove();
  rows[4]!.remove();
  await wait(20);
  expect(words()).toEqual(['tres', 'cinco']);
  expect(rows[1]!.querySelector('.kt-kept-text')?.textContent).toBe('tres');
  expect(rows[3]!.querySelector('.kt-kept-text')?.textContent).toBe('cinco');
  vi.unstubAllGlobals();
  await wait(600);
});

it('does not bring back a line of a blocked user or with a blocked word', async () => {
  await open(chat(row('ana', 'uno'), row('Foo-Bar', 'dos'), row('eve', 'tres malo'), mentionRow('cuatro', 'ana', 'leo'), row('mia', 'cinco')));
  const blocking = { ...on, blockedKeywords: ['malo'], blacklistUsers: ['foo-bar'], hideBlockedUsers: true };
  apply(blocking);
  await wait(20);
  const rows = rowsOf();
  for (const i of [1, 2, 3]) rows[i]!.remove();
  await wait(20);
  expect(words()).toEqual(['cuatro']);
  vi.unstubAllGlobals();
  await wait(600);
});

it('hides a line already kept once its author or one of its words is blocked, and shows it again after', async () => {
  await open(chat(row('ana', 'uno'), row('Foo-Bar', 'dos'), row('eve', 'tres malo'), row('mia', 'cuatro')));
  const rows = rowsOf();
  rows[1]!.remove();
  rows[2]!.remove();
  await wait(20);
  const shown = () => [...document.querySelectorAll<HTMLElement>('.kt-kept')].filter((b) => b.style.display !== 'none').length;
  expect(shown()).toBe(2);
  apply({ ...on, blacklistUsers: ['foo-bar'], hideBlockedUsers: true });
  expect(words()).toEqual(['tres malo']);
  apply({ ...on, blockedKeywords: ['malo'] });
  expect(words()).toEqual(['dos']);
  apply(on);
  expect(shown()).toBe(2);
  vi.unstubAllGlobals();
  await wait(600);
});

it('empties everything when the live changes, even in a list that stays on the page, and keeps on there', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres'), row('leo', 'cuatro'), row('mia', 'cinco')));
  rowsOf()[1]!.remove();
  await wait(20);
  expect(words()).toEqual(['dos']);
  history.replaceState(null, '', '/kt_autre');
  await wait(700);
  expect(document.querySelector('.kt-kept')).toBeNull();
  rowsOf()[1]!.remove();
  await wait(20);
  expect(words()).toEqual(['tres']);
  vi.unstubAllGlobals();
  await wait(600);
});

it('takes the blocks away when the option is turned off, and keeps nothing after', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos'), row('eve', 'tres'), row('leo', 'cuatro')));
  rowsOf()[1]!.remove();
  await wait(20);
  expect(words()).toEqual(['dos']);
  apply({ ...on, keepDeleted: false });
  expect(document.querySelector('.kt-kept')).toBeNull();
  rowsOf()[1]!.remove();
  await wait(20);
  expect(document.querySelector('.kt-kept')).toBeNull();
  vi.unstubAllGlobals();
  await wait(600);
});

it('writes the lines again once the words of the new interface language are here', async () => {
  await open(chat(row('ana', 'uno'), row('bob', 'dos')));
  let answer: () => void = () => undefined;
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'kt',
      onMessage: { addListener: () => undefined },
      getURL: (p: string) => p,
      sendMessage: (m: { type: string }, reply?: (r: unknown) => void) => {
        if (m.type === 'i18n.chat') answer = () => reply?.({ type: 'i18n.chat', payload: {} });
        else reply?.(undefined);
        return Promise.resolve(undefined);
      },
    },
  });
  apply({ ...on, uiLang: 'fr' });
  await wait(20);
  for (const el of rowsOf()) el.setAttribute('data-kt-id', 'drawn in the old words');
  await wait(20);
  expect(rowsOf().map((el) => el.getAttribute('data-kt-id'))).toEqual(['drawn in the old words', 'drawn in the old words']);
  answer();
  await wait(20);
  expect(rowsOf().map((el) => el.getAttribute('data-kt-id'))).not.toContain('drawn in the old words');
  vi.unstubAllGlobals();
  await wait(600);
});
