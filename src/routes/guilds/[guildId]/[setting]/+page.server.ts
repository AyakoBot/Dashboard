import { settingsError } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import { isThread } from '$lib/utils/channels';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Fetched here, not via await parent(): that would re-run the root layout's /@me/guilds
// call (about 3 s, it asks Discord) on every feature click.
export const load: PageServerLoad = async (event) => {
 const { params, fetch, cookies, url, depends } = event;
 // Read again by the page's own Try again, without the layouts.
 depends('feature:lists');
 if (!cookies.get('discord-token')) error(401, 'Authentication required');
 if (!/^[a-z-]{1,40}$/.test(params.setting)) error(404, 'Unknown feature');
 // The entry a list of child rows belongs to (role picker entries: ?parent=<picker id>).
 const parent = url.searchParams.get('parent');
 if (parent !== null && !/^[\w-]{1,64}$/.test(parent)) error(404, 'Unknown feature');

 let status = 0 as number;
 const [schema, roles, list] = await Promise.all([
  makeRequest(
   { method: 'GET', path: '/guilds/:guildId/plugins/:setting' },
   {
    guildId: params.guildId,
    setting: params.setting,
    query: parent ? `parent=${parent}` : undefined
   },
   fetch,
   (s) => (status = s)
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

 // Service answers 404 for a feature it does not have; anything else means it did not answer.
 if (!schema && status === 404)
  error(404, parent ? 'This entry no longer exists.' : 'Unknown feature');
 // A list of child rows opened without its entry, or a feature that has none.
 if (!schema && status === 400) error(404, 'Open this list from the entry it belongs to.');
 if (!schema)
  return settingsError(event, status, 'This feature could not be loaded. Service did not answer.');

 // Threads and posts cost the API a call to Discord, so they are read only where a field offers them.
 const threads = schema.groups.some((g) =>
  g.fields.some((f) => f.channelTypes?.some((type) => isThread({ type })))
 );
 const channels =
  (threads &&
   (await makeRequest(
    { method: 'GET', path: '/guilds/:guildId/channels' },
    { guildId: params.guildId, query: 'threads=true' },
    fetch
   ))) ||
  list;

 return {
  schema,
  roles: roles ?? [],
  channels: channels ?? [],
  /** Lists that did not load, as opposed to a server without any. */
  missing: [...(roles ? [] : ['roles']), ...(channels ? [] : ['channels'])],
  guildId: params.guildId,
  setting: params.setting,
  parent
 };
};
