import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { PUBLIC_API } from '$env/static/public';
import { type Handle } from '@sveltejs/kit';

/**
 * Closed testing. ALLOWED_USER_IDS holds Discord user ids, comma separated, and only those
 * accounts get past the sign-in page. "*" opens the dashboard to everyone.
 * A deployment without the variable lets nobody in, so a missing or lost setting never opens
 * it by accident. The dev server is open when the variable is unset.
 *
 * The id is the one the API names for the session token. The discord-id cookie is never
 * trusted here, since a browser can set it to anything. This locks the dashboard only: the
 * API answers whoever holds a valid token.
 */
const allowedIds = () =>
 new Set(
  (env.ALLOWED_USER_IDS ?? '')
   .split(',')
   .map((id) => id.trim())
   .filter(Boolean)
 );

// ponytail: per-instance memory, so a removed id keeps its access for up to five minutes.
const seen = new Map<string, { id: string; until: number }>();

/** The account behind a token. null when the API refuses it, undefined when nothing usable came back. */
const whoIs = async (token: string): Promise<string | null | undefined> => {
 const hit = seen.get(token);
 if (hit && hit.until > Date.now()) return hit.id;

 const res = await fetch(`${PUBLIC_API}/@me`, {
  headers: { Authorization: `Bearer ${token}` }
 }).catch(() => null);
 if (res?.status === 401 || res?.status === 403) return null;
 const body = res?.ok ? ((await res.json().catch(() => null)) as { id?: unknown } | null) : null;
 if (typeof body?.id !== 'string') return undefined;

 if (seen.size > 500) seen.clear();
 seen.set(token, { id: body.id, until: Date.now() + 5 * 60_000 });
 return body.id;
};

const sessionCookies = ['discord-id', 'discord-username', 'discord-avatar', 'discord-token'];
const plain = (status: number, text: string) =>
 new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const handle: Handle = async ({ event, resolve }) => {
 const open = env.ALLOWED_USER_IDS?.trim() === '*' || (dev && !env.ALLOWED_USER_IDS?.trim());
 const allowed = allowedIds();
 const route = event.route.id;
 // Unknown paths have no route and show the 404 page, which holds nothing.
 if (open || !route) return resolve(event);

 const token = event.cookies.get('discord-token');
 const id = token ? await whoIs(token) : null;
 if (id && allowed.has(id)) return resolve(event);

 // Signed out, or a token the API no longer takes: the sign-in page and Discord's return
 // stay reachable, and /api answers 401 by itself.
 if (id === null) {
  // The sign-in form posts to /@me?/login, which only builds Discord's authorize link.
  // SvelteKit runs the first query key that starts with a slash, so it has to be the only one.
  const actionKeys = [...event.url.searchParams.keys()].filter((key) => key.startsWith('/'));
  const signInAction =
   route === '/@me' &&
   event.request.method === 'POST' &&
   actionKeys.length === 1 &&
   actionKeys[0] === '/login';
  if (route === '/' || route === '/login' || route === '/api' || signInAction) return resolve(event);
  // 303, so a refused POST is not sent again to the sign-in page.
  return new Response(null, { status: 303, headers: { Location: '/' } });
 }

 if (id === undefined) return plain(503, 'Your account could not be checked. Try again in a moment.');

 const response = plain(
  403,
  'This dashboard is in closed testing. Your Discord account is not on the list. You were signed out.'
 );
 // A Response built here does not carry cookies set on the event, so they are cleared by hand.
 for (const name of sessionCookies) {
  response.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; SameSite=Strict`);
 }
 return response;
};
