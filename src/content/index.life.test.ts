import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings, type Settings } from '~/shared/settings';
import { douyinChat, messageRow } from './douyinFixtures';
import { pickInjectionTarget } from './selectors';

/**
 * What the content script does with a tab nobody is looking at, a copy that was
 * replaced, and a page with no chat on it. Same harness as index.relais.test.ts.
 */

const recues: string[] = [];
let nom = '';
let enPause: string[] = [];
let demarrage: Settings['startMode'] = defaultSettings().startMode;
let annoncer: (s: Settings) => void = () => undefined;
let ecoute: (m: { type: string }, from: unknown, reply: (r: unknown) => void) => unknown = () => undefined;
const reglages = (): Settings => ({ ...defaultSettings(), enabled: true, pausedChannels: enPause, startMode: demarrage });

vi.mock('~/shared/settingsClient', () => ({
  fetchSettings: () => Promise.resolve(reglages()),
  patchSettings: () => Promise.resolve(defaultSettings()),
  watchSettings: (cb: (s: Settings) => void) => {
    annoncer = cb;
    return () => undefined;
  },
}));
vi.mock('./pipeline', () => ({
  TranslationPipeline: class {
    private readonly copie = nom;
    setChannelLang(): void {}
    updateSettings(): void {}
    resetLangBlocked(): void {}
    reapplyBlocked(): void {}
    onWordlessRow(): void {}
    dispose(): void {}
    recentDecisions(): unknown[] {
      return [];
    }
    onDomMessage(m: { text: string }): Promise<void> {
      recues.push(`${this.copie}:${m.text}`);
      return Promise.resolve();
    }
  },
}));

const rangee = (texte: string, i: number): string => messageRow(texte, `pseudo${i}`);
const liste = (): Element => document.querySelector('.webcast-chatroom___list')!;
const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function injecter(copie: string): Promise<void> {
  nom = copie;
  vi.resetModules();
  await import('./index');
  await attendre(50);
}

function page(chemin: string): void {
  vi.stubGlobal('chrome', {
    runtime: { id: 'kt', onMessage: { addListener: (fn: typeof ecoute) => void (ecoute = fn) }, getURL: (p: string) => p },
  });
  history.replaceState(null, '', chemin);
  document.body.innerHTML = douyinChat(rangee('hola amigo que tal', 0));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  recues.length = 0;
  enPause = [];
  demarrage = defaultSettings().startMode;
  sessionStorage.clear();
  history.replaceState(null, '', '/');
});

describe('a tab that is hidden and paused', () => {
  it('stops reading the chat, and takes in what came meanwhile when it is shown again', async () => {
    page('/kt_cache');
    await injecter('a');
    recues.length = 0;
    const masque = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    liste().insertAdjacentHTML('beforeend', rangee('une ligne pendant que l onglet dort', 1));
    await attendre(60);
    expect(recues, 'the observer is disconnected while hidden').toEqual([]);

    masque.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    await attendre(60);
    expect(recues.filter((r) => r.includes('une ligne pendant que l onglet dort')), 'read once, not by the reset then by the retry').toHaveLength(1);
  });
});

const chat = (v: string): string => `/${v}`;
const aller = (v: string): void => {
  history.replaceState(null, '', chat(v));
  dispatchEvent(new PopStateEvent('popstate'));
};

describe('a live opened while it is paused', () => {
  it('is not read, and gives the lines on screen when it is resumed', async () => {
    enPause = ['kt_pause'];
    page(chat('kt_pause'));
    await injecter('p');
    const lues = (): string[] => recues.filter((r) => r.startsWith('p:'));
    expect(lues(), 'nothing reads a paused chat').toEqual([]);

    enPause = [];
    annoncer(reglages());
    await attendre(60);
    expect(lues()).toEqual(['p:hola amigo que tal']);
  });
});

describe('a live waiting for a manual start', () => {
  it('translates the lines already on screen once it is started', async () => {
    demarrage = 'manual';
    page(chat('kt_manuel'));
    await injecter('m');
    const lues = (): string[] => recues.filter((r) => r.startsWith('m:'));
    expect(lues(), 'nothing reads a chat that waits').toEqual([]);

    let reponse: unknown;
    ecoute({ type: 'start.set' }, {}, (r) => (reponse = r));
    await attendre(60);
    expect(reponse).toEqual({ waiting: false });
    expect(lues()).toEqual(['m:hola amigo que tal']);
  });
});

describe('going from a live that is on to a paused one', () => {
  it('leaves the paused chat unread until it is resumed', async () => {
    enPause = ['kt_pause'];
    page(chat('kt_actif'));
    await injecter('q');
    history.replaceState(null, '', chat('kt_pause'));
    recues.length = 0;
    // The new chat's first line comes before the address poll.
    liste().innerHTML = rangee('buenas noches a todos', 5) + rangee('que buena partida', 6);
    await attendre(60);
    const lues = (): string[] => recues.filter((x) => x.startsWith('q:'));
    expect(lues()).toEqual([]);

    enPause = [];
    annoncer(reglages());
    await attendre(60);
    expect(lues()).toEqual(['q:buenas noches a todos', 'q:que buena partida']);
  });
});

describe('leaving a paused live for one that is on', () => {
  it('follows the address and reads the chat of the new one', async () => {
    enPause = ['kt_pause'];
    page(chat('kt_pause'));
    await injecter('r');
    aller('kt_actif');
    liste().innerHTML = rangee('bonsoir tout le monde', 7);
    await attendre(60);
    expect(recues.filter((x) => x.startsWith('r:'))).toContain('r:bonsoir tout le monde');
  });
});

describe('a setting changed when the page is already on a paused live', () => {
  it('leaves the paused chat unread, and gives its lines once resumed', async () => {
    enPause = ['kt_pause'];
    page(chat('kt_actif'));
    await injecter('oo');
    history.replaceState(null, '', chat('kt_pause'));
    liste().innerHTML = rangee('buenas noches a todos', 5);
    // Before the observer and the address poll: the redraw is the first to meet the new line.
    annoncer({ ...reglages(), displayStyle: 'inline' });
    await attendre(60);
    recues.length = 0;
    enPause = [];
    annoncer({ ...reglages(), displayStyle: 'inline' });
    await attendre(60);
    expect(recues.filter((x) => x.startsWith('oo:'))).toEqual(['oo:buenas noches a todos']);
  });
});

describe('a line of the channel before, on screen when the page is already on a paused one', () => {
  /** What the paused channel gives once resumed. */
  const reprendre = async (copie: string, over: Partial<Settings> = {}): Promise<string[]> => {
    recues.length = 0;
    enPause = [];
    annoncer({ ...reglages(), ...over });
    await attendre(60);
    return recues.filter((x) => x.startsWith(`${copie}:`));
  };

  it.each<[string, string, Partial<Settings>]>([
    ['oq', 'a display setting', { displayStyle: 'inline' }],
    ['or', 'a blocked word', { blockedKeywords: ['zzz'] }],
  ])('stays its own (%s, %s changed before the address poll)', async (copie, _quoi, over) => {
    enPause = ['9104'];
    page(chat('9105'));
    await injecter(copie);
    history.replaceState(null, '', chat('9104'));
    annoncer({ ...reglages(), ...over });
    await attendre(60);
    expect(await reprendre(copie, over)).toEqual([]);
  });

  it('stays its own when a scroll stops before the address poll', async () => {
    // The poll is held back: the scroll is the first to meet the change.
    const intervalle = globalThis.setInterval;
    vi.spyOn(globalThis, 'setInterval').mockImplementation(((fn: () => void, ms?: number) =>
      ms === 500 ? 0 : intervalle(fn, ms)) as unknown as typeof setInterval);
    enPause = ['9104'];
    page(chat('9105'));
    await injecter('os');
    // On the same channel the scroll reads again what has no translation.
    recues.length = 0;
    liste().dispatchEvent(new Event('scroll'));
    await attendre(900);
    expect(recues.filter((x) => x.startsWith('os:'))).toEqual(['os:hola amigo que tal']);

    liste().dispatchEvent(new Event('scroll'));
    history.replaceState(null, '', chat('9104'));
    await attendre(900);
    expect(await reprendre('os')).toEqual([]);
  });
});

describe('a setting changed before the address poll', () => {
  it.each<[string, string, Partial<Settings>]>([
    ['ou', 'a display setting', { displayStyle: 'inline' }],
    ['ov', 'a blocked word', { blockedKeywords: ['zzz'] }],
  ])('reads each line of the channel just opened once (%s, %s)', async (copie, _quoi, over) => {
    page(chat('9105'));
    await injecter(copie);
    recues.length = 0;
    history.replaceState(null, '', chat('9111'));
    liste().innerHTML = rangee('buenas noches a todos', 5) + rangee('que buena partida', 6);
    annoncer({ ...reglages(), ...over });
    await attendre(60);
    expect(recues.filter((x) => x.startsWith(`${copie}:`))).toEqual([`${copie}:buenas noches a todos`, `${copie}:que buena partida`]);
  });

  it('leaves nothing reading a page that has no channel', async () => {
    page(chat('9105'));
    await injecter('ow');
    recues.length = 0;
    history.replaceState(null, '', '/');
    annoncer({ ...reglages(), displayStyle: 'inline' });
    await attendre(700);
    liste().insertAdjacentHTML('beforeend', rangee('que buena partida', 6));
    await attendre(60);
    expect(recues.filter((x) => x.startsWith('ow:'))).toEqual([]);
  });
});

describe('a live paused by the same change that keeps deleted lines', () => {
  it('leaves the next one read when the page is already on it', async () => {
    page(chat('kt_actif'));
    await injecter('op');
    history.replaceState(null, '', chat('kt_suite'));
    liste().innerHTML = rangee('buenas noches a todos', 5);
    enPause = ['kt_actif'];
    annoncer({ ...reglages(), keepDeleted: true });
    await attendre(700);
    liste().insertAdjacentHTML('beforeend', rangee('que buena partida', 6));
    await attendre(60);
    expect(recues.filter((x) => x.startsWith('op:'))).toContain('op:que buena partida');
  });
});

describe('a copy that was replaced', () => {
  it('takes its document listeners with it', async () => {
    page('/kt_vie');
    const signaux: AbortSignal[] = [];
    const add = document.addEventListener.bind(document);
    vi.spyOn(document, 'addEventListener').mockImplementation(((type: string, fn: EventListener, opt?: AddEventListenerOptions) => {
      if (type === 'visibilitychange' && opt?.signal) signaux.push(opt.signal);
      return add(type, fn, opt);
    }) as typeof document.addEventListener);
    await injecter('premiere');
    await injecter('seconde');
    // The first copy notices it was replaced on its next mutation.
    liste().insertAdjacentHTML('beforeend', rangee('encore une ligne', 2));
    await attendre(80);
    expect(signaux).toHaveLength(2);
    expect(signaux[0]!.aborted).toBe(true);
    expect(signaux[1]!.aborted).toBe(false);
  });
});

describe('a page with no chat', () => {
  it('does not start the bar search loop on the home page', async () => {
    page('/');
    document.body.innerHTML = '<main>home</main>';
    const attentes = vi.spyOn(globalThis, 'setTimeout');
    await injecter('accueil');
    expect(attentes.mock.calls.filter((c) => c[1] === 400)).toEqual([]);
  });

  it('does not put the 58 KB stylesheet in a page with no chat, and does on a channel', async () => {
    document.getElementById('kt-inject-style')?.remove();
    page('/');
    document.body.innerHTML = '<main>home</main>';
    await injecter('accueil');
    expect(document.querySelector('style#kt-inject-style')).toBeNull();
    page('/kt_style');
    await injecter('chaine');
    expect(document.querySelector('style#kt-inject-style')).not.toBeNull();
  });
});

describe('a word taken off the blocked list', () => {
  it('gives the lines it hid to be translated, not only to be seen', async () => {
    const mots = (blockedKeywords: string[]): void => annoncer({ ...reglages(), pauseWhenHidden: false, blockedKeywords });
    page('/chaine');
    await injecter('a');
    mots(['hola']);
    await attendre(20);
    recues.length = 0;
    mots(['autre']);
    mots([]);
    await attendre(20);
    expect(recues).toEqual(['a:hola amigo que tal', 'a:hola amigo que tal']);
    // A line that has its answer is not asked again.
    recues.length = 0;
    pickInjectionTarget(document.querySelector('[data-kt-id]')!).setAttribute('title', 'why');
    mots(['autre']);
    await attendre(20);
    expect(recues).toEqual([]);
  });
});
