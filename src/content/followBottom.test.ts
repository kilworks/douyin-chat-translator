import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followBottom } from './followBottom';

/** A list 500 px tall whose content height the test sets; a resize is what the browser would report. */
let resized: () => void = () => {};
let height = 1000;
let list: HTMLElement;
let stop: () => void;

const scrollTo = (top: number): void => {
  list.scrollTop = top;
  list.dispatchEvent(new Event('scroll'));
};
const grow = (to: number): void => {
  height = to;
  resized();
};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        resized = cb;
      }
      observe(): void {}
      disconnect(): void {
        resized = () => {};
      }
    },
  );
  height = 1000;
  document.body.innerHTML = '<div><div></div></div>';
  list = document.body.firstElementChild as HTMLElement;
  let top = 0;
  Object.defineProperties(list, {
    scrollHeight: { get: () => height },
    clientHeight: { get: () => 500 },
    scrollTop: { get: () => top, set: (v: number) => (top = Math.max(0, Math.min(v, height - 500))) },
  });
  list.scrollTop = 500;
  stop = followBottom(list);
});

afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

describe('the chat list when translations make it taller', () => {
  it('stays on the newest message', () => {
    grow(1340);
    expect(list.scrollTop).toBe(840);
  });

  it('stays on it when the rewrite shrinks the list first and the site moves it', () => {
    height = 700;
    scrollTo(200);
    resized();
    height = 1340;
    scrollTo(300);
    resized();
    expect(list.scrollTop).toBe(840);
  });

  it('leaves a reader who scrolled up where they are', () => {
    scrollTo(200);
    grow(1340);
    expect(list.scrollTop).toBe(200);
  });

  it('lets a slow scroll up win while lines keep arriving', () => {
    // One frame: the line is in the page, the scroll is told, then the resize.
    for (let frame = 0; frame < 5; frame++) {
      height += 28;
      scrollTo(list.scrollTop - 12);
      resized();
    }
    expect(list.scrollTop).toBe(440);
  });

  it('leaves a reader just above the end there when the translations go and come back', () => {
    scrollTo(300);
    height = 660;
    scrollTo(160); // the browser's own move: the list is now too short for 300
    resized();
    grow(1000);
    expect(list.scrollTop).toBe(160);
  });

  it('follows again once the reader is back at the end', () => {
    scrollTo(200);
    scrollTo(490);
    grow(1340);
    expect(list.scrollTop).toBe(840);
  });

  it('lets go when stopped', () => {
    stop();
    grow(1340);
    expect(list.scrollTop).toBe(500);
  });
});
