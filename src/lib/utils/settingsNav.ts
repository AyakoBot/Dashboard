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
 * Running when enabled. A feature's own bot is optional: without it the main bot does the
 * work, and `bot.present` can be false while the bot is on the server, so it never counts here.
 */
export const pluginState = (p: Plugin): 'grown' | 'out' => (isEnabled(p) ? 'grown' : 'out');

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
