import makeRequest from '$lib/scripts/util/makeRequest';
import { canManage } from '$lib/utils/discord';
import { error } from '@sveltejs/kit';
import type { LayoutLoad } from './$types';

// A universal load: on a client navigation parent() is the server list already in the browser.
// As a server load it re-ran the root loader's /@me/guilds call (about 3 s) on every server switch.
export const load: LayoutLoad = async ({ params, parent, fetch }) => {
 const { guilds, guildsFailed, user } = await parent();

 if (!user) {
  throw error(401, {
   message: 'Sign in to open this server.',
   code: 'UNAUTHORIZED'
  });
 }

 if (guildsFailed) throw error(502, 'Your servers could not be loaded. Try again later.');

 const guild = guilds.find((g) => g.id === params.guildId);

 if (!guild) {
  throw error(404, {
   message: 'Server not found',
   code: 'GUILD_NOT_FOUND'
  });
 }

 if (!canManage(guild)) {
  throw error(403, {
   message: 'You do not have permission to manage this server',
   code: 'MISSING_PERMISSIONS'
  });
 }

 // v3 plugins come from Service through the settings bridge; null when Service does not answer.
 // The setup chat is null when the API does not answer.
 const [plugins, details, assistant] = guild.hasBot
  ? await Promise.all([
     makeRequest({ method: 'GET', path: '/guilds/:guildId/plugins' }, { guildId: guild.id }, fetch),
     // Only for the member count, which newer API builds send with the server list.
     guild.approximate_member_count
      ? null
      : makeRequest({ method: 'GET', path: '/guilds/:guildId' }, { guildId: guild.id }, fetch),
     makeRequest(
      { method: 'GET', path: '/guilds/:guildId/assistant' },
      { guildId: guild.id },
      fetch
     )
    ])
  : [null, null, null];

 return {
  guild,
  plugins,
  details,
  assistant
 };
};
