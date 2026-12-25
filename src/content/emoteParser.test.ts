import { describe, expect, it } from 'vitest';
import { placeholders } from '~/shared/links';
import { mentionsOf, parseChatContent } from './emoteParser';

describe('realText (what we actually translate)', () => {
  it('drops emote-only messages to empty realText', () => {
    expect(parseChatContent('[emote:1:KEKW] [emote:2:PepeLaugh]').realText).toBe('');
  });
  it('drops url-only messages to empty realText', () => {
    expect(parseChatContent('https://discord.gg/foo').realText).toBe('');
  });
  it('drops mention-only messages to empty realText', () => {
    expect(parseChatContent('@joao').realText).toBe('');
  });
  it('keeps the real words, removing emotes/mentions/urls', () => {
    const r = parseChatContent('@joao vamos [emote:1:KEKW] https://x.io agora');
    expect(r.realText).toBe('vamos  agora'.replace(/\s+/g, ' ').trim());
  });
});

describe('parseChatContent', () => {
  it('returns plain text untouched when there are no markers', () => {
    const r = parseChatContent('hello world');
    expect(r.plain).toBe('hello world');
    expect(r.realText).toBe('hello world');
    expect(r.tokens).toEqual([{ kind: 'text', value: 'hello world' }]);
  });

  it('extracts an emote token and replaces it with a readable placeholder', () => {
    const r = parseChatContent('hi [emote:123:Kappa] there');
    expect(r.tokens).toHaveLength(3);
    const emote = r.tokens[1];
    expect(emote).toEqual({ kind: 'emote', id: '123', name: 'Kappa' });
    expect(r.plain).toBe('hi :Kappa: there');
  });

  it('extracts mention with leading whitespace preserved', () => {
    const r = parseChatContent('yo @adin nice');
    const mention = r.tokens.find((t) => t.kind === 'mention');
    expect(mention).toEqual({ kind: 'mention', user: 'adin' });
    expect(r.plain).toContain('@adin');
  });

  it('extracts URLs without breaking adjacent text', () => {
    const r = parseChatContent('check https://kick.com/foo now');
    const url = r.tokens.find((t) => t.kind === 'url');
    expect(url).toEqual({ kind: 'url', href: 'https://kick.com/foo' });
    expect(r.plain).toBe('check [link] now');
  });

  it('does not double-match overlapping URLs and mentions', () => {
    const r = parseChatContent('see https://kick.com/@adin x');
    const url = r.tokens.find((t) => t.kind === 'url');
    expect(url?.kind).toBe('url');
    // the @adin inside the URL must not be extracted as a mention
    const mention = r.tokens.find((t) => t.kind === 'mention');
    expect(mention).toBeUndefined();
  });

  it('strips multiple emotes correctly', () => {
    const r = parseChatContent('[emote:1:A] [emote:2:B] text');
    const emotes = r.tokens.filter((t) => t.kind === 'emote');
    expect(emotes).toHaveLength(2);
    expect(r.plain).toBe(':A: :B: text');
  });
});

describe('ordinary words reach the engine whole', () => {
  // Measured over 11583 words of the store listings: the previous rules
  // destroyed 30 distinct ordinary words before anything was translated, and
  // the reader saw a translation of a sentence they had not written. Nothing
  // pinned those rules, so all ten tests above passed either way.
  const intacts = [
    // Turkish forms the negative aorist with -mez. An `ez` alternative in the
    // suffix list deleted a whole grammatical class, in the second most read of
    // the localised listings.
    'bu is gerekmez ama yine de deneyelim',
    'o gelmez ve bize haber göndermez',
    // Spanish and Czech pay the same price for `ez`.
    'no me lo puedo creer otra vez lo mismo',
    'bez problemu, uvidime se zitra',
    // A lowercase word of thirteen characters or more is ordinary in Spanish,
    // Portuguese, Turkish, German and Finnish. The rule that deleted those
    // caught exactly one emote name, which the suffix rule catches too.
    'que configuracion usas para el raton',
    'esto es completamente diferente amigo',
    'obrigado pelo armazenamento gratuito',
    // lul, kek, jam, hug, love, wave and dab end ordinary words. Measured on the
    // 30000 most frequent words of 37 languages, the open suffix rule deleted 309
    // of them, 23 in every 10000 words of Romanian text.
    'felul in care joaca copilul e incredibil',
    'erkek arkadasi geldi mi',
    'a gyerekek is nezik',
    'espero que vejam o jogo e sejam felizes',
    'jutri se ne strinjam s tabo',
    'mes ejam majas',
    'that thug stole the microwave and a glove',
    'Ta kardab oma isa',
  ];

  for (const phrase of intacts) {
    it(`keeps every word of ${JSON.stringify(phrase.slice(0, 28))}`, () => {
      expect(parseChatContent(phrase).realText).toBe(phrase);
    });
  }

  // Douyin emoji are images: a word shaped like an emote name is a product or a person here.
  it.each(['vivoX200好用吗', '用oppoFind拍的', '这个catJam好可爱'])('keeps the product named in %s', (text) => {
    expect(parseChatContent(text).realText).toBe(text);
  });
});

// Toute la phrase tenait parfois dans le nom propre : "LeBron is the best player
// ever" arrivait au lecteur sans LeBron. Les deux listes sont celles des bancs du
// 2026-10-16 (scratchpad classify-mixedcase / classify-heldout).
describe('names and brands survive', () => {
  it('keeps brand and person names', () => {
    for (const w of ['iPhone', 'eBay', 'YouTube', 'TikTok', 'PlayStation', 'PayPal', 'LeBron', 'McDonald', 'iPad', 'DeVito', 'GitHub', 'ChatGPT']) {
      expect(parseChatContent(`I saw ${w} today`).realText).toBe(`I saw ${w} today`);
    }
  });
});

describe('mentionsOf', () => {
  it('returns each @mention that leads the line once, as typed', () => {
    expect(mentionsOf('@Bob @alice, merci @carl et @bob')).toEqual(['@Bob', '@alice']);
    expect(parseChatContent('@Bob @alice, merci @carl et @bob').links).toEqual(['@carl', '@bob']);
    expect(mentionsOf('mail me at a@b.com')).toEqual([]);
    expect(mentionsOf('hi @mysite.com/drop come')).toEqual([]);
    expect(mentionsOf('hi @mysite come')).toEqual([]);
    expect(mentionsOf('no mention here')).toEqual([]);
  });

  it('finds a name behind any sign, or a word of a script without spaces', () => {
    for (const [line, said] of [['yo @a1/@b1 come', 'yo / come'], ['thanks (@bob) for the raid', 'thanks ( ) for the raid'], ['"@bob" said hi', '" " said hi'], ['谢谢@bob的礼物', '谢谢 的礼物']] as const) {
      expect(parseChatContent(line).realText).toBe(said);
    }
    expect(parseChatContent('write to página@bob now').realText).toBe('write to página@bob now');
  });

  it('keeps the place of a name inside a sentence, glued to its words or not', () => {
    expect(placeholders(parseChatContent('谢谢@bob的礼物').linked)).toBe('谢谢⟦2⟧的礼物');
    expect(placeholders(parseChatContent('@bob 谢谢 @alice 的礼物').linked)).toBe('谢谢 ⟦2⟧ 的礼物');
  });
});

describe('links', () => {
  it('leaves the end of a site name with its @', () => {
    expect(parseChatContent('hola @stream.tv que tal').realText).toBe('hola que tal');
  });

  it('keeps each link where it was typed, beside the words that are read', () => {
    const line = '主播看example.com/a，还有 https://example.com/b 谢谢';
    const read = parseChatContent(line);
    expect(read.links).toEqual(['example.com/a', 'https://example.com/b']);
    expect(read.realText).toBe('主播看 ，还有 谢谢');
    expect(placeholders(read.linked)).toBe('主播看⟦2⟧，还有 ⟦3⟧ 谢谢');
  });
});
