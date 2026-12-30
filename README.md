<div align="center">

<img src="public/icons/icon128.png" alt="" width="96" height="96">

# Douyin Chat Translator

**Read the chat of any Douyin live in your own language.**<br>
Free, no Douyin account, nothing to set up. 43 languages, in the chat and in the extension itself.

<img src="screenshots/demo.gif" alt="Chinese chat messages arrive one by one, each with its English translation underneath; then an English reply is typed, a Chinese preview appears above the message box, and Tab swaps it in" width="360">

</div>

Sister of [Kick Chat Translator](https://github.com/kilworks/kick-chat-translator) and
[Twitch Chat Translator](https://github.com/kilworks/twitch-chat-translator). On the
[Chrome Web Store](https://chromewebstore.google.com/detail/douyin-chat-translator-by/djahhidpfdeeppcjcpmmbkjhfdkhjmia)
for Chrome, Brave and Edge. The Firefox listing is in review: until it is live, load the zip by hand (see
[Install](#install)).

## How it works

1. Install it and open a live on `live.douyin.com`. A cyan bar at the top of the chat says it is on.
2. Every message gets its translation right underneath as it arrives, in your browser's language.
3. To read in another language, click the flag in that bar. The choice can be remembered per room.

Signed out, Douyin shows the chat and hides the message box. Reading therefore works without an account, and that is
how this extension was built and tested.

**Writing was not tested on the real site.** Douyin only lets people write with a Douyin account, created in its phone
app. The compose path is complete (type in your language, a preview shows the Chinese version, Tab or a click puts it in
the box; the links and `@names` of your draft stay as you typed them, whichever engine answers) and is covered by tests in
a real browser on two made-up message boxes, a text area and an editable block, but nobody has sent a real message with it
yet. If the box refuses the translation, it is copied instead, ready for Ctrl+V. The settings also say it was not tested.

## Features

- **43 reading languages**, right to left included (Arabic, Hebrew, Persian), with regional variants kept apart
  (Brazilian and European Portuguese, Simplified and Traditional Chinese, Cantonese)
- **The extension speaks them too**: settings, popup and chat bar in all 43, picked from a menu with flags
- **Only what viewers say**: arrivals, likes, gifts, follows and the room rules, which Douyin draws among the messages, are
  never sent to an engine
- **Free out of the box** with Google Translate. Add your own free DeepL key for better European languages;
  MyMemory takes over when an engine fails or gives no answer within 8 seconds (and you can point Lingva at your own
  `https://` server)
- **On-device translation** in Chrome and Edge where the browser offers it: no network, no quota, and
  the text never leaves your computer
- **Filters**: mute users or rooms, hide a muted user's messages, hide lines holding a blocked word, leave the languages
  you already read as they are, translate only the languages you pick, a glossary for names the engines mangle
- **Four display styles**: under the message, on the same line, in place of it, or only on hover
- **Pause one room** from the chat bar without stopping the others. Changing rooms or updating the extension keeps open
  tabs translating, no reload
- **Start on demand**: an option leaves every new room untranslated until you switch it on from the chat bar or the
  toolbar popup
- **Keep messages deleted by a moderator** (off by default, in Display): the line stays readable, marked "Deleted", with
  its words and their translation
- **Chrome, Brave, Edge and Firefox**

| Chat, translated as it scrolls | The toolbar popup |
|---|---|
| <img src="screenshots/chat.png" alt="Douyin chat where each Chinese message carries an English translation underneath, with the extension's status bar above the list" width="360"> | <img src="screenshots/popup.png" alt="The extension popup with target language, display style, the compose preview setting and the provider chain" width="340"> |

| What you type, before you send it | Pick a language, or let it pick |
|---|---|
| <img src="screenshots/compose.png" alt="The message box holding an English message, with a preview above it showing the Chinese version that will be sent" width="360"> | <img src="screenshots/languages.png" alt="A searchable grid of language flags and names" width="360"> |

<sub>Taken from the build in a room this repository makes up: the usernames and messages are invented and the translations
are answered locally, so no real person's name ends up on this page. [How they are made](screenshots/README.md)</sub>

## Privacy

No account, no server of its own, and this version sends no statistics at all. Chat messages, and your draft while the
compose preview is on, go to the first translation provider of your list, or to the next one when it fails, and nowhere
else. In on-device only mode they go to none. Translations are cached on your device, for 72 hours by default.
The extension sends Douyin no request of its own and tells nobody which live you watch. In Chrome, Brave and Edge, a copy
installed by hand asks GitHub for the latest release tag, at most every six hours, to know whether to show its update badge.
[Details](PRIVACY.md)

## Install

Chrome, Brave, Edge 111+: install it from the
[Chrome Web Store](https://chromewebstore.google.com/detail/douyin-chat-translator-by/djahhidpfdeeppcjcpmmbkjhfdkhjmia),
which keeps it up to date. Firefox 128+: the addons.mozilla.org listing is in review, so load the zip by hand for now.

To load it by hand, download the zip for your browser from the
[latest release](https://github.com/kilworks/douyin-chat-translator/releases/latest) and unzip it, or build both with
`npm run package:all` (see [Development](#development)).

- Chrome, Brave, Edge 111+ (`douyin-chat-translator-<version>-chromium.zip`): open `chrome://extensions`, turn on
  Developer mode, click Load unpacked, pick the folder.
- Firefox 128+ (`douyin-chat-translator-<version>-firefox.zip`): open `about:debugging#/runtime/this-firefox`, click
  Load Temporary Add-on, pick `manifest.json`. Firefox forgets a temporary add-on when it restarts.

A copy installed this way does not update itself. In Chrome, Brave and Edge its icon shows a badge when a newer release
exists, and the popup links to it. The Firefox build never checks.

## How it reads Douyin

Everything that depends on Douyin's page is in one file, [src/content/platform/douyin.ts](src/content/platform/douyin.ts).
Douyin ships hashed class names (`NkS2Invn`, `v8LY0gZF`) that change with its builds, so that file names none of them: it
reads the stable `webcast-chatroom*` classes and the structure.

| What | How it is found |
|---|---|
| The list | `.webcast-chatroom___list`, a virtual list that keeps about twenty rows, each placed under a `[data-index]` |
| A message | the `[data-index]` block that holds a `.webcast-chatroom___item`. The like and arrival strip carries `___bottom_message` and has no `[data-index]` |
| Its text | the `___content-with-emoji-text` runs; emoji are images beside them and stay out |
| Its author | the run ending in a full-width colon just before the body. Signed out, Douyin masks names (`Y*****`): a masked name is read as no name |
| Notices drawn as messages | the whole text: `关注了`, `为主播点赞了`, or a gift with its count (`送出了 1 个…`, `送出… x10`) |
| Where the translation goes | the block that holds the name and the body, so "same line" and "in place" stay on the author's line |
| The room | the number in the address. Its language is always Chinese, which settles lines written only with Han characters |
| The message box | a text area or an editable block, in the places community userscripts name, never seen: see [How it works](#how-it-works) |

In the rooms measured the list replaced 18 to 25 of its rows every 30 seconds. The raw captures behind these choices show
viewers' names, so they are not in this repository.

Translations make the list taller. Douyin then takes the reader for someone who scrolled up and holds new messages behind a
`1 条新消息` button, so the extension keeps the list on the newest message, lets go as soon as the reader scrolls up, and
follows again once they are back at the end. A language change rewrites every translation and makes the browser move the
list on its own; those moves decide nothing, so a reader who scrolled up stays where they are
([src/content/followBottom.ts](src/content/followBottom.ts)).

When Douyin changes its page, two tools say what broke:

```bash
py -X utf8 test/e2e/douyin_live.py --langs fr,en,ja,ar   # a real live, signed out: messages and notices, per language
npx tsx scripts/dom-drift.ts --fresh                      # the snapshot it took, against the real selectors
```

The first one needs the CloakBrowser Python package and a build in `dist/`. It picks a busy room from the home page (or
takes `--room <address>`), switches the reading language from the bar, and fails when a language got no translation or when
a notice was translated. Its captures mask the viewers' names and stay out of git.

## Translation engines

When one provider fails, the next takes over. The order is yours to set.

| Provider | Key | Note |
|---|---|---|
| Google | none | the default, works out of the box |
| DeepL | free | best on European languages, with a [free key](https://www.deepl.com/pro-api): new accounts get 1 million characters in total |
| MyMemory | none | fallback (an optional contact email in Options raises the free limit from 5,000 to 50,000 words a day) |
| Lingva | none | optional fallback, off by default; add your own `https://` Lingva server in Options to enable it |

Chromium's built-in translator needs no network and no quota. Chrome and Edge 138 and later can offer it, though not every
copy does, and each language pair needs its model downloaded once, with one click from the bar. Firefox does not have it.
Wherever it is missing, the cloud chain takes over.

Chat slang and abbreviations are said plainly before the line is sent, in every language that has a table (English, Korean,
Japanese, Chinese and fourteen others): "tysm for the sub" leaves as "thank you so much for the subscription". The words, their
sources and the ones left out are in [docs/chat-abbreviations.md](docs/chat-abbreviations.md). The message on screen does not
change, and "Translate slang", in the popup and in Filters, turns this off. The tables were measured on other chats, not on
real Douyin chat.

The language of a line is settled by rules first, then by a small linear model that runs in the background worker
(`public/lid/st3all-lin.bin`, 3.01 MB, checksum verified), then by the browser's own detector. No text leaves the browser
for this step. The measurements on Han-only lines, made on Twitch chat, are in
[docs/han-detection.md](docs/han-detection.md).

## Settings

Click the gear on the chat bar, or right-click the extension icon and choose Options.

- **Providers**: engine order, your DeepL key, the MyMemory contact email, a Lingva server, and the mode: cloud first (the
  default), on-device first, or on-device only (the compose preview is then off, it only knows the cloud engines)
- **Display**: target language, display style, original text and language badge, keeping messages deleted by a
  moderator (off by default), text size, line spacing, typeface, accent colour, chat theme, the compose preview (with
  its "not tested" note), and whether rooms start on their own or on demand
- **Filters**: the slang switch, bots, the languages you already read, muted users and a switch to hide their messages, rooms, blocked words,
  source languages, and a glossary of replacements
- **Advanced**: cache size and lifetime, concurrent requests, a per-room rate limit, backup and restore (the file never
  holds your DeepL key, your MyMemory email or your Lingva server)
- **Activity**: messages translated, cache hits, every language seen in chat, and why each of the last 50 lines was
  translated or left alone
- **About**: this copy's version and how a message becomes a translation
- **Keyboard**: Alt+Shift+T turns chat translation on or off, Alt+W the compose preview. Both can be rebound in your
  browser's extension shortcuts

<details>
<summary><b>Supported languages</b>: all 43</summary>
<br>

English · French · Spanish · Portuguese · Portuguese (Brazil) · German · Italian · Dutch · Polish · Swedish · Czech · Slovak · Romanian · Russian · Ukrainian · Turkish · Arabic · Hebrew · Japanese · Korean · Chinese (Simplified) · Chinese (Traditional) · Thai · Vietnamese · Indonesian · Hindi · Finnish · Norwegian · Danish · Greek · Hungarian · Bulgarian · Catalan · Slovenian · Estonian · Lithuanian · Latvian · Persian · Bengali · Tamil · Malay · Filipino · Cantonese

</details>

## Known limits

- Writing in the chat is untested on the real site (above).
- Signed out, Douyin masks viewers' names, so muting a user or hiding their messages only works on the names you can see.
- In the chat, a name typed in Chinese after `@` stays out of what is translated only when it has two or three characters
  (four in Japanese or Korean, any length in Korean before a space) and a space, a sign or the end of the line follows. A longer one (`@爱吃鱼的猫 你来玩`), one typed
  right against the rest of its sentence (`谢谢@小明的礼物 爱你们`), or one that reads like a sentence (`@小明来`) cannot be told
  from it: the line is sent whole, name included, because a sentence left untranslated costs more than a name sent. Of a
  name that starts in Latin letters (`@DJ小明`), only that start stays out. In what you write in a language that puts spaces
  between words, the whole name stays out. A mention Douyin draws apart from the words is never sent.
- When the languages you already read or your source language allowlist name Chinese or Japanese, a line whose characters
  are the same in both is asked again after a reload or in another tab, instead of taken from the saved translations.
- The notices Douyin draws exactly like a message are recognised by their text. A new wording would be translated until
  it is added to `NOTICE_TEXT`.
- No deletion mark was seen on Douyin: if a message is removed from the list, its translation goes with the row, unless
  "Keep messages deleted by a moderator" is on. A message only marked as deleted would keep its translation.
- "Keep messages deleted by a moderator" keeps only lines read while the option was on, or on screen when it was
  turned on. A line Douyin takes off the page is kept under the line before, a notice of the room included, with its
  author's name as the page shows it (masked when you are signed out) and the `@name` it answers. Nothing is kept for
  the oldest lines trimmed from the top, for a cleared chat, or for a line right after a gift, if Douyin draws gifts
  otherwise than as a message (none was seen). A kept line goes when the line it hangs under leaves the page, and all of
  them when you go to another room. Douyin keeps about twenty lines on the page and draws a line again when you scroll,
  so the last line of the list is not kept either: its removal looks the same as a scroll. Turning the option or the
  translation off removes every kept line. No real deletion was seen on Douyin yet: this is checked on copies of its
  page only.

## FAQ

**Messages aren't being translated.** Open the Activity tab in the settings and press "Read decisions": it lists the last
50 lines and says why each one was translated or left alone. Most skipped lines are skipped on purpose: repeats, single
characters, only emoji or laughter, or already in your reading language. If the tab shows nothing at all, the extension is
not seeing the chat: run the live tool above, or open an issue.

**What does a blocked word catch?** The whole word, in any case: `rat` does not hide `congrats`. A word in Chinese characters
is found anywhere in a line, since Chinese puts no space between words. A letter held three times or more still counts
(`fiiish`). From four letters on, so do digits and signs used as letters (`f1sh`, `c@sino`), accents you did not type and
digits stuck to the end (`casino777`), as long as one real letter is left. Capitals (`SCHEISSE` for `scheiße`) and bold or
wide letters count as the plain ones. End a word with `*` to catch everything that starts the same: `viewbot*` hides
`viewbots` and `viewbotting`. Several stars are taken as typed: `bit**` does not hide `bits`. In a name after `@`, only the
exact word counts: `king` does not hide `@king99`. A comma separates two words: `fish, spam` hides both, and so does
`bet365,1xbet`; an emoji can be one of them (`fish, 🐟`). The comma inside a number stays in it: `10,000 viewers` and
`odds 2,5` are one entry each. The name of an emoji hides the messages that use it: `赞` hides those with Douyin's `[赞]`.

**A line in a language I did not allow was sent to the translation service.** When the extension cannot tell a line's
language by itself, it asks the service instead of dropping the line. If the service answers with a language outside your
allowlist, the line is left as it is.

**A line in a language I already read was still translated.** The extension leaves a line before translating it only when it
is sure of the language, and otherwise follows the translation service's answer. With on-device only, no service answers, so
a line whose language is only guessed is still translated.

**The chat bar says "Chat in your language".** The first lines needed no translation. It goes back to "Translating" by itself.

**The chat bar says "Translation failed".** No translation service answers. The extension tries again by itself, every 40 seconds
on a quiet chat.

**The chat bar says "Not translated here".** Your room lists leave this room out. The popup has a button to Filters.

**A small filter mark appeared in the chat bar.** Your source language allowlist left 3 of the last 10 lines untranslated.
The popup links straight to that list.

**There is no button to choose the language I write in.** It sits beside the message box, which Douyin only shows to people
signed in.

## Development

```bash
git clone https://github.com/kilworks/douyin-chat-translator.git
cd douyin-chat-translator
npm ci
npm run release:check    # typecheck, lint, unit tests, build: the gate every package goes through
npm run build:firefox    # Firefox build, same dist/ folder
npm run package:all      # both zips, in release/
npm run dev              # HMR
npm run icons            # the PNG icons, from the SVG
```

Stack: Manifest V3, Vite 8, TypeScript 7, Preact 11, Tailwind 4, built on Node 26.

Beyond the unit tests, 47 offline gates load the built extension into a real browser, drive it and assert what it does, with
a Douyin page and the translation engine both answered locally (`test/e2e/douyin-dom.mjs`, cut from the recon). They need
Playwright, which is deliberately not a dependency: point `UX_KIT` at a folder whose `node_modules` holds it, or run
`npm i -D playwright`.

```bash
node test/e2e/run-gates.mjs --headless          # all the offline gates, no window
node test/e2e/store-shots-fixture.mjs --gif     # the store images, the images of this page and its GIF
node scripts/dom-drift-selftest.mjs             # proves the drift check can turn red
```

One more check opens the Firefox build in a real Firefox, headless. It needs Firefox, geckodriver and openssl, not Playwright,
and leaves the Firefox bundle in `dist/`: run `npm run build` again before the commands above.

```bash
npm run build:firefox && node test/e2e/firefox-load.mjs
```

`translate-seventv` belongs to the shared list of gates and has no object here (7TV does not exist on Douyin): it says so and
passes. To try a build by hand without waiting for a busy room, paste `scripts/douyin-fake-chat.js` in the console of a
live: it adds made-up rows the extension reads like real ones.

### Files shared with the other extensions

The files listed in [shared.sha256](shared.sha256) come from the source common to the SOOP, Bilibili, YouTube and Douyin
extensions: engines, cache, language detection, settings, popup, options, most tests. Never edit one here: the fix is made in
the common source, whose tool writes the files and their SHA-256 in each repository. On every pull request
(`.github/workflows/sister.yml`), the check fails when one of them was changed or removed by hand:

```bash
sha256sum --check --quiet shared.sha256
```

What belongs to Douyin alone: the platform layer, the chat script that drives it, the message box writer
(`src/background/douyinWrite.ts`), the colours, the interface texts and the tools above.

### Texts and releases

Interface strings live in `src/shared/i18n/` (popup and options, keyed by the English text) and `src/content/i18n/` (chat
bar, keyed by id with the English text as the fallback), one file per language; tests hold every file to the full key set.

Store texts live in [store/](store/README.md), in English only. The store scripts refuse to run without
`CWS_ITEM_ID` and `AMO_SLUG`: they must never fall back on a sister's listing. A version tag
makes CI build and check the zips, create the GitHub release and sign their provenance. To report a vulnerability, see
[SECURITY.md](SECURITY.md).

## License

[MITNC-1.0](LICENSE): the MIT terms for everyone except Anthropic, PBC, which gets no rights. Source available, not OSI open source. Not affiliated with Douyin or ByteDance.
