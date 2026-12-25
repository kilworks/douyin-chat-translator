/**
 * Douyin's half of the emoji flood: its chat list and rows. `emojiFlood.test.ts` and the browser
 * harness `test/e2e/emoji-flood.mjs` are shared with the sister repositories, this file is not.
 * No syntax here that Node cannot strip, the harness imports this file.
 */
import { douyinChat, emoji, messageRow } from '../content/douyinFixtures.ts';
import type { FloodLine } from './emojiFlood.ts';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** A picture that loads, as Douyin's do: a broken one lays the list out again when it fails, in the middle of the count. */
const PICTURE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const run = (html: string): string => `<span class="webcast-chatroom___content-with-emoji-text">${html}</span>`;

/** A made-up room. */
export const PAGE_URL = 'https://live.douyin.com/100000000001';
/** The capture of 2026-12-14 had 838 px of rows mounted (a list 1168 px high, shifted by 330): about 30 lines. */
export const ROWS_IN_PAGE = 30;
/** The element that holds the rows: the virtual list shifts it as a whole. */
export const LIST = '.webcast-chatroom___list [style*="translateY"]';
export const ROW = '.webcast-chatroom___item';
/** The block after the name, whose own class is hashed. */
export const BODY = '.webcast-chatroom___item-wrapper > div > span:last-child';

/**
 * The message as Douyin draws it: a text run, then one block per emoji. Its emoji are images and never
 * written as a name, and no emote extension exists there, so an emoji that comes late is not there yet.
 */
export function bodyHtml(line: FloodLine): string {
  return lateBodyHtml(line.late ? { ...line, parts: line.parts.filter((p) => 'text' in p) } : line);
}

/** The same message once its emoji are drawn. */
export function lateBodyHtml(line: FloodLine): string {
  return line.parts.map((p) => ('text' in p ? run(esc(p.text)) : emoji(`[${p.emote}]`).replace('data:,', PICTURE))).join('');
}

export function rowHtml(line: FloodLine, index: number): string {
  return messageRow('', line.user)
    .replace(/data-index="\d+"/, `data-index="${index}"`)
    .replace('<span class="cL385mHb"></span>', `<span class="cL385mHb">${bodyHtml(line)}</span>`)
    .replaceAll('src="data:,"', `src="${PICTURE}"`);
}

export const chatHtml = (rows: string): string => douyinChat(rows);

export const CSS = `.webcast-chatroom{position:fixed;top:0;right:0;bottom:0;width:340px;display:flex;flex-direction:column;word-break:break-all}
.pZzS8QUV{flex:1;min-height:0}.Y3jYZAlL,.webcast-chatroom___list{height:100%}.webcast-chatroom___list{overflow:auto;position:relative}
.webcast-chatroom___item{padding:2px 12px}.webcast-chatroom___content-with-emoji-emoji{display:inline-block}
.webcast-chatroom___content-with-emoji-emoji img{width:24px;height:24px;vertical-align:middle}.Iz6UoXRy{min-height:48px}`;

/** Douyin's list, run in the page: one row added per message, the oldest taken off over 30, the holder shifted by their height. */
export function mountChat(list: HTMLElement): (html: string) => HTMLElement[] {
  const inner = list.parentElement!;
  const scroller = inner.parentElement!;
  let shift = 0;
  list.replaceChildren();
  return (html) => {
    if (!html) return [];
    const box = document.createElement('div');
    box.innerHTML = html;
    const row = box.firstElementChild as HTMLElement;
    list.append(row);
    while (list.children.length > 30) {
      shift += (list.firstElementChild as HTMLElement).offsetHeight;
      list.firstElementChild!.remove();
    }
    list.style.transform = `translateY(${shift}px)`;
    inner.style.height = `${shift + list.offsetHeight}px`;
    scroller.scrollTop = scroller.scrollHeight;
    return [row];
  };
}
