import { PUBLIC_HOSTNAME } from '$env/static/public';
import { error, redirect, type Cookies } from '@sveltejs/kit';

type Parent = { parent: () => Promise<{ user: unknown }> };

/**
 * Signs this browser out. The Website shares its session cookies with every subdomain, and the
 * browser removes those only when the delete names the Website's domain (`shared`).
 */
export const clearSession = (cookies: Cookies, shared = true) => {
 const { hostname, protocol } = new URL(PUBLIC_HOSTNAME);
 const options = { path: '/', sameSite: 'strict', secure: protocol === 'https:' } as const;
 for (const name of ['discord-id', 'discord-username', 'discord-avatar', 'discord-token']) {
  cookies.delete(name, options);
  if (shared)
   cookies.delete(name, { ...options, domain: hostname.slice(hostname.indexOf('.') + 1) });
 }
};

/** Sends a visitor whose session has ended to the sign-in page. The root layout checks it. */
export const requireSession = async (event: Parent) => {
 if (!(await event.parent()).user) redirect(303, '/');
};

/**
 * Why a server's settings did not load. The API answers 403 for an ended session as well as for
 * a missing permission; the root layout tells the two apart.
 */
export const settingsError = async (event: Parent, status: number | null, message: string) => {
 if (status !== 403) error(502, message);
 if (!(await event.parent()).user) error(401, 'Sign in to open this server.');
 error(403, 'You need the Manage Server permission to open these settings.');
};
