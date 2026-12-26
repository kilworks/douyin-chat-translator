import { GLUED, LINK_RE, linkMark, trimLink } from '~/shared/links';
import { SHOUTED_END } from '~/shared/normalize';
import type { TextToken } from '~/shared/types';

// Emoji drawn by Douyin are images and never reach this text (selectors.ts reads text
// fragments only). What does reach it: @mentions and bare URLs. `[emote:<id>:<name>]` is the composer's own markup for an emote (composeLogic).
const EMOTE_RE = /\[emote:(\d+):([^\]]+)\]/g;
/** Not behind a Latin letter, a digit or an address's own signs: any other sign, or a word of a script without spaces, may touch a name. */
const MENTION_RE = /(?<![\p{Script=Latin}\p{M}\p{N}_+%-])@([a-z0-9_]{2,32})(?![\p{Script=Latin}\p{M}])/giu;

/** What a name in any script is made of: a space or a sign ends it. */
const LETTER = String.raw`[\p{L}\p{M}\p{N}_]`;
/** "@我" is "tell me", "@所有人" "everyone": the at sign is a verb there, or calls nobody by name. */
const NOBODY = '[我你您他她它咱谁了]|一下|不[了到]|大家|所有人|全体|主播|房管|管理';
/** Before a script written without spaces, "@" is a letter of no word and no part of an address: "666@小明". */
const LOCAL = String.raw`(?:(?<![\p{L}\p{M}\p{N}_+%-])|(?=@[${GLUED}]))@(?!${NOBODY})`;
const LOCAL_NAME_RE = new RegExp(String.raw`${LOCAL}(${LETTER}{2,25})(?!${LETTER})`, 'gu');
/** The same, only where a space closes it, or short, and with no "you" or "I" further in: its sentence has begun. */
const SURE_LOCAL_NAME_RE = new RegExp(String.raw`${LOCAL}(?!${LETTER}+[你您我]${LETTER})(${LETTER}{2,4}(?!${LETTER})|${LETTER}{5,25}(?=\s))`, 'gu');
const LONE_NAME_RE = new RegExp(String.raw`^\s*@${LETTER}+[\s\p{P}\p{S}]*$`, 'u');
const ANY_NAME_RE = new RegExp(`@${LETTER}+`, 'gu');
const GLUED_RE = new RegExp(`[${GLUED}]`, 'u');

/**
 * The pattern of the @names of `text` in another script than the Latin one, as most are on Douyin. Chinese puts
 * no space behind a name: a lone "@小明你好", or a long run among such words ("谢谢@小明的礼物"), may be a name with its
 * sentence glued to it. That one goes to the engine whole: taken for a name, the sentence stayed untranslated.
 */
export function localNameRe(text: string): RegExp {
  if (!text.includes('@') || LONE_NAME_RE.test(text)) return /(?!)/g;
  const around = text.replace(ANY_NAME_RE, ' ');
  return /\p{L}/u.test(around) && !GLUED_RE.test(around) ? LOCAL_NAME_RE : SURE_LOCAL_NAME_RE;
}

/**
 * An emote name typed as a word (pepeLaugh, catJam, PogChamp): a lowercase
 * stem of two letters or more then a capital, or a PascalCase emote family.
 * Not a word shouted at its end ("letsGOOOO"), which has the same shape.
 * Read by the composer only, which keeps these out of what the engine reads.
 */
export const EMOTE_NAME_RE = new RegExp(
  String.raw`\b(?:(?!${SHOUTED_END})[a-z]{2,}[A-Z][a-zA-Z0-9]*|(?:Pepe|Peepo|Pepo|Pepega|Pog|Pause|Feels|Weird|Okay|Monka|Widepeepo)[A-Z][a-zA-Z0-9]*|BibleThump|ResidentSleeper|NotLikeThis|WutFace|DansGame|SeemsGood|HeyGuys|KomodoHype|CoolCat|TriHard|BabyRage)\b`,
  'g',
);

export interface ParsedContent {
  /** Readable text with placeholders (`:emote:`, `[link]`, `@user`). */
  plain: string;
  /** ONLY the human words, emotes / mentions / urls removed. What detection and the filters read. */
  realText: string;
  /** realText with each of `links` kept in place as a linkMark: what goes to the engine. */
  linked: string;
  /** What travels as a place in the sentence, as typed, in the order of its marks: links, and the @names inside it. */
  links: string[];
  /** The @mentions that lead the line, as typed, each once: who it is for. They stay in front of the translation. */
  mentions: string[];
  tokens: TextToken[];
}

interface Marker {
  start: number;
  end: number;
  token: TextToken;
  plain: string;
}

/** Words of the line to keep as typed (keptWords.ts), marked like links. */
export type KeepWords = (text: string, links: readonly string[]) => { text: string; links: string[] };

export function parseChatContent(content: string, keep?: KeepWords): ParsedContent {
  const markers: Marker[] = [];

  for (const match of content.matchAll(EMOTE_RE)) {
    if (match.index === undefined) continue;
    const id = match[1] ?? '';
    const name = match[2] ?? '';
    markers.push({
      start: match.index,
      end: match.index + match[0].length,
      token: { kind: 'emote', id, name },
      plain: ` :${name}: `,
    });
  }

  for (const match of content.matchAll(LINK_RE)) {
    if (match.index === undefined) continue;
    const href = trimLink(match[0]);
    if (overlaps(markers, match.index, match.index + href.length)) continue;
    markers.push({
      start: match.index,
      end: match.index + href.length,
      token: { kind: 'url', href },
      plain: ' [link] ',
    });
  }

  // A Latin name first: what is glued to it is the sentence.
  for (const match of [...content.matchAll(MENTION_RE), ...content.matchAll(localNameRe(content))]) {
    const user = match[1] ?? '';
    const end = match.index + 1 + user.length; // '@' + user
    if (overlaps(markers, match.index, end)) continue;
    markers.push({
      start: match.index,
      end,
      token: { kind: 'mention', user: user.toLowerCase() },
      plain: ` @${user} `,
    });
  }

  markers.sort((a, b) => a.start - b.start);

  const tokens: TextToken[] = [];
  let cursor = 0;
  const plainParts: string[] = [];

  for (const m of markers) {
    if (m.start > cursor) {
      const slice = content.slice(cursor, m.start);
      tokens.push({ kind: 'text', value: slice });
      plainParts.push(slice);
    }
    tokens.push(m.token);
    plainParts.push(m.plain);
    cursor = m.end;
  }
  if (cursor < content.length) {
    const slice = content.slice(cursor);
    tokens.push({ kind: 'text', value: slice });
    plainParts.push(slice);
  }

  const plain = plainParts.join('').replace(/\s+/g, ' ').trim();
  // Words shaped like an emote name stay: Douyin emoji are images, so these are products or people (vivoX200).
  const realText = tokens
    .filter((t): t is { kind: 'text'; value: string } => t.kind === 'text')
    .map((t) => t.value)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  // "merci à @a et @b pour le raid", its names taken out, went to the engine as "merci à et pour le raid".
  const first = tokens.findIndex((t) => t.kind === 'url' || (t.kind === 'text' && /[\p{L}\p{N}]/u.test(t.value)));
  const typed = markers.map((m) => content.slice(m.start, m.end));
  const mentions = new Map<string, string>();
  const links: string[] = [];
  let marker = 0;
  const words = tokens.map((t, i): string => {
    if (t.kind === 'text') return t.value;
    const as = typed[marker++] ?? '';
    if (t.kind === 'mention' && (first < 0 || i < first)) {
      if (!mentions.has(t.user)) mentions.set(t.user, as);
      return ' ';
    }
    if (t.kind === 'emote') return ' ';
    links.push(as);
    // Nothing added around a mark: what touches the link touches it in the translation too.
    return linkMark(links.indexOf(as));
  });
  const joined = words.join('').replace(/\s+/g, ' ').trim();
  const kept = keep?.(joined, links);
  if (kept && kept.links.length > links.length) return { plain, realText, linked: kept.text, links: kept.links, mentions: [...mentions.values()], tokens };
  return { plain, realText, linked: links.length > 0 ? joined : realText, links, mentions: [...mentions.values()], tokens };
}

/**
 * The @mentions that lead a line, as typed, each once. They never go to the engine
 * (realText leaves them out), and they used to never come back either: with
 * "replace" display a reply lost who it answered. The translation now leads
 * with them.
 */
export function mentionsOf(content: string): string[] {
  return parseChatContent(content).mentions;
}

function overlaps(markers: Marker[], start: number, end: number): boolean {
  for (const m of markers) {
    if (start < m.end && end > m.start) return true;
  }
  return false;
}
