/**
 * The `@name` of a reply, on a line kept after its deletion.
 *
 * Douyin draws whom a message answers apart from its words, so what is remembered of a line
 * (kept.ts, shared with the other sites) never held it: "@bbb you are right" was kept as "you are
 * right". It is read from the row itself when it leaves the page, which costs a live message
 * nothing, and written before the words and before their translation. It stays out of the text the
 * filters and a late translation compare.
 */
import { extractMessageText, extractMention } from './selectors';
import { KEPT_CLASS, translateKept, type Gone } from './kept';

const MENTION_CLASS = 'kt-kept-mention';
const MENTION_ATTR = 'data-kt-kept-mention';

/** Runs `draw`, which keeps the lines of `gone` under `list`, then names on each block whom its line answered. */
export function keepMentions(list: Element, gone: Gone, draw: () => void): void {
  draw();
  for (const row of gone.keys()) {
    const mention = extractMention(row);
    const block = mention && blockOf(row, list);
    if (!block || block.hasAttribute(MENTION_ATTR)) continue;
    block.setAttribute(MENTION_ATTR, mention);
    block.querySelector('.kt-kept-text')?.before(named(mention), ' ');
    nameMention(block.querySelector('.kt-kept-tr'));
  }
}

/**
 * The block drawn for `row`, if one was. Only kept.ts knows it, and it puts a late translation in that
 * very block: given one, it shows which. Words and author would not do, two lines can share both.
 */
function blockOf(row: Element, list: Element): Element | undefined {
  const text = extractMessageText(row);
  const same = [...list.querySelectorAll(`.${KEPT_CLASS}`)].filter((b) => b.querySelector('.kt-kept-text')?.textContent === text);
  const own = same.map((b) => b.querySelector('.kt-kept-tr'));
  for (const tr of own) tr?.remove();
  translateKept(row, text, `${text} `, '');
  const block = same.find((b) => b.querySelector('.kt-kept-tr'));
  block?.querySelector('.kt-kept-tr')?.remove();
  same.forEach((b, i) => own[i] && b.append(own[i]));
  return block;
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
