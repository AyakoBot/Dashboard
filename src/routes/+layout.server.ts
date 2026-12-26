import { PUBLIC_FORWARD } from '$env/static/public';
import type { EndpointMap } from '$lib/scripts/index.js';
import { record } from '$lib/server/metrics.js';
import { clearSession } from '$lib/server/session';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (req) => {
 const res = await req
  .fetch(PUBLIC_FORWARD, {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ method: 'GET', path: '/@me/guilds' })
  })
  .catch(() => null);

 // The API refuses this token (expired, replaced, or from another app): sign out, so the
 // page offers a fresh sign-in instead of an empty server list.
 if (res?.status === 403) {
  // With a session of its own and the Website's, only its own goes: the other may still work,
  // and the next request tries it.
  const tokens = req.request.headers.get('cookie')?.match(/(?:^|;\s*)discord-token=/g) ?? [];
  clearSession(req.cookies, tokens.length < 2);
  if (tokens.length < 2) record({ t: 'session', event: 'ended' });
 }
 const guilds = res?.ok
  ? ((await res.json().catch(() => null)) as EndpointMap['GET']['/@me/guilds'] | null)
  : null;

 const id = req.cookies.get('discord-id');
 const username = req.cookies.get('discord-username');
 const avatar = req.cookies.get('discord-avatar');
 const token = req.cookies.get('discord-token');
 const isDev = !!req.cookies.get('is-dev');

 const user =
  token && username && id ? { username, avatar: avatar || null, id, hasSeenWelcome: false } : null;

 return {
  guilds: guilds || [],
  /** No list came back, as opposed to an account without servers. */
  guildsFailed: !guilds,
  user,
  isDev
 };
};
