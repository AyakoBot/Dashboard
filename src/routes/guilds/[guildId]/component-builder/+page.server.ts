import { listDesigns, loadBindings } from '$lib/components/builder/components/api';
import { loadPlaceholders } from '$lib/components/builder/shared/placeholders';
import { settingsError } from '$lib/server/session';
import makeRequest from '$lib/scripts/util/makeRequest';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Fetched here, not via await parent(): that would re-run the root layout's /@me/guilds
// call (about 3 s, it asks Discord) on every feature click.
export const load: PageServerLoad = async (event) => {
 const { params, fetch, cookies, url } = event;
 if (!cookies.get('discord-token')) error(401, 'Authentication required');

 // Placeholders and bindings are null while their routes do not answer; the page says so.
 // The channels are for the send target, loaded as the [setting] page loads them.
 const [list, placeholders, bindings, channels] = await Promise.all([
  listDesigns(params.guildId, fetch),
  loadPlaceholders(params.guildId, fetch),
  loadBindings(params.guildId, fetch),
  makeRequest(
   { method: 'GET', path: '/guilds/:guildId/channels' },
   { guildId: params.guildId },
   fetch
  )
 ]);

 if (!list.ok || !list.body) {
  return settingsError(
   event,
   list.ok ? null : list.status,
   'The saved designs could not be loaded. Service did not answer or does not know them.'
  );
 }

 // ?for=<setting>: the feature whose page linked here, preselected as "This message is for".
 const forSetting = url.searchParams.get('for');

 return {
  schema: list.body,
  placeholders,
  bindings,
  channels: channels ?? [],
  guildId: params.guildId,
  forSetting: forSetting && /^[a-z-]{1,40}$/.test(forSetting) ? forSetting : null
 };
};
