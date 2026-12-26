# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Options, Display: "Keep messages deleted by a moderator", off by default. On, a message a moderator deletes stays readable under the line before, marked "Deleted", with its author, whom it answers, its words and its translation. The oldest lines Douyin trims and a cleared chat keep nothing, and going to another room empties them all. Turning the option or the translation off removes every kept line.
- Options, Filters: "Languages I already read". Messages in the languages you tick stay as they are, everything else is translated.
- Options, Filters: "Hide messages from blocked users", off by default. On, their messages leave the chat, those already on screen included. Turning it off brings them back. Signed out, Douyin masks most names, so this only works on the names you can see.

### Changed

- The "…" that marks a line waiting for its translation appears after one second instead of a quarter of a second, so it no longer flashes on lines that are translated right away. In "translate on hover" mode it still comes at once, since you asked for that line.
- Options, Filters: a blocked word is also found when it is disguised. "fish" hides "fiiish", "f1sh" and "f!sh", "casino" hides "c@sino" and "casino777", and a star at the end takes everything that starts the same ("viewbot*"). Short words and real words around them are left alone.
- With languages picked in the allowlist, a line whose language the extension cannot tell is now translated instead of dropped. If the service finds it is in a language you did not pick, the line is left as it is.
- Options, Filters: a comma in the blocked words separates two of them. "fish, spam" on one line hid nothing, it now hides both. A list saved before is read that way too, and the comma of a number ("10,000") is left alone.
- Options, Filters: the name of an emoji in the blocked words hides the messages that use it, such as "赞" for the thumb Douyin draws as a picture.

### Fixed

- Writing Korean, Vietnamese or Chinese in Chrome on a Mac: Cmd+Enter over a word still open inserts the translation once the word closes. The key was lost, and nothing happened.
- Options: with "On-device only" in a browser that cannot translate on your computer, the page says that the chat is not translated. It said that the online engines translate everything. The texts about saving DeepL, skipping your own language and the writing preview say what the extension really does.
- A chat flooded with emoji costs less again: a message with no sign of an address is no longer searched for one.
- An address with an apostrophe or a quote in it ("https://example.com/a'b?token=abc") stays whole, and so does one without https when more of it follows wide punctuation ("x.com/a，b?token=abc"). Their end was sent to the translation service. A sentence around a site is still translated.
- In the writing preview, a name or an address right behind a laugh typed "www..." stays as typed ("www...@별빛"). It was sent to the translation service.
- An address followed by wide punctuation and by another https glued behind a letter ("https://example.com/a，seehttps://example.com/b?token=abc") stays whole. Its end was sent to the translation service.
- A Chinese or Japanese sentence right behind an address that starts with https or www is translated: in "https://example.com/a，太好笑了", everything up to the next space was taken for the address. Wide punctuation such as "，" "。" "！" now ends it, unless the address already has a "?" or a "#", or a "/", "?", "&", "=" or "#" follows before the next space or the next https: then it stays whole, and nothing of it is sent. A title in a pair of wide brackets, such as "C（言語）", stays in the address too.
- In the writing preview, an address that starts with www is kept up to the next space, as one with https is.
- A line whose translation was still on its way when you changed the reading language no longer comes back in the old language.
- With "Translate a channel only after I switch it on in the bar", the popup said "Paused on this channel" about a channel you had simply not started. It now says "Not started on this channel", with a Start button, in all 43 languages.
- A single very busy chat no longer uses up the request budget shared by all the channels you have open, and a message repeated while its translation is still on the way no longer counts against its channel's budget.
- When Google's answer for a group of messages cannot be read and it starts refusing them one by one, the extension leaves it alone for a moment instead of asking again at once. The other services take over meanwhile.
- A live opened while paused, or waiting for a manual start, now translates the lines already on screen when you resume or start it. They used to stay untranslated: only the lines that came after were read.
- In the writing preview, an @mention or a link that holds something shaped like an emote name ("@pepeLaugh") is kept whole instead of being cut.
- A writing preview asked before you changed its language no longer lands over the one in the new language.
- In "translate on hover" mode, a reused chat row no longer keeps the "…" of the message it held before.
- The waiting mark "…" no longer stays on a line that was replaced by another, and a translation that fails late no longer puts its error on the wrong message, nor wipes that message's own translation.
- Two messages that differ only by an emoji, a sign or a unit at one end ("nice 👍" and "nice 👎", "50$" and "50€") each get their own translation. The second one was shown the translation of the first.
- A question is no longer given the translation remembered for the same words without the question mark.
- The writing preview keeps the emoji, the "!" and the capitals you add. After a pause, "hola" then "hola 😂" still offered the translation of "hola", and Tab took the emoji out of your message.
- Writing in Chinese, Japanese, Korean and the other languages with their own script: a short line such as "petit stream" is no longer spelled out by sound when you read in French, Spanish, Portuguese or Italian. Common stream phrases ("bon stream", "bonne année", "dommage", "que crack") are translated by what they mean.
- When someone writes a message, then another, then the first one again, the first line keeps its translation after you change the reading language or the display, or scroll back up to it. It was taken for a repeat of the later one and stayed untranslated.
- Options, Filters: picking one variant of a language in the allowlist takes the others too. "Portuguese (Brazil)" alone let no Portuguese message through.
- Options, Filters: an address pasted in a list, such as "live.douyin.com/123", counts as the room, those already saved included. It matched nothing, and in the channel allowlist it stopped every translation.
- A message you write that Google translates no longer puts Google ahead of a working DeepL for the next minute of reading.
- Your glossary writes "$" signs exactly as you typed them.
- When a group of messages hangs at one service, the next service is asked in its place. A timer one millisecond late used to leave these lines untranslated.
- DeepL is tried again as soon as you correct its key, and Lingva as soon as you change its address. The new one had to wait for the rest of the five minutes the old one had earned.
- One blank answer from Google among others no longer makes the extension give up on it for a while.
- Two settings changed at the same moment are both kept.
- Options, Providers: the state of each engine follows what you change. DeepL stayed on "Paused" after its key was saved, and an engine just added showed no state, until the page was reloaded.
- Options, Providers: the DeepL allowance follows the key and the plan you enter. It kept showing the numbers of the account before, and "0 / 0" when DeepL gave no answer.
- Options, Advanced: the numbers follow the buttons "Clear translation cache" and "Reset usage stats" at once.
- Options, Display: a slider is saved when you let it go, not at every step. Moving one back and forth could use up the writes the browser allows in a minute, and your settings were then refused. That refusal no longer blames the length of your lists.
- Options, Activity: the languages seen in chat have their names in the language you chose for the interface, not in the language of the browser.
- The counter of the bar no longer falls back to zero when the site redraws the chat.
- When the browser's on-device translation stops or stalls, the next line starts it again. Every line of that language used to fail until the page was reloaded.
- A message made only of emoji is never sent to be translated. Those built from several signs (a heart on fire, a flag with a symbol, a keycap digit) were taken for words: under emoji spam they used up requests meant for real sentences.
- Emoji spam and fast chats cost the page less: the language of a line is looked up once instead of three times, and a translation that comes back for a line that changed finds its place faster.
- When Google answers with a server error, its other address is tried at once. The line had to wait for the next engine.
- While the writing preview refreshes after you typed more, Tab no longer moves you out of the message box, and Escape closes the preview for good.
- A translation you double-click to copy no longer stays dimmed.
- Writing Japanese or Chinese with an input method: Tab, Escape and Ctrl+Enter stay with it while it is composing a word, instead of inserting or closing the preview. Korean and Vietnamese, which have no list to pick from, keep these keys for the preview. In the language lists, the Enter that confirms a word no longer picks a language.
- Options, Filters: a blocked word is also found when its capitals are other letters ("scheiße" hides "SCHEISSE", the Turkish "sıkıcı" hides "SIKICI") and when it is written in bold or wide letters ("𝗖𝗮𝘀𝗶𝗻𝗼").
- An invisible character at the end of a message no longer sends laughter to be translated, nor gets the same message translated twice.
- The writing preview comes back when you type again a text you had just erased.
- Lines that a word taken off the blocked list gives back are translated too.
- With translation off, resting the pointer on a line asks nothing, and the retry button no longer replaces a good translation with an error.
- The language button in the message box comes and goes with its setting, without reloading the page.
- Options, Filters: every filter now applies to the messages already on screen, not only to the next ones: languages, rooms, users, bots, minimum length and glossary. Taken off, it gives the translations back.
- Reading in Portuguese (Portugal) gives the Portuguese of Portugal with Google: "autocarro" and "casa de banho", no longer the Brazilian "ônibus" and "banheiro". Messages already translated change within three days.
- A link, even written without https ("example.com/page"), comes out of the translation exactly as it was typed, in its place in the sentence, and your glossary leaves it alone. Words with a dot that only look like a link are kept as words.
- Options, Filters: a filter changed while a room was paused, or translation off, applies as soon as it is back on.
- Back on the tab, a line that arrived meanwhile is read once instead of twice, and the count of the bar takes a line that a changed setting lets through.
- An @name inside a sentence stays in its place in the translation. "merci à @a et @b pour le raid" came back as "@a @b thanks to and for the raid". The translation service still does not see the name, not even one typed against a Chinese word ("谢谢@name"), and names that open a message stay in front.
- A short name typed in Chinese after @ is a name too, in the chat and in the writing preview. "谢谢@小明 你来玩" and "merci @小明 pour le cadeau" sent it to the translation service, which could change it. Chinese puts no space between words, so a longer name, or one typed right against the rest of its sentence ("谢谢@小明的礼物 爱你们"), is still translated with it.
- The name of someone who already wrote in the chat, typed without its "@", stays as typed in the translation when it cannot be an ordinary word ("Bob_99", "BlueMoon"). Signed out, Douyin masks most names, so this only works on the names you can see.
- English chat slang is translated by what it means: "he is cooked", "no cap", "he got clapped" or "this game is mid" came back as cooked food, a bottle cap, applause and a half. Expressions that can also be meant literally are left as they are.
- Chat slang in French, Spanish, Portuguese, German, Italian, Turkish, Polish, Russian, Indonesian, Japanese, Korean and Arabic is translated by what it means, for about 110 expressions: "oh la vache" came back as "oh the cow", "ないす" as "Noisu". The message on screen does not change.
- Japanese typed in Latin letters, such as "nani kore yabai", is translated with Google. It came back as it was, or was read as Italian or Slovenian.
- A word shouted at its end is translated as the word it is, in the chat and in the writing preview. There, "noOOOO way he missed" was sent as "way he missed", and "letsGOOOO" was not translated at all.
- A laugh no longer decides the language of a line: "abi ne bu kkkkk" was taken for Portuguese and "no puedo mas wkwk" for Indonesian. The words are read without it.
- "donated 555" keeps its amount in the translation: 555 and 2333 are laughter beside Thai or Chinese only.
- A "!command" followed by a sentence in Chinese, Japanese or Thai is translated: these languages put no space between words, so the whole sentence counted as one word.
- A shouted "no" at the start of a sentence no longer turns it into its opposite. "nooo se me ha cortado el wifi" (my wifi went down) could be asked a second time as "no se me ha cortado el wifi" (it did not). The same goes for "不不不我断网了", "nãooo", "nieee", "neiiin", "nooon" and the others. When nothing else in the line is stretched, a line the service hands back now stays untranslated.
- A link typed without https stays whole and in its place in the writing preview. "rejoins discord.gg/abcXYZ pour jouer avec nous" lost "abcXYZ", which came back at the end of the sentence. A message that is only such a link gets no preview, as with https.
- The writing preview keeps every @name and link when MyMemory answers in place of Google. "@some_user no vas a ganar hoy" came back as "⟧ you won't win today ⟦0", or without the name, and a link was glued to the next word. A name whose place is lost now goes in front, a link at the end.
- "amig@s" is a word for the writing preview too, no longer an "@s" to keep apart. "merci@Rose" still keeps the name.
- The writing preview translates a message of one Chinese or Korean character that is a word, such as "好", "对" or "네", as the chat already does. Laughter in one character ("草", "哈") is still left alone.
- The question mark, comma or full stop that ends an Arabic, Urdu or Hindi sentence is no longer taken for the end of a link, in the chat and in the writing preview alike. "discord.gg/abc؟" opened a wrong address.
- FACEIT stays FACEIT in the writing preview, as in the chat. "i hate faceit so much" was sent as it was, and Portuguese made "encarar" of the name.
- A click on the writing preview with the right or middle button no longer replaces the message you typed. Only the left button inserts the translation.
- In a translation into Arabic, Hebrew or Persian, the @name a reply starts with keeps its place at the start of the sentence, on the right, and the punctuation goes to the correct end. The name used to turn the whole sentence left to right. The same goes for the writing preview.

## [1.0.0] - 2026-12-15

### Added

- Live chat translation for Douyin web lives (`live.douyin.com`), built from Twitch Chat Translator 1.4.0 (`758f2e7`), with which it
  shares 326 files byte for byte.
- A platform layer for Douyin's chat (`src/content/platform/douyin.ts`), measured signed out on real rooms: no hashed class
  name, Douyin's own notices (arrivals, likes, gifts, follows, room rules) left alone, masked viewer names read as no name,
  room language always Chinese.
- The compose preview in Chinese and the writer for Douyin's message box. Not tested on the real site, which asks for a Douyin
  account; the settings say so.
- The interface in 43 languages with Douyin's name (抖音 in Chinese) and a cyan accent.
- A live tool (`test/e2e/douyin_live.py`) and a drift check (`scripts/dom-drift.ts`) for the day Douyin changes its page.

### Removed

- Everything that belonged to Twitch: 7TV, BetterTTV and FrankerFaceZ emote lists, the channel language lookup, VOD and clip
  replay, and their permissions.
- The statistics question: no statistics account exists for this extension, so it asks nothing and sends nothing.
