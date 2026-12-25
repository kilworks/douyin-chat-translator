import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSyntheticId,
  extractEmoteNames,
  extractMessageText,
  extractUsername,
  findAllRows,
  findChatContainer,
  findChatPanel,
  findComposer,
  isShown,
  matchesMessageRow,
  pickInjectionTarget,
} from './selectors';
import { bottomRow, douyinChat, emoji, mentionRow, messageRow, roomMessage } from './douyinFixtures';

/** Mount markup and return the first row it holds. */
function mount(html: string): Element {
  document.body.innerHTML = html;
  return findAllRows(document.body)[0]!;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('rows', () => {
  it('counts the viewer messages and leaves the like and arrival notices out', () => {
    document.body.innerHTML = douyinChat(messageRow('你好') + messageRow('九万'), { bottom: bottomRow('like') });
    expect(findAllRows(document.body)).toHaveLength(2);
    const like = document.querySelector('.webcast-chatroom___bottom_message')!;
    expect(matchesMessageRow(like)).toBe(false);
    expect(matchesMessageRow(findAllRows(document.body)[0]!)).toBe(true);
  });

  // Douyin wraps the room announcement like a viewer's row (recon2): it is a row with no
  // message text, which the observer skips.
  it('reads no message text from a room announcement', () => {
    document.body.innerHTML = douyinChat(roomMessage('欢迎来到直播间！请遵守社区规范'));
    const rows = findAllRows(document.body);
    expect(rows).toHaveLength(1);
    expect(extractMessageText(rows[0]!)).toBe('');
  });

  // The name and the body are inline runs of one block inside the wrapper (measured live on
  // 2026-12-14). A translation put after that block starts a new line whatever its style.
  it('injects in the block that holds the name and the body, so "same line" stays on the line', () => {
    const row = mount(douyinChat(messageRow('你好', '观众甲')));
    const target = pickInjectionTarget(row);
    expect(target.parentElement?.classList.contains('webcast-chatroom___item-wrapper')).toBe(true);
    expect([...target.children].some((c) => c.textContent === '观众甲：')).toBe(true);
    expect([...target.children].some((c) => c.textContent === '你好')).toBe(true);
  });

  it('falls back to the wrapper when the row holds no inner block', () => {
    const row = mount(douyinChat(messageRow('你好')));
    const wrapper = row.querySelector('.webcast-chatroom___item-wrapper')!;
    wrapper.innerHTML = '<span class="webcast-chatroom___content-with-emoji-text">你好</span>';
    expect(pickInjectionTarget(row)).toBe(wrapper);
  });
});

describe('extractMessageText', () => {
  it('reads the body without the badges, the name or its colon', () => {
    expect(extractMessageText(mount(douyinChat(messageRow('九万', 'Y*****'))))).toBe('九万');
  });

  it('keeps emoji out of a mixed message', () => {
    const row = mount(douyinChat(messageRow('主播好', '观众甲', emoji('[赞]'))));
    expect(extractMessageText(row)).toBe('主播好');
  });

  it('reads nothing from a message made only of emoji', () => {
    const row = mount(douyinChat(messageRow('', '观众甲', emoji('[赞]') + emoji('[比心]'))));
    expect(extractMessageText(row)).toBe('');
  });

  it('never reads our own translation back', () => {
    const row = mount(douyinChat(messageRow('你好')));
    pickInjectionTarget(row).insertAdjacentHTML(
      'beforeend',
      '<div class="kt-translation"><span class="webcast-chatroom___content-with-emoji-text">hello</span></div>',
    );
    expect(extractMessageText(row)).toBe('你好');
  });
});

describe('extractUsername', () => {
  it('reads a visible name without the full-width colon, in lower case', () => {
    expect(extractUsername(mount(douyinChat(messageRow('x', 'Miss Wu'))))).toBe('miss wu');
  });

  // Douyin masks names for anonymous viewers. A masked name says nothing about who wrote
  // the line, so nothing may key on it (the pipeline's per-author dedup is off for '').
  it('returns an empty name when Douyin masks it', () => {
    expect(extractUsername(mount(douyinChat(messageRow('x', 'Y*****'))))).toBe('');
  });

  it('reads the name of an emoji-only message too', () => {
    expect(extractUsername(mount(douyinChat(messageRow('', '观众乙', emoji()))))).toBe('观众乙');
  });
});

// Live capture 2026-12-14: a message naming another viewer lost its author.
describe('a message that mentions another viewer', () => {
  it('keeps its author, not the viewer it names', () => {
    expect(extractUsername(mount(douyinChat(mentionRow('笑死我了', '琦花', '月岁'))))).toBe('月岁');
  });

  it('reads the words, not the mention', () => {
    expect(extractMessageText(mount(douyinChat(mentionRow('笑死我了', '琦花'))))).toBe('笑死我了');
  });
});

describe('findChatContainer', () => {
  it('finds the virtual list', () => {
    document.body.innerHTML = douyinChat(messageRow('a'));
    expect(findChatContainer(document)?.classList.contains('webcast-chatroom___list')).toBe(true);
  });

  // Chat not rendered yet: returning null keeps the caller polling instead of
  // binding to an element that will never receive a message.
  it('returns null while the list holds no message', () => {
    document.body.innerHTML = douyinChat('', { bottom: bottomRow('enter') });
    expect(findChatContainer(document)).toBeNull();
  });

  it('prefers the list on screen over a hidden one holding rows', () => {
    document.body.innerHTML = `<div style="display:none">${douyinChat(messageRow('old'))}</div>${douyinChat(messageRow('new'))}`;
    expect(findChatContainer(document)?.textContent).toContain('new');
  });

  // The home page, a category or a search: no chat, nothing to bind to.
  it('finds neither list nor panel on a page without a live', () => {
    document.body.innerHTML = '<div class="live-list"><a href="/100000000001">live</a></div>';
    expect(findChatContainer(document)).toBeNull();
    expect(findChatPanel(document)).toBeNull();
  });
});

describe('findChatPanel', () => {
  it('takes the chat column holding the messages', () => {
    document.body.innerHTML = `<div style="display:none"><div class="webcast-chatroom" data-which="dead"></div></div>${douyinChat(messageRow('hello'))}`;
    expect(findChatPanel(document)?.querySelector('.webcast-chatroom___list')).not.toBeNull();
  });

  it('still finds the only panel when the chat has no messages yet', () => {
    document.body.innerHTML = douyinChat('');
    expect(findChatPanel(document)?.classList.contains('webcast-chatroom')).toBe(true);
  });
});

describe('findComposer', () => {
  it('finds nothing for an anonymous viewer', () => {
    document.body.innerHTML = douyinChat(messageRow('a'));
    expect(findComposer()).toBeNull();
  });

  // The shapes community userscripts describe; which one a real account gets is not known.
  it.each([
    ['an editable box of the old class', '<div class="webcast-chatroom___textarea" id="box" contenteditable="true"></div>'],
    ['the box inside a plain wrapper', '<div class="webcast-chatroom___textarea"><div id="box" contenteditable="true"></div></div>'],
    [
      "Douyin's own editor",
      '<div class="webcast-chatroom"><div class="zone-container editor-kit-container" id="box" contenteditable="true"></div></div>',
    ],
    ['a plain-text box', '<div class="webcast-chatroom___input-container"><div id="box" contenteditable="plaintext-only"></div></div>'],
    ['a box under #chatInput', '<div id="chatInput"><div id="box" contenteditable="true"></div></div>'],
    ['a box in the chat section', '<div data-e2e="live-chatting"><div id="box" contenteditable="true"></div></div>'],
  ])('finds %s', (_name, html) => {
    document.body.innerHTML = html;
    expect(findComposer()?.id).toBe('box');
  });

  it('takes neither the emoji search nor a locked block for the message box', () => {
    document.body.innerHTML =
      '<div class="webcast-chatroom"><input type="text"><div contenteditable="false">x</div></div>' +
      '<textarea></textarea><div contenteditable="true"></div>';
    expect(findComposer()).toBeNull();
  });

  it('finds the message box of a signed-in viewer', () => {
    document.body.innerHTML = douyinChat(messageRow('a'), { composer: true });
    expect(findComposer()?.tagName).toBe('TEXTAREA');
  });
});

describe('buildSyntheticId', () => {
  // Anonymous viewers all look alike (masked names), so the same words twice are two
  // messages: both must be translated, not the second dropped as already seen.
  it('tells apart two rows with the same author and text', () => {
    document.body.innerHTML = douyinChat(messageRow('666', 'A*****') + messageRow('666', 'A*****'));
    const [a, b] = findAllRows(document.body);
    expect(buildSyntheticId(a!, '', '666')).not.toBe(buildSyntheticId(b!, '', '666'));
    expect(buildSyntheticId(a!, '', '666')).toBe(buildSyntheticId(a!, '', '666'));
  });

  it('changes when the text of the same row changes', () => {
    const row = mount(douyinChat(messageRow('a')));
    expect(buildSyntheticId(row, '', 'a')).not.toBe(buildSyntheticId(row, '', 'b'));
  });
});

// The two container watchers ask this twice a second while the chat runs.
// Asked through boxes, each question forced a layout of a page the chat keeps
// dirty; computed style answers it without one.
describe('isShown', () => {
  it('asks computed style, not geometry, where the browser can', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const check = vi.fn(() => false);
    const rects = vi.spyOn(el, 'getClientRects');
    Object.assign(el, { checkVisibility: check });
    expect(isShown(el)).toBe(false);
    expect(check).toHaveBeenCalledTimes(1);
    expect(rects).not.toHaveBeenCalled();
    el.remove();
  });

  it('falls back on the box count elsewhere', () => {
    const el = document.createElement('div');
    // The DOM this suite runs on has checkVisibility; Firefox before 106 does not.
    Object.assign(el, { checkVisibility: undefined });
    const rects = vi.spyOn(el, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    expect(isShown(el)).toBe(true);
    expect(rects).toHaveBeenCalledTimes(1);
  });
});

// Chat add-ons put a character nobody sees at the end of a message, so that the same words can be sent twice.
describe('characters nobody sees', () => {
  const read = (text: string): string => extractMessageText(mount(messageRow(text)));

  it('are not part of the message', () => {
    for (const mark of ['\u{E0000}', '\u034F', '\u200B', '\u2060', '\u00AD']) {
      expect(read(`九万 ${mark}`)).toBe('九万');
      expect(read(`ca${mark}sino`)).toBe('casino');
      expect(read(mark)).toBe('');
    }
  });

  it('stay where they make an emoji or a Persian word', () => {
    for (const text of ['🏳️‍🌈', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}', 'می\u200Cخوام']) expect(read(text)).toBe(text);
  });
});

describe('extractEmoteNames', () => {
  it('names the emoji of the message, not the badge beside the author', () => {
    expect(extractEmoteNames(mount(messageRow('主播好', '观众甲', emoji('[赞]') + emoji('[比心]'))))).toEqual(['[赞]', '[比心]']);
    expect(extractEmoteNames(mount(messageRow('', '观众甲', emoji('[捂脸]'))))).toEqual(['[捂脸]']);
    const row = mount(messageRow('主播好'));
    row.querySelector('img')!.setAttribute('alt', '管理员');
    expect(extractEmoteNames(row)).toEqual([]);
  });
});
