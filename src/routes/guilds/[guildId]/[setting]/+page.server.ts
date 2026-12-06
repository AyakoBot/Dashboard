import makeRequest from '$lib/scripts/util/makeRequest';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Fetched here, not via await parent(): that would re-run the root layout's /@me/guilds
// call (about 3 s, it asks Discord) on every feature click.
export const load: PageServerLoad = async ({ params, fetch, cookies }) => {
 if (!cookies.get('discord-token')) error(401, 'Authentication required');
 if (!/^[a-z-]{1,40}$/.test(params.setting)) error(404, 'Unknown feature');

 const [schema, roles, channels] = await Promise.all([
  makeRequest(
   { method: 'GET', path: '/guilds/:guildId/plugins/:setting' },
   { guildId: params.guildId, setting: params.setting },
   fetch
  ),
  makeRequest(
   { method: 'GET', path: '/guilds/:guildId/roles' },
   { guildId: params.guildId },
   fetch
  ),
  makeRequest(
   { method: 'GET', path: '/guilds/:guildId/channels' },
   { guildId: params.guildId },
   fetch
  )
 ]);

 if (!schema)
  error(502, 'This feature could not be loaded. Service did not answer or does not know it.');

 return {
  schema,
  roles: roles ?? [],
  channels: channels ?? [],
  guildId: params.guildId,
  setting: params.setting
 };
};
