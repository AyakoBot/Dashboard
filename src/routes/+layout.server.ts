import { PUBLIC_FORWARD, PUBLIC_HOSTNAME } from '$env/static/public';
import type { EndpointMap } from '$lib/scripts/index.js';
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
  for (const name of ['discord-id', 'discord-username', 'discord-avatar', 'discord-token']) {
   req.cookies.delete(name, { path: '/', sameSite: 'strict', httpOnly: false, secure: PUBLIC_HOSTNAME.includes('https') });
  }
 }
 const guilds = res?.ok ? ((await res.json().catch(() => null)) as EndpointMap['GET']['/@me/guilds'] | null) : null;

 const id = req.cookies.get('discord-id');
 const username = req.cookies.get('discord-username');
 const avatar = req.cookies.get('discord-avatar');
 const token = req.cookies.get('discord-token');
 const isDev = !!req.cookies.get('is-dev');

 const user =
  token && username && id ? { username, avatar: avatar || null, id, hasSeenWelcome: false } : null;

 return {
  guilds: guilds || [],
  user,
  isDev
 };
};
