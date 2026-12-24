# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The "…" that marks a line waiting for its translation appears after one second instead of a quarter of a second, so it no longer flashes on lines that are translated right away. In "translate on hover" mode it still comes at once, since you asked for that line.

### Fixed

- A line whose translation was still on its way when you changed the reading language no longer comes back in the old language.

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
