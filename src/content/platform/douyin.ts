/**
 * Douyin web live (`live.douyin.com/<room id>`): every selector the content script reads.
 *
 * Seen signed out on real rooms on 2026-12-14.
 * Douyin ships hashed class names (`NkS2Invn`, `v8LY0gZF`...) that change with each build:
 * nothing here may name one. Only the `webcast-chatroom*` classes and the structure are read.
 */

export const PLATFORM_NAME = 'Douyin';

/** The chat list: a virtual list, rows absolutely placed inside it, each under a `[data-index]`. */
export const LIST_SELECTORS = ['.webcast-chatroom___list'] as const;

/**
 * A viewer's message: the `[data-index]` block the virtual list places, removes and draws again,
 * so rows are siblings and a deleted one can be told from its neighbours. The like and arrival
 * notices carry the same item class but sit outside the list, under no `[data-index]`: they are
 * Douyin's own words, not a viewer's.
 */
export const ROW_SELECTOR = '[data-index]:has(> .webcast-chatroom___item:not(.webcast-chatroom___bottom_message))';

/** Douyin live has no replay chat. */
export const REPLAY_ROW_SELECTOR = ':not(*)';

/** The text runs of a message body; emoji are images beside them and stay out. */
export const TEXT_SELECTOR = '.webcast-chatroom___content-with-emoji-text, [data-a-target="chat-message-text"]';

/** The viewer a message answers, drawn before its text runs (live capture, 2026-12-14). Not a hashed class. */
export const MENTION_SELECTOR = '.hts-live-text-user';

/** The emoji of a message, one block each: the badges before the name are pictures too. `alt` is the name, `[赞]`. */
export const EMOTE_SELECTOR = '.webcast-chatroom___content-with-emoji-emoji img[alt]';

/**
 * Notices Douyin draws exactly like a viewer's message (recon2: a follow), so only the whole
 * text tells them apart. 来了 ("arrived") is left out: viewers type it themselves. A gift
 * (送出, never seen) must carry a count: viewers also start a sentence with that word.
 */
export const NOTICE_TEXT = /^(?:关注了|为主播点赞了|送出了?(?:\s*\d+\s*个.{0,12}|.{1,12}?\s*[xX×]\s*\d+))$/;

/** No deletion mark was seen in the recon of 2026-12-14. */
export const DELETED_SELECTOR = ':not(*)';

/** No attribute carries the author: the name is read from the structure (selectors.ts). */
export const USERNAME_ATTRS = [] as const;
export const USERNAME_SELECTORS = [] as const;

/** Both text and emoji runs: the block that holds them follows the name. */
export const BODY_PART_SELECTOR = `${TEXT_SELECTOR}, .webcast-chatroom___content-with-emoji-emoji`;

/**
 * The block inside the wrapper, which lays the name and the body out as inline runs: a
 * translation put after that block could not share their line. Its own class is hashed.
 */
export const INJECTION_TARGETS = ['.webcast-chatroom___item-wrapper > div', '.webcast-chatroom___item-wrapper'] as const;

/** The chat column: header tabs, the list, and the message box or the sign-in notice. */
export const CHAT_PANEL_SELECTOR = '.webcast-chatroom';

/** The editable block itself, `plaintext-only` included; never the emoji search, an `input`. */
const EDITABLE = '[contenteditable]:not([contenteditable="false"])';

/**
 * The message box of a signed-in viewer. Never seen: writing needs a Douyin account
 * Community userscripts disagree on its shape (a textarea, Douyin's own
 * `zone-container` editor, Slate) and on its place, so each shape is looked for in each
 * place, the narrowest first.
 */
export const COMPOSE_SELECTORS = [
  'textarea.webcast-chatroom___textarea',
  `.webcast-chatroom___textarea${EDITABLE}`,
  ...[
    '.webcast-chatroom___textarea',
    '.webcast-chatroom___input-container',
    '#chatInput',
    '.webcast-chatroom',
    '[data-e2e="live-chatting"]',
  ].flatMap((place) => [`${place} textarea`, `${place} ${EDITABLE}`]),
];

/** The button that sends the box. Read in three public userscripts, 2026-12-29: the real one is drawn for a signed-in viewer only, never seen here. */
export const SEND_BUTTON = '.webcast-chatroom___send-btn';

/** The row of the message box, where the language chip sits. Drawn for a signed-in viewer only. */
export const ACTION_BAR_SELECTOR = '.webcast-chatroom___input-container';


/** Site sections that sit where a room id would. */
const NOT_A_ROOM = new Set(['search', 'category']);

/**
 * The room of a live page, `/100000000001`: a single path segment. Only numeric rooms were
 * seen (recon 2026-12-14), a room named by a word is not ruled out, so a word is read too.
 */
export function channelFromPath(pathname: string): string | undefined {
  const parts = pathname.split('/').filter(Boolean);
  const room = parts.length === 1 ? parts[0] : undefined;
  return room && /^\w+$/.test(room) && !NOT_A_ROOM.has(room) ? room : undefined;
}

/**
 * The room in a list entry, which a reader often pastes as an address: `https://live.douyin.com/1?x=1`
 * gives `1`. Anything else comes back as it is, and the address of a page that is no room comes back empty.
 */
export function roomFromAddress(entry: string): string {
  const path = /^(?:https?:\/\/)?live\.douyin\.com(\/[^?#]*)/i.exec(entry)?.[1];
  return path === undefined ? entry : (channelFromPath(path) ?? '');
}
