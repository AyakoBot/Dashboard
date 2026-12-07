/**
 * v3 API contracts for the @me pages (agreed with the Server owner on
 * 2026-12-06). Defined here because the routes are authored on the VDS, not in the local tree.
 */

/** '0' is the row that blocks commands for everyone. */
export const EVERYONE = '0';

export type RPCommand = { name: string; aliases: string[] };

export type RPBlock = {
 target: string;
 /** 'all' only on a person: every command is blocked between you and them. */
 commands: string[] | 'all';
};

export type RPUser = {
 id: string;
 username: string;
 globalName: string | null;
 avatarUrl: string | null;
};

export type RPState = { commands: RPCommand[]; blocks: RPBlock[]; users: RPUser[] };

/** Final state for one target: a list, every command, or null to unblock a person. */
export type RPPatch = { target: string; commands: string[] | 'all' | null };

/** v3 reminder item of /v1/@me/reminders (agreed with the Server owner on 2026-12-06). id equals startTime; times in epoch ms. */
export type ReminderItem = {
 id: number;
 channelId: string;
 reason: string;
 startTime: number;
 endTime: number;
};

/** GET /v1/@me/afk. Read-only by the user's decision; the bot ends AFK. */
export type AfkItem = { guildId: string; reason: string | null; since: number };

/** GET /v1/@me/balances, one row per server. */
export type BalanceItem = { guildId: string; balance: number };

export type RPCount = { command: string; userId: string; count: number };
/** GET /v1/@me/rp/stats: given = you used on others, received = others used on you. */
export type RPStats = { given: RPCount[]; received: RPCount[]; users: RPUser[] };

/** GET /v1/@me/apps. current marks the app this dashboard session signed in with. */
export type LinkedApp = {
 botId: string;
 name: string | null;
 avatarUrl: string | null;
 kind: 'Main' | 'Plugin' | 'Custom';
 expires: number | null;
 scopes: string[];
 current: boolean;
};

/** A custom bot as the settings routes name it. A token itself is never part of any answer. */
export type BotIdentity = { id: string; name: string | null; avatarUrl: string | null };
/** GET /v1/guilds/[guildId]/bots: the bots whose tokens are stored for a server, with the entries each runs. */
export type GuildBot = BotIdentity & { plugins: { setting: string; title: string; rowId: string }[] };
/** POST /v1/guilds/[guildId]/plugins/[setting]/[rowId]/secrets/[column]: a new value, null to clear, or a stored bot. */
export type SecretWrite = { value: string | null } | { fromBot: string };

/** A runnable action of a settings row, as describe lists it. body goes to check and run unchanged. */
export type RowAction = { group: string; name: string; label: string; description?: string; body: Record<string, unknown> };
/** A read-only or editable extra of a settings row. The Dashboard renders by kind; name is opaque. */
export type RowView = { group: string; name: string; kind: string; label: string; query: Record<string, string> };
/** What an action's check answers: the card shown before it runs. */
export type ActionCard = { title: string; rows: { label: string; value: string }[]; consequences: string[]; channels: string[] };
