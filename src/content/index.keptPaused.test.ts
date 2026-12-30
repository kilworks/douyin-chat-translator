import { afterEach, expect, it, vi } from 'vitest';
import { defaultSettings } from '~/shared/settings';
import { messageRow, douyinChat } from './douyinFixtures';

/**
 * A live left to start on demand is not translated, yet its chat is still read so that starting it
 * picks up the lines on screen. A deleted message there must not be drawn back: the extension is idle.
 */
const manual = { ...defaultSettings(), enabled: true, keepDeleted: true, startMode: 'manual' as const };
vi.mock('~/shared/settingsClient', () => ({
  fetchSettings: () => Promise.resolve(manual),
  patchSettings: () => Promise.resolve(manual),
  watchSettings: () => () => undefined,
}));

const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('keeps nothing on a live that was not started', async () => {
  vi.stubGlobal('chrome', {
    runtime: { id: 'kt', onMessage: { addListener: () => undefined }, getURL: (p: string) => p, sendMessage: () => Promise.resolve(undefined) },
  });
  history.replaceState(null, '', '/kt_garde');
  document.body.innerHTML = douyinChat(messageRow('uno', 'ana') + messageRow('hola amigos', 'bob') + messageRow('tres', 'eve'));
  await import('./index');
  await wait(50);
  document.querySelectorAll('[data-index]')[1]!.remove();
  await wait(20);
  expect(document.querySelector('.kt-kept')).toBeNull();
  vi.unstubAllGlobals();
  await wait(600);
});
