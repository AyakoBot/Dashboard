import type { GETGuildPlugins } from '$lib/scripts/index.js';

type Plugin = GETGuildPlugins[number];

/** Service's SettingsCategory values, as section names. */
const categoryLabels: Record<string, string> = {
 automation: 'Automation',
 moderation: 'Moderation',
 roles: 'Roles',
 leveling: 'Leveling',
 nitro: 'Nitro',
 utility: 'Utility',
 info: 'Info',
 fun: 'Fun',
 channels: 'Channels',
 shop: 'Shop',
 vote: 'Vote',
 logs: 'Logging',
 root: 'Basic'
};

/**
 * The page an extra's rows belong to, for an extra whose rows hang off one entry of another page
 * (role picker entries under one picker). Such a list has no page of its own in any list.
 */
export const parentOf = (extra: object) =>
 (extra as { parent?: { setting: string; column: string } }).parent?.setting ?? null;

export const categoryLabel = (category: string | null) =>
 (category && categoryLabels[category]) || 'Other';

/**
 * Whether the bot acts on a feature: Service's `enabled` (any switch of any entry is on; always
 * true for a feature without a switch). An API build without that field falls back to "has an entry".
 */
export const isEnabled = (p: { enabled?: boolean; rows?: number }) =>
 p.enabled ?? (p.rows ?? 0) > 0;

/**
 * Whether a bot that runs this feature was found on the server. The main bot runs every feature, so
 * the feature's own bot only counts where the main bot was not found. Both can be missed while they
 * are there, so a false is worded as "not found".
 */
export const hasRunner = (guild: { hasMainBot?: boolean }, p: Plugin) =>
 guild.hasMainBot !== false || !!p.bot?.present;

/** The mark of a feature: running when switched on, a plain point where no bot for it was found. */
export const markOf = (on: boolean, runner: boolean): 'grown' | 'out' | 'node' =>
 !on ? 'out' : runner ? 'grown' : 'node';

/** v3 plugins grouped by category, groups and plugins sorted by name. */
export const groupPlugins = (plugins: GETGuildPlugins) => {
 const groups = new Map<string, Plugin[]>();
 for (const p of plugins) {
  const label = categoryLabel(p.category);
  if (!groups.has(label)) groups.set(label, []);
  groups.get(label)!.push(p);
 }
 return [...groups.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([label, items]) => [label, items.sort((a, b) => a.title.localeCompare(b.title))] as const);
};
