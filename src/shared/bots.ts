/**
 * Chat bots to ignore by name when "Ignore chat bots" is on: none was seen on Douyin, whose
 * automatic lines are notices without a message. A room's own bot goes in the user's list,
 * `settings.extraBots`.
 */
export const DOUYIN_BOTS: readonly string[] = [];
export const COMMON_BOTS = new Set<string>(DOUYIN_BOTS.map((b) => b.toLowerCase()));
