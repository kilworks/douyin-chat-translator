import { GLUED, LINK_RE } from '~/shared/links';

/**
 * The @names typed by hand in another script than plain Latin, as most are on Douyin (a mention Douyin draws stands
 * apart from the text, selectors.ts). A space or a sign ends a name, but Chinese may put neither behind it: in
 * "谢谢@小明的礼物" nothing tells the name from its sentence. The whole goes to the engine then, because words left
 * untranslated are a greater loss than a name translated.
 */

/** What a name in any script is made of. */
const LETTER = String.raw`[\p{L}\p{M}\p{N}_]`;
/** The same, in a script that puts spaces between its words. */
const SPACED = `(?![${GLUED}])${LETTER}`;
/** The at sign of a name, not one inside a word or an address. No address goes on in a script without spaces: "666@小明". */
const AT = String.raw`(?:(?<!(?![${GLUED}])[\p{L}\p{M}\p{N}_+%-])|(?=@[${GLUED}]))@`;

/** Nothing is glued to a name in a script with spaces: "@joão", "@Александр". A plain Latin one has its own rule (emoteParser.ts). */
const SPACED_NAME = String.raw`${AT}(?=\w*(?:[^\P{L}a-zA-Z]|\p{M}))((?:${SPACED}){2,25})(?!${SPACED})`;
const GLUED_NAME = `${AT}(?=(?:${SPACED})*[${GLUED}])`;

const WHO = '[我你您他她它咱谁]';
/** "有事@我" is "tell me", "@所有人" "everyone": the at sign is a verb there, or calls nobody by name. */
const NOBODY =
  `(?<=[${GLUED}]@)${WHO}|${WHO}们?(?:(?!${LETTER})|[一了吧吗呢啊哦嘛啦呀的就都也还又说看来去干好不别没])|到${WHO}|一下|不[了到]|了(?!然|不起)|` +
  '大家|所有人|全体|主播|房管|管理';
/** A run of letters that says something: "you" or "I" further in, or the end of a sentence. */
const SAID = `${LETTER}+[你您我]${LETTER}|${LETTER}{2,}(?:[了吗呢吧啊呀嘛啦看来滚你我]|加油|来玩|晚安|早安|[早晚]上好|[中下]午好)(?!${LETTER})`;
/** The sentence of a Latin name, glued to it: "@bobこれ見て すごい". */
const LATIN_FIRST = String.raw`\w{2,}[^\P{L}\p{Script=Latin}]`;
/** Too short to hold a name and its sentence. Chinese says something in two letters. */
const SHORT = String.raw`(?:${LETTER}{2,3}|(?:(?!\p{Script=Han})${LETTER}){4})(?!${LETTER})`;

const DOUBTFUL = `${GLUED_NAME}(?!${NOBODY}|${SAID}|${LATIN_FIRST})`;
const ALONE_RE = new RegExp(`${SPACED_NAME}|${DOUBTFUL}(${SHORT})`, 'gu');
const AMONG_GLUED_RE = new RegExp(String.raw`${SPACED_NAME}|${DOUBTFUL}(${SHORT}|${LETTER}{4,25}(?=\s))`, 'gu');
// Chinese lines hold Latin words too ("lol", "yyds"): what the run says still counts.
const AMONG_SPACED_RE = new RegExp(`${GLUED_NAME}(?!${NOBODY}|${SAID})(${LETTER}{2,25})(?!${LETTER})|${SPACED_NAME}`, 'gu');
const IN_SPACED_DRAFT_RE = new RegExp(`${GLUED_NAME}(${LETTER}{2,25})(?!${LETTER})|${SPACED_NAME}`, 'gu');

const ONE_RUN_RE = new RegExp(String.raw`^\s*@${LETTER}+[\s\p{P}\p{S}]*$`, 'u');
const ANY_NAME_RE = new RegExp(`@${LETTER}+`, 'gu');
const GLUED_RE = new RegExp(`[${GLUED}]`, 'u');
const EMOTE_RE = /\[emote:[^\]]+\]/g;

/** The pattern of such names in `text`: how sure it must be depends on the words around them, and on who wrote them. */
export function localNameRe(text: string, draft = false): RegExp {
  if (!text.includes('@')) return /(?!)/g;
  if (ONE_RUN_RE.test(text)) return ALONE_RE;
  const around = text.replace(EMOTE_RE, ' ').replace(LINK_RE, ' ').replace(ANY_NAME_RE, ' ');
  if (!/\p{L}/u.test(around) || GLUED_RE.test(around)) return AMONG_GLUED_RE;
  return draft ? IN_SPACED_DRAFT_RE : AMONG_SPACED_RE;
}
