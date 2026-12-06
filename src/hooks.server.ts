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
 * The setting is read from the running deployment, or else from the build: Cloudflare keeps
 * build variables and runtime variables apart, and either place works.
 *
 * The id is the one the API names for the session token. The discord-id cookie is never
 * trusted here, since a browser can set it to anything. This locks the dashboard only: the
 * API answers whoever holds a valid token.
 */
// Every run of 17 to 20 digits counts as an id, so quotes, spaces or line breaks around the
// ids in the setting do not matter.
declare const __ALLOWED_USER_IDS__: string;
const setting = () => env.ALLOWED_USER_IDS?.trim() || __ALLOWED_USER_IDS__.trim();
const allowedIds = () => new Set(setting().match(/[0-9]{17,20}/g) ?? []);

// ponytail: per-instance memory, so a removed id keeps its access for up to five minutes.
const seen = new Map<string, { id: string; name: string; until: number }>();

/** The account behind a token. null when the API refuses it, undefined when nothing usable came back. */
const whoIs = async (
 token: string
): Promise<{ id: string; name: string } | null | undefined> => {
 const hit = seen.get(token);
 if (hit && hit.until > Date.now()) return hit;

 const res = await fetch(`${PUBLIC_API}/@me`, {
  headers: { Authorization: `Bearer ${token}` }
 }).catch(() => null);
 if (res?.status === 401 || res?.status === 403) return null;
 const body = res?.ok
  ? ((await res.json().catch(() => null)) as { id?: unknown; name?: unknown } | null)
  : null;
 if (typeof body?.id !== 'string') return undefined;

 const account = { id: body.id, name: typeof body.name === 'string' ? body.name : '' };
 if (seen.size > 500) seen.clear();
 seen.set(token, { ...account, until: Date.now() + 5 * 60_000 });
 return account;
};

const sessionCookies = ['discord-id', 'discord-username', 'discord-avatar', 'discord-token'];
const plain = (status: number, text: string) =>
 new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const handle: Handle = async ({ event, resolve }) => {
 const open = setting() === '*' || (dev && !setting());
 const allowed = allowedIds();
 const route = event.route.id;
 // Unknown paths have no route and show the 404 page, which holds nothing.
 if (open || !route) return resolve(event);

 const token = event.cookies.get('discord-token');
 const account = token ? await whoIs(token) : null;
 if (account && allowed.has(account.id)) return resolve(event);

 // Signed out, or a token the API no longer takes: the sign-in page and Discord's return
 // stay reachable, and /api answers 401 by itself.
 if (account === null) {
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

 if (account === undefined) return plain(503, 'Your account could not be checked. Try again in a moment.');

 // The message names the account, since Discord signs in whichever account its own session
 // holds, and says when the list is empty, which means the setting did not reach this deployment.
 const who = account.name ? `${account.name} (${account.id})` : account.id;
 const response = plain(
  403,
  allowed.size
   ? `This dashboard is in closed testing. The Discord account ${who} is not on the list. You were signed out.`
   : `This dashboard is in closed testing and no account is on its list yet. You were signed out of ${who}. ${setting() ? 'ALLOWED_USER_IDS holds no Discord ID.' : 'ALLOWED_USER_IDS is not set for this deployment.'}`
 );
 // A Response built here does not carry cookies set on the event, so they are cleared by hand.
 for (const name of sessionCookies) {
  response.headers.append('Set-Cookie', `${name}=; Path=/; Max-Age=0; SameSite=Strict`);
 }
 return response;
};
