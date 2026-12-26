/**
 * The `@name` of a reply, on a line kept after its deletion.
 *
 * Douyin draws whom a message answers apart from its words, so what is remembered of a line
 * (kept.ts, shared with the other sites) never held it: "@bbb you are right" was kept as "you are
 * right". It is read from the row itself when it leaves the page, which costs a live message
 * nothing, and written before the words and before their translation. It stays out of the text the
 * filters and a late translation compare.
 */
import { extractMessageText, extractMention, shownUsername } from './selectors';
import { KEPT_CLASS, type Gone } from './kept';

const MENTION_CLASS = 'kt-kept-mention';
const MENTION_ATTR = 'data-kt-kept-mention';

const wordsOf = (block: Element, part: string): string => block.querySelector(`.${part}`)?.textContent ?? '';
const position = (row: Element): number => Number(row.getAttribute('data-index'));

/** Runs `draw`, which keeps the lines of `gone` under `list`, then names on each block whom its line answered. */
export function keepMentions(list: Element, gone: Gone, draw: () => void): void {
  // Read here: `draw` moves what hangs under a row, and the page may fill the row again.
  const lines = [...gone.keys()].map((row) => ({ row, mention: extractMention(row) }));
  if (!lines.some((l) => l.mention)) return draw();
  // What already hung under a row on its way out moves with this too, and is not new.
  const before = new Set([list, ...gone.keys()].flatMap((el) => [...el.querySelectorAll(`.${KEPT_CLASS}`)]));
  draw();
  const drawn = [...list.querySelectorAll(`.${KEPT_CLASS}`)].filter((b) => !before.has(b));
  // Blocks stand in the order said, so the same words sent twice to two people keep their own name.
  for (const { row, mention } of lines.sort((a, b) => position(a.row) - position(b.row))) {
    const text = extractMessageText(row);
    const user = shownUsername(row);
    const at = drawn.findIndex((b) => wordsOf(b, 'kt-kept-text') === text && wordsOf(b, 'kt-kept-user') === user);
    if (at < 0) continue;
    const [block] = drawn.splice(at, 1);
    if (!mention) continue;
    block!.setAttribute(MENTION_ATTR, mention);
    block!.querySelector('.kt-kept-text')!.before(named(mention), ' ');
    nameMention(block!.querySelector('.kt-kept-tr'));
  }
}

/** The translation of a kept line, there from the start or come later: it names whom the line answered too. */
export function nameMention(el: Element | null): void {
  if (!el?.classList.contains('kt-kept-tr') || el.querySelector(`.${MENTION_CLASS}`)) return;
  const mention = el.parentElement?.getAttribute(MENTION_ATTR);
  if (mention) el.prepend(named(mention), ' ');
}

/** In a `<bdi>`, so a name never decides which way the words after it read. */
function named(mention: string): HTMLElement {
  const el = document.createElement('bdi');
  el.className = MENTION_CLASS;
  el.textContent = mention;
  return el;
}
