/**
 * Douyin's half of the emoji flood: its chat list and rows. `emojiFlood.test.ts` and the browser
 * harness `test/e2e/emoji-flood.mjs` are shared with the sister repositories, this file is not.
 * No syntax here that Node cannot strip, the harness imports this file.
 *
 * The rows are the captured ones of `douyinFixtures.ts`. No extension draws emotes over their names
 * on Douyin, so D is a message body drawn a second time in the same row.
 */
import { douyinChat, emoji, messageRow } from '../content/douyinFixtures.ts';
import type { FloodLine } from './emojiFlood.ts';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** One transparent pixel: the fixtures' empty address is a broken image, which the browser lays out again once it fails. */
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const words = (line: FloodLine): string => line.parts.flatMap((p) => ('text' in p ? [p.text] : [])).join(' ');
const images = (line: FloodLine): string => line.parts.map((p) => ('text' in p ? '' : emoji(`[${p.emote}]`).replace('data:,', PIXEL))).join('');

export const PAGE_URL = 'https://live.douyin.com/100000000001';
/** Douyin's virtual list keeps about this many rows in the page (README, recon of 2026-12-14). */
export const ROWS_IN_PAGE = 20;
/** The block that holds the rows: its own class is hashed. */
export const LIST = '.webcast-chatroom___list > div > div';
export const ROW = '.webcast-chatroom___item';
/** Badges, name, body: the third run of a row, its own class is hashed. */
export const BODY = '.webcast-chatroom___item-wrapper > div > span:nth-child(3)';

/** The message as the site draws it. */
export function rowHtml(line: FloodLine, _index: number): string {
  return messageRow(words(line), line.user, images(line));
}

/** The same body, for D: the site draws it a second time in the same row. */
export function lateBodyHtml(line: FloodLine): string {
  const said = words(line);
  return (said ? `<span class="webcast-chatroom___content-with-emoji-text">${esc(said)}</span>` : '') + images(line);
}

export const chatHtml = (rows: string): string => douyinChat(rows);

export const CSS = `.webcast-chatroom{position:fixed;top:0;right:0;bottom:0;width:340px;display:flex;flex-direction:column;word-break:break-all}
.pZzS8QUV{flex:1;min-height:0}.Y3jYZAlL,.webcast-chatroom___list{height:100%}.webcast-chatroom___list{overflow:auto;position:relative}
.webcast-chatroom___item{padding:2px 12px}.webcast-chatroom___content-with-emoji-emoji{display:inline-block}
.Iz6UoXRy{padding:8px;min-height:48px}img{width:24px;height:24px;vertical-align:middle}`;

/**
 * Douyin's list, run in the page. Measured on two busy lives on 2026-12-24, signed out: messages are
 * drawn one at a time, and the rows in the page fill the list plus six above it (16 to 18 rows for a
 * list 490 px high), in one block that a transform puts at the end of the full height.
 */
export function mountChat(list: HTMLElement): (html: string) => HTMLElement[] {
  const space = list.parentElement!;
  const scroller = space.parentElement!;
  let gone = 0;
  list.replaceChildren();
  return (html) => {
    if (!html) return [];
    const box = document.createElement('div');
    box.innerHTML = html;
    const row = box.firstElementChild as HTMLElement;
    list.append(row);
    const rows = [...list.children].map((r) => r.getBoundingClientRect());
    const end = rows.at(-1)!.bottom;
    // The first row that is not one of the six above decides: the oldest goes once the list is full without it.
    let extra = 0;
    while (rows[extra + 7] && end - rows[extra + 7]!.top >= scroller.clientHeight) extra++;
    gone += rows[extra]!.top - rows[0]!.top;
    for (let i = 0; i < extra; i++) list.firstElementChild!.remove();
    list.style.transform = `translateY(${gone}px)`;
    space.style.height = `${gone + list.offsetHeight}px`;
    scroller.scrollTop = scroller.scrollHeight;
    return [row];
  };
}
