// place files you want to import through the `$lib` alias in this folder.
import '@unocss/reset/eric-meyer.css';
import '@unocss/reset/normalize.css';
import '@unocss/reset/sanitize/assets.css';
import '@unocss/reset/sanitize/sanitize.css';
import '@unocss/reset/tailwind.css';

export type ConsentCookie = {
 'strictly-necessary': true;
 functionality: boolean;
 tracking: boolean;
 targeting: boolean;
};

// ShortURLs
import type { GETResponse as GETShortUrls } from '@ayako/server/src/routes/v1/@me/short-urls/+server';
import type { GETResponse as GETShortUrlUses } from '@ayako/server/src/routes/v1/@me/short-urls/[id]/uses/+server';
// Self
import type { GETResponse as GETSelf } from '@ayako/server/src/routes/v1/@me/+server';
import type { POSTResponse as POSTAuthGenerate } from '@ayako/server/src/routes/v1/@me/auth/generate/+server';
import type { GETResponse as GETSelfGuilds } from '@ayako/server/src/routes/v1/@me/guilds/+server';
// Appeals
import type { GETResponse as GETAppealsGuilds } from '@ayako/server/src/routes/v1/@me/appeals/guilds/+server';
import type { GETResponse as GETPunishmentStatus } from '@ayako/server/src/routes/v1/punishments/[punishmentId]/status/+server';
// Guilds
import type { GETResponse as GETGuilds } from '@ayako/server/src/routes/v1/guilds/+server';
import type { GETResponse as GETGuild } from '@ayako/server/src/routes/v1/guilds/[guildId]/+server';
import type { GETResponse as GETGuildRoles } from '@ayako/server/src/routes/v1/guilds/[guildId]/roles/+server';
import type { GETResponse as GETGuildChannels } from '@ayako/server/src/routes/v1/guilds/[guildId]/channels/+server';
import type { GETResponse as GETGuildLeaderboard } from '@ayako/server/src/routes/v1/guilds/[guildId]/lb/+server';
// Punishments
import type { GETResponse as GETPunishments } from '@ayako/server/src/routes/v1/@me/punishments/+server';
import type { GETResponse as GETPunishment } from '@ayako/server/src/routes/v1/punishments/[punishmentId]/+server';
// QOTD
import type { GETResponse as GETqotd } from '@ayako/server/src/routes/v1/qotd/+server';
// Linked-Roles Decoration
import type { GETResponse as GETLinkedRolesDecoration } from '@ayako/server/src/routes/v1/guilds/[guildId]/linked-roles/[settingsId]/decoration/+server';
// Bot
import type { GETResponse as GETBotArtworks } from '@ayako/server/src/routes/v1/bot/artworks/+server';
import type { GETResponse as GETBotContributers } from '@ayako/server/src/routes/v1/bot/contributers/+server';
import type { GETResponse as GETBotFeatures } from '@ayako/server/src/routes/v1/bot/features/+server';
import type { GETResponse as GETBotReviews } from '@ayako/server/src/routes/v1/bot/reviews/+server';
import type { GETResponse as GETBotStats } from '@ayako/server/src/routes/v1/bot/stats/+server';
// URL Scan
import type {
 PATCHResponse as PATCHUrlScan,
 PUTResponse as PUTUrlScan
} from '@ayako/server/src/routes/v1/url-scan/+server';
// RP
import type { AfkItem, BalanceItem, LinkedApp, RPState, RPStats } from './v3.js';
// Users
import type { PUTResponse as PUTFindUsers } from '@ayako/server/src/routes/v1/users/find-many/+server';
import type { GETResponse as GETSearchUsers } from '@ayako/server/src/routes/v1/users/search/+server';
// Reminders
import type { ReminderItem } from './v3.js';
// v3 plugins (settings bridge)
import type { GETResponse as GETGuildPlugins } from '@ayako/server/src/routes/v1/guilds/[guildId]/plugins/+server';
import type {
 GETResponse as GETGuildPlugin,
 POSTResponse as POSTGuildPluginRow
} from '@ayako/server/src/routes/v1/guilds/[guildId]/plugins/[setting]/+server';
import type {
 PATCHResponse as PATCHGuildPlugin,
 DELETEResponse as DELETEGuildPluginRow
} from '@ayako/server/src/routes/v1/guilds/[guildId]/plugins/[setting]/[rowId]/+server';
// Setup chat. Declared here because the Server route files import ChatItem through $lib,
// which resolves to this package's $lib and turns their response types into any.
import type { ChatItem } from '$lib/components/chat/types';
export type GETAssistant = { configured: boolean; items: ChatItem[] };
export type AssistantItems = { items: ChatItem[] };

type GETEndpointMap = {
 // ++++ Documented ++++
 // @me
 '/@me': GETSelf;
 '/@me/guilds': GETSelfGuilds;

 '/@me/short-urls': GETShortUrls;
 '/@me/short-urls/:id/uses': GETShortUrlUses;

 '/@me/punishments': GETPunishments;
 '/@me/appeals/guilds': GETAppealsGuilds;

 // Punishments
 '/punishments/:punishmentId/status': GETPunishmentStatus;
 '/punishments/:punishmentId': GETPunishment;

 // Guilds
 '/guilds': GETGuilds;
 '/guilds/:guildId': GETGuild;
 '/guilds/:guildId/roles': GETGuildRoles;
 '/guilds/:guildId/channels': GETGuildChannels;
 '/guilds/:guildId/lb': GETGuildLeaderboard;
 '/guilds/:guildId/plugins': GETGuildPlugins;
 '/guilds/:guildId/plugins/:setting': GETGuildPlugin;
 '/guilds/:guildId/assistant': GETAssistant;
 '/guilds/:guildId/linked-roles/:settingsId/decoration': GETLinkedRolesDecoration;

 // QOTD
 '/qotd': GETqotd;

 // Bot
 '/bot/stats': GETBotStats;
 '/bot/reviews': GETBotReviews;
 '/bot/features': GETBotFeatures;
 '/bot/contributers': GETBotContributers;
 '/bot/artworks': GETBotArtworks;

 // URL Scan
 '/url-scan/:scanId': never;

 // RP
 '/@me/rp': RPState;
 '/@me/rp/stats': RPStats;
 '/@me/afk': AfkItem[];
 '/@me/balances': BalanceItem[];
 '/@me/apps': LinkedApp[];

 // ++++ Undocumented ++++
 // Users
 '/users/search': GETSearchUsers;
 // Reminders
 '/@me/reminders': ReminderItem[];
 '/@me/reminders/:reminderId': ReminderItem;
};

type POSTEndpointMap = {
 // ++++ Documented ++++
 // Appeals
 '/@me/auth/generate': POSTAuthGenerate;
 '/punishments/:punishmentId/appeal': never;
 // URL Scan
 '/url-scan': never;
 // Reminder
 '/@me/reminders': ReminderItem;

 // ++++ Undocumented ++++
 // Setup chat
 '/guilds/:guildId/assistant': AssistantItems;
 '/guilds/:guildId/assistant/actions/:actionId': AssistantItems;
 // v3 plugin entries
 '/guilds/:guildId/plugins/:setting': POSTGuildPluginRow;
};

type PUTEndpointMap = {
 // ++++ Documented ++++
 // URL Scan
 '/url-scan': PUTUrlScan;

 // ++++ Undocumented ++++
 // Users
 '/users/find-many': PUTFindUsers;
};

type PATCHEndpointMap = {
 // ++++ Documented ++++
 // URL Scan
 '/url-scan': PATCHUrlScan;
 // RP
 '/@me/rp': RPState;
 // v3 plugin settings
 '/guilds/:guildId/plugins/:setting/:rowId': PATCHGuildPlugin;
};

type DELETEEndpointMap = {
 // ++++ Documented ++++
 // Reminder
 '/@me/reminders/:reminderId': never;

 // ++++ Undocumented ++++
 // Setup chat
 '/guilds/:guildId/assistant': AssistantItems;
 // v3 plugin entries
 '/guilds/:guildId/plugins/:setting/:rowId': DELETEGuildPluginRow;
};

export type EndpointMap = {
 GET: GETEndpointMap;
 POST: POSTEndpointMap;
 PUT: PUTEndpointMap;
 PATCH: PATCHEndpointMap;
 DELETE: DELETEEndpointMap;
};

export type EndpointArgMap = {
 '/@me/short-urls/:id/uses': 'id';
 '/guilds/:guildId/settings/appeal-questions': 'guildId';
 '/guilds/:guildId': 'guildId';
 '/guilds/:guildId/lb': 'guildId';
 '/guilds/:guildId/linked-roles/:settingsId/decoration': 'guildId' | 'settingsId';
 '/punishments/:punishmentId/appeal': 'punishmentId';
 '/punishments/:punishmentId/status': 'punishmentId';
 '/url-scan/:scanId': 'scanId';
 '/@me/reminders/:reminderId': 'reminderId';
 '/guilds/:guildId/roles': 'guildId';
 '/guilds/:guildId/channels': 'guildId';
 '/guilds/:guildId/plugins': 'guildId';
 '/guilds/:guildId/plugins/:setting': 'guildId' | 'setting';
 '/guilds/:guildId/plugins/:setting/:rowId': 'guildId' | 'setting' | 'rowId';
 '/guilds/:guildId/assistant': 'guildId';
 '/guilds/:guildId/assistant/actions/:actionId': 'guildId' | 'actionId';
} & Record<string, never>;

export type {
 GETGuildPlugin,
 GETGuildPlugins,
 POSTGuildPluginRow,
 DELETEGuildPluginRow
};
