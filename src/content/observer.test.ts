import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatObserver } from './observer';
import { KeptLines, translateKept } from './kept';
import { mentionRow, douyinChat, emoji, messageRow } from './douyinFixtures';
import { findAllRows } from './selectors';

/** The list holding rows: the one the observer binds. */
const boundList = (): Element =>
  [...document.querySelectorAll('.webcast-chatroom___list')].find((l) => l.querySelector('.webcast-chatroom___item'))!;

interface Recorded {
  disconnected: boolean;
  target: unknown;
  targets: unknown[];
  options: unknown[];
  cb?: MutationCallback;
}

const created: Recorded[] = [];

class RecordingObserver {
  private rec: Recorded = { disconnected: false, target: undefined, targets: [], options: [] };
  // The callback used to be dropped on the floor, which meant no test could
  // deliver a mutation and the whole mutation-handling branch was unreachable
  // from here. A recycled row bug lived in it.
  constructor(cb: MutationCallback) {
    this.rec.cb = cb;
    created.push(this.rec);
  }
  observe(target: unknown, options?: unknown): void {
    // The first node observed stays the target: a list observer also watches rows.
    if (this.rec.target === undefined) this.rec.target = target;
    this.rec.targets.push(target);
    this.rec.options.push(options);
  }
  disconnect(): void {
    this.rec.disconnected = true;
  }
  takeRecords(): unknown[] {
    return [];
  }
}

beforeEach(() => {
  created.length = 0;
  vi.stubGlobal('MutationObserver', RecordingObserver);
  // An empty list first, as a chat column that has not received a line yet, then the list
  // holding the message: only the one with rows is bound.
  document.body.innerHTML = douyinChat('') + douyinChat(messageRow('hola amigos', 'bob'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('a row whose contents change in place', () => {
  // A virtual list can fill a row node with another message where it stands. The row is then the mutation TARGET and never an added
  // node, so collecting candidates from added nodes alone walks straight past it.
  it('is delivered again', () => {
    const seen: string[] = [];
    const obs = new ChatObserver((m) => seen.push(m.text));
    obs.start();
    seen.length = 0;

    const liste = boundList();
    const row = liste.querySelector('.webcast-chatroom___item')!;
    const body = row.querySelector('.webcast-chatroom___content-with-emoji-text')!;
    body.textContent = 'otro mensaje distinto';

    const rec = created.find((r) => r.target === liste);
    expect(rec?.cb).toBeTypeOf('function');
    rec!.cb!(
      [{ type: 'childList', target: body, addedNodes: [...body.childNodes] } as unknown as MutationRecord],
      {} as MutationObserver,
    );

    expect(seen).toContain('otro mensaje distinto');
    obs.stop();
  });
});

describe('a new line', () => {
  it('is delivered when Douyin appends it under its index wrapper', () => {
    document.body.innerHTML = douyinChat(messageRow('premier'));
    const seen: string[] = [];
    const obs = new ChatObserver((m) => seen.push(m.text));
    obs.start();
    const liste = boundList();
    const holder = document.createElement('div');
    holder.innerHTML = messageRow('deuxieme', 'ana');
    const added = holder.firstElementChild!;
    liste.appendChild(added);
    created.find((r) => r.target === liste)!.cb!(
      [{ type: 'childList', target: liste, addedNodes: [added] } as unknown as MutationRecord],
      {} as MutationObserver,
    );
    obs.stop();
    expect(seen).toEqual(['premier', 'deuxieme']);
  });
});

// The virtual list unmounts rows that scroll away and mounts them again in new nodes: the
// line drawn again must get its translation back, not be skipped as already seen.
describe('a line drawn again in a new node', () => {
  it('is delivered again', () => {
    document.body.innerHTML = douyinChat(messageRow('hola', 'ana'));
    const seen: string[] = [];
    const obs = new ChatObserver((m) => seen.push(m.text));
    obs.start();
    const liste = boundList();
    const holder = document.createElement('div');
    holder.innerHTML = messageRow('hola', 'ana');
    const again = holder.firstElementChild!;
    const old = liste.querySelector('[data-index]')!;
    old.parentElement!.replaceChild(again, old);
    created.find((r) => r.target === liste)!.cb!(
      [{ type: 'childList', target: liste, addedNodes: [again] } as unknown as MutationRecord],
      {} as MutationObserver,
    );
    obs.stop();
    expect(seen).toEqual(['hola', 'hola']);
  });
});

describe('ChatObserver lifecycle', () => {
  it('observes once attached', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    expect(created.length).toBeGreaterThan(0);
    obs.stop();
  });

  // The failure this guards against is silent and total: binding to a container
  // that matches the selector but holds no messages means nothing is ever
  // translated, with no error anywhere.
  it('delivers the messages already on screen when it attaches', () => {
    const seen: string[] = [];
    const obs = new ChatObserver((m) => seen.push(m.text));
    obs.start();
    obs.stop();
    expect(seen).toEqual(['hola amigos']);
  });

  // Anything left observing document.body with subtree:true keeps running for the
  // life of the page and fires on every mutation anywhere in it.
  it('disconnects everything it started when stopped', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    obs.stop();

    expect(created.length).toBeGreaterThan(0);
    expect(created.filter((o) => !o.disconnected)).toEqual([]);
  });

  // reset() + start() runs on every channel switch, so anything not cleaned up
  // here accumulates one more observer per navigation.
  it('does not accumulate observers across channel switches', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    for (let i = 0; i < 5; i++) {
      obs.reset();
      obs.start();
    }
    const live = created.filter((o) => !o.disconnected);
    obs.stop();

    // At most the two an attached observer legitimately holds.
    expect(live.length).toBeLessThanOrEqual(2);
  });
});

describe('a reader scrolled up in the list', () => {
  it('is not taken back to the end when the rows are read again', () => {
    let resized: () => void = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const list = boundList() as HTMLElement;
    let height = 1000;
    let top = 200;
    Object.defineProperties(list, {
      scrollHeight: { get: () => height },
      clientHeight: { get: () => 500 },
      scrollTop: { get: () => Math.min(top, height - 500), set: (v: number) => (top = Math.min(v, height - 500)) },
    });
    const obs = new ChatObserver(() => {});
    obs.start();

    // A language change: the translations go, the list is short enough to end where the reader is.
    height = 660;
    obs.reset();
    height = 1000;
    resized();
    obs.stop();

    expect(list.scrollTop).toBe(200);
  });
});

describe('waiting for the list', () => {
  const LISTE = douyinChat(messageRow('hola amigos', 'bob'));
  const vivants = () => created.filter((o) => o.target && !o.disconnected);

  beforeEach(() => {
    vi.useFakeTimers();
    // A channel switch: the list is there, its rows are not yet (findChatContainer binds only a list with rows).
    document.body.innerHTML = douyinChat('');
  });
  afterEach(() => vi.useRealTimers());

  // The route poll and the container guard both call reset(). Each reset used
  // to start its own poll without stopping the pending one, and every chain
  // ended in attach(): the later attach overwrote the fields of the earlier one
  // and left its two observers connected for the life of the page.
  it('attaches once however many resets arrive meanwhile', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    obs.reset();
    obs.reset();
    document.body.innerHTML = LISTE;
    vi.advanceTimersByTime(2000);
    expect(vivants()).toHaveLength(2);
    obs.stop();
  });

  it('attaches nothing once stopped, even with an older poll pending', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    obs.reset();
    obs.stop();
    document.body.innerHTML = LISTE;
    vi.advanceTimersByTime(2000);
    expect(vivants()).toHaveLength(0);
  });
});

// P07: the list observer took every class change in the subtree, and a fast chat changes
// classes on hover, focus and animation all the time.
describe('class changes', () => {
  it('are watched on the row only, not across the list', () => {
    document.body.innerHTML = douyinChat(messageRow('palabras', 'bob'));
    const obs = new ChatObserver(() => undefined);
    obs.start();
    const liste = boundList();
    const rec = created.find((r) => r.target === liste)!;
    expect(rec.options[0]).toEqual({ childList: true, characterData: true, subtree: true });
    const row = liste.querySelector('[data-index]')!;
    expect(rec.targets).toEqual([liste, row]);
    expect(rec.options.slice(1).every((o) => (o as { subtree?: boolean }).subtree !== true)).toBe(true);
    obs.stop();
  });
});

// P13: with no rows the attach poll scanned the document twice a second for the life of the tab.
describe('the wait for a chat with no rows', () => {
  afterEach(() => vi.useRealTimers());

  it('backs off, and does not scan at all while the tab is hidden', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    const delays: number[] = [];
    const real = globalThis.setTimeout;
    vi.spyOn(globalThis, 'setTimeout').mockImplementation(((fn: () => void, ms?: number) => {
      delays.push(ms ?? 0);
      return real(fn, ms);
    }) as typeof setTimeout);
    const obs = new ChatObserver(() => undefined);
    obs.start();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    obs.stop();
    expect(delays[0]).toBe(500);
    expect(delays).toContain(1000);
    expect(delays).toContain(5000);
    // Two minutes of 500 ms polls would have been 600 scans in five minutes.
    expect(delays.length).toBeLessThan(120);

    delays.length = 0;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    const scan = vi.spyOn(document, 'querySelectorAll');
    const hiddenObs = new ChatObserver(() => undefined);
    hiddenObs.start();
    await vi.advanceTimersByTimeAsync(10_000);
    hiddenObs.stop();
    expect(scan).not.toHaveBeenCalled();
    Reflect.deleteProperty(document, 'hidden');
  });

  // R-05: a chat opened in a background tab never attached while pausing was off.
  it('attaches in a hidden tab when "pause when hidden" is off, and waits when it is on', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = douyinChat(messageRow('hola amigos', 'bob'));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    const waiting = new ChatObserver(() => undefined, () => false);
    waiting.start();
    expect(created.filter((r) => !r.disconnected)).toHaveLength(0);
    waiting.stop();
    const live = new ChatObserver(() => undefined, () => true);
    live.start();
    expect(created.filter((r) => !r.disconnected).length).toBeGreaterThan(0);
    live.stop();
    Reflect.deleteProperty(document, 'hidden');
  });
});

// The hide rule keys off a stamp. If the site drops our translation node but keeps
// the host element, the stamp stayed and the original stayed at font-size 0.
describe('a translation removed by the site', () => {
  it('takes the stamp off the line, and leaves it while a translation is still there', () => {
    const obs = new ChatObserver(() => undefined);
    obs.start();
    const cb = created.find((c) => c.cb)?.cb;
    const host = boundList().querySelector('.webcast-chatroom___item-wrapper')!;
    host.setAttribute('data-kt-tr', 'block');
    host.insertAdjacentHTML('beforeend', '<div class="kt-translation">x</div>');
    const gone = document.createElement('div');
    cb?.([{ target: host, removedNodes: [gone], addedNodes: [] } as unknown as MutationRecord], {} as MutationObserver);
    expect(host.getAttribute('data-kt-tr')).toBe('block');
    host.querySelector('.kt-translation')!.remove();
    cb?.([{ target: host, removedNodes: [gone], addedNodes: [] } as unknown as MutationRecord], {} as MutationObserver);
    expect(host.hasAttribute('data-kt-tr')).toBe(false);
    obs.stop();
  });
});

describe('a row with nothing to translate', () => {
  it('is told, with whether the line was deleted', () => {
    const list = boundList();
    const holder = document.createElement('div');
    holder.innerHTML = messageRow('', 'bob', emoji());
    const lone = findAllRows(holder)[0]!;
    list.append(holder.firstElementChild!);
    const told: [Element, boolean][] = [];
    const obs = new ChatObserver(() => {}, () => false, undefined, (row, deleted) => void told.push([row, deleted]));
    obs.start();
    expect(told).toEqual([[lone, false]]);
    obs.stop();
  });
});

// Off by default. On, a line the site takes off the page from between two others keeps its words, its
// author and its translation, under the line before it.
describe('keeping a deleted message', () => {
  let list: Element;
  const fire = (recs: Partial<MutationRecord>[]) =>
    created.filter((r) => r.target === list).at(-1)!.cb!(
      recs.map((rec) => ({ type: 'childList', addedNodes: [], removedNodes: [], ...rec })) as unknown as MutationRecord[],
      {} as MutationObserver,
    );
  const translate = (m: { injectionTarget: Element; text: string }) => {
    const tr = document.createElement('div');
    tr.className = 'kt-translation';
    const words = tr.appendChild(document.createElement('span'));
    words.dir = 'auto';
    words.textContent = `EN ${m.text}`;
    m.injectionTarget.appendChild(tr);
  };
  const rowsNow = () => [...document.querySelectorAll<HTMLElement>('[data-index]')];
  const start = (on: boolean) => {
    document.body.innerHTML = douyinChat(['uno', 'hola amigos', 'tres', 'cuatro'].map((t, i) => messageRow(t, `user${i}`)).join(''));
    list = boundList();
    const kept = new KeptLines();
    kept.setEnabled(on);
    const obs = new ChatObserver(translate, () => false, kept);
    obs.start();
    return { obs, kept, rows: rowsNow() };
  };
  const takeOff = (...rows: Element[]) => {
    const recs = rows.map((row) => {
      const rec = { target: row.parentElement!, removedNodes: [row] as unknown as NodeList, previousSibling: row.previousSibling, nextSibling: row.nextSibling };
      row.remove();
      return rec;
    });
    fire(recs);
  };
  const blocks = () => [...document.querySelectorAll<HTMLElement>('.kt-kept')];

  it('keeps a line taken off the page under the one before, with its author and its translation', () => {
    const { obs, rows } = start(true);
    takeOff(rows[1]!);
    obs.stop();
    expect(blocks()).toHaveLength(1);
    const [b] = blocks();
    expect(b?.closest('[data-index]')).toBe(rows[0]);
    expect(b?.querySelector('.kt-kept-mark')?.textContent).toBe('Deleted');
    expect(b?.querySelector('.kt-kept-user')?.textContent).toBe('user1');
    expect(b?.querySelector('.kt-kept-text')?.textContent).toBe('hola amigos');
    expect(b?.querySelector('.kt-kept-tr')?.textContent).toBe('EN hola amigos');
  });

  it('names the author as the page shows it, masked too, so the line does not read as the words of the one above', () => {
    const { obs } = start(true);
    obs.stop();
    document.body.innerHTML = douyinChat(['A*****', 'B*****', 'C*****'].map((u, i) => messageRow(`linea ${i}`, u)).join(''));
    list = boundList();
    obs.start();
    takeOff(rowsNow()[1]!);
    obs.stop();
    expect(blocks().map((b) => b.querySelector('.kt-kept-user')?.textContent)).toEqual(['B*****']);
  });

  it('keeps every line taken off in one go, in the order they were said', () => {
    const { obs, rows } = start(true);
    takeOff(rows[2]!, rows[1]!);
    obs.stop();
    expect(blocks().map((b) => b.querySelector('.kt-kept-text')?.textContent)).toEqual(['hola amigos', 'tres']);
  });

  it('keeps nothing when the oldest lines leave the top, or the chat is cleared', () => {
    const { obs, rows } = start(true);
    takeOff(rows[0]!, rows[1]!);
    expect(blocks()).toHaveLength(0);
    takeOff(rows[2]!, rows[3]!);
    obs.stop();
    expect(blocks()).toHaveLength(0);
  });

  it('still keeps the lines on screen after translation was paused and resumed', () => {
    const { obs, kept, rows } = start(true);
    // What a pause does: the reader's choice off, nothing watched, everything forgotten.
    obs.stop();
    kept.setEnabled(false);
    kept.setEnabled(true);
    obs.start();
    takeOff(rows[1]!);
    obs.stop();
    expect(blocks().map((b) => b.querySelector('.kt-kept-text')?.textContent)).toEqual(['hola amigos']);
  });

  /** `rows` on screen, read with the option on. */
  const read = (rows: string, handle: typeof translate = translate) => {
    document.body.innerHTML = douyinChat(rows);
    list = boundList();
    const kept = new KeptLines();
    kept.setEnabled(true);
    const obs = new ChatObserver(handle, () => false, kept);
    obs.start();
    return obs;
  };
  const line = (b: Element | undefined, part: string) => b?.querySelector(`.kt-kept-${part}`)?.textContent;

  it('keeps whom a reply answers, before its words and before their translation', () => {
    const obs = read(messageRow('uno', 'aaa') + mentionRow('你说得对', 'bbb', 'ccc') + messageRow('tres', 'ddd'));
    takeOff(rowsNow()[1]!);
    obs.stop();
    expect(blocks().map((b) => b.textContent)).toEqual(['Deletedccc@bbb 你说得对@bbb EN 你说得对']);
    // The words alone, for the filters and a late translation.
    expect(line(blocks()[0], 'text')).toBe('你说得对');
  });

  it('names them too on a translation that comes back after the deletion', () => {
    const obs = read(messageRow('uno', 'aaa') + mentionRow('你说得对', 'bbb', 'ccc') + messageRow('tres', 'ddd'), () => undefined);
    const row = rowsNow()[1]!;
    takeOff(row);
    expect(line(blocks()[0], 'tr')).toBeUndefined();
    translateKept(row, '你说得对', 'you are right', 'en');
    const tr = blocks()[0]!.querySelector('.kt-kept-tr')!;
    const late = { target: blocks()[0]!, addedNodes: [tr] as unknown as NodeList };
    fire([late]);
    fire([late]);
    obs.stop();
    expect(tr.textContent).toBe('@bbb you are right');
  });

  it('gives each of two equal replies its own name, and none to a line that had none', () => {
    const obs = read(
      messageRow('uno', 'aaa') + mentionRow('对', 'bbb', 'ccc') + messageRow('对', 'ccc') + mentionRow('对', 'eee', 'ccc') + messageRow('fin', 'ddd'),
    );
    const rows = rowsNow();
    takeOff(rows[1]!, rows[2]!, rows[3]!);
    obs.stop();
    expect(blocks().map((b) => b.textContent)).toEqual(['Deletedccc@bbb 对@bbb EN 对', 'Deletedccc对EN 对', 'Deletedccc@eee 对@eee EN 对']);
  });

  it('does not give the name of a line trimmed in the same batch to the one deleted', () => {
    const obs = read(mentionRow('对', 'bbb', 'ccc') + messageRow('uno', 'aaa') + mentionRow('对', 'eee', 'ccc') + messageRow('fin', 'ddd'));
    const rows = rowsNow();
    takeOff(rows[0]!, rows[2]!);
    obs.stop();
    expect(blocks().map((b) => b.textContent)).toEqual(['Deletedccc@eee 对@eee EN 对']);
  });

  it('names whom a reply answers on a translation that came while nothing was observed', () => {
    const obs = read(messageRow('uno', 'aaa') + mentionRow('对', 'bbb', 'ccc') + messageRow('fin', 'ddd'), () => undefined);
    const row = rowsNow()[1]!;
    takeOff(row);
    obs.stop();
    translateKept(row, '对', 'right', 'en');
    obs.start();
    obs.stop();
    expect(line(blocks()[0], 'tr')).toBe('@bbb right');
  });

  it('names the author a row shows now, when another masked one says the same words in it', () => {
    const obs = read(messageRow('uno', 'aaa') + messageRow('666', 'A*****') + messageRow('fin', 'ddd'));
    const row = rowsNow()[1]!;
    const name = [...row.querySelectorAll('span')].find((s) => s.textContent === 'A*****：')!;
    name.textContent = 'B*****：';
    fire([{ target: name }]);
    takeOff(row);
    obs.stop();
    expect(line(blocks()[0], 'user')).toBe('B*****');
  });

  it('off, keeps nothing', () => {
    const { obs, rows } = start(false);
    takeOff(rows[1]!);
    obs.stop();
    expect(blocks()).toHaveLength(0);
  });
});

describe('a message drawn again inside its block', () => {
  it('is read again, once: its translation left with the old element', () => {
    document.body.innerHTML = douyinChat(messageRow('hola', 'ana'));
    const list = boundList();
    const read: string[] = [];
    const obs = new ChatObserver((m) => read.push(m.text), () => false);
    obs.start();
    const row = list.querySelector('[data-index]')!;
    row.replaceChildren(row.firstElementChild!.cloneNode(true));
    const rec = { type: 'childList', target: row, addedNodes: [row.firstElementChild!], removedNodes: [] };
    const fire = created.filter((r) => r.target === list).at(-1)!.cb!;
    fire([rec] as unknown as MutationRecord[], {} as MutationObserver);
    fire([rec] as unknown as MutationRecord[], {} as MutationObserver);
    obs.stop();
    expect(read).toEqual(['hola', 'hola']);
  });
});
